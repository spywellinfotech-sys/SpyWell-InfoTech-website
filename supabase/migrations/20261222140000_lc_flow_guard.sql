-- LiveCard order flow guard (22 Dec 2026). John: "Automatically sab hona chahiye", "Flow kahi chhootna nahi chahiye",
-- "User ban ke Check karo bar bar".
-- 1. test flag on store orders (test orders never go to a printer and never raise alerts)
-- 2. lc_health: last result of each automatic check (sweep, flow selftest, browser smoke test, Razorpay sync)
-- 3. gaps fixed: UPI/COD order the admin marks "✅ पक्का" now goes to the printer by itself (was: only online-paid);
--    a printer can't mark "shipped" without a tracking number (was: only the page checked it)
-- 4. lc_pr_alerts(): every order stuck at a step (paid but no printer, printer mail not sent, printer didn't open in 24 h,
--    not shipped in 48 h, shipped but not delivered in 10 days, UPI/COD not confirmed in 24 h) + failing checks.
--    Shown in the admin panel and on "आपसे चाहिए"; each new red one is also pushed to the admin's phone once.
-- 5. lc_flow_selftest(): every hour plays a buyer + printer end to end with a test order inside a transaction that is
--    rolled back at the end (no row, no mail, no notification, no payment survives), records each step in lc_health.

alter table studio_store_orders add column if not exists is_test boolean not null default false;
update studio_store_orders set is_test = true where id = 12; -- "TEST ORDER: सिर्फ़ जाँच" on LiveCard's own card

create table if not exists lc_health (k text primary key, ok boolean, at timestamptz not null default now(), detail jsonb, fail_since timestamptz);
alter table lc_health enable row level security;
revoke all on lc_health from anon, authenticated;

create table if not exists lc_alert_seen (key text primary key, at timestamptz not null default now());
alter table lc_alert_seen enable row level security;
revoke all on lc_alert_seen from anon, authenticated;

create or replace function lc_health_set(p_k text, p_ok boolean, p_detail jsonb) returns void
language sql security definer set search_path = public as $$
  insert into lc_health (k, ok, at, detail, fail_since) values (p_k, p_ok, now(), p_detail, case when p_ok then null else now() end)
  on conflict (k) do update set ok = excluded.ok, at = now(), detail = excluded.detail,
    fail_since = case when excluded.ok then null else coalesce(lc_health.fail_since, now()) end $$;
revoke execute on function lc_health_set(text, boolean, jsonb) from public, anon, authenticated;
grant execute on function lc_health_set(text, boolean, jsonb) to service_role;

-- 3a. confirmed by the admin (status ok) counts like paid; test orders never auto-route
create or replace function lc_pr_auto_ok(o studio_store_orders) returns boolean
language sql stable security definer set search_path = public as $$
  select lc_pr_ready(o) and not coalesce(o.is_test, false)
     and (o.paid_at is not null or lower(coalesce(o.status,'')) = 'ok')
     and coalesce(o.ship_status,'new') in ('new','printing','packed')
     and lower(coalesce(o.status,'')) not in ('sent','done')
     and not exists (select 1 from lc_print_jobs j where j.order_id = o.id) $$;

create or replace function lc_pr_sweep() returns jsonb
language plpgsql security definer set search_path = public, vault as $$
declare o studio_store_orders; pid bigint; jid bigint; n_new int := 0; n_mail int := 0; has_key boolean;
begin
  if coalesce((select auto_assign from lc_print_cfg where id = 1), true) then
    for o in select * from studio_store_orders where (paid_at is not null or lower(coalesce(status,'')) = 'ok')
              and created_at > now() - interval '45 days' order by id loop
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
  perform lc_health_set('sweep', true, jsonb_build_object('assigned', n_new, 'mails', n_mail));
  return jsonb_build_object('assigned', n_new, 'mails', n_mail);
end $$;

