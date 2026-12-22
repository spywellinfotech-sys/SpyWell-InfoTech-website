-- printers page: "test printer" switch (test printers never get real orders) and each printer's private dashboard link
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
    insert into lc_printers (name, shop, city, mobile, email, note, rate_pvc, rate_nfc, active, is_default, is_test, created_by)
    values (nm, nullif(left(btrim(coalesce(p->>'shop','')),80),''), nullif(left(btrim(coalesce(p->>'city','')),60),''), mob, em, nullif(left(btrim(coalesce(p->>'note','')),300),''),
            rp, rn, coalesce((p->>'active')::boolean,true), dflt, coalesce((p->>'is_test')::boolean,false), auth.uid()) returning id into pid;
  else
    update lc_printers set name = nm, shop = nullif(left(btrim(coalesce(p->>'shop','')),80),''), city = nullif(left(btrim(coalesce(p->>'city','')),60),''),
      mobile = mob, email = em, note = nullif(left(btrim(coalesce(p->>'note','')),300),''), rate_pvc = rp, rate_nfc = rn,
      active = coalesce((p->>'active')::boolean, active), is_test = coalesce((p->>'is_test')::boolean, is_test), is_default = dflt where id = pid;
    if not found then return jsonb_build_object('ok',false,'error','nofound'); end if;
  end if;
  if dflt then update lc_printers set is_default = false where id <> pid and is_default; end if;
  return jsonb_build_object('ok',true,'id',pid);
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
              'rate_pvc', (df->>'pvc')::int, 'rate_nfc', (df->>'nfc')::int, 'pick', lc_pr_pick()) from lc_print_cfg where id = 1),
    'printers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'city', p.city, 'mobile', p.mobile, 'email', p.email,
        'note', p.note, 'rate_pvc', p.rate_pvc, 'rate_nfc', p.rate_nfc, 'active', p.active, 'is_default', p.is_default, 'is_test', p.is_test, 'linked', p.user_id is not null,
        'dash', 'https://livecard.in/studio/printer/?p=' || p.dash_token,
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
