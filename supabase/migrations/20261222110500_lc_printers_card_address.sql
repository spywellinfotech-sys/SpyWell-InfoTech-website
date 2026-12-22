-- John 22 Dec 2026: "User address to be print Same as on Card".
-- Delivery address for printers = the customer's own Address Card (studio_profiles.card_json.home, else .office),
-- in the same order as the card shows it (company, name, mobile, address (landmark), city, state, PIN).
-- Customer = the order's buyer, else the printed card's owner when that owner is not an admin.
-- No Address Card -> the address typed in the order (addr_src = 'order', shown on the admin page).
create or replace function public.lc_pr_ship(p_order bigint) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare o studio_store_orders; uid uuid; pr studio_profiles; c jsonb; src text;
begin
  select * into o from studio_store_orders where id = p_order;
  if o.id is null then return null; end if;
  uid := o.buyer_id;
  if uid is null then
    select d.user_id into uid from studio_designs d where d.id = o.print_design_id
      and not exists (select 1 from studio_roles r where r.user_id = d.user_id and r.role = 'admin');
  end if;
  if uid is not null then select * into pr from studio_profiles where id = uid; end if;
  if coalesce(btrim(pr.card_json->'home'->>'addr'), '') <> '' then c := pr.card_json->'home'; src := 'home';
  elsif coalesce(btrim(pr.card_json->'office'->>'addr'), '') <> '' then c := pr.card_json->'office'; src := 'office';
  end if;
  if c is null then
    return jsonb_build_object('src', 'order', 'name', o.cust_name, 'mobile', o.cust_mobile, 'addr', o.cust_addr,
      'city', o.cust_city, 'state', o.cust_state, 'pin', o.cust_pin);
  end if;
  return jsonb_build_object('src', src,
    'name', coalesce(nullif(btrim(c->>'name'), ''), nullif(btrim(pr.full_name), ''), o.cust_name),
    'mobile', coalesce(nullif(regexp_replace(coalesce(c->>'mob', ''), '\D', '', 'g'), ''), o.cust_mobile),
    'addr', concat_ws(', ', nullif(btrim(c->>'co'), ''), nullif(btrim(c->>'addr'), ''), '(' || nullif(btrim(c->>'land'), '') || ')'),
    'city', nullif(btrim(c->>'city'), ''), 'state', nullif(btrim(c->>'state'), ''), 'pin', nullif(btrim(c->>'pin'), ''));
end $$;
revoke all on function public.lc_pr_ship(bigint) from public, anon, authenticated;

create or replace function public.lc_pr_job_json(j public.lc_print_jobs) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', j.id, 'order', j.order_id, 'lcid', lc_pr_lcid(j.order_id), 'status', j.status, 'pvc', j.pvc, 'nfc', j.nfc, 'rate', j.rate_inr,
    'courier', j.courier, 'tracking', j.tracking_no, 'dl', j.dl_token, 'dl_count', j.dl_count, 'dl_at', j.dl_at, 'mail', j.mail_state, 'mail_at', j.mail_at,
    'nfc_at', j.nfc_at, 'nfc_uid', j.nfc_uid, 'nfc_locked', j.nfc_locked,
    'at', j.assigned_at, 'printed_at', j.printed_at, 'shipped_at', j.shipped_at, 'delivered_at', j.delivered_at,
    'name', s->>'name', 'mobile', s->>'mobile', 'addr', s->>'addr', 'city', s->>'city', 'state', s->>'state', 'pin', s->>'pin', 'addr_src', s->>'src', 'note', o.cust_note,
    'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
  from studio_store_orders o, lc_pr_ship(o.id) s where o.id = j.order_id $$;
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
      'order', lc_pr_ship(o.id) || jsonb_build_object('id', o.id),
      'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
    from studio_store_orders o where o.id = j.order_id);
end $$;
revoke all on function public.lc_pr_dl(text) from public, anon, authenticated;
grant execute on function public.lc_pr_dl(text) to service_role;

create or replace function public.lc_pr_job_payload(p_job bigint) returns jsonb
language sql stable security definer set search_path to 'public', 'vault' as $$
  select jsonb_build_object('job', to_jsonb(j), 'lcid', lc_pr_lcid(j.order_id), 'printer', jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'email', p.email, 'user_id', p.user_id, 'active', p.active),
    'order', lc_pr_ship(o.id) || jsonb_build_object('id', o.id, 'items', o.items, 'note', o.cust_note),
    'card', (select jsonb_build_object('title', d.title, 'slug', d.slug, 'status', d.status) from studio_designs d where d.id = o.print_design_id),
    'cfg', (select jsonb_build_object('from_email', c.from_email, 'from_name', c.from_name, 'fn_key', c.fn_key) from lc_print_cfg c where c.id = 1),
    'key', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_brevo_key' limit 1))
  from lc_print_jobs j join lc_printers p on p.id = j.printer_id join studio_store_orders o on o.id = j.order_id where j.id = p_job $$;
revoke all on function public.lc_pr_job_payload(bigint) from public, anon, authenticated;
grant execute on function public.lc_pr_job_payload(bigint) to service_role;