-- 3b. "shipped" needs a tracking number (printer dashboard, old order page; admin may still mark by hand)
do $$
declare d text; g text := E'if p_status = ''shipped'' and coalesce(tr, j.tracking_no) is null then return jsonb_build_object(''ok'',false,''error'',''tracking''); end if;\n';
  a text := E'if p_status not in (''received'',''printed'',''shipped'',''delivered'') then return jsonb_build_object(''ok'',false,''error'',''status''); end if;\n';
  b text := E'if not adm and (p_status in (''assigned'',''cancelled'') or j.status = ''cancelled'') then return jsonb_build_object(''ok'',false,''error'',''denied''); end if;\n';
begin
  foreach d in array array['lc_pr_dash_set(text,bigint,text,text,text)', 'lc_pr_tok_set(text,text,text,text)'] loop
    execute (select case when position(g in x) > 0 then 'select 1' when position(a in x) = 0 then 'select lc_flow_guard_missing_anchor()' else replace(x, a, a || '  ' || g) end
             from (select pg_get_functiondef(d::regprocedure) x) q);
  end loop;
  execute (select case when position('error'',''tracking''' in x) > 0 then 'select 1' when position(b in x) = 0 then 'select lc_flow_guard_missing_anchor()'
           else replace(x, b, b || '  if not adm and ' || substr(g, 4)) end from (select pg_get_functiondef('lc_pr_job_set(bigint,text,text,text)'::regprocedure) x) q);
end $$;

-- 4. alerts
create or replace function lc_pr_alerts() returns jsonb
language plpgsql stable security definer set search_path = public, vault as $$
declare a jsonb := '[]'::jsonb; r record; pick bigint := lc_pr_pick(); auto boolean := coalesce((select auto_assign from lc_print_cfg where id = 1), true); h lc_health;
  msg_t text;
