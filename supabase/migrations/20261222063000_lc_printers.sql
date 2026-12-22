-- LiveCard printer vendors (22 Dec 2026, John: "Printer ko vendor banane h",
-- "Printer ko design pdf Or user address mail karne h jo order ayenge").
-- Printer = a print shop with its own LiveCard login and panel (/studio/printer/).
-- A PVC/NFC order of LiveCard's own store becomes a print job for a printer: automatically for the default printer
-- once the order is paid / confirmed, or by the admin. Edge function lc-print makes the print-ready PDF
-- (same layout as Admin -> Print card) and mails it with the delivery address (Brevo, key pasted by the admin).
-- Printer sees only what printing and delivery need: name, mobile, address, card to print. No price, no payment, no email.
-- Earnings per card (rate) are records only; payouts are entered by the admin by hand. No money moves here.

create table if not exists public.lc_printers (
  id bigserial primary key,
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null check (length(name) between 1 and 80),
  shop text, city text, mobile text, email text, note text,
  rate_pvc int check (rate_pvc between 0 and 5000),   -- null = default (studio_settings pr_rate_pvc)
  rate_nfc int check (rate_nfc between 0 and 5000),   -- null = default (studio_settings pr_rate_nfc)
  active boolean not null default true,
  is_default boolean not null default false,
  join_token text unique, join_expires timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid
);
create table if not exists public.lc_print_jobs (
  id bigserial primary key,
  order_id bigint not null unique references public.studio_store_orders(id) on delete cascade,
  printer_id bigint not null references public.lc_printers(id),
  pvc int not null default 0, nfc int not null default 0,
  rate_inr int not null default 0,                       -- printer's earning for this job, fixed when assigned
  status text not null default 'assigned' check (status in ('assigned','received','printed','shipped','delivered','cancelled')),
  courier text, tracking_no text,
  pdf_path text, pdf_at timestamptz,
  mail_state text not null default 'wait' check (mail_state in ('wait','sent','failed','nokey','noemail','off')),
  mail_at timestamptz, mail_err text, mail_tries int not null default 0,
  auto boolean not null default false,
  assigned_at timestamptz not null default now(), received_at timestamptz, printed_at timestamptz,
  shipped_at timestamptz, delivered_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists lc_print_jobs_p on public.lc_print_jobs (printer_id, assigned_at desc);
create table if not exists public.lc_printer_payouts (
  id bigserial primary key,
  printer_id bigint not null references public.lc_printers(id) on delete cascade,
  amount_inr int not null check (amount_inr > 0 and amount_inr <= 1000000),
  note text,
  created_at timestamptz not null default now(),
  created_by uuid
);
create table if not exists public.lc_print_cfg (
  id int primary key default 1 check (id = 1),
  auto_assign boolean not null default true,
  from_email text not null default 'admin@livecard.in',
  from_name text not null default 'LiveCard',
  fn_key text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  key_set_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.lc_print_cfg (id) values (1) on conflict do nothing;
insert into public.studio_settings (k, v) values ('pr_rate_pvc','50'), ('pr_rate_nfc','56') on conflict (k) do nothing;

alter table public.lc_printers enable row level security;
alter table public.lc_print_jobs enable row level security;
alter table public.lc_printer_payouts enable row level security;
alter table public.lc_print_cfg enable row level security;
revoke all on public.lc_printers, public.lc_print_jobs, public.lc_printer_payouts, public.lc_print_cfg from anon, authenticated;

insert into storage.buckets (id, name, public) values ('lc-print-jobs', 'lc-print-jobs', false) on conflict (id) do nothing;

-- ---------- helpers ----------
create or replace function public.lc_pr_defaults() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'pvc', coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='pr_rate_pvc'),''),'[^0-9]','','g'),'')::int, 0),
    'nfc', coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='pr_rate_nfc'),''),'[^0-9]','','g'),'')::int, 0)) $$;
revoke all on function public.lc_pr_defaults() from public, anon, authenticated;

-- PVC / NFC card counts of a store order (same product match as the reseller ledger)
create or replace function public.lc_pr_counts(p_items jsonb) returns int[]
language plpgsql immutable set search_path to 'public' as $$
declare it jsonb; np int := 0; nn int := 0;
begin
  for it in select * from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) loop
    if it->>'id' = 'e06a7acf-7e8d-431b-a132-386d147711f0' or (it->>'name') ilike '%nfc%' then nn := nn + greatest(coalesce((it->>'q')::int,1),0);
    elsif it->>'id' = '4ac20708-dd49-4076-83b0-04ab352e8f0f' or (it->>'name') ilike '%pvc%' then np := np + greatest(coalesce((it->>'q')::int,1),0); end if;
  end loop;
  return array[np, nn];
