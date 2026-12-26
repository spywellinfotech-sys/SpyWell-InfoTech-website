-- 26 Dec 2026, John: "Reseller Panel me Kit order karne ka system bhi bana do, Vo Bulk me kits mangwa sakega", "MoQ10",
-- "Admin panel me Shipping details Enter hongi". Reseller picks kit type + qty (min = lc_kit_cfg.bulk_moq), pays online (Razorpay via
-- lc-kit-pay, checked on the server), admin gives kits from stock (or prints a batch first) and enters courier + tracking.
alter table lc_kit_cfg add column if not exists bulk_moq int not null default 10;
alter table lc_kit_cfg add column if not exists bulk_on boolean not null default true;

create table if not exists lc_kit_bulk_orders (
  id bigserial primary key,
  code text not null unique,
  reseller_id uuid not null,
  type_id uuid not null references lc_kit_types(id),
  qty int not null check (qty between 1 and 5000),
  unit_price int not null check (unit_price >= 0),
  total int not null check (total >= 0),
  status text not null default 'PENDING' check (status in ('PENDING','PAID','ASSIGNED','SHIPPED','CANCELLED')),
  ship_name text, ship_mobile text, ship_addr text, ship_city text, ship_state text, ship_pin text,
  rzp_order_id text unique, rzp_payment_id text unique, paid_at timestamptz,
  kits text[] not null default '{}', assigned_at timestamptz,
  courier text, tracking text, ship_date date, shipped_at timestamptz,
  note text, test boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists lc_kit_bulk_orders_rs on lc_kit_bulk_orders(reseller_id, id desc);
alter table lc_kit_bulk_orders enable row level security;
revoke all on lc_kit_bulk_orders from anon, authenticated;

create or replace function lc_kit_bulk_row(o lc_kit_bulk_orders) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', o.id, 'code', o.code, 'type', t.name, 'type_id', o.type_id, 'qty', o.qty, 'unit', o.unit_price, 'total', o.total,
    'status', o.status, 'at', o.created_at, 'paid_at', o.paid_at, 'kits', o.kits, 'given', coalesce(array_length(o.kits, 1), 0),
    'courier', o.courier, 'tracking', o.tracking, 'ship_date', o.ship_date, 'shipped_at', o.shipped_at, 'test', o.test,
    'ship', jsonb_build_object('name', o.ship_name, 'mobile', o.ship_mobile, 'addr', o.ship_addr, 'city', o.ship_city, 'state', o.ship_state, 'pin', o.ship_pin))
  from lc_kit_types t where t.id = o.type_id $$;
revoke all on function lc_kit_bulk_row(lc_kit_bulk_orders) from public, anon, authenticated;

-- reseller: what can be ordered, and their own orders
create or replace function lc_kit_bulk_mine() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); last record; begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if not lc_rs_is(me) then return jsonb_build_object('error','not_retailer'); end if;
  select * into last from lc_kit_bulk_orders where reseller_id = me order by id desc limit 1;
  return jsonb_build_object('on', (select bulk_on from lc_kit_cfg where id = 1), 'moq', (select bulk_moq from lc_kit_cfg where id = 1),
    'types', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'price', t.kit_price, 'pvc', t.pvc, 'nfc', t.nfc, 'stickers', t.stickers, 'descr', t.descr) order by t.sort, t.code)
       from lc_kit_types t where t.active and coalesce(t.kit_price, 0) > 0), '[]'),
    'ship', case when last.id is not null then jsonb_build_object('name', last.ship_name, 'mobile', last.ship_mobile, 'addr', last.ship_addr, 'city', last.ship_city, 'state', last.ship_state, 'pin', last.ship_pin)
      else (select jsonb_build_object('name', r.name, 'mobile', lc_m10(r.mobile), 'city', r.city) from lc_resellers r where r.user_id = me) end,
    'orders', coalesce((select jsonb_agg(lc_kit_bulk_row(o) order by o.id desc) from lc_kit_bulk_orders o where o.reseller_id = me and (o.status <> 'CANCELLED' or o.paid_at is not null)), '[]'));
end $$;
grant execute on function lc_kit_bulk_mine() to authenticated;

