-- 24 Dec 2026 (John: "Yes" to reseller commission on invitations, "10%", "Variable"):
-- a reseller earns a % of the invitation fee actually paid for an invitation card he made (whoever pays).
-- Default 10%, admin can change the default and set a different % per reseller. Payouts stay manual.

insert into public.studio_settings (k, v) values ('rs_comm_inv_pct', '10') on conflict (k) do nothing;

alter table public.lc_resellers add column if not exists comm_inv_pct integer check (comm_inv_pct between 0 and 100);

alter table public.lc_reseller_sales alter column order_id drop not null;
alter table public.lc_reseller_sales add column if not exists kind text not null default 'store';
alter table public.lc_reseller_sales add column if not exists design_id uuid references public.studio_designs(id) on delete set null;
alter table public.lc_reseller_sales add column if not exists title text;
create unique index if not exists lc_reseller_sales_inv_design on public.lc_reseller_sales(design_id) where kind = 'invitation';

create or replace function public.lc_rs_defaults()
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select jsonb_build_object(
    'pvc', coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='rs_comm_pvc'),''),'[^0-9]','','g'),'')::int, 0),
    'nfc', coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='rs_comm_nfc'),''),'[^0-9]','','g'),'')::int, 0),
    'inv_pct', least(100, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='rs_comm_inv_pct'),''),'[^0-9]','','g'),'')::int, 10))) $function$;

drop function if exists public.lc_rs_admin_defaults(integer, integer);
create or replace function public.lc_rs_admin_defaults(p_pvc integer default null, p_nfc integer default null, p_inv_pct integer default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if (p_pvc is not null and (p_pvc < 0 or p_pvc > 5000)) or (p_nfc is not null and (p_nfc < 0 or p_nfc > 5000))
     or (p_inv_pct is not null and (p_inv_pct < 0 or p_inv_pct > 100)) then return jsonb_build_object('ok',false,'error','amount'); end if;
  if p_pvc is not null then insert into studio_settings (k, v) values ('rs_comm_pvc', p_pvc::text) on conflict (k) do update set v = excluded.v; end if;
  if p_nfc is not null then insert into studio_settings (k, v) values ('rs_comm_nfc', p_nfc::text) on conflict (k) do update set v = excluded.v; end if;
  if p_inv_pct is not null then insert into studio_settings (k, v) values ('rs_comm_inv_pct', p_inv_pct::text) on conflict (k) do update set v = excluded.v; end if;
  return jsonb_build_object('ok',true) || lc_rs_defaults();
end $function$;
revoke all on function public.lc_rs_admin_defaults(integer,integer,integer) from public, anon;
grant execute on function public.lc_rs_admin_defaults(integer,integer,integer) to authenticated;

drop function if exists public.lc_rs_admin_set(uuid, text, text, text, integer, integer, boolean, text);
create or replace function public.lc_rs_admin_set(p_user uuid, p_code text default null, p_name text default null, p_city text default null, p_pvc integer default null, p_nfc integer default null, p_active boolean default null, p_note text default null, p_inv_pct integer default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare c text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if not exists (select 1 from lc_resellers where user_id = p_user) then return jsonb_build_object('ok',false,'error','notfound'); end if;
  if c <> '' then
    if c !~ '^[A-Z0-9]{3,12}$' then return jsonb_build_object('ok',false,'error','code'); end if;
    if exists (select 1 from lc_resellers where code = c and user_id <> p_user) then return jsonb_build_object('ok',false,'error','code_taken'); end if;
    update lc_resellers set code = c where user_id = p_user;
  end if;
  if (p_pvc is not null and (p_pvc < -1 or p_pvc > 5000)) or (p_nfc is not null and (p_nfc < -1 or p_nfc > 5000))
     or (p_inv_pct is not null and (p_inv_pct < -1 or p_inv_pct > 100)) then return jsonb_build_object('ok',false,'error','amount'); end if;
  update lc_resellers set
    name = case when p_name is not null then nullif(left(btrim(p_name),80),'') else name end,
    city = case when p_city is not null then nullif(left(btrim(p_city),40),'') else city end,
    note = case when p_note is not null then nullif(left(btrim(p_note),300),'') else note end,
    comm_pvc = case when p_pvc is null then comm_pvc when p_pvc = -1 then null else p_pvc end,
    comm_nfc = case when p_nfc is null then comm_nfc when p_nfc = -1 then null else p_nfc end,
    comm_inv_pct = case when p_inv_pct is null then comm_inv_pct when p_inv_pct = -1 then null else p_inv_pct end,
    active = coalesce(p_active, active)
   where user_id = p_user;
  return jsonb_build_object('ok',true);
end $function$;
revoke all on function public.lc_rs_admin_set(uuid,text,text,text,integer,integer,boolean,text,integer) from public, anon;
grant execute on function public.lc_rs_admin_set(uuid,text,text,text,integer,integer,boolean,text,integer) to authenticated;

create or replace function public.lc_rs_admin_list()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare df jsonb;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  df := lc_rs_defaults();
  return jsonb_build_object('defaults', df,
    'resellers', coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'code', r.code,
        'name', coalesce(nullif(r.name,''), nullif(p.full_name,''), split_part(u.email,'@',1)), 'email', u.email,
        'mobile', coalesce(nullif(r.mobile,''), p.phone), 'city', r.city, 'note', r.note, 'active', r.active,
        'comm_pvc', r.comm_pvc, 'comm_nfc', r.comm_nfc, 'comm_inv_pct', r.comm_inv_pct, 'uno', p.user_no, 'since', r.created_at) || lc_rs_stats(r.user_id) order by r.active desc, r.created_at desc)
      from lc_resellers r left join studio_profiles p on p.id = r.user_id left join auth.users u on u.id = r.user_id), '[]'::jsonb));