begin
  for r in select o.id, coalesce(o.paid_at, o.created_at) t from studio_store_orders o
            where not o.is_test and o.created_at > now() - interval '60 days' and (o.paid_at is not null or lower(coalesce(o.status,'')) = 'ok')
              and lc_pr_auto_ok(o) and coalesce(o.paid_at, o.created_at) < now() - interval '10 minutes' order by o.id loop
    a := a || jsonb_build_object('lvl','red','key','np:'||r.id,'order',r.id,'since',r.t,
      'msg','ऑर्डर #'||r.id||': पैसे मिल गए पर प्रिंटर को नहीं गया',
      'fix', case when pick is null then 'नीचे असली प्रिंटर जोड़कर "डिफ़ॉल्ट बनाएँ" दबाएँ, ऑर्डर अपने-आप चला जाएगा' when not auto then 'प्रिंटर पेज पर "अपने-आप भेजें" चालू करें' else '5 मिनट में अपने-आप जाएगा' end);
  end loop;
  for r in select j.id, j.order_id, j.mail_state, j.assigned_at, j.status, j.shipped_at, o.ship_status, o.status ost, coalesce(nullif(p.shop,''), p.name) pn
             from lc_print_jobs j join lc_printers p on p.id = j.printer_id join studio_store_orders o on o.id = j.order_id
            where not p.is_test and not o.is_test and j.status not in ('delivered','cancelled') and j.assigned_at > now() - interval '60 days'
              and lower(coalesce(o.status,'')) not in ('cancel','cancelled','done') and coalesce(o.ship_status,'new') <> 'delivered' order by j.id loop
    if r.status = 'assigned' and coalesce(r.mail_state,'') not in ('sent','off') and r.assigned_at < now() - interval '15 minutes' then
      a := a || jsonb_build_object('lvl','red','key','ml:'||r.id||':'||coalesce(r.mail_state,''),'order',r.order_id,'since',r.assigned_at,
        'msg','ऑर्डर #'||r.order_id||': प्रिंटर ('||r.pn||') को मेल नहीं गया',
        'fix', case r.mail_state when 'nokey' then 'ऊपर Brevo API key डालें' when 'noemail' then 'प्रिंटर का ईमेल डालें' when 'failed' then 'Brevo में sender/डोमेन पक्का करें, फिर अपने-आप दोबारा जाएगा' else 'अपने-आप दोबारा भेजा जा रहा है' end);
    end if;
    if r.status in ('assigned','received','printed') and coalesce(r.ship_status,'new') not in ('shipped','delivered') and lower(coalesce(r.ost,'')) <> 'sent' then
      if r.assigned_at < now() - interval '48 hours' then
        a := a || jsonb_build_object('lvl','red','key','ns:'||r.id,'order',r.order_id,'since',r.assigned_at,
          'msg','ऑर्डर #'||r.order_id||': 48 घंटे में भी नहीं भेजा ('||r.pn||')','fix','प्रिंटर को फ़ोन करें, या प्रिंटर पेज से दूसरा प्रिंटर चुनें');
      elsif r.status = 'assigned' and r.assigned_at < now() - interval '24 hours' then
        a := a || jsonb_build_object('lvl','amber','key','no:'||r.id,'order',r.order_id,'since',r.assigned_at,
          'msg','ऑर्डर #'||r.order_id||': प्रिंटर ('||r.pn||') ने 24 घंटे में ऑर्डर नहीं खोला','fix','प्रिंटर को उसका डैशबोर्ड लिंक दोबारा भेजें');
      end if;
    end if;
    if (r.status = 'shipped' or r.ship_status = 'shipped') and coalesce(r.shipped_at, r.assigned_at) < now() - interval '10 days' then
      a := a || jsonb_build_object('lvl','amber','key','nd:'||r.id,'order',r.order_id,'since',r.shipped_at,
        'msg','ऑर्डर #'||r.order_id||': भेजे 10 दिन हो गए, पहुँचा नहीं दिखा','fix','ट्रैकिंग देखें या ग्राहक से पूछें');
    end if;
  end loop;
  for r in select o.id, o.created_at, o.pay from studio_store_orders o
            where not o.is_test and lower(coalesce(o.status,'')) = 'new' and o.paid_at is null and o.pay in ('cod','upi')
              and o.created_at between now() - interval '30 days' and now() - interval '24 hours'
              and o.design_id is not null and studio_owner_is_admin(o.design_id) and (select c[1] + c[2] from (select lc_pr_counts(o.items) c) q) > 0 order by o.id loop
    a := a || jsonb_build_object('lvl','amber','key','cf:'||r.id,'order',r.id,'since',r.created_at,
      'msg','ऑर्डर #'||r.id||' ('||upper(r.pay)||'): अभी पक्का नहीं किया','fix','पैसे मिले हों तो स्टोर के ऑर्डर में "✅ पक्का" चुनें (फिर अपने-आप प्रिंटर को जाएगा), नहीं तो "❌ रद्द"');
  end loop;
  for h in select * from lc_health loop
    msg_t := null;
    if h.k = 'sweep' and h.at < now() - interval '20 minutes' then msg_t := 'अपने-आप ऑर्डर भेजने वाला सिस्टम 20 मिनट से नहीं चला';
    elsif h.k = 'flow' and not h.ok then msg_t := 'हर घंटे की पूरी ऑर्डर जाँच फ़ेल: ' || coalesce((select string_agg(e->>'s', ', ') from jsonb_array_elements(h.detail->'steps') e where not coalesce((e->>'ok')::boolean, false)), '?');
    elsif h.k = 'flow' and h.at < now() - interval '3 hours' then msg_t := 'हर घंटे की ऑर्डर जाँच 3 घंटे से नहीं चली';
    elsif h.k = 'smoke' and not h.ok then msg_t := 'वेबसाइट/ऐप की ब्राउज़र जाँच फ़ेल: ' || coalesce((select string_agg(e->>'s', ', ') from jsonb_array_elements(h.detail->'steps') e where not coalesce((e->>'ok')::boolean, false)), '?');
    elsif h.k = 'smoke' and h.at < now() - interval '14 hours' then msg_t := 'वेबसाइट/ऐप की ब्राउज़र जाँच 14 घंटे से नहीं चली';
    elsif h.k = 'rzp_sync' and not h.ok then msg_t := 'Razorpay से पेमेंट मिलान नहीं हो पा रहा';
    end if;
    if msg_t is not null then
      a := a || jsonb_build_object('lvl','red','key','hc:'||h.k||':'||coalesce(to_char(h.fail_since,'YYYYMMDDHH24'), to_char(h.at,'YYYYMMDD')),'since',coalesce(h.fail_since,h.at),'msg',msg_t,'fix','Claude को बताएँ: "जाँच फ़ेल है, ठीक करो"');
    end if;
  end loop;
  return coalesce((select jsonb_agg(e order by (e->>'lvl') desc, e->>'since') from jsonb_array_elements(a) e), '[]'::jsonb);