end $$;
revoke all on function public.lc_pr_counts(jsonb) from public, anon, authenticated;

-- order is ready to print: LiveCard's own store, PVC/NFC inside, not cancelled, paid online or confirmed by the admin
create or replace function public.lc_pr_ready(o public.studio_store_orders) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select o.design_id is not null and studio_owner_is_admin(o.design_id)
     and lower(coalesce(o.status,'')) not in ('cancel','cancelled','canceled','refunded','failed')
     and (o.paid_at is not null or lower(coalesce(o.status,'')) in ('ok','sent','done','paid'))
     and (select c[1] + c[2] from (select lc_pr_counts(o.items) c) q) > 0 $$;
revoke all on function public.lc_pr_ready(public.studio_store_orders) from public, anon, authenticated;

-- ask edge function lc-print to make the PDF and mail the printer (async, never blocks the caller)
create or replace function public.lc_pr_kick(p_job bigint) returns void
language plpgsql security definer set search_path to 'public' as $$
declare k text;
begin
  select fn_key into k from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-print',
    body := jsonb_build_object('action','send','job',p_job),
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000);
exception when others then raise warning 'lc_pr_kick % failed: %', p_job, sqlerrm;
end $$;
revoke all on function public.lc_pr_kick(bigint) from public, anon, authenticated;

create or replace function public.lc_pr_make_job(p_order bigint, p_printer bigint, p_auto boolean) returns bigint
language plpgsql security definer set search_path to 'public' as $$
declare o studio_store_orders; p lc_printers; df jsonb; c int[]; jid bigint;
begin
  select * into o from studio_store_orders where id = p_order;
  select * into p from lc_printers where id = p_printer;
  if o.id is null or p.id is null then return null; end if;
  df := lc_pr_defaults(); c := lc_pr_counts(o.items);
  insert into lc_print_jobs (order_id, printer_id, pvc, nfc, rate_inr, auto)
  values (o.id, p.id, c[1], c[2], c[1] * coalesce(p.rate_pvc, (df->>'pvc')::int) + c[2] * coalesce(p.rate_nfc, (df->>'nfc')::int), p_auto)
  on conflict (order_id) do nothing returning id into jid;
  return jid;
end $$;
revoke all on function public.lc_pr_make_job(bigint, bigint, boolean) from public, anon, authenticated;

-- new paid / confirmed order -> job for the default printer (if auto is on); cancelled order -> job cancelled
create or replace function public.lc_pr_order_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs; pid bigint; jid bigint;
begin
  begin
    select * into j from lc_print_jobs where order_id = new.id;
    if j.id is not null then
      if lower(coalesce(new.status,'')) in ('cancel','cancelled','canceled','refunded','failed') and j.status in ('assigned','received','printed') then
        update lc_print_jobs set status = 'cancelled', updated_at = now() where id = j.id;
      end if;
      return null;
    end if;
    if not lc_pr_ready(new) then return null; end if;
    if not coalesce((select auto_assign from lc_print_cfg where id = 1), false) then return null; end if;
    select id into pid from lc_printers where active and is_default and user_id is not null order by id limit 1;
    if pid is null then select id into pid from lc_printers where active and is_default order by id limit 1; end if;
    if pid is null then return null; end if;
    jid := lc_pr_make_job(new.id, pid, true);
    if jid is not null then perform lc_pr_kick(jid); end if;
  exception when others then raise warning 'lc_pr_order_trg % failed: %', new.id, sqlerrm; end;   -- never block an order
  return null;
end $$;
drop trigger if exists lc_pr_order on public.studio_store_orders;
create trigger lc_pr_order after insert or update on public.studio_store_orders for each row execute function public.lc_pr_order_trg();

