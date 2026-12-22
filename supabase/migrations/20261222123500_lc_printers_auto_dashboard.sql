-- LiveCard printers: orders run by themselves (John 22 Dec 2026: "Aisa system chahiye jisme sab automatically hota rahe mere bina approval ke",
-- "Jo order aaye sab automatically process ho jaye", "Printer SHIPPING DETAILS add kar de or user track kar sake",
-- "Printer ko mail me printer Dashboard ka link mile vo vahi se sab manage kar sake").

-- 1) test printers never get real orders by themselves
alter table public.lc_printers add column if not exists is_test boolean not null default false;
update public.lc_printers set is_test = true where id = 3 and email = 'turbancorpn@gmail.com';
-- private dashboard link per printer (no login needed)
alter table public.lc_printers add column if not exists dash_token text unique default encode(extensions.gen_random_bytes(18), 'hex');
update public.lc_printers set dash_token = encode(extensions.gen_random_bytes(18), 'hex') where dash_token is null;

-- 2) which printer gets a new order: the default real printer, else any active real printer with the fewest open jobs
create or replace function public.lc_pr_pick() returns bigint
language sql stable security definer set search_path to 'public' as $$
  select p.id from lc_printers p
   where p.active and not p.is_test and coalesce(btrim(p.email),'') <> ''
   order by p.is_default desc, (select count(*) from lc_print_jobs j where j.printer_id = p.id and j.status in ('assigned','received','printed')), p.id
   limit 1 $$;
revoke all on function public.lc_pr_pick() from public, anon, authenticated;

-- an order that should go to a printer now (paid, LiveCard's own store, has PVC/NFC, not handled yet)
create or replace function public.lc_pr_auto_ok(o public.studio_store_orders) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select lc_pr_ready(o) and o.paid_at is not null
     and coalesce(o.ship_status,'new') in ('new','printing','packed')
     and lower(coalesce(o.status,'')) not in ('sent','done')
     and not exists (select 1 from lc_print_jobs j where j.order_id = o.id) $$;
revoke all on function public.lc_pr_auto_ok(public.studio_store_orders) from public, anon, authenticated;

-- 3) payment received -> order confirmed by itself
create or replace function public.lc_pr_paid_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.paid_at is not null and lower(coalesce(new.status,'new')) = 'new' and studio_owner_is_admin(new.design_id) then new.status := 'ok'; end if;
  return new;
exception when others then return new; end $$;
create or replace trigger lc_pr_paid before insert or update of paid_at, status on public.studio_store_orders
  for each row execute function public.lc_pr_paid_trg();

-- 4) order trigger: assign to the picked printer (never a test printer) and mail it
create or replace function public.lc_pr_order_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs; pid bigint; jid bigint;
begin
  begin
    select * into j from lc_print_jobs where order_id = new.id;
    if j.id is not null then
      if lower(coalesce(new.status,'')) in ('cancel','cancelled','canceled','refunded','failed') and j.status in ('assigned','received','printed') then
        update lc_print_jobs set status = 'cancelled', updated_at = now() where id = j.id;
      elsif lower(coalesce(new.ship_status,'')) = 'delivered' and j.status not in ('delivered','cancelled') then
        update lc_print_jobs set status = 'delivered', delivered_at = coalesce(new.delivered_at, now()),
          shipped_at = coalesce(shipped_at, new.shipped_at, now()), printed_at = coalesce(printed_at, now()), updated_at = now() where id = j.id;
      end if;
      return null;
    end if;
    if not lc_pr_auto_ok(new) then return null; end if;
    if not coalesce((select auto_assign from lc_print_cfg where id = 1), true) then return null; end if;
    pid := lc_pr_pick();
    if pid is null then return null; end if; -- waits in the queue; lc_pr_sweep picks it up once a printer exists
    jid := lc_pr_make_job(new.id, pid, true);
    if jid is not null then perform lc_pr_kick(jid); end if;
  exception when others then raise warning 'lc_pr_order_trg % failed: %', new.id, sqlerrm; end;
  return null;
end $$;

