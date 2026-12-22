-- Dec 22 2026 (John: "system foolproof"): admin warning when a paid PVC/NFC order has not reached a printer.
-- Read-only, admin only. Sends nothing. Applied live via MCP on 22 Dec 2026.
create or replace function public.lc_admin_print_alerts()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare res jsonb; np int; nkey boolean; nprn int;
begin
  if not coalesce(studio_is_admin(), false) then return null; end if;
  select count(*) into nprn from lc_printers where active;
  select exists(select 1 from vault.secrets where name = 'lc_brevo_key') into nkey;
  select coalesce(jsonb_agg(x order by x->>'at'), '[]'::jsonb) into res from (
    select jsonb_build_object(
      'order', o.id, 'at', o.paid_at, 'total', o.total, 'name', o.cust_name,
      'hours', round(extract(epoch from now() - o.paid_at) / 3600),
      'why', case
        when j.id is null then 'nojob'
        when j.printer_id is null then 'noprinter'
        when j.mail_state = 'sent' or j.dl_count > 0 or j.received_at is not null then 'waiting'
        else 'nomail' end,
      'mail', j.mail_state) x
    from studio_store_orders o
    left join lc_print_jobs j on j.order_id = o.id
    where o.paid_at is not null
      and coalesce(o.status, '') not in ('cancel', 'cancelled')
      and coalesce(o.ship_status, 'new') not in ('shipped', 'delivered')
      and o.items::text ~ '(4ac20708-dd49-4076-83b0-04ab352e8f0f|e06a7acf-7e8d-431b-a132-386d147711f0)'
      and (j.id is null or j.printer_id is null
           or (coalesce(j.status, '') not in ('printed', 'shipped', 'delivered', 'cancelled')
               and j.received_at is null and coalesce(j.dl_count, 0) = 0
               and (j.mail_state is distinct from 'sent' or j.assigned_at < now() - interval '24 hours')))
  ) s;
  np := jsonb_array_length(res);
  return jsonb_build_object('n', np, 'orders', res, 'printers', nprn, 'mailkey', nkey);
end $$;
revoke all on function public.lc_admin_print_alerts() from public, anon;
grant execute on function public.lc_admin_print_alerts() to authenticated;
