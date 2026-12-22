-- John 22 Dec 2026: "Mere se jo details chahiye uska alag ek page bana ke le lo" -> one admin page (livecard.in/studio/setup/) that lists
-- everything the system still needs from him, with status. The Brevo key is never returned, only whether it is set.
create or replace function public.lc_admin_setup() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'vault' as $$
declare c lc_print_cfg; df jsonb;
begin
  if not studio_is_admin() then return null; end if;
  select * into c from lc_print_cfg where id = 1;
  df := lc_pr_defaults();
  return jsonb_build_object(
    'key', exists (select 1 from vault.secrets where name = 'lc_brevo_key'), 'key_at', c.key_set_at,
    'from_email', c.from_email, 'from_name', c.from_name, 'auto', c.auto_assign,
    'ret', jsonb_build_object('name', c.ret_name, 'addr', c.ret_addr, 'phone', c.ret_phone, 'email', c.ret_email, 'web', c.ret_web),
    'rate_pvc', (df->>'pvc')::int, 'rate_nfc', (df->>'nfc')::int,
    'printer', (select jsonb_build_object('id', p.id, 'name', coalesce(nullif(p.shop,''), p.name), 'email', p.email, 'city', p.city,
                  'dash', 'https://livecard.in/studio/printer/?p=' || p.dash_token)
                from lc_printers p where p.id = lc_pr_pick()),
    'printers', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(nullif(p.shop,''), p.name), 'email', p.email, 'city', p.city,
                  'active', p.active, 'is_default', p.is_default, 'is_test', p.is_test) order by p.id) from lc_printers p), '[]'::jsonb),
    'queue', (select count(*) from studio_store_orders o where o.paid_at is not null and o.created_at > now() - interval '45 days' and lc_pr_auto_ok(o)),
    'mail_wait', (select count(*) from lc_print_jobs where status in ('assigned','received') and mail_state in ('nokey','wait','failed','noemail')),
    'last_paid', (select max(paid_at) from studio_store_orders o where o.paid_at is not null and coalesce(o.total,0) > 0 and studio_owner_is_admin(o.design_id)),
    'paid_n', (select count(*) from studio_store_orders o where o.paid_at is not null and coalesce(o.total,0) > 0 and studio_owner_is_admin(o.design_id)));
end $$;
grant execute on function public.lc_admin_setup() to authenticated;

-- make one printer the default (admin picks; John: "Default print vendor hum select karenge")
create or replace function public.lc_pr_admin_default(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  if not exists (select 1 from lc_printers where id = p_id and active) then return jsonb_build_object('ok',false,'error','nop'); end if;
  update lc_printers set is_default = false where id <> p_id and is_default;
  update lc_printers set is_default = true where id = p_id;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_admin_default(bigint) to authenticated;