end $$;
revoke execute on function lc_pr_alerts() from public, anon, authenticated;

create or replace function lc_pr_admin_alerts() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not studio_is_admin() then return null; end if;
  return jsonb_build_object('alerts', lc_pr_alerts(),
    'checks', coalesce((select jsonb_object_agg(k, jsonb_build_object('ok', ok, 'at', at, 'steps', detail->'steps', 'n', jsonb_array_length(coalesce(detail->'steps','[]'::jsonb)))) from lc_health), '{}'::jsonb));
end $$;
grant execute on function lc_pr_admin_alerts() to authenticated;

-- each new red alert -> one push to every admin (lc_notify), never twice for the same thing
create or replace function lc_pr_alert_push() returns int
language plpgsql security definer set search_path = public as $$
declare e jsonb; n int := 0; u uuid;
begin
  for e in select * from jsonb_array_elements(lc_pr_alerts()) loop
    continue when e->>'lvl' <> 'red';
    insert into lc_alert_seen (key) values (e->>'key') on conflict do nothing;
    continue when not found;
    for u in select distinct user_id from studio_roles where role = 'admin' loop
      begin perform lc_notify(u, 'alert', '⚠️ ' || left(e->>'msg', 110), coalesce(e->>'fix',''), '/studio/setup/'); exception when others then null; end;
    end loop;
    n := n + 1;
  end loop;
  delete from lc_alert_seen where at < now() - interval '90 days';
  return n;
end $$;
revoke execute on function lc_pr_alert_push() from public, anon, authenticated;

-- 5. end-to-end self test, rolled back
create or replace function lc_flow_selftest() returns jsonb
language plpgsql security definer set search_path = public, vault as $$
declare st jsonb := '[]'::jsonb; ok_all boolean; card uuid; buyer uuid; nfc record; pvc record; r jsonb; oid bigint; oid2 bigint; pid bigint; tok text;
  o studio_store_orders; j lc_print_jobs; x jsonb; t0 timestamptz := clock_timestamp();
