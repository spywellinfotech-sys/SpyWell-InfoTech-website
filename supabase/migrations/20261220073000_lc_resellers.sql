-- LiveCard reseller panel (20 Dec 2026, John: "Livecard me reseller panel bana sakte hai kya?" -> "हाँ, बना दो").
-- Reseller: own login (normal LiveCard account), own code + link, makes customers' cards (handover flow),
-- sells PVC/NFC cards through the LiveCard store; commission per card shows in the panel.
-- Admin: add/remove resellers, set commission, see their sales, record payouts by hand.
-- NO money moves here. Payouts are only records of what the admin paid himself.

create table if not exists public.lc_resellers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{3,12}$'),
  name text, mobile text, city text, note text,
  comm_pvc int check (comm_pvc between 0 and 5000),   -- null = default (studio_settings rs_comm_pvc)
  comm_nfc int check (comm_nfc between 0 and 5000),   -- null = default (studio_settings rs_comm_nfc)
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid
);
create table if not exists public.lc_reseller_customers (
  customer_id uuid primary key references auth.users(id) on delete cascade,
  reseller_id uuid not null references public.lc_resellers(user_id) on delete cascade,
  via text not null default 'link',   -- link (opened reseller link) | card (claimed a card the reseller made) | admin
  at timestamptz not null default now()
);
create index if not exists lc_reseller_customers_r on public.lc_reseller_customers (reseller_id);
create table if not exists public.lc_reseller_sales (
  id bigserial primary key,
  reseller_id uuid not null references public.lc_resellers(user_id) on delete cascade,
  order_id bigint not null unique references public.studio_store_orders(id) on delete cascade,
  buyer_id uuid,
  pvc int not null default 0, nfc int not null default 0,
  sale_inr int not null default 0,
  commission_inr int not null default 0,
  state text not null default 'pending' check (state in ('pending','earned','cancelled')),
  adjusted boolean not null default false,
  earned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lc_reseller_sales_r on public.lc_reseller_sales (reseller_id, created_at desc);
create table if not exists public.lc_reseller_payouts (
  id bigserial primary key,
  reseller_id uuid not null references public.lc_resellers(user_id) on delete cascade,
  amount_inr int not null check (amount_inr > 0 and amount_inr <= 1000000),
  note text,
  created_at timestamptz not null default now(),
  created_by uuid
);
create index if not exists lc_reseller_payouts_r on public.lc_reseller_payouts (reseller_id, created_at desc);
alter table public.lc_resellers enable row level security;
alter table public.lc_reseller_customers enable row level security;
alter table public.lc_reseller_sales enable row level security;
alter table public.lc_reseller_payouts enable row level security;
revoke all on public.lc_resellers, public.lc_reseller_customers, public.lc_reseller_sales, public.lc_reseller_payouts from anon, authenticated;

-- placeholder default commission (John can change on /studio/resellers/)
insert into public.studio_settings (k, v) values ('rs_comm_pvc','100'), ('rs_comm_nfc','200') on conflict (k) do nothing;

create or replace function public.lc_rs_defaults() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'pvc', coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='rs_comm_pvc'),''),'[^0-9]','','g'),'')::int, 0),
    'nfc', coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='rs_comm_nfc'),''),'[^0-9]','','g'),'')::int, 0)) $$;
revoke all on function public.lc_rs_defaults() from public, anon, authenticated;

create or replace function public.lc_rs_is(p_uid uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from lc_resellers where user_id = p_uid and active) $$;
revoke all on function public.lc_rs_is(uuid) from public, anon, authenticated;