create or replace function lc_kit_bulk_new(p_type uuid, p_qty int, p_ship jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t record; cf record; c text; m text; pin text; n int; begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if not lc_rs_is(me) then return jsonb_build_object('error','not_retailer'); end if;
  select * into cf from lc_kit_cfg where id = 1;
  if not cf.bulk_on then return jsonb_build_object('error','off'); end if;
  select * into t from lc_kit_types where id = p_type and active;
  if t.id is null or coalesce(t.kit_price, 0) <= 0 then return jsonb_build_object('error','type'); end if;
  if p_qty is null or p_qty < cf.bulk_moq or p_qty > 5000 then return jsonb_build_object('error','moq', 'moq', cf.bulk_moq); end if;
  m := lc_m10(p_ship->>'mobile'); pin := regexp_replace(coalesce(p_ship->>'pin',''), '\D', '', 'g');
  if length(btrim(coalesce(p_ship->>'name',''))) < 2 or m is null or length(m) <> 10 or length(btrim(coalesce(p_ship->>'addr',''))) < 6
     or length(btrim(coalesce(p_ship->>'city',''))) < 2 or length(pin) <> 6 then return jsonb_build_object('error','ship'); end if;
  select count(*) into n from lc_kit_bulk_orders where reseller_id = me and status = 'PENDING' and created_at > now() - interval '1 day';
  if n >= 5 then return jsonb_build_object('error','too_many'); end if;
  c := 'KB' || lc_kit_code(10);
  insert into lc_kit_bulk_orders(code, reseller_id, type_id, qty, unit_price, total, ship_name, ship_mobile, ship_addr, ship_city, ship_state, ship_pin)
   values (c, me, t.id, p_qty, t.kit_price, t.kit_price * p_qty, left(btrim(p_ship->>'name'), 80), m, left(btrim(p_ship->>'addr'), 300),
           left(btrim(p_ship->>'city'), 60), left(btrim(coalesce(p_ship->>'state','')), 60), pin);
  perform lc_kit_audit_log('bulk_new', c, jsonb_build_object('qty', p_qty, 'type', t.code));
  return jsonb_build_object('ok', true, 'code', c, 'total', t.kit_price * p_qty);
end $$;
grant execute on function lc_kit_bulk_new(uuid, int, jsonb) to authenticated;

create or replace function lc_kit_bulk_cancel(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o record; begin
  select * into o from lc_kit_bulk_orders where code = upper(btrim(coalesce(p_code,''))) for update;
  if o.id is null or (o.reseller_id is distinct from me and not studio_is_admin()) then return jsonb_build_object('error','notfound'); end if;
  if o.status <> 'PENDING' then return jsonb_build_object('error','status'); end if;
  update lc_kit_bulk_orders set status = 'CANCELLED', updated_at = now() where id = o.id;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function lc_kit_bulk_cancel(text) to authenticated;

-- payment (called only by lc-kit-pay after Razorpay confirms the captured payment)
create or replace function lc_kit_bulk_paid(p_rzp_order text, p_payment text, p_paise bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; begin
  select * into o from lc_kit_bulk_orders where rzp_order_id = p_rzp_order for update;
  if o.id is null then return jsonb_build_object('error','notfound'); end if;
  if o.status in ('PAID','ASSIGNED','SHIPPED') then return jsonb_build_object('ok', true, 'already', true, 'code', o.code); end if;
  if p_paise is distinct from (o.total::bigint * 100) then update lc_kit_bulk_orders set note = 'amount ' || coalesce(p_paise::text,'null'), updated_at = now() where id = o.id; return jsonb_build_object('error','amount'); end if;
  if exists (select 1 from lc_kit_bulk_orders where rzp_payment_id = p_payment and id <> o.id) then return jsonb_build_object('error','payment_used'); end if;
  update lc_kit_bulk_orders set status = 'PAID', rzp_payment_id = p_payment, paid_at = now(), updated_at = now(),
    note = case when o.status = 'CANCELLED' then 'रद्द करने के बाद भुगतान आया' else o.note end where id = o.id;
  perform lc_notify_admin('alert', '🧰 रीसेलर किट ऑर्डर ' || o.code || ': ₹' || o.total || ' मिले', o.qty || ' किट · ' || coalesce((select name from lc_resellers where user_id = o.reseller_id), ''), '/studio/kits/#orders', null);
  perform lc_kit_audit_log('bulk_paid', o.code, jsonb_build_object('payment', p_payment, 'total', o.total));
  return jsonb_build_object('ok', true, 'code', o.code);
end $$;
revoke all on function lc_kit_bulk_paid(text, text, bigint) from public, anon, authenticated;

-- admin
create or replace function lc_kit_admin_bulk_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  return jsonb_build_object('moq', (select bulk_moq from lc_kit_cfg where id = 1), 'on', (select bulk_on from lc_kit_cfg where id = 1),
    'stock', coalesce((select jsonb_object_agg(type_id::text, n) from (select type_id, count(*) n from lc_kits where status = 'IN_STOCK' and not test group by type_id) s), '{}'),
    'orders', coalesce((select jsonb_agg(lc_kit_bulk_row(o) || jsonb_build_object('reseller', r.name, 'rcode', r.code, 'rmobile', r.mobile) order by (o.status = 'PAID') desc, o.id desc)
       from lc_kit_bulk_orders o left join lc_resellers r on r.user_id = o.reseller_id
       where o.status <> 'CANCELLED' or o.paid_at is not null), '[]'));
end $$;
grant execute on function lc_kit_admin_bulk_list() to authenticated;

-- give kits: p_kits = Kit IDs / links (null or empty = pick the oldest free stock of that kit type)
create or replace function lc_kit_admin_bulk_assign(p_order bigint, p_kits text[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; k record; want int; n int := 0; bad int := 0; lst text[] := '{}'; ids bigint[]; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  select * into o from lc_kit_bulk_orders where id = p_order for update;
  if o.id is null then return jsonb_build_object('error','notfound'); end if;
  if o.status not in ('PAID','ASSIGNED') then return jsonb_build_object('error','not_paid'); end if;
  want := o.qty - coalesce(array_length(o.kits, 1), 0);
  if want <= 0 then return jsonb_build_object('error','already'); end if;
  if p_kits is null or coalesce(array_length(p_kits, 1), 0) = 0 then
    select array_agg(id order by id) into ids from (select id from lc_kits where status = 'IN_STOCK' and test = o.test and type_id = o.type_id order by id limit want for update skip locked) s;
  else
    select array_agg(distinct k2.id) into ids from lc_kits k2 where k2.status = 'IN_STOCK' and k2.test = o.test and k2.type_id = o.type_id and (
      upper(k2.kit_code) = any(select upper(btrim(x)) from unnest(p_kits) x)
      or k2.id in (select i.kit_id from lc_kit_items i where upper(i.link_id) = any(select upper(substring(x from '(?i)(LCK[A-Z0-9]{8})')) from unnest(p_kits) x)));
    if coalesce(array_length(ids, 1), 0) < (select count(distinct upper(btrim(x))) from unnest(p_kits) x where btrim(x) <> '') then bad := 1; end if;
  end if;
  if coalesce(array_length(ids, 1), 0) = 0 then return jsonb_build_object('error','no_stock', 'want', want); end if;
  for k in select * from lc_kits where id = any(ids) order by id limit want for update loop
    update lc_kits set retailer_id = o.reseller_id, status = 'RETAILER', order_ref = o.code, updated_at = now() where id = k.id;
    update lc_kit_items set status = 'RETAILER', updated_at = now() where kit_id = k.id and status = 'IN_STOCK';
    insert into lc_kit_moves(kit_id, move_type, from_status, to_status, to_party, by_user, note) values (k.id, 'RETAILER_ASSIGNED', k.status, 'RETAILER', o.reseller_id, auth.uid(), o.code);
    insert into lc_kit_sales_ledger(kit_id, channel, price, retailer_id, order_ref, by_user) values (k.id, 'RESELLER', o.unit_price, o.reseller_id, o.code, auth.uid()) on conflict (kit_id) do nothing;
    lst := lst || k.kit_code; n := n + 1;
  end loop;
  update lc_kit_bulk_orders set kits = kits || lst, status = 'ASSIGNED', assigned_at = coalesce(assigned_at, now()), updated_at = now() where id = o.id;
  perform lc_kit_audit_log('bulk_assign', o.code, jsonb_build_object('kits', lst));
  return jsonb_build_object('ok', true, 'n', n, 'left', want - n, 'skipped', bad > 0, 'kits', lst);
end $$;
grant execute on function lc_kit_admin_bulk_assign(bigint, text[]) to authenticated;

create or replace function lc_kit_admin_bulk_ship(p_order bigint, p_courier text, p_tracking text, p_date date) returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  select * into o from lc_kit_bulk_orders where id = p_order for update;
  if o.id is null then return jsonb_build_object('error','notfound'); end if;
  if o.status not in ('ASSIGNED','SHIPPED') then return jsonb_build_object('error','not_assigned'); end if;
  if coalesce(array_length(o.kits, 1), 0) < o.qty then return jsonb_build_object('error','kits_left', 'left', o.qty - coalesce(array_length(o.kits, 1), 0)); end if;
  if length(btrim(coalesce(p_courier,''))) < 2 then return jsonb_build_object('error','courier'); end if;
  update lc_kit_bulk_orders set courier = left(btrim(p_courier), 60), tracking = nullif(left(btrim(coalesce(p_tracking,'')), 80), ''),
    ship_date = coalesce(p_date, current_date), shipped_at = coalesce(shipped_at, now()), status = 'SHIPPED', updated_at = now() where id = o.id;
  perform lc_kit_audit_log('bulk_ship', o.code, jsonb_build_object('courier', p_courier, 'tracking', p_tracking));
  return jsonb_build_object('ok', true);
end $$;
grant execute on function lc_kit_admin_bulk_ship(bigint, text, text, date) to authenticated;

-- admin alert: paid reseller orders still waiting for kits (same kw: key family, so the push + link go to /studio/kits/#orders)
create or replace function lc_kit_alerts() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_agg(jsonb_build_object('lvl', case when coalesce(o.paid_at, o.created_at) < now() - interval '24 hours' then 'red' else 'amber' end,
      'key', 'kw:' || o.id || case when coalesce(o.paid_at, o.created_at) < now() - interval '24 hours' then ':24' else '' end, 'order', o.id, 'since', coalesce(o.paid_at, o.created_at),
      'msg', 'ऑर्डर ' || coalesce(o.code, '#' || o.id) || ': पैसे मिल गए, किट लगाना बाकी',
      'fix', 'किट पेज के "ऑर्डर पर किट" में स्टॉक का किट स्कैन करके जोड़ें, फिर भेजें'))
  from studio_store_orders o
  where not (select old_cards_on from lc_kit_cfg where id = 1)
    and o.status in ('ok','sent','done') and o.print_design_id is not null and not coalesce(o.is_test, false)
    and o.created_at > now() - interval '60 days' and coalesce(o.ship_status,'new') not in ('shipped','delivered')
    and coalesce(o.paid_at, o.created_at) < now() - interval '30 minutes'
    and lc_kit_order_open(o.id) > 0), '[]'::jsonb)
  || coalesce((select jsonb_agg(jsonb_build_object('lvl', case when b.paid_at < now() - interval '24 hours' then 'red' else 'amber' end,
      'key', 'kw:b' || b.id || case when b.paid_at < now() - interval '24 hours' then ':24' else '' end, 'order', b.id, 'since', b.paid_at,
      'msg', 'रीसेलर ऑर्डर ' || b.code || ': ' || b.qty || ' किट, पैसे मिल गए, किट देना बाकी',
      'fix', 'किट पेज के "ऑर्डर पर किट" में "स्टॉक से किट दें" दबाएँ, स्टॉक कम हो तो नया बैच छपवाएँ'))
  from lc_kit_bulk_orders b where b.status = 'PAID' and not b.test and b.paid_at < now() - interval '30 minutes'), '[]'::jsonb) $$;

-- admin page data: batch print state, default printer, bulk settings
create or replace function lc_kit_admin_get() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  return jsonb_build_object('cfg', (select to_jsonb(c) from lc_kit_cfg c where id = 1),
    'types', (select jsonb_agg(to_jsonb(t) order by sort, code) from lc_kit_types t),
    'printer', (select coalesce(nullif(p.shop,''), p.name) from lc_printers p where p.id = lc_pr_pick()),
    'bulk_wait', (select count(*) from lc_kit_bulk_orders where status = 'PAID' and not test),
    'batches', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'no', b.batch_no, 'type', t.name, 'qty', b.qty, 'date', b.mfg_date, 'test', b.test, 'note', b.note,
        'tok', b.print_token, 'sent_at', b.sent_at, 'sent_to', b.sent_to, 'mailed_at', b.mailed_admin_at) order by b.id desc)
        from lc_kit_batches b join lc_kit_types t on t.id = b.type_id), '[]'),
    'stats', jsonb_build_object(
      'kits', (select count(*) from lc_kits where not test), 'in_stock', (select count(*) from lc_kits where not test and status = 'IN_STOCK'),
      'at_retail', (select count(*) from lc_kits where not test and status = 'RETAILER'),
      'sold', (select count(*) from lc_kits where not test and status in ('SOLD','PARTIAL','ACTIVE')),
      'online_sold', (select count(*) from lc_kits where not test and channel = 'ONLINE' and status in ('SOLD','PARTIAL','ACTIVE')),
      'offline_sold', (select count(*) from lc_kits where not test and channel = 'OFFLINE' and status in ('SOLD','PARTIAL','ACTIVE')),
      'cards_active', (select count(*) from lc_kit_items i join lc_kits k on k.id = i.kit_id where not k.test and i.kind <> 'sticker' and i.status = 'ACTIVE'),
      'customers', (select count(distinct coalesce(user_id::text, cust_mobile)) from lc_kit_activations where status = 'ACTIVE' and not test),
      'self', (select count(*) from lc_kit_activations where status = 'ACTIVE' and not test and source = 'SELF'),
      'assisted', (select count(*) from lc_kit_activations where status = 'ACTIVE' and not test and source = 'RETAILER_ASSISTED'),
      'pending', (select count(*) from lc_kit_activations where status = 'PENDING' and expires_at > now() and not test),
      'failed', (select count(*) from lc_kit_activations where status in ('FAILED','CONFLICT') and not test),
      'revenue', (select coalesce(sum(total),0) from lc_kit_activations where status = 'ACTIVE' and not test),
      'margin_due', (select coalesce(sum(amount),0) from lc_kit_margin_ledger where state in ('held','approved'))),
    'retailers', coalesce((select jsonb_agg(jsonb_build_object('id', r.user_id, 'name', r.name, 'code', r.code, 'city', r.city,
        'stock', (select count(*) from lc_kits k where k.retailer_id = r.user_id and k.status = 'RETAILER'),
        'acts', (select count(*) from lc_kit_activations a where a.retailer_id = r.user_id and a.status = 'ACTIVE'),
        'due', (select coalesce(sum(amount),0) from lc_kit_margin_ledger m where m.party_id = r.user_id and m.state = 'approved')) order by r.name)
       from lc_resellers r where r.active), '[]'),
    'acts', coalesce((select jsonb_agg(x) from (select jsonb_build_object('code', a.code, 'kit', k.kit_code, 'status',
        case when a.status = 'PENDING' and a.expires_at <= now() then 'EXPIRED' else a.status end, 'src', a.source, 'total', a.total,
        'name', a.cust_name, 'mobile', a.cust_mobile, 'at', a.created_at, 'pay', a.rzp_payment_id, 'test', a.test, 'err', a.error,
        'retailer', (select name from lc_resellers where user_id = a.retailer_id)) x
        from lc_kit_activations a join lc_kits k on k.id = a.kit_id order by a.id desc limit 200) q), '[]'));