-- 5) sweep every 5 minutes: waiting orders -> printer, and mails that waited for the Brevo key or failed -> send again
create or replace function public.lc_pr_sweep() returns jsonb
language plpgsql security definer set search_path to 'public', 'vault' as $$
declare o studio_store_orders; pid bigint; jid bigint; n_new int := 0; n_mail int := 0; has_key boolean;
begin
  if coalesce((select auto_assign from lc_print_cfg where id = 1), true) then
    for o in select * from studio_store_orders where paid_at is not null and created_at > now() - interval '45 days' order by id loop
      if lc_pr_auto_ok(o) then
        pid := lc_pr_pick(); exit when pid is null;
        jid := lc_pr_make_job(o.id, pid, true);
        if jid is not null then perform lc_pr_kick(jid); n_new := n_new + 1; end if;
      end if;
    end loop;
  end if;
  has_key := exists (select 1 from vault.decrypted_secrets where name = 'lc_brevo_key');
  perform lc_pr_kick(q.id) from (select j.id from lc_print_jobs j join lc_printers p on p.id = j.printer_id
     where j.status in ('assigned','received') and j.assigned_at > now() - interval '30 days' and p.active
       and ((j.mail_state = 'failed' and j.mail_tries < 6 and j.updated_at < now() - interval '20 minutes')
         or (j.mail_state = 'wait' and j.updated_at < now() - interval '3 minutes' and j.mail_tries < 6)
         or (j.mail_state = 'nokey' and has_key)
         or (j.mail_state = 'noemail' and coalesce(btrim(p.email),'') <> ''))
     order by j.id limit 10) q;
  get diagnostics n_mail = row_count;
  return jsonb_build_object('assigned', n_new, 'mails', n_mail);
end $$;
revoke all on function public.lc_pr_sweep() from public, anon, authenticated;
-- old 10-minute retry is replaced by the sweep
create or replace function public.lc_pr_retry() returns void language sql security definer set search_path to 'public' as $$ select public.lc_pr_sweep(); $$;
select cron.schedule('lc-print-retry', '*/5 * * * *', 'select public.lc_pr_retry()');

-- a printer added / switched on / made default -> waiting orders go out right away
create or replace function public.lc_pr_printer_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.active and not new.is_test then perform lc_pr_sweep(); end if;
  return null;
exception when others then return null; end $$;
create or replace trigger lc_pr_printer after insert or update of active, is_default, is_test, email on public.lc_printers
  for each row execute function public.lc_pr_printer_trg();

-- 6) buyer sees each step: printing / packed / shipped (with courier + tracking) / delivered, and gets a notification
create or replace function public.lc_pr_job_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare o studio_store_orders; t text; b text;
begin
  if new.status is not distinct from old.status then return null; end if;
  select * into o from studio_store_orders where id = new.order_id;
  if o.id is null then return null; end if;
  if new.status = 'received' then
    update studio_store_orders set ship_status = 'printing' where id = o.id and coalesce(ship_status,'new') = 'new';
  elsif new.status = 'printed' then
    update studio_store_orders set ship_status = 'packed' where id = o.id and coalesce(ship_status,'new') in ('new','printing');
  end if;
  if o.buyer_id is not null and new.status in ('received','printed','shipped','delivered') then
    t := case new.status when 'received' then '🖨 आपका कार्ड प्रिंट हो रहा है' when 'printed' then '📦 आपका कार्ड छपकर पैक हो गया'
         when 'shipped' then '🚚 आपका कार्ड भेज दिया गया' else '✅ आपका कार्ड पहुँच गया' end;
    b := 'ऑर्डर #' || o.id || case when new.status = 'shipped' and coalesce(new.tracking_no,'') <> ''
         then ' · ' || coalesce(nullif(new.courier,''),'कूरियर') || ' · ट्रैकिंग ' || new.tracking_no else '' end;
    begin perform lc_notify(o.buyer_id, 'order', t, b, '/store/#orders', o.design_id); exception when others then null; end;
  end if;
  return null;
exception when others then raise warning 'lc_pr_job_trg % failed: %', new.id, sqlerrm; return null; end $$;
create or replace trigger lc_pr_job_status after update of status on public.lc_print_jobs
  for each row execute function public.lc_pr_job_trg();

-- 7) printer dashboard by private link (mail button): all of this printer's orders, files, status, shipping, money
create or replace function public.lc_pr_dash_p(p_token text) returns public.lc_printers
language sql stable security definer set search_path to 'public' as $$
  select * from lc_printers where dash_token = p_token and length(coalesce(p_token,'')) >= 32 and active $$;
revoke all on function public.lc_pr_dash_p(text) from public, anon, authenticated;

create or replace function public.lc_pr_dash(p_token text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare p lc_printers := lc_pr_dash_p(p_token); df jsonb;
begin
  if p.id is null then return null; end if;
  df := lc_pr_defaults();
  return jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'city', p.city, 'active', p.active, 'email', p.email,
    'rate_pvc', coalesce(p.rate_pvc, (df->>'pvc')::int), 'rate_nfc', coalesce(p.rate_nfc, (df->>'nfc')::int), 'since', p.created_at,
    'stats', lc_pr_stats(p.id),
    'jobs', coalesce((select jsonb_agg(lc_pr_job_json(j) order by j.id desc) from (select * from lc_print_jobs where printer_id = p.id order by id desc limit 300) j), '[]'::jsonb),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc) from lc_printer_payouts where printer_id = p.id), '[]'::jsonb));
