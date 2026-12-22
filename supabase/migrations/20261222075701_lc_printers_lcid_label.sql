-- John: "Pdf File Name User ID ke name se" ("LC9999999 wali") and "Usi ke sath Address ka sticker hi print hona chahiye".
-- LiveCard user ID = 'LC' + 7-digit studio_profiles.user_no of the buyer (else the card owner).
create or replace function public.lc_pr_lcid(p_order bigint) returns text
language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select 'LC' || lpad(regexp_replace(p.user_no::text, '\D', '', 'g'), 7, '0') from studio_store_orders o join studio_profiles p on p.id = o.buyer_id where o.id = p_order and p.user_no is not null),
    (select 'LC' || lpad(regexp_replace(p.user_no::text, '\D', '', 'g'), 7, '0') from studio_store_orders o join studio_designs d on d.id = o.print_design_id join studio_profiles p on p.id = d.user_id where o.id = p_order and p.user_no is not null),
    'ORDER' || p_order) $$;
revoke all on function public.lc_pr_lcid(bigint) from public, anon, authenticated;

create or replace function public.lc_pr_job_json(j public.lc_print_jobs) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', j.id, 'order', j.order_id, 'lcid', lc_pr_lcid(j.order_id), 'status', j.status, 'pvc', j.pvc, 'nfc', j.nfc, 'rate', j.rate_inr,
    'courier', j.courier, 'tracking', j.tracking_no, 'dl', j.dl_token, 'dl_count', j.dl_count, 'dl_at', j.dl_at, 'mail', j.mail_state, 'mail_at', j.mail_at,
    'nfc_at', j.nfc_at, 'nfc_uid', j.nfc_uid, 'nfc_locked', j.nfc_locked,
    'at', j.assigned_at, 'printed_at', j.printed_at, 'shipped_at', j.shipped_at, 'delivered_at', j.delivered_at,
    'name', o.cust_name, 'mobile', o.cust_mobile, 'addr', o.cust_addr, 'city', o.cust_city, 'state', o.cust_state, 'pin', o.cust_pin, 'note', o.cust_note,
    'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
  from studio_store_orders o where o.id = j.order_id $$;
revoke all on function public.lc_pr_job_json(public.lc_print_jobs) from public, anon, authenticated;

create or replace function public.lc_pr_dl(p_token text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs;
begin
  select * into j from lc_print_jobs where dl_token = p_token and length(coalesce(p_token,'')) >= 32;
  if j.id is null or j.status = 'cancelled' or j.assigned_at < now() - interval '60 days' then return null; end if;
  update lc_print_jobs set dl_count = dl_count + 1, dl_at = now(),
    status = case when status = 'assigned' then 'received' else status end,
    received_at = coalesce(received_at, now()), updated_at = now() where id = j.id;
  return (select jsonb_build_object('job', jsonb_build_object('id', j.id, 'pvc', j.pvc, 'nfc', j.nfc), 'lcid', lc_pr_lcid(o.id),
      'order', jsonb_build_object('id', o.id, 'name', o.cust_name, 'mobile', o.cust_mobile, 'addr', o.cust_addr, 'city', o.cust_city, 'state', o.cust_state, 'pin', o.cust_pin),
      'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
    from studio_store_orders o where o.id = j.order_id);
end $$;
revoke all on function public.lc_pr_dl(text) from public, anon, authenticated;
grant execute on function public.lc_pr_dl(text) to service_role;

create or replace function public.lc_pr_job_payload(p_job bigint) returns jsonb
language sql stable security definer set search_path to 'public', 'vault' as $$
  select jsonb_build_object('job', to_jsonb(j), 'lcid', lc_pr_lcid(j.order_id), 'printer', jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'email', p.email, 'user_id', p.user_id, 'active', p.active),
    'order', jsonb_build_object('id', o.id, 'items', o.items, 'name', o.cust_name, 'mobile', o.cust_mobile, 'addr', o.cust_addr, 'city', o.cust_city, 'state', o.cust_state, 'pin', o.cust_pin, 'note', o.cust_note),
    'card', (select jsonb_build_object('title', d.title, 'slug', d.slug, 'status', d.status) from studio_designs d where d.id = o.print_design_id),
    'cfg', (select jsonb_build_object('from_email', c.from_email, 'from_name', c.from_name, 'fn_key', c.fn_key) from lc_print_cfg c where c.id = 1),
    'key', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_brevo_key' limit 1))
  from lc_print_jobs j join lc_printers p on p.id = j.printer_id join studio_store_orders o on o.id = j.order_id where j.id = p_job $$;
revoke all on function public.lc_pr_job_payload(bigint) from public, anon, authenticated;
grant execute on function public.lc_pr_job_payload(bigint) to service_role;