end $function$;

create or replace function public.lc_rs_me()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare r lc_resellers; df jsonb;
begin
  select * into r from lc_resellers where user_id = auth.uid();
  if not found then return null; end if;
  df := lc_rs_defaults();
  return jsonb_build_object('code', r.code, 'name', r.name, 'city', r.city, 'active', r.active,
    'comm_pvc', coalesce(r.comm_pvc, (df->>'pvc')::int), 'comm_nfc', coalesce(r.comm_nfc, (df->>'nfc')::int),
    'comm_inv_pct', coalesce(r.comm_inv_pct, (df->>'inv_pct')::int),
    'since', r.created_at) || lc_rs_stats(r.user_id);
end $function$;

-- credit: called when an invitation's publish fee is recorded as paid (studio_pub_paid)
create or replace function public.lc_rs_inv_credit(p_design uuid)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare d record; rid uuid; r lc_resellers; base int; pct int; comm int; nid bigint;
begin
  select id, user_id, product_type, title into d from studio_designs where id = p_design;
  if not found or d.product_type <> 'invitation' then return jsonb_build_object('ok',false,'why','type'); end if;
  select h.created_by into rid from studio_handover h where h.design_id = p_design order by h.created_at limit 1;
  if rid is null then return jsonb_build_object('ok',false,'why','not_reseller_card'); end if;
  select * into r from lc_resellers where user_id = rid;
  if not found then return jsonb_build_object('ok',false,'why','not_reseller'); end if;
  if exists (select 1 from lc_reseller_sales where kind = 'invitation' and design_id = p_design) then return jsonb_build_object('ok',false,'why','done'); end if;
  -- fee actually paid: Razorpay publish order, cart line, approved UPI payment; else the listed fee
  select (coalesce(amount_paise,0)/100)::int + coalesce(wallet_used,0) into base from studio_pub_orders
    where design_id = p_design and (paid_at is not null or status = 'paid') order by coalesce(paid_at, created_at) desc limit 1;
  if base is null then
    select (i->>'amount')::int into base from studio_cart_orders c, jsonb_array_elements(c.items) i
      where (c.paid_at is not null or c.status = 'paid') and i->>'design_id' = p_design::text order by coalesce(c.paid_at, c.created_at) desc limit 1;
  end if;
  if base is null then
    select coalesce(amount,0) + coalesce(wallet_used,0) into base from studio_manual_pays
      where design_id = p_design and lower(coalesce(status,'')) in ('ok','approved','done','paid','accepted') order by coalesce(decided_at, created_at) desc limit 1;
  end if;
  if base is null then base := studio_inv_price(p_design); end if;
  if coalesce(base,0) <= 0 then return jsonb_build_object('ok',false,'why','free'); end if;
  pct := coalesce(r.comm_inv_pct, (lc_rs_defaults()->>'inv_pct')::int, 10);
  comm := round(base * pct / 100.0)::int;
  insert into lc_reseller_sales(reseller_id, order_id, buyer_id, pvc, nfc, sale_inr, commission_inr, state, earned_at, kind, design_id, title)
    values (rid, null, d.user_id, 0, 0, base, comm, 'earned', now(), 'invitation', p_design, left(coalesce(d.title,''),120))
    on conflict do nothing returning id into nid;
  return jsonb_build_object('ok', nid is not null, 'id', nid, 'base', base, 'pct', pct, 'commission', comm);