create or replace function public.lc_pr_stats(p_id bigint) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'jobs', (select count(*) from lc_print_jobs where printer_id = p_id and status <> 'cancelled'),
    'open', (select count(*) from lc_print_jobs where printer_id = p_id and status in ('assigned','received','printed')),
    'new', (select count(*) from lc_print_jobs where printer_id = p_id and status = 'assigned'),
    'pvc', (select coalesce(sum(pvc),0) from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered')),
    'nfc', (select coalesce(sum(nfc),0) from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered')),
    'earned', (select coalesce(sum(rate_inr),0) from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered')),
    'pending', (select coalesce(sum(rate_inr),0) from lc_print_jobs where printer_id = p_id and status in ('assigned','received')),
    'paid', (select coalesce(sum(amount_inr),0) from lc_printer_payouts where printer_id = p_id),
    'balance', (select coalesce(sum(rate_inr),0) from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered'))
               - (select coalesce(sum(amount_inr),0) from lc_printer_payouts where printer_id = p_id)) $$;
revoke all on function public.lc_pr_stats(bigint) from public, anon, authenticated;

-- job row as the printer may see it (no price, no payment, no buyer email)
create or replace function public.lc_pr_job_json(j public.lc_print_jobs) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', j.id, 'order', j.order_id, 'status', j.status, 'pvc', j.pvc, 'nfc', j.nfc, 'rate', j.rate_inr,
    'courier', j.courier, 'tracking', j.tracking_no, 'pdf', j.pdf_path is not null, 'mail', j.mail_state, 'mail_at', j.mail_at,
    'at', j.assigned_at, 'printed_at', j.printed_at, 'shipped_at', j.shipped_at, 'delivered_at', j.delivered_at,
    'name', o.cust_name, 'mobile', o.cust_mobile, 'addr', o.cust_addr, 'city', o.cust_city, 'state', o.cust_state, 'pin', o.cust_pin, 'note', o.cust_note,
    'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
  from studio_store_orders o where o.id = j.order_id $$;
revoke all on function public.lc_pr_job_json(public.lc_print_jobs) from public, anon, authenticated;

-- ---------- printer side ----------
create or replace function public.lc_pr_join(p_token text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); p lc_printers;
begin
  if me is null then return jsonb_build_object('state','login'); end if;
  select * into p from lc_printers where join_token = nullif(trim(coalesce(p_token,'')),'');
  if p.id is null then return jsonb_build_object('state','bad'); end if;
  if p.user_id = me then return jsonb_build_object('state','ok','name',p.name); end if;
  if p.join_expires < now() then return jsonb_build_object('state','expired'); end if;
  if exists (select 1 from lc_printers where user_id = me) then return jsonb_build_object('state','other'); end if;
  update lc_printers set user_id = me, join_token = null, join_expires = null where id = p.id;
  return jsonb_build_object('state','ok','name',p.name);
end $$;
grant execute on function public.lc_pr_join(text) to authenticated;

create or replace function public.lc_pr_me() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare p lc_printers; df jsonb;
begin
  select * into p from lc_printers where user_id = auth.uid();
  if p.id is null then return null; end if;
  df := lc_pr_defaults();
  return jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'city', p.city, 'active', p.active, 'email', p.email,
    'rate_pvc', coalesce(p.rate_pvc, (df->>'pvc')::int), 'rate_nfc', coalesce(p.rate_nfc, (df->>'nfc')::int), 'since', p.created_at,
    'stats', lc_pr_stats(p.id),
    'jobs', coalesce((select jsonb_agg(lc_pr_job_json(j) order by j.id desc) from (select * from lc_print_jobs where printer_id = p.id order by id desc limit 300) j), '[]'::jsonb),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc) from lc_printer_payouts where printer_id = p.id), '[]'::jsonb));
end $$;
grant execute on function public.lc_pr_me() to authenticated;