begin
  begin
    select id, user_id into card, buyer from studio_designs where slug = 'livecard' limit 1;
    select p.id, p.price into nfc from studio_store_products p where p.design_id = card and p.in_stock and p.name ilike '%NFC%' order by p.price limit 1;
    select p.id, p.price into pvc from studio_store_products p where p.design_id = card and p.in_stock and p.name ilike '%PVC%' order by p.price limit 1;
    st := st || jsonb_build_object('s','स्टोर में PVC/NFC','ok', nfc.id is not null and pvc.id is not null, 'n', 'PVC ₹'||coalesce(pvc.price::text,'-')||' · NFC ₹'||coalesce(nfc.price::text,'-'));
    perform set_config('request.jwt.claims', jsonb_build_object('sub', buyer, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', buyer::text, true);
    update lc_printers set is_default = false where is_default;
    insert into lc_printers (name, shop, email, city, active, is_default, is_test, note)
      values ('Flow Test', 'FLOWTEST', 'flowtest@livecard.in', 'Saharanpur', true, true, false, 'self test, rolled back') returning id, dash_token into pid, tok;
    -- buyer orders an NFC card from the app (pay online)
    r := lc_card_order(jsonb_build_array(jsonb_build_object('id', nfc.id, 'q', 1)), card, 'Flow Test', '9000000001', null,
           'House 1, Test Road, Near Test Market', 'Saharanpur', 'Uttar Pradesh', '247001', 'auto flow test');
    oid := (r->>'order')::bigint;
    select * into o from studio_store_orders where id = oid;
    st := st || jsonb_build_object('s','1 ग्राहक ने ऑर्डर किया','ok', oid is not null and o.total = nfc.price, 'n', coalesce(r->>'error', '₹'||o.total));
    if oid is null then raise exception 'lc_selftest_end'; end if;
    -- Razorpay says paid
    update studio_store_orders set paid_at = now(), rzp_payment_id = 'pay_SELFTEST' where id = oid;
    select * into o from studio_store_orders where id = oid;
    st := st || jsonb_build_object('s','2 पेमेंट → पक्का','ok', o.status = 'ok', 'n', o.status);
    select * into j from lc_print_jobs where order_id = oid;
    st := st || jsonb_build_object('s','3 अपने-आप डिफ़ॉल्ट प्रिंटर को','ok', j.printer_id = pid, 'n', coalesce(j.printer_id::text, 'नहीं गया'));
    if j.id is null then raise exception 'lc_selftest_end'; end if;
    x := lc_pr_job_payload(j.id);
    st := st || jsonb_build_object('s','4 प्रिंटर मेल का सामान','ok', coalesce(x->'printer'->>'dash','') <> '' and length(coalesce(x->'order'->>'addr','')) >= 8 and coalesce(x->'order'->>'pin','') ~ '^[1-9][0-9]{5}$'
           and coalesce(x->'card'->>'slug','') <> '' and coalesce(x->>'lcid','') ~ '^LC[0-9]{7}$' and j.rate_inr > 0, 'n', 'रेट ₹'||j.rate_inr);
    x := lc_pr_dash(tok);
    st := st || jsonb_build_object('s','5 प्रिंटर डैशबोर्ड में ऑर्डर','ok', exists (select 1 from jsonb_array_elements(x->'jobs') e where (e->>'id')::bigint = j.id and e->>'city' = 'Saharanpur'), 'n', '');
    x := lc_pr_dl(j.dl_token);
    st := st || jsonb_build_object('s','6 प्रिंट फ़ाइल लिंक','ok', x is not null and x->'card'->>'slug' is not null, 'n', '');
    x := lc_pr_dash_set(tok, j.id, 'received', null, null); select * into o from studio_store_orders where id = oid;
    st := st || jsonb_build_object('s','7 प्रिंटर ने खोला → ग्राहक को "प्रिंट हो रहा"','ok', (x->>'ok')::boolean and o.ship_status = 'printing', 'n', o.ship_status);
    x := lc_pr_dash_set(tok, j.id, 'printed', null, null); select * into o from studio_store_orders where id = oid;
    st := st || jsonb_build_object('s','8 छप गया → "पैक"','ok', (x->>'ok')::boolean and o.ship_status = 'packed', 'n', o.ship_status);
    x := lc_pr_dash_set(tok, j.id, 'shipped', null, null);
    st := st || jsonb_build_object('s','9 बिना ट्रैकिंग "भेजा" नहीं होता','ok', not coalesce((x->>'ok')::boolean, false), 'n', coalesce(x->>'error',''));
    x := lc_pr_dash_ship(tok, j.id, 'Delhivery', 'SELFTEST123', 60);
    st := st || jsonb_build_object('s','10 कूरियर, ट्रैकिंग, खर्च सेव','ok', (x->>'ok')::boolean, 'n', '');
    x := lc_pr_dash_set(tok, j.id, 'shipped', null, null); select * into o from studio_store_orders where id = oid;
    st := st || jsonb_build_object('s','11 भेजा → ऑर्डर में ट्रैकिंग','ok', (x->>'ok')::boolean and o.ship_status = 'shipped' and o.tracking_no = 'SELFTEST123' and o.status = 'sent', 'n', o.status||'/'||o.ship_status);
    x := lc_my_store_orders();
    st := st || jsonb_build_object('s','12 ग्राहक के "मेरे ऑर्डर" में ट्रैकिंग','ok', exists (select 1 from jsonb_array_elements(x) e where (e->>'id')::bigint = oid and e->>'tracking' = 'SELFTEST123' and e->>'ship' = 'shipped'), 'n', '');
    st := st || jsonb_build_object('s','13 ग्राहक को सूचना','ok', not exists (select 1 from lc_push_devices where user_id = buyer)
           or exists (select 1 from lc_notifs n where n.user_id = buyer and n.kind = 'order' and n.body like '%#'||oid||'%SELFTEST123%'), 'n', '');
    x := lc_pr_dash_set(tok, j.id, 'delivered', null, null); select * into o from studio_store_orders where id = oid;
    st := st || jsonb_build_object('s','14 पहुँचा → पूरा','ok', (x->>'ok')::boolean and o.ship_status = 'delivered' and o.status = 'done', 'n', o.status);
    x := lc_pr_weeks(pid);
    st := st || jsonb_build_object('s','15 हफ़्तेवार हिसाब (छपाई + कूरियर)','ok', coalesce((select sum((e->>'earned')::int) from jsonb_array_elements(x) e), 0) = j.rate_inr + 60,
           'n', '₹'||coalesce((select sum((e->>'earned')::int) from jsonb_array_elements(x) e), 0));
    -- UPI/COD order the admin confirms by hand, then cancels
    r := lc_card_order(jsonb_build_array(jsonb_build_object('id', pvc.id, 'q', 1)), card, 'Flow Test', '9000000001', null,
           'House 1, Test Road, Near Test Market', 'Saharanpur', 'Uttar Pradesh', '247001', 'auto flow test 2');
    oid2 := (r->>'order')::bigint;
    update studio_store_orders set pay = 'upi', status = 'ok' where id = oid2;
    select * into j from lc_print_jobs where order_id = oid2;
    st := st || jsonb_build_object('s','16 UPI/COD "पक्का" → प्रिंटर को','ok', j.printer_id = pid, 'n', coalesce(j.printer_id::text, 'नहीं गया'));
    update studio_store_orders set status = 'cancel' where id = oid2;
    select * into j from lc_print_jobs where order_id = oid2;
    st := st || jsonb_build_object('s','17 रद्द → प्रिंटर का काम रद्द','ok', j.status = 'cancelled', 'n', coalesce(j.status, '-'));
    raise exception 'lc_selftest_end';
  exception when others then
    if sqlerrm <> 'lc_selftest_end' then st := st || jsonb_build_object('s','रुका: '||left(sqlerrm, 120),'ok',false,'n',''); end if;
  end;
  ok_all := jsonb_array_length(st) >= 18 and not exists (select 1 from jsonb_array_elements(st) e where not coalesce((e->>'ok')::boolean, false));
  perform lc_health_set('flow', ok_all, jsonb_build_object('steps', st, 'ms', round(extract(epoch from clock_timestamp() - t0) * 1000)));
  return jsonb_build_object('ok', ok_all, 'steps', st);
end $$;
revoke execute on function lc_flow_selftest() from public, anon, authenticated;

create or replace function lc_pr_admin_selftest() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not studio_is_admin() then return null; end if;
  return lc_flow_selftest();
end $$;
grant execute on function lc_pr_admin_selftest() to authenticated;

create or replace function lc_admin_setup() returns jsonb
language plpgsql stable security definer set search_path = public, vault as $$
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
    'queue', (select count(*) from studio_store_orders o where (o.paid_at is not null or lower(coalesce(o.status,'')) = 'ok') and o.created_at > now() - interval '45 days' and lc_pr_auto_ok(o)),
    'mail_wait', (select count(*) from lc_print_jobs j join lc_printers p on p.id = j.printer_id where not p.is_test and j.status in ('assigned','received') and j.mail_state in ('nokey','wait','failed','noemail')),
    'last_paid', (select max(paid_at) from studio_store_orders o where o.paid_at is not null and coalesce(o.total,0) > 0 and studio_owner_is_admin(o.design_id)),
    'paid_n', (select count(*) from studio_store_orders o where o.paid_at is not null and coalesce(o.total,0) > 0 and studio_owner_is_admin(o.design_id)),
    'rzp_webhook', (select (detail->>'webhook')::boolean from lc_health where k = 'rzp_sync'),
    'alerts', lc_pr_alerts(),
    'checks', coalesce((select jsonb_object_agg(k, jsonb_build_object('ok', ok, 'at', at, 'steps', detail->'steps')) from lc_health), '{}'::jsonb));
end $$;

-- hourly: full flow self test, then push new red alerts
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('lc-flow-selftest');
  perform cron.schedule('lc-flow-selftest', '23 * * * *', 'select public.lc_flow_selftest(); select public.lc_pr_alert_push();');
end $$;