-- ---------- order -> sale ledger ----------
create or replace function public.lc_rs_sync_order(p_order bigint) returns void
language plpgsql security definer set search_path to 'public' as $$
declare o studio_store_orders; s lc_reseller_sales; rid uuid; rr lc_resellers; df jsonb; np int := 0; nn int := 0; st text; it jsonb;
begin
  select * into o from studio_store_orders where id = p_order;
  if not found or o.design_id is null or not studio_owner_is_admin(o.design_id) then return; end if;   -- only LiveCard's own store
  st := case when lower(coalesce(o.status,'')) in ('cancel','cancelled','canceled','refunded','failed') then 'cancelled'
             when o.paid_at is not null or lower(coalesce(o.status,'')) in ('ok','sent','done','paid') or o.ship_status in ('shipped','delivered') then 'earned'
             else 'pending' end;
  select * into s from lc_reseller_sales where order_id = p_order;
  if found then
    update lc_reseller_sales set state = st, buyer_id = coalesce(o.buyer_id, buyer_id),
      earned_at = case when st = 'earned' then coalesce(earned_at, now()) else earned_at end, updated_at = now()
     where id = s.id and state is distinct from st;
    return;
  end if;
  if o.buyer_id is null then return; end if;
  if lc_rs_is(o.buyer_id) then rid := o.buyer_id;
  else select c.reseller_id into rid from lc_reseller_customers c join lc_resellers r on r.user_id = c.reseller_id and r.active where c.customer_id = o.buyer_id; end if;
  if rid is null then return; end if;
  select * into rr from lc_resellers where user_id = rid;
  df := lc_rs_defaults();
  for it in select * from jsonb_array_elements(coalesce(o.items,'[]'::jsonb)) loop
    if it->>'id' = '4ac20708-dd49-4076-83b0-04ab352e8f0f' or (it->>'name') ilike '%pvc%' then np := np + greatest(coalesce((it->>'q')::int,1),0);
    elsif it->>'id' = 'e06a7acf-7e8d-431b-a132-386d147711f0' or (it->>'name') ilike '%nfc%' then nn := nn + greatest(coalesce((it->>'q')::int,1),0); end if;
  end loop;
  if np + nn = 0 then return; end if;
  insert into lc_reseller_sales (reseller_id, order_id, buyer_id, pvc, nfc, sale_inr, commission_inr, state, earned_at)
  values (rid, p_order, o.buyer_id, np, nn, coalesce(o.total,0),
          np * coalesce(rr.comm_pvc, (df->>'pvc')::int) + nn * coalesce(rr.comm_nfc, (df->>'nfc')::int),
          st, case when st = 'earned' then now() end)
  on conflict (order_id) do nothing;
end $$;
revoke all on function public.lc_rs_sync_order(bigint) from public, anon, authenticated;

create or replace function public.lc_rs_order_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  begin perform lc_rs_sync_order(new.id);
  exception when others then raise warning 'lc_rs_sync_order % failed: %', new.id, sqlerrm; end;   -- never block an order
  return null;
end $$;
drop trigger if exists lc_rs_order on public.studio_store_orders;
create trigger lc_rs_order after insert or update on public.studio_store_orders for each row execute function public.lc_rs_order_trg();

-- customer claims a card a reseller made -> becomes that reseller's customer (if not linked yet)
create or replace function public.lc_rs_handover_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  begin
    if new.claimed_by is not null and (tg_op = 'INSERT' or old.claimed_by is null) and new.created_by is not null
       and new.claimed_by <> new.created_by and lc_rs_is(new.created_by) and not lc_rs_is(new.claimed_by) then
      insert into lc_reseller_customers (customer_id, reseller_id, via) values (new.claimed_by, new.created_by, 'card') on conflict do nothing;
    end if;
  exception when others then raise warning 'lc_rs_handover_trg failed: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists lc_rs_handover on public.studio_handover;
create trigger lc_rs_handover after insert or update of claimed_by on public.studio_handover for each row execute function public.lc_rs_handover_trg();

-- ---------- customer side ----------
-- opened a reseller link (?rs=CODE). Only new accounts (7 days) that no reseller has yet.
create or replace function public.lc_rs_claim(p_code text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); c text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g')); r lc_resellers; pc timestamptz;
begin
  if me is null then return jsonb_build_object('state','login'); end if;
  select * into r from lc_resellers where code = c and active;
  if not found then return jsonb_build_object('state','bad'); end if;
  if r.user_id = me or lc_rs_is(me) then return jsonb_build_object('state','self'); end if;
  if exists (select 1 from lc_reseller_customers where customer_id = me) then return jsonb_build_object('state','linked'); end if;
  select created_at into pc from studio_profiles where id = me;
  if pc is null then select created_at into pc from auth.users where id = me; end if;
  if pc < now() - interval '7 days' then return jsonb_build_object('state','old'); end if;
  insert into lc_reseller_customers (customer_id, reseller_id, via) values (me, r.user_id, 'link') on conflict do nothing;
  return jsonb_build_object('state','ok','name',r.name);