end $$;

create or replace function lc_kit_admin_cfg_save(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare o jsonb; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  select to_jsonb(c) into o from lc_kit_cfg c where id = 1;
  if (p->>'bulk_moq') is not null and ((p->>'bulk_moq')::int < 1 or (p->>'bulk_moq')::int > 1000) then return jsonb_build_object('error','value'); end if;
  update lc_kit_cfg set
    live = coalesce((p->>'live')::boolean, live), old_cards_on = coalesce((p->>'old_cards_on')::boolean, old_cards_on),
    fee_pvc = coalesce((p->>'fee_pvc')::int, fee_pvc), fee_nfc = coalesce((p->>'fee_nfc')::int, fee_nfc), fee_sticker = coalesce((p->>'fee_sticker')::int, fee_sticker),
    fee_incl_gst = coalesce((p->>'fee_incl_gst')::boolean, fee_incl_gst), gst_pct = coalesce((p->>'gst_pct')::numeric, gst_pct),
    stickers_free_with_card = coalesce((p->>'stickers_free_with_card')::boolean, stickers_free_with_card),
    require_sms = coalesce((p->>'require_sms')::boolean, require_sms), hold_days = coalesce((p->>'hold_days')::int, hold_days),
    pending_minutes = coalesce((p->>'pending_minutes')::int, pending_minutes), port_fee = coalesce((p->>'port_fee')::int, port_fee),
    bulk_moq = coalesce((p->>'bulk_moq')::int, bulk_moq), bulk_on = coalesce((p->>'bulk_on')::boolean, bulk_on),
    updated_at = now(), updated_by = auth.uid() where id = 1;
  perform lc_kit_audit_log('cfg', 'cfg', jsonb_build_object('before', o, 'set', p));
  return jsonb_build_object('ok', true);
exception when others then return jsonb_build_object('error','value', 'msg', sqlerrm); end $$;