end $function$;
revoke all on function public.lc_rs_inv_credit(uuid) from public, anon, authenticated;

create or replace function public.lc_rs_inv_paid_trg()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  begin perform lc_rs_inv_credit(new.design_id); exception when others then null; end; -- never block a payment
  return new;
end $function$;
drop trigger if exists lc_rs_inv_paid on public.studio_pub_paid;
create trigger lc_rs_inv_paid after insert on public.studio_pub_paid for each row execute function public.lc_rs_inv_paid_trg();

-- reseller panel list: invitation commission rows too (no store order)
create or replace function public.lc_rs_list(p_rid uuid)
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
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
        'claimed_at', h.claimed_at, 'slug', d.slug, 'status', d.status, 'type', d.product_type, 'title', d.title,
        'occ', case when d.product_type = 'invitation' then coalesce((select t.config->>'occasion' from studio_templates t where t.id = d.template_id), 'wedding') end) x
      from studio_handover h join studio_designs d on d.id = h.design_id where h.created_by = p_rid order by h.created_at desc limit 300) q), '[]'::jsonb),
   'tools', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'name', name, 'mobile', mobile, 'at', at) order by at desc)
      from (select * from lc_rs_tool_uses where reseller_id = p_rid order by at desc limit 200) t), '[]'::jsonb),
   'sales', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('id', s.id, 'order', s.order_id, 'kind', s.kind, 'title', s.title, 'at', coalesce(o.created_at, s.created_at), 'pvc', s.pvc, 'nfc', s.nfc, 'sale', s.sale_inr,
        'commission', s.commission_inr, 'state', s.state, 'adjusted', s.adjusted, 'self', s.buyer_id = p_rid,
        'cust', coalesce(nullif(o.cust_name,''), (select h.name from studio_handover h where h.design_id = s.design_id limit 1), 'ग्राहक'),
        'city', o.cust_city, 'ship', coalesce(o.ship_status,'new'),
        'occ', case when s.kind = 'invitation' then (select coalesce(t.config->>'occasion','wedding') from studio_designs d join studio_templates t on t.id = d.template_id where d.id = s.design_id) end) x
      from lc_reseller_sales s left join studio_store_orders o on o.id = s.order_id where s.reseller_id = p_rid order by s.created_at desc limit 300) q), '[]'::jsonb),
   'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc)
      from lc_reseller_payouts where reseller_id = p_rid), '[]'::jsonb)) $function$;
revoke all on function public.lc_rs_list(uuid) from public, anon, authenticated;