end $$;
grant execute on function public.lc_rs_claim(text) to authenticated;

-- ---------- reseller side ----------
create or replace function public.lc_rs_stats(p_rid uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'customers', (select count(*) from lc_reseller_customers where reseller_id = p_rid),
    'cards_made', (select count(*) from studio_handover where created_by = p_rid),
    'cards_waiting', (select count(*) from studio_handover where created_by = p_rid and claimed_by is null),
    'orders', (select count(*) from lc_reseller_sales where reseller_id = p_rid and state <> 'cancelled'),
    'pvc', (select coalesce(sum(pvc),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned'),
    'nfc', (select coalesce(sum(nfc),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned'),
    'sales_inr', (select coalesce(sum(sale_inr),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned'),
    'earned', (select coalesce(sum(commission_inr),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned'),
    'pending', (select coalesce(sum(commission_inr),0) from lc_reseller_sales where reseller_id = p_rid and state = 'pending'),
    'paid', (select coalesce(sum(amount_inr),0) from lc_reseller_payouts where reseller_id = p_rid),
    'balance', (select coalesce(sum(commission_inr),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned')
               - (select coalesce(sum(amount_inr),0) from lc_reseller_payouts where reseller_id = p_rid)) $$;
revoke all on function public.lc_rs_stats(uuid) from public, anon, authenticated;

create or replace function public.lc_rs_me() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare r lc_resellers; df jsonb;
begin
  select * into r from lc_resellers where user_id = auth.uid();
  if not found then return null; end if;
  df := lc_rs_defaults();
  return jsonb_build_object('code', r.code, 'name', r.name, 'city', r.city, 'active', r.active,
    'comm_pvc', coalesce(r.comm_pvc, (df->>'pvc')::int), 'comm_nfc', coalesce(r.comm_nfc, (df->>'nfc')::int),
    'since', r.created_at) || lc_rs_stats(r.user_id);
end $$;
grant execute on function public.lc_rs_me() to authenticated;

create or replace function public.lc_rs_list(p_rid uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
   'customers', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('id', c.customer_id, 'name', coalesce(nullif(p.full_name,''), u.raw_user_meta_data->>'full_name', split_part(u.email,'@',1)),
        'mobile', p.phone, 'via', c.via, 'at', c.at,
        'slug', (select d.slug from studio_designs d where d.user_id = c.customer_id and d.product_type='visiting' and d.status='published' order by d.updated_at desc limit 1),
        'orders', (select count(*) from lc_reseller_sales s where s.buyer_id = c.customer_id and s.reseller_id = p_rid and s.state <> 'cancelled')) x
      from lc_reseller_customers c left join studio_profiles p on p.id = c.customer_id left join auth.users u on u.id = c.customer_id
      where c.reseller_id = p_rid order by c.at desc limit 300) q), '[]'::jsonb),
   'cards', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('design_id', h.design_id, 'name', h.name, 'mobile', h.mobile, 'email', h.email, 'at', h.created_at,
        'claimed_at', h.claimed_at, 'slug', d.slug, 'status', d.status, 'type', d.product_type, 'title', d.title) x
      from studio_handover h join studio_designs d on d.id = h.design_id where h.created_by = p_rid order by h.created_at desc limit 300) q), '[]'::jsonb),
   'sales', coalesce((select jsonb_agg(x order by (x->>'order')::bigint desc) from (
      select jsonb_build_object('id', s.id, 'order', s.order_id, 'at', o.created_at, 'pvc', s.pvc, 'nfc', s.nfc, 'sale', s.sale_inr,
        'commission', s.commission_inr, 'state', s.state, 'adjusted', s.adjusted, 'self', s.buyer_id = p_rid,
        'cust', coalesce(nullif(o.cust_name,''), 'ग्राहक'), 'city', o.cust_city, 'ship', coalesce(o.ship_status,'new')) x
      from lc_reseller_sales s join studio_store_orders o on o.id = s.order_id where s.reseller_id = p_rid order by s.order_id desc limit 300) q), '[]'::jsonb),
   'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc)
      from lc_reseller_payouts where reseller_id = p_rid), '[]'::jsonb)) $$;
revoke all on function public.lc_rs_list(uuid) from public, anon, authenticated;

create or replace function public.lc_rs_my_list() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from lc_resellers where user_id = auth.uid()) then return null; end if;
  return lc_rs_list(auth.uid());
end $$;
grant execute on function public.lc_rs_my_list() to authenticated;

-- reseller makes a customer's card (same as the admin "card for customer", owned by the reseller until the customer logs in)
create or replace function public.lc_rs_card_for(p_email text, p_mobile text, p_name text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); em text := nullif(lower(trim(coalesce(p_email,''))),''); mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10);
        nm text := left(trim(coalesce(p_name,'')),80); tpl text; did uuid;