end $$;
grant execute on function public.lc_pr_dash(text) to anon, authenticated;

create or replace function public.lc_pr_dash_set(p_token text, p_job bigint, p_status text, p_courier text, p_tracking text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare p lc_printers := lc_pr_dash_p(p_token); j lc_print_jobs;
  cu text := nullif(left(btrim(coalesce(p_courier,'')),60),''); tr text := nullif(left(btrim(coalesce(p_tracking,'')),80),'');
begin
  if p.id is null then return jsonb_build_object('ok',false,'error','denied'); end if;
  select * into j from lc_print_jobs where id = p_job and printer_id = p.id;
  if j.id is null or j.status = 'cancelled' then return jsonb_build_object('ok',false,'error','denied'); end if;
  if p_status not in ('received','printed','shipped','delivered') then return jsonb_build_object('ok',false,'error','status'); end if;
  update lc_print_jobs set status = p_status, courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no),
    received_at = coalesce(received_at, now()),
    printed_at = case when p_status in ('printed','shipped','delivered') then coalesce(printed_at, now()) else null end,
    shipped_at = case when p_status in ('shipped','delivered') then coalesce(shipped_at, now()) else null end,
    delivered_at = case when p_status = 'delivered' then coalesce(delivered_at, now()) else null end,
    updated_at = now() where id = j.id;
  if p_status in ('shipped','delivered') then
    update studio_store_orders set courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no),
      ship_status = p_status, shipped_at = coalesce(shipped_at, now()),
      delivered_at = case when p_status = 'delivered' then coalesce(delivered_at, now()) else delivered_at end,
      status = case when p_status = 'shipped' and status in ('new','ok') then 'sent' when p_status = 'delivered' and status <> 'cancel' then 'done' else status end
     where id = j.order_id;
  end if;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_dash_set(text, bigint, text, text, text) to anon, authenticated;

-- NFC write from the dashboard uses the job's own token (lc_pr_nfc_link / lc_pr_nfc_done), which lc_pr_job_json already carries.

-- mail payload carries the printer's dashboard token
create or replace function public.lc_pr_job_payload(p_job bigint) returns jsonb
language sql stable security definer set search_path to 'public', 'vault' as $$
  select jsonb_build_object('job', to_jsonb(j), 'lcid', lc_pr_lcid(j.order_id), 'printer', jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'email', p.email, 'user_id', p.user_id, 'active', p.active, 'dash', p.dash_token),
    'order', lc_pr_ship(o.id) || jsonb_build_object('id', o.id, 'items', o.items, 'note', o.cust_note),
    'card', (select jsonb_build_object('title', d.title, 'slug', d.slug, 'status', d.status) from studio_designs d where d.id = o.print_design_id),
    'cfg', (select jsonb_build_object('from_email', c.from_email, 'from_name', c.from_name, 'fn_key', c.fn_key) from lc_print_cfg c where c.id = 1),
    'key', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_brevo_key' limit 1))
  from lc_print_jobs j join lc_printers p on p.id = j.printer_id join studio_store_orders o on o.id = j.order_id where j.id = p_job $$;
revoke all on function public.lc_pr_job_payload(bigint) from public, anon, authenticated;

-- admin: dashboard link per printer + reset
create or replace function public.lc_pr_admin_dash(p_id bigint, p_reset boolean) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare t text;
begin
  if not studio_is_admin() then return jsonb_build_object('ok',false,'error','denied'); end if;
  if p_reset then update lc_printers set dash_token = encode(extensions.gen_random_bytes(18), 'hex') where id = p_id; end if;
  select dash_token into t from lc_printers where id = p_id;
  if t is null then return jsonb_build_object('ok',false,'error','nop'); end if;
  return jsonb_build_object('ok',true,'url','https://livecard.in/studio/printer/?p=' || t);
end $$;
grant execute on function public.lc_pr_admin_dash(bigint, boolean) to authenticated;

-- paid orders that were still "new" are confirmed now (same rule as the trigger)
update public.studio_store_orders o set status = 'ok'
 where o.paid_at is not null and lower(coalesce(o.status,'new')) = 'new' and studio_owner_is_admin(o.design_id);