-- status change by the printer (or the admin). shipped / delivered also go to the buyer's order (courier + tracking).
create or replace function public.lc_pr_job_set(p_job bigint, p_status text, p_courier text, p_tracking text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs; adm boolean := studio_is_admin(); cu text := nullif(left(btrim(coalesce(p_courier,'')),60),''); tr text := nullif(left(btrim(coalesce(p_tracking,'')),80),'');
begin
  select * into j from lc_print_jobs where id = p_job;
  if j.id is null then return jsonb_build_object('ok',false,'error','nojob'); end if;
  if not adm and not exists (select 1 from lc_printers where id = j.printer_id and user_id = auth.uid() and active) then return jsonb_build_object('ok',false,'error','denied'); end if;
  if p_status not in ('assigned','received','printed','shipped','delivered','cancelled') then return jsonb_build_object('ok',false,'error','status'); end if;
  if not adm and (p_status in ('assigned','cancelled') or j.status = 'cancelled') then return jsonb_build_object('ok',false,'error','denied'); end if;
  update lc_print_jobs set status = p_status,
    courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no),
    received_at = case when p_status <> 'assigned' then coalesce(received_at, now()) else received_at end,
    printed_at = case when p_status in ('printed','shipped','delivered') then coalesce(printed_at, now()) else null end,
    shipped_at = case when p_status in ('shipped','delivered') then coalesce(shipped_at, now()) else null end,
    delivered_at = case when p_status = 'delivered' then coalesce(delivered_at, now()) else null end,
    updated_at = now()
   where id = j.id;
  if p_status in ('shipped','delivered') then
    update studio_store_orders set courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no),
      ship_status = p_status, shipped_at = coalesce(shipped_at, now()),
      delivered_at = case when p_status = 'delivered' then coalesce(delivered_at, now()) else delivered_at end,
      status = case when p_status = 'shipped' and status in ('new','ok') then 'sent' when p_status = 'delivered' and status <> 'cancel' then 'done' else status end
     where id = j.order_id;
  elsif p_status = 'printed' then
    update studio_store_orders set ship_status = 'packed' where id = j.order_id and coalesce(ship_status,'new') = 'new';
  end if;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_job_set(bigint, text, text, text) to authenticated;

-- ---------- admin side ----------
create or replace function public.lc_pr_admin_data() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare df jsonb;
begin
  if not studio_is_admin() then return null; end if;
  df := lc_pr_defaults();
  return jsonb_build_object(
    'cfg', (select jsonb_build_object('auto', auto_assign, 'from_email', from_email, 'from_name', from_name,
              'key', exists (select 1 from vault.secrets where name = 'lc_brevo_key'), 'key_at', key_set_at,
              'rate_pvc', (df->>'pvc')::int, 'rate_nfc', (df->>'nfc')::int) from lc_print_cfg where id = 1),
    'printers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'city', p.city, 'mobile', p.mobile, 'email', p.email,
        'note', p.note, 'rate_pvc', p.rate_pvc, 'rate_nfc', p.rate_nfc, 'active', p.active, 'is_default', p.is_default, 'linked', p.user_id is not null,
        'join_token', case when p.join_expires > now() then p.join_token end, 'join_expires', p.join_expires, 'at', p.created_at, 'stats', lc_pr_stats(p.id)) order by p.is_default desc, p.active desc, p.id) from lc_printers p), '[]'::jsonb),
    'jobs', coalesce((select jsonb_agg(lc_pr_job_json(j) || jsonb_build_object('printer', j.printer_id, 'auto', j.auto, 'mail_err', j.mail_err) order by j.id desc)
        from (select * from lc_print_jobs order by id desc limit 200) j), '[]'::jsonb),
    'open_orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'at', o.created_at, 'name', o.cust_name, 'city', o.cust_city, 'pvc', (lc_pr_counts(o.items))[1], 'nfc', (lc_pr_counts(o.items))[2],
        'ready', lc_pr_ready(o), 'paid', o.paid_at is not null, 'status', o.status, 'card', (select d.slug from studio_designs d where d.id = o.print_design_id)) order by o.id desc)
        from studio_store_orders o where studio_owner_is_admin(o.design_id) and not exists (select 1 from lc_print_jobs j where j.order_id = o.id)
          and lower(coalesce(o.status,'')) not in ('cancel','cancelled','canceled','refunded','failed') and coalesce(o.ship_status,'new') not in ('shipped','delivered')
          and (select c[1] + c[2] from (select lc_pr_counts(o.items) c) q) > 0), '[]'::jsonb),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'printer', printer_id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc) from (select * from lc_printer_payouts order by created_at desc limit 200) x), '[]'::jsonb));
end $$;
grant execute on function public.lc_pr_admin_data() to authenticated;