begin
  if me is null or not lc_rs_is(me) then return jsonb_build_object('ok',false,'error','notrs'); end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok',false,'error','email'); end if;
  if mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if nm = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if (select count(*) from studio_handover where created_by = me and created_at > now() - interval '1 day') >= 40 then return jsonb_build_object('ok',false,'error','limit'); end if;
  if exists (select 1 from studio_handover where created_by = me and mobile = mob and claimed_by is null) then return jsonb_build_object('ok',false,'error','dup'); end if;
  select id into tpl from studio_templates where product_type='visiting' and active order by sort nulls last, id limit 1;
  if tpl is null then return jsonb_build_object('ok',false,'error','template'); end if;
  insert into studio_designs(user_id, template_id, product_type, title, status, content_json)
    values (me, tpl, 'visiting', nm, 'draft', jsonb_build_object('fields',jsonb_build_object('name',nm,'mobile',mob,'whatsapp',mob),'images','{}'::jsonb)) returning id into did;
  insert into studio_handover(design_id, email, mobile, name, created_by) values (did, em, mob, nm, me);
  return jsonb_build_object('ok',true,'id',did,'has_email',em is not null);
end $$;
grant execute on function public.lc_rs_card_for(text, text, text) to authenticated;

-- reseller adds / changes the customer's Gmail on an unclaimed card they made (the card moves when that Gmail logs in)
create or replace function public.lc_rs_card_email(p_design uuid, p_email text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); em text := lower(trim(coalesce(p_email,''))); uid uuid;
begin
  if me is null or not lc_rs_is(me) then return jsonb_build_object('ok',false,'error','notrs'); end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok',false,'error','email'); end if;
  if not exists (select 1 from studio_handover where design_id = p_design and created_by = me and claimed_at is null) then return jsonb_build_object('ok',false,'error','claimed'); end if;
  update studio_handover set email = em where design_id = p_design;
  select id into uid from auth.users where lower(email) = em and email_confirmed_at is not null limit 1;
  if uid is not null and uid <> me then
    perform set_config('app.corp_fn','1',true);
    update studio_designs set user_id = uid where id = p_design;
    update studio_handover set claimed_by = uid, claimed_at = now() where design_id = p_design;
    perform set_config('app.corp_fn','',true);
  end if;
  return jsonb_build_object('ok',true,'moved',uid is not null and uid <> me);
end $$;
grant execute on function public.lc_rs_card_email(uuid, text) to authenticated;

