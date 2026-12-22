-- John 22 Dec 2026: address sticker bigger + "If undelivered, please return to" SpyWell InfoTech's address, contact no., email, website
-- (taken from www.spywell.in: src/data/site.js). Editable on the printers page (settings).
alter table public.lc_print_cfg add column if not exists ret_name text default 'SpyWell InfoTech';
alter table public.lc_print_cfg add column if not exists ret_addr text default 'Chakrota Road, Gaon Gandevad, Meerpur Gandevar, Jatonwala, Saharanpur, Uttar Pradesh 247121, India';
alter table public.lc_print_cfg add column if not exists ret_phone text default '+919837900303';
alter table public.lc_print_cfg add column if not exists ret_email text default 'info@spywell.in';
alter table public.lc_print_cfg add column if not exists ret_web text default 'www.spywell.in';

create or replace function public.lc_pr_admin_cfg(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare fe text := nullif(lower(btrim(coalesce(p->>'from_email',''))),'');
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  if fe is not null and fe !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok',false,'error','email'); end if;
  update lc_print_cfg set auto_assign = coalesce((p->>'auto')::boolean, auto_assign), from_email = coalesce(fe, from_email),
    from_name = coalesce(nullif(left(btrim(coalesce(p->>'from_name','')),60),''), from_name),
    nfc_write = coalesce((p->>'nfc_write')::boolean, nfc_write),
    ret_name = case when p ? 'ret_name' then left(btrim(p->>'ret_name'),80) else ret_name end,
    ret_addr = case when p ? 'ret_addr' then left(btrim(p->>'ret_addr'),240) else ret_addr end,
    ret_phone = case when p ? 'ret_phone' then left(btrim(p->>'ret_phone'),30) else ret_phone end,
    ret_email = case when p ? 'ret_email' then left(btrim(p->>'ret_email'),80) else ret_email end,
    ret_web = case when p ? 'ret_web' then left(btrim(p->>'ret_web'),80) else ret_web end,
    updated_at = now() where id = 1;
  if p ? 'rate_pvc' then insert into studio_settings (k, v) values ('pr_rate_pvc', regexp_replace(coalesce(p->>'rate_pvc','0'),'[^0-9]','','g')) on conflict (k) do update set v = excluded.v; end if;
  if p ? 'rate_nfc' then insert into studio_settings (k, v) values ('pr_rate_nfc', regexp_replace(coalesce(p->>'rate_nfc','0'),'[^0-9]','','g')) on conflict (k) do update set v = excluded.v; end if;
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.lc_pr_admin_data() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare df jsonb;
begin
  if not studio_is_admin() then return null; end if;
  df := lc_pr_defaults();
  return jsonb_build_object(
    'cfg', (select jsonb_build_object('auto', auto_assign, 'from_email', from_email, 'from_name', from_name, 'nfc_write', nfc_write,
              'ret_name', ret_name, 'ret_addr', ret_addr, 'ret_phone', ret_phone, 'ret_email', ret_email, 'ret_web', ret_web,
              'key', exists (select 1 from vault.secrets where name = 'lc_brevo_key'), 'key_at', key_set_at,
              'rate_pvc', (df->>'pvc')::int, 'rate_nfc', (df->>'nfc')::int) from lc_print_cfg where id = 1),
    'printers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'city', p.city, 'mobile', p.mobile, 'email', p.email,
        'note', p.note, 'rate_pvc', p.rate_pvc, 'rate_nfc', p.rate_nfc, 'active', p.active, 'is_default', p.is_default, 'linked', p.user_id is not null,
        'join_token', case when p.join_expires > now() then p.join_token end, 'join_expires', p.join_expires, 'at', p.created_at, 'stats', lc_pr_stats(p.id)) order by p.is_default desc, p.active desc, p.id) from lc_printers p), '[]'::jsonb),
    'jobs', coalesce((select jsonb_agg(lc_pr_job_json(j) || jsonb_build_object('printer', j.printer_id, 'auto', j.auto, 'mail_err', j.mail_err,
          'nfc_write', (select o.nfc_write from studio_store_orders o where o.id = j.order_id)) order by j.id desc)
        from (select * from lc_print_jobs order by id desc limit 200) j), '[]'::jsonb),
    'open_orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'at', o.created_at, 'name', o.cust_name, 'city', o.cust_city, 'pvc', (lc_pr_counts(o.items))[1], 'nfc', (lc_pr_counts(o.items))[2],
        'ready', lc_pr_ready(o), 'paid', o.paid_at is not null, 'status', o.status, 'nfc_write', o.nfc_write, 'card', (select d.slug from studio_designs d where d.id = o.print_design_id)) order by o.id desc)
        from studio_store_orders o where studio_owner_is_admin(o.design_id) and not exists (select 1 from lc_print_jobs j where j.order_id = o.id)
          and lower(coalesce(o.status,'')) not in ('cancel','cancelled','canceled','refunded','failed') and coalesce(o.ship_status,'new') not in ('shipped','delivered')
          and (select c[1] + c[2] from (select lc_pr_counts(o.items) c) q) > 0), '[]'::jsonb),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'printer', printer_id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc) from (select * from lc_printer_payouts order by created_at desc limit 200) x), '[]'::jsonb));
end $$;