create or replace function public.lc_pr_admin_save(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare pid bigint := nullif(p->>'id','')::bigint; nm text := left(btrim(coalesce(p->>'name','')),80); em text := nullif(lower(btrim(coalesce(p->>'email',''))),'');
        mob text := nullif(right(regexp_replace(coalesce(p->>'mobile',''),'\D','','g'),10),''); dflt boolean := coalesce((p->>'is_default')::boolean,false);
        rp int := nullif(regexp_replace(coalesce(p->>'rate_pvc',''),'[^0-9]','','g'),'')::int; rn int := nullif(regexp_replace(coalesce(p->>'rate_nfc',''),'[^0-9]','','g'),'')::int;
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  if nm = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok',false,'error','email'); end if;
  if mob is not null and mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if pid is null then
    insert into lc_printers (name, shop, city, mobile, email, note, rate_pvc, rate_nfc, active, is_default, created_by)
    values (nm, nullif(left(btrim(coalesce(p->>'shop','')),80),''), nullif(left(btrim(coalesce(p->>'city','')),60),''), mob, em, nullif(left(btrim(coalesce(p->>'note','')),300),''),
            rp, rn, coalesce((p->>'active')::boolean,true), dflt, auth.uid()) returning id into pid;
  else
    update lc_printers set name = nm, shop = nullif(left(btrim(coalesce(p->>'shop','')),80),''), city = nullif(left(btrim(coalesce(p->>'city','')),60),''),
      mobile = mob, email = em, note = nullif(left(btrim(coalesce(p->>'note','')),300),''), rate_pvc = rp, rate_nfc = rn,
      active = coalesce((p->>'active')::boolean, active), is_default = dflt where id = pid;
    if not found then return jsonb_build_object('ok',false,'error','nofound'); end if;
  end if;
  if dflt then update lc_printers set is_default = false where id <> pid and is_default; end if;
  return jsonb_build_object('ok',true,'id',pid);
end $$;
grant execute on function public.lc_pr_admin_save(jsonb) to authenticated;

create or replace function public.lc_pr_admin_invite(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare t text := encode(extensions.gen_random_bytes(12), 'hex');
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  update lc_printers set join_token = t, join_expires = now() + interval '7 days' where id = p_id;
  if not found then return jsonb_build_object('ok',false,'error','nofound'); end if;
  return jsonb_build_object('ok',true,'token',t);
end $$;
grant execute on function public.lc_pr_admin_invite(bigint) to authenticated;

create or replace function public.lc_pr_admin_unlink(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  update lc_printers set user_id = null where id = p_id;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_admin_unlink(bigint) to authenticated;

-- give an order to a printer (new job, or move a job that is not printed yet). Mail goes when the page calls lc-print.
create or replace function public.lc_pr_admin_assign(p_order bigint, p_printer bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs; p lc_printers; df jsonb := lc_pr_defaults(); jid bigint;
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  select * into p from lc_printers where id = p_printer and active;
  if p.id is null then return jsonb_build_object('ok',false,'error','printer'); end if;
  if not exists (select 1 from studio_store_orders o where o.id = p_order and studio_owner_is_admin(o.design_id)) then return jsonb_build_object('ok',false,'error','order'); end if;
  select * into j from lc_print_jobs where order_id = p_order;
  if j.id is null then
    jid := lc_pr_make_job(p_order, p_printer, false);
  else
    if j.status in ('shipped','delivered') then return jsonb_build_object('ok',false,'error','shipped'); end if;
    update lc_print_jobs set printer_id = p.id, status = 'assigned', mail_state = 'wait', mail_err = null, mail_tries = 0, mail_at = null,
      rate_inr = j.pvc * coalesce(p.rate_pvc, (df->>'pvc')::int) + j.nfc * coalesce(p.rate_nfc, (df->>'nfc')::int),
      received_at = null, printed_at = null, assigned_at = now(), updated_at = now(), auto = false where id = j.id;
    jid := j.id;
  end if;
  return jsonb_build_object('ok',true,'job',jid);
end $$;
grant execute on function public.lc_pr_admin_assign(bigint, bigint) to authenticated;

create or replace function public.lc_pr_admin_payout(p_printer bigint, p_amount int, p_note text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  if coalesce(p_amount,0) <= 0 or p_amount > 1000000 then return jsonb_build_object('ok',false,'error','amount'); end if;
  insert into lc_printer_payouts (printer_id, amount_inr, note, created_by) values (p_printer, p_amount, nullif(left(btrim(coalesce(p_note,'')),200),''), auth.uid());
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_admin_payout(bigint, int, text) to authenticated;

create or replace function public.lc_pr_admin_payout_del(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  delete from lc_printer_payouts where id = p_id;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_admin_payout_del(bigint) to authenticated;

create or replace function public.lc_pr_admin_cfg(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare fe text := nullif(lower(btrim(coalesce(p->>'from_email',''))),'');
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  if fe is not null and fe !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok',false,'error','email'); end if;
  update lc_print_cfg set auto_assign = coalesce((p->>'auto')::boolean, auto_assign), from_email = coalesce(fe, from_email),
    from_name = coalesce(nullif(left(btrim(coalesce(p->>'from_name','')),60),''), from_name), updated_at = now() where id = 1;
  if p ? 'rate_pvc' then insert into studio_settings (k, v) values ('pr_rate_pvc', regexp_replace(coalesce(p->>'rate_pvc','0'),'[^0-9]','','g')) on conflict (k) do update set v = excluded.v; end if;
  if p ? 'rate_nfc' then insert into studio_settings (k, v) values ('pr_rate_nfc', regexp_replace(coalesce(p->>'rate_nfc','0'),'[^0-9]','','g')) on conflict (k) do update set v = excluded.v; end if;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_admin_cfg(jsonb) to authenticated;

-- Brevo API key for printer mails, kept in Supabase Vault (never shown again; empty = remove)
create or replace function public.lc_pr_admin_mailkey(p_key text) returns jsonb
language plpgsql security definer set search_path to 'public', 'vault' as $$
declare k text := btrim(coalesce(p_key,'')); sid uuid;
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  select id into sid from vault.secrets where name = 'lc_brevo_key';
  if k = '' then
    if sid is not null then delete from vault.secrets where id = sid; end if;
    update lc_print_cfg set key_set_at = null where id = 1;
    return jsonb_build_object('ok',true,'removed',true);
  end if;
  if k !~ '^xkeysib-[A-Za-z0-9-]{20,}$' then return jsonb_build_object('ok',false,'error','key'); end if;
  if sid is null then perform vault.create_secret(k, 'lc_brevo_key', 'LiveCard printer mails (Brevo API key)');
  else perform vault.update_secret(sid, k); end if;
  update lc_print_cfg set key_set_at = now() where id = 1;
  -- jobs that waited for the key get mailed now
  perform lc_pr_kick(id) from lc_print_jobs where mail_state in ('nokey','wait') and status in ('assigned','received') and assigned_at > now() - interval '14 days';
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_admin_mailkey(text) to authenticated;

-- edge function only: everything needed to build the PDF and the mail
create or replace function public.lc_pr_job_payload(p_job bigint) returns jsonb
language sql stable security definer set search_path to 'public', 'vault' as $$
  select jsonb_build_object('job', to_jsonb(j), 'printer', jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'email', p.email, 'user_id', p.user_id, 'active', p.active),
    'order', jsonb_build_object('id', o.id, 'items', o.items, 'name', o.cust_name, 'mobile', o.cust_mobile, 'addr', o.cust_addr, 'city', o.cust_city, 'state', o.cust_state, 'pin', o.cust_pin, 'note', o.cust_note),
    'card', (select jsonb_build_object('title', d.title, 'slug', d.slug, 'status', d.status) from studio_designs d where d.id = o.print_design_id),
    'cfg', (select jsonb_build_object('from_email', c.from_email, 'from_name', c.from_name, 'fn_key', c.fn_key) from lc_print_cfg c where c.id = 1),
    'key', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_brevo_key' limit 1))
  from lc_print_jobs j join lc_printers p on p.id = j.printer_id join studio_store_orders o on o.id = j.order_id where j.id = p_job $$;
revoke all on function public.lc_pr_job_payload(bigint) from public, anon, authenticated;
grant execute on function public.lc_pr_job_payload(bigint) to service_role;

-- retry mails that did not go (every 10 minutes, at most 3 tries per job)
create or replace function public.lc_pr_retry() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform lc_pr_kick(id) from (select id from lc_print_jobs
    where status in ('assigned','received') and mail_tries < 3 and assigned_at > now() - interval '3 days'
      and (mail_state = 'failed' or (mail_state = 'wait' and updated_at < now() - interval '3 minutes'))
    order by id limit 5) q;
end $$;
revoke all on function public.lc_pr_retry() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'lc-print-retry';
select cron.schedule('lc-print-retry', '*/10 * * * *', 'select public.lc_pr_retry()');

-- edge function only: Brevo key for the admin's test mail
create or replace function public.lc_pr_test_key() returns text
language sql stable security definer set search_path to 'public', 'vault' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'lc_brevo_key' limit 1 $$;
revoke all on function public.lc_pr_test_key() from public, anon, authenticated;
grant execute on function public.lc_pr_test_key() to service_role;