-- ---------- admin side ----------
create or replace function public.lc_rs_find_user(p_who text) returns uuid
language plpgsql stable security definer set search_path to 'public' as $$
declare w text := btrim(coalesce(p_who,'')); d text; ids uuid[];
begin
  if w ~ '@' then select array_agg(id) into ids from auth.users where lower(email) = lower(w);
  else
    d := regexp_replace(w,'\D','','g');
    if length(d) >= 10 then d := right(d,10);
      select array_agg(distinct x) into ids from (
        select id x from studio_profiles where right(regexp_replace(coalesce(phone,''),'\D','','g'),10) = d
        union select id from auth.users where right(regexp_replace(coalesce(phone,''),'\D','','g'),10) = d) q;
    elsif d <> '' then select array_agg(id) into ids from studio_profiles where user_no = d::bigint;
    end if;
  end if;
  if ids is null or array_length(ids,1) = 0 then return null; end if;
  if array_length(ids,1) > 1 then return '00000000-0000-0000-0000-000000000000'::uuid; end if;
  return ids[1];
end $$;
revoke all on function public.lc_rs_find_user(text) from public, anon, authenticated;

create or replace function public.lc_rs_admin_list() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare df jsonb;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  df := lc_rs_defaults();
  return jsonb_build_object('defaults', df,
    'resellers', coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'code', r.code,
        'name', coalesce(nullif(r.name,''), nullif(p.full_name,''), split_part(u.email,'@',1)), 'email', u.email,
        'mobile', coalesce(nullif(r.mobile,''), p.phone), 'city', r.city, 'note', r.note, 'active', r.active,
        'comm_pvc', r.comm_pvc, 'comm_nfc', r.comm_nfc, 'uno', p.user_no, 'since', r.created_at) || lc_rs_stats(r.user_id) order by r.active desc, r.created_at desc)
      from lc_resellers r left join studio_profiles p on p.id = r.user_id left join auth.users u on u.id = r.user_id), '[]'::jsonb));
end $$;
grant execute on function public.lc_rs_admin_list() to authenticated;

create or replace function public.lc_rs_admin_detail(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  return lc_rs_list(p_user);
end $$;
grant execute on function public.lc_rs_admin_detail(uuid) to authenticated;

create or replace function public.lc_rs_admin_add(p_who text, p_code text default null, p_name text default null, p_city text default null,
  p_pvc int default null, p_nfc int default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid; c text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g')); p record; i int := 0;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  uid := lc_rs_find_user(p_who);
  if uid is null then return jsonb_build_object('ok',false,'error','notfound'); end if;
  if uid = '00000000-0000-0000-0000-000000000000'::uuid then return jsonb_build_object('ok',false,'error','many'); end if;
  if exists (select 1 from lc_resellers where user_id = uid) then
    update lc_resellers set active = true where user_id = uid;
    return jsonb_build_object('ok',true,'again',true,'code',(select code from lc_resellers where user_id = uid));
  end if;
  select full_name, phone, user_no into p from studio_profiles where id = uid;
  if c = '' then c := 'LC' || coalesce(p.user_no::text, upper(substr(md5(uid::text),1,5))); end if;
  if c !~ '^[A-Z0-9]{3,12}$' then return jsonb_build_object('ok',false,'error','code'); end if;
  while exists (select 1 from lc_resellers where code = c) loop
    if p_code is not null and btrim(p_code) <> '' then return jsonb_build_object('ok',false,'error','code_taken'); end if;
    i := i + 1; c := left(c, 10) || i::text;
  end loop;
  if (p_pvc is not null and (p_pvc < 0 or p_pvc > 5000)) or (p_nfc is not null and (p_nfc < 0 or p_nfc > 5000)) then return jsonb_build_object('ok',false,'error','amount'); end if;
  insert into lc_resellers (user_id, code, name, mobile, city, comm_pvc, comm_nfc, created_by)
  values (uid, c, nullif(left(btrim(coalesce(p_name, p.full_name, '')),80),''), p.phone, nullif(left(btrim(coalesce(p_city,'')),40),''), p_pvc, p_nfc, auth.uid());
  delete from lc_reseller_customers where customer_id = uid;   -- a reseller is nobody's customer
  return jsonb_build_object('ok',true,'code',c,'user_id',uid);
end $$;
grant execute on function public.lc_rs_admin_add(text, text, text, text, int, int) to authenticated;

-- p_pvc / p_nfc: -1 = use default
create or replace function public.lc_rs_admin_set(p_user uuid, p_code text default null, p_name text default null, p_city text default null,
  p_pvc int default null, p_nfc int default null, p_active boolean default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if not exists (select 1 from lc_resellers where user_id = p_user) then return jsonb_build_object('ok',false,'error','notfound'); end if;
  if c <> '' then
    if c !~ '^[A-Z0-9]{3,12}$' then return jsonb_build_object('ok',false,'error','code'); end if;
    if exists (select 1 from lc_resellers where code = c and user_id <> p_user) then return jsonb_build_object('ok',false,'error','code_taken'); end if;
    update lc_resellers set code = c where user_id = p_user;
  end if;
  if (p_pvc is not null and (p_pvc < -1 or p_pvc > 5000)) or (p_nfc is not null and (p_nfc < -1 or p_nfc > 5000)) then return jsonb_build_object('ok',false,'error','amount'); end if;
  update lc_resellers set
    name = case when p_name is not null then nullif(left(btrim(p_name),80),'') else name end,
    city = case when p_city is not null then nullif(left(btrim(p_city),40),'') else city end,
    note = case when p_note is not null then nullif(left(btrim(p_note),300),'') else note end,
    comm_pvc = case when p_pvc is null then comm_pvc when p_pvc = -1 then null else p_pvc end,
    comm_nfc = case when p_nfc is null then comm_nfc when p_nfc = -1 then null else p_nfc end,
    active = coalesce(p_active, active)
   where user_id = p_user;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_rs_admin_set(uuid, text, text, text, int, int, boolean, text) to authenticated;

-- remove: with no history the row is deleted; with sales or payouts it is switched off (history kept)
create or replace function public.lc_rs_admin_remove(p_user uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if exists (select 1 from lc_reseller_sales where reseller_id = p_user) or exists (select 1 from lc_reseller_payouts where reseller_id = p_user) then
    update lc_resellers set active = false where user_id = p_user;
    return jsonb_build_object('ok',true,'off',true);
  end if;
  delete from lc_resellers where user_id = p_user;
  return jsonb_build_object('ok',true,'deleted',true);
end $$;
grant execute on function public.lc_rs_admin_remove(uuid) to authenticated;

create or replace function public.lc_rs_admin_defaults(p_pvc int default null, p_nfc int default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if (p_pvc is not null and (p_pvc < 0 or p_pvc > 5000)) or (p_nfc is not null and (p_nfc < 0 or p_nfc > 5000)) then return jsonb_build_object('ok',false,'error','amount'); end if;
  if p_pvc is not null then insert into studio_settings (k, v) values ('rs_comm_pvc', p_pvc::text) on conflict (k) do update set v = excluded.v; end if;
  if p_nfc is not null then insert into studio_settings (k, v) values ('rs_comm_nfc', p_nfc::text) on conflict (k) do update set v = excluded.v; end if;
  return jsonb_build_object('ok',true) || lc_rs_defaults();
end $$;
grant execute on function public.lc_rs_admin_defaults(int, int) to authenticated;

-- record a payout the admin made himself (no money moves here)
create or replace function public.lc_rs_admin_payout(p_user uuid, p_amount int, p_note text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if not exists (select 1 from lc_resellers where user_id = p_user) then return jsonb_build_object('ok',false,'error','notfound'); end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000 then return jsonb_build_object('ok',false,'error','amount'); end if;
  insert into lc_reseller_payouts (reseller_id, amount_inr, note, created_by) values (p_user, p_amount, nullif(left(btrim(coalesce(p_note,'')),200),''), auth.uid());
  return jsonb_build_object('ok',true) || lc_rs_stats(p_user);
end $$;
grant execute on function public.lc_rs_admin_payout(uuid, int, text) to authenticated;

create or replace function public.lc_rs_admin_payout_del(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  delete from lc_reseller_payouts where id = p_id;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_rs_admin_payout_del(bigint) to authenticated;

-- change one sale's commission (e.g. special deal)
create or replace function public.lc_rs_admin_sale_set(p_id bigint, p_commission int) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if p_commission is null or p_commission < 0 or p_commission > 100000 then return jsonb_build_object('ok',false,'error','amount'); end if;
  update lc_reseller_sales set commission_inr = p_commission, adjusted = true, updated_at = now() where id = p_id;
  return jsonb_build_object('ok', found);
end $$;
grant execute on function public.lc_rs_admin_sale_set(bigint, int) to authenticated;

-- admin attaches an existing customer to a reseller (or moves them)
create or replace function public.lc_rs_admin_link(p_reseller uuid, p_who text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if not exists (select 1 from lc_resellers where user_id = p_reseller) then return jsonb_build_object('ok',false,'error','notfound'); end if;
  uid := lc_rs_find_user(p_who);
  if uid is null then return jsonb_build_object('ok',false,'error','nouser'); end if;
  if uid = '00000000-0000-0000-0000-000000000000'::uuid then return jsonb_build_object('ok',false,'error','many'); end if;
  if exists (select 1 from lc_resellers where user_id = uid) then return jsonb_build_object('ok',false,'error','isrs'); end if;
  insert into lc_reseller_customers (customer_id, reseller_id, via) values (uid, p_reseller, 'admin')
    on conflict (customer_id) do update set reseller_id = excluded.reseller_id, via = 'admin', at = now();
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_rs_admin_link(uuid, text) to authenticated;

create or replace function public.lc_rs_admin_unlink(p_customer uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  delete from lc_reseller_customers where customer_id = p_customer;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_rs_admin_unlink(uuid) to authenticated;

-- resellers hold their customers' cards until claimed, so the 5-share gate and buy-card popup skip them
create or replace function public.lc_user_paid(p_uid uuid)
 returns text language plpgsql stable security definer set search_path to 'public' as $function$
begin
  -- 17 Dec 2026 John: admins too must share; only paid plan / PVC-NFC buyers are exempt.
  -- 20 Dec 2026: active resellers are exempt too.
  if p_uid is null then return null; end if;
  if exists (select 1 from studio_subs s join studio_designs d on d.id = s.design_id
             where d.user_id = p_uid and s.paid_until is not null
               and now() <= s.paid_until + make_interval(days => studio_sub_grace())
               and (exists (select 1 from studio_pub_orders o where o.design_id = s.design_id and o.paid_at is not null)
                    or exists (select 1 from studio_manual_pays m where m.design_id = s.design_id
                               and lower(coalesce(m.status,'')) in ('approved','paid','done','accepted'))
                    or exists (select 1 from studio_audit a where a.action = 'set_plan' and a.target = s.design_id::text))
            ) then return 'plan'; end if;
  if exists (select 1 from nfc_orders o where o.user_id = p_uid and o.paid_at is not null
             and coalesce(o.status,'') not in ('cancelled','canceled','refunded','failed')) then return 'card'; end if;
  if exists (select 1 from nfc_entitlements e where e.user_id = p_uid
             and coalesce(e.status,'') not in ('revoked','cancelled','canceled','refunded')) then return 'card'; end if;
  if exists (select 1 from card_orders c join studio_designs d on d.slug = c.slug
             where d.user_id = p_uid and c.paid_at is not null) then return 'card'; end if;
  if exists (select 1 from lc_qr_grants g where g.user_id = p_uid) then return 'card'; end if;
  if exists (select 1 from lc_resellers r where r.user_id = p_uid and r.active) then return 'reseller'; end if;
  return null;
end $function$;

do $$ declare f text; begin
  foreach f in array array['lc_rs_claim(text)','lc_rs_me()','lc_rs_my_list()','lc_rs_card_for(text,text,text)','lc_rs_card_email(uuid,text)',
    'lc_rs_admin_list()','lc_rs_admin_detail(uuid)','lc_rs_admin_add(text,text,text,text,int,int)','lc_rs_admin_set(uuid,text,text,text,int,int,boolean,text)',
    'lc_rs_admin_remove(uuid)','lc_rs_admin_defaults(int,int)','lc_rs_admin_payout(uuid,int,text)','lc_rs_admin_payout_del(bigint)',
    'lc_rs_admin_sale_set(bigint,int)','lc_rs_admin_link(uuid,text)','lc_rs_admin_unlink(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
