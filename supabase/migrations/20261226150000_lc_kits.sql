-- LiveCard Retail Distribution & Instant Activation (kits), phase 1. 26 Dec 2026, John's spec.
-- Pre-printed PVC/NFC cards + QR stickers sold as kits. Each item has a permanent livecard.in/n/{token} (nfc_cards.token),
-- each kit box livecard.in/k/{token}. A card goes live only after the activation fee is verified on the server (Razorpay).
-- Additive only: no existing table or row is removed. Customer-facing switch lc_kit_cfg.live = false until John says yes.
-- Old (named, printed) PVC/NFC ordering stays ON (old_cards_on = true); the switch only blocks new orders when turned off.

-- ---------- config ----------
create table if not exists lc_kit_cfg (
  id int primary key default 1 check (id = 1),
  live boolean not null default false,            -- customers can activate (non-test kits)
  old_cards_on boolean not null default true,     -- old named PVC/NFC store orders allowed
  fee_pvc int not null default 899 check (fee_pvc >= 0),   -- John 26 Dec: "899, 1199 hi rakho"
  fee_nfc int not null default 1199 check (fee_nfc >= 0),
  fee_sticker int not null default 0 check (fee_sticker >= 0),
  fee_incl_gst boolean not null default true,
  gst_pct numeric(5,2) not null default 18 check (gst_pct between 0 and 40),
  stickers_free_with_card boolean not null default true,
  require_sms boolean not null default false,     -- turn on once MSG91 DLT keys work
  hold_days int not null default 10 check (hold_days between 0 and 90),
  pending_minutes int not null default 120 check (pending_minutes between 10 and 2880),
  updated_at timestamptz default now(), updated_by uuid);
insert into lc_kit_cfg(id) values (1) on conflict do nothing;

create table if not exists lc_kit_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{2}$'),
  name text not null check (char_length(name) between 2 and 60),
  descr text, img text,
  pvc int not null default 0 check (pvc between 0 and 20),
  nfc int not null default 0 check (nfc between 0 and 20),
  stickers int not null default 5 check (stickers between 0 and 50),
  kit_price int check (kit_price is null or kit_price >= 0),          -- null = not decided yet
  mode text not null default 'per_card' check (mode in ('per_card','bundle')),
  bundle_fee int check (bundle_fee is null or bundle_fee >= 0),
  retailer_pct numeric(5,2) not null default 0 check (retailer_pct between 0 and 60),
  distributor_pct numeric(5,2) not null default 0 check (distributor_pct between 0 and 30),
  active boolean not null default true, sort int not null default 0,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  check (pvc + nfc + stickers > 0));
insert into lc_kit_types(code,name,descr,pvc,nfc,stickers,sort) values
 ('ST','Starter Kit','1 PVC कार्ड + 5 QR स्टिकर',1,0,5,1),
 ('BZ','Business Kit','2 PVC + 1 NFC कार्ड + 5 QR स्टिकर',2,1,5,2),
 ('PR','Premium Kit','2 NFC कार्ड + 5 QR स्टिकर',0,2,5,3)
on conflict (code) do nothing;

create table if not exists lc_kit_batches (
  id bigserial primary key, batch_no text not null unique, type_id uuid not null references lc_kit_types(id),
  qty int not null check (qty between 1 and 1000), mfg_date date not null default current_date,
  note text, test boolean not null default false, created_by uuid, created_at timestamptz default now());

create table if not exists lc_kits (
  id bigserial primary key, kit_code text not null unique, serial int not null, token text not null unique,
  batch_id bigint not null references lc_kit_batches(id), type_id uuid not null references lc_kit_types(id),
  status text not null default 'IN_STOCK' check (status in ('MANUFACTURED','IN_STOCK','DISTRIBUTOR','RETAILER','SOLD','PARTIAL','ACTIVE','RETURNED','DAMAGED','BLOCKED')),
  distributor_id uuid, retailer_id uuid, channel text check (channel in ('OFFLINE','ONLINE')),
  sold_at timestamptz, sold_by uuid, order_ref text, test boolean not null default false,
  created_at timestamptz default now(), updated_at timestamptz default now(), unique (type_id, test, serial));
create index if not exists lc_kits_retailer on lc_kits(retailer_id);

create sequence if not exists lc_kit_seq_pvc; create sequence if not exists lc_kit_seq_nfc; create sequence if not exists lc_kit_seq_stk;
create table if not exists lc_kit_items (
  id bigserial primary key, item_code text not null unique,
  kind text not null check (kind in ('pvc','nfc','sticker')),
  kit_id bigint not null references lc_kits(id), card_id uuid not null unique references nfc_cards(id),
  status text not null default 'IN_STOCK' check (status in ('MANUFACTURED','IN_STOCK','DISTRIBUTOR','RETAILER','SOLD','ACTIVATION_PENDING','PAYMENT_CONFIRMED','ACTIVE','BLOCKED','REPLACED')),
  prev_status text, activation_id bigint, owner_user uuid references auth.users(id) on delete set null,
  owner_mobile text, owner_email text, owner_name text, activated_at timestamptz,
  created_at timestamptz default now(), updated_at timestamptz default now());
create index if not exists lc_kit_items_kit on lc_kit_items(kit_id);
create index if not exists lc_kit_items_owner on lc_kit_items(owner_user);

create table if not exists lc_kit_moves (
  id bigserial primary key, kit_id bigint not null references lc_kits(id), move_type text not null,
  from_status text, to_status text, to_party uuid, by_user uuid, note text, at timestamptz default now());

create table if not exists lc_kit_activations (
  id bigserial primary key, code text not null unique, kit_id bigint not null references lc_kits(id), item_ids bigint[] not null,
  source text not null check (source in ('SELF','RETAILER_ASSISTED')), channel text,
  user_id uuid references auth.users(id) on delete set null, cust_name text, cust_mobile text, cust_email text, cust_business text,
  consent_at timestamptz not null, retailer_id uuid, distributor_id uuid,
  fee int not null, gst int not null, total int not null check (total >= 1),
  status text not null default 'PENDING' check (status in ('PENDING','PAID','ACTIVE','FAILED','CANCELLED','REFUNDED','CONFLICT')),
  rzp_order_id text unique, rzp_payment_id text unique, idem_key text unique,
  paid_at timestamptz, activated_at timestamptz, expires_at timestamptz not null, error text, test boolean not null default false,
  created_by uuid, created_at timestamptz default now(), updated_at timestamptz default now());
create index if not exists lc_kit_act_status on lc_kit_activations(status, created_at);

create table if not exists lc_kit_sales_ledger (   -- A: physical kit sales
  id bigserial primary key, kit_id bigint not null unique references lc_kits(id), channel text not null,
  price int, retailer_id uuid, distributor_id uuid, order_ref text, by_user uuid, at timestamptz default now());
create table if not exists lc_kit_pay_ledger (     -- B: activation payments
  id bigserial primary key, activation_id bigint not null unique references lc_kit_activations(id),
  fee int not null, gst int not null, total int not null, status text not null, rzp_payment_id text, refund_inr int not null default 0,
  at timestamptz default now(), updated_at timestamptz default now());
create table if not exists lc_kit_margin_ledger (  -- C: retailer / distributor margin
  id bigserial primary key, activation_id bigint not null references lc_kit_activations(id), party_id uuid not null,
  role text not null check (role in ('retailer','distributor')), amount int not null check (amount >= 0),
  state text not null default 'held' check (state in ('held','approved','paid','reversed')),
  release_at timestamptz not null, paid_utr text, paid_at timestamptz, created_at timestamptz default now(),
  unique (activation_id, role));
create table if not exists lc_kit_audit (
  id bigserial primary key, actor uuid, action text not null, obj text, data jsonb, at timestamptz default now());
create table if not exists lc_kit_rl (k text not null, w timestamptz not null, n int not null default 0, primary key (k, w));

do $$ declare t text; begin
  foreach t in array array['lc_kit_cfg','lc_kit_types','lc_kit_batches','lc_kits','lc_kit_items','lc_kit_moves','lc_kit_activations',
    'lc_kit_sales_ledger','lc_kit_pay_ledger','lc_kit_margin_ledger','lc_kit_audit','lc_kit_rl'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop; end $$;
revoke all on sequence lc_kit_seq_pvc, lc_kit_seq_nfc, lc_kit_seq_stk from anon, authenticated;

-- ---------- helpers ----------
create or replace function lc_kit_audit_log(p_action text, p_obj text, p_data jsonb) returns void
language sql security definer set search_path = public as $$
  insert into lc_kit_audit(actor, action, obj, data) values (auth.uid(), p_action, p_obj, p_data) $$;

create or replace function lc_kit_rate(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_w timestamptz := date_bin(p_window, now(), timestamptz '2026-01-01'); v_c int; begin
  insert into lc_kit_rl as r (k, w, n) values (p_key, v_w, 1) on conflict (k, w) do update set n = r.n + 1 returning r.n into v_c;
  if random() < 0.01 then delete from lc_kit_rl where lc_kit_rl.w < now() - interval '1 day'; end if;
  return v_c <= p_max; end $$;

create or replace function lc_kit_ip() returns text language plpgsql stable as $$
begin return coalesce(split_part(coalesce((current_setting('request.headers', true)::jsonb)->>'x-forwarded-for',''), ',', 1), 'na');
exception when others then return 'na'; end $$;

create or replace function lc_kit_code(n int) returns text language plpgsql set search_path = public, extensions as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(n); r text := ''; i int;
begin for i in 0..n-1 loop r := r || substr(a, (get_byte(b, i) % 31) + 1, 1); end loop; return r; end $$;

create or replace function lc_kit_fee(p_kind text) returns int language sql stable security definer set search_path = public as $$
  select case p_kind when 'pvc' then fee_pvc when 'nfc' then fee_nfc else fee_sticker end from lc_kit_cfg where id = 1 $$;

-- user's main published visiting card (the profile an activated item opens)
create or replace function lc_kit_user_design(p_uid uuid) returns uuid language sql stable security definer set search_path = public as $$
  select id from studio_designs where user_id = p_uid and product_type = 'visiting' and status = 'published'
   order by published_at nulls last, created_at limit 1 $$;

-- ---------- QR routing (permanent /n/{token}) ----------
create or replace function lc_kit_route(p_card uuid) returns text language plpgsql stable security definer set search_path = public as $$
declare it record; d uuid; s text; lc text; begin
  select i.*, c.token, c.design_id, c.user_id cu into it from lc_kit_items i join nfc_cards c on c.id = i.card_id where i.card_id = p_card;
  if it.id is null then return null; end if;
  if it.status = 'BLOCKED' then return 'blocked'; end if;
  if it.status = 'ACTIVE' and it.owner_user is not null then
    d := coalesce(it.design_id, lc_kit_user_design(it.owner_user));
    select slug, case when product_type = 'visiting' then lc_code end into s, lc from studio_designs where id = d and status = 'published';
    if s is not null then return '/v/' || coalesce(lc, s); end if;
  end if;
  return '/studio/activate/?t=' || it.token;   -- not active / replaced / active without a published card yet
end $$;

create or replace function nfc_resolve(p_token text, p_src text default 'link') returns text
language plpgsql security definer set search_path = public as $$
declare c record; s text; lc text; k text; begin
  select id, status, design_id into c from nfc_cards where token = lower(left(coalesce(p_token,''), 24));
  if c.id is null then return null; end if;
  insert into nfc_events(card_id, src) values (c.id, case when p_src in ('nfc','qr') then p_src else 'link' end);
  k := lc_kit_route(c.id);                 -- kit items (26 Dec 2026)
  if k is not null then return k; end if;
  if c.status <> 'active' then return 'blocked'; end if;
  select slug, case when product_type = 'visiting' then lc_code end into s, lc from studio_designs where id = c.design_id and status = 'published';
  if s is null then return 'pending'; end if; return '/v/' || coalesce(lc, s); end $$;

-- ---------- public info for the activation page (no personal data) ----------
create or replace function lc_kit_info(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := lower(regexp_replace(left(coalesce(p_token,''), 24), '[^a-z0-9]', '', 'g')); me uuid := auth.uid();
  k record; ty record; cf record; it record; items jsonb; self_item bigint := null; pend record; begin
  if not lc_kit_rate('info:' || lc_kit_ip(), 60, interval '1 minute') then return jsonb_build_object('error','slow'); end if;
  if char_length(t) < 8 then return jsonb_build_object('error','notfound'); end if;
  select * into cf from lc_kit_cfg where id = 1;
  select i.id, i.kit_id into it from lc_kit_items i join nfc_cards c on c.id = i.card_id where c.token = t;
  if it.id is not null then select * into k from lc_kits where id = it.kit_id; self_item := it.id;
  else select * into k from lc_kits where token = t; end if;
  if k.id is null then return jsonb_build_object('error','notfound'); end if;
  select * into ty from lc_kit_types where id = k.type_id;
  select coalesce(jsonb_agg(jsonb_build_object('code', i.item_code, 'kind', i.kind,
      'status', case when i.status in ('ACTIVATION_PENDING','PAYMENT_CONFIRMED') then 'PENDING' else i.status end,
      'fee', case when i.kind = 'sticker' and cf.stickers_free_with_card then 0 else lc_kit_fee(i.kind) end,
      'mine', (me is not null and i.owner_user = me), 'this', (i.id = self_item),
      'claimable', (i.status = 'ACTIVE' and i.owner_user is null)) order by i.kind = 'sticker', i.kind, i.id), '[]') into items
    from lc_kit_items i where i.kit_id = k.id;
  select code, status into pend from lc_kit_activations where kit_id = k.id and status = 'PENDING' and expires_at > now() and (me is not null and user_id = me) order by id desc limit 1;
  return jsonb_build_object('kit', k.kit_code, 'type', ty.name, 'type_code', ty.code, 'kit_status', k.status, 'items', items,
    'live', (cf.live or k.test), 'test', k.test, 'mode', ty.mode, 'bundle_fee', ty.bundle_fee, 'incl_gst', cf.fee_incl_gst, 'gst_pct', cf.gst_pct,
    'require_sms', cf.require_sms, 'login', me is not null, 'pending', case when pend.code is null then null else pend.code end,
    'stickers_free', cf.stickers_free_with_card);
end $$;

-- ---------- start an activation (self: logged-in customer; assisted: retailer holding the kit) ----------
create or replace function lc_kit_start(p_token text, p_items text[], p_name text, p_mobile text, p_email text, p_business text,
  p_consent boolean, p_idem text, p_assisted boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare me uuid := auth.uid(); t text := lower(regexp_replace(left(coalesce(p_token,''), 24), '[^a-z0-9]', '', 'g'));
  cf record; k record; ty record; it record; ids bigint[] := '{}'; fee int := 0; gst int; total int; mob text; em text; nm text;
  src text := 'SELF'; rt uuid := null; dist uuid := null; acode text; aid bigint; cards int := 0; ex record; uemail text; begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if not lc_kit_rate('start:' || me, 12, interval '1 hour') then return jsonb_build_object('error','slow'); end if;
  if p_idem is not null and char_length(p_idem) between 8 and 64 then
    select code, total, status into ex from lc_kit_activations where idem_key = p_idem;
    if ex.code is not null then return jsonb_build_object('ok', true, 'code', ex.code, 'total', ex.total, 'again', true); end if;
  end if;
  if coalesce(p_consent, false) is not true then return jsonb_build_object('error','consent'); end if;
  nm := left(btrim(coalesce(p_name,'')), 80); if char_length(nm) < 2 then return jsonb_build_object('error','name'); end if;
  mob := lc_m10(p_mobile); if mob is null or mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('error','mobile'); end if;
  em := nullif(lower(left(btrim(coalesce(p_email,'')), 120)), '');
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('error','email'); end if;
  select * into cf from lc_kit_cfg where id = 1;
  select k2.* into k from lc_kits k2 where k2.token = t or k2.id = (select i.kit_id from lc_kit_items i join nfc_cards c on c.id = i.card_id where c.token = t)
   for update;
  if k.id is null then return jsonb_build_object('error','notfound'); end if;
  if not (cf.live or k.test) then return jsonb_build_object('error','not_live'); end if;
  if k.status in ('BLOCKED','DAMAGED','RETURNED') then return jsonb_build_object('error','blocked'); end if;
  select * into ty from lc_kit_types where id = k.type_id;
  if coalesce(p_assisted, false) then
    if not (lc_rs_is(me) and k.retailer_id = me) and not studio_is_admin() then return jsonb_build_object('error','not_your_kit'); end if;
    src := 'RETAILER_ASSISTED'; rt := k.retailer_id;
  else
    if cf.require_sms and not exists (select 1 from studio_phone_verify v where v.user_id = me and v.phone = mob) then
      return jsonb_build_object('error','need_otp'); end if;
    rt := k.retailer_id;
  end if;
  dist := k.distributor_id;
  -- release stale pending holds on this kit
  update lc_kit_activations set status = 'CANCELLED', updated_at = now(), error = 'expired' where kit_id = k.id and status = 'PENDING' and expires_at <= now();
  update lc_kit_items i set status = coalesce(i.prev_status, 'SOLD'), activation_id = null, updated_at = now()
   where i.kit_id = k.id and i.status = 'ACTIVATION_PENDING' and not exists (select 1 from lc_kit_activations a where a.id = i.activation_id and a.status = 'PENDING');
  for it in select * from lc_kit_items where kit_id = k.id and item_code = any(coalesce(p_items, '{}')) for update loop
    if it.status in ('ACTIVE','BLOCKED','REPLACED','ACTIVATION_PENDING','PAYMENT_CONFIRMED') then return jsonb_build_object('error','item_taken','item',it.item_code); end if;
    ids := ids || it.id;
    if it.kind <> 'sticker' then cards := cards + 1; fee := fee + lc_kit_fee(it.kind);
    elsif not cf.stickers_free_with_card then fee := fee + lc_kit_fee('sticker'); end if;
  end loop;
  if coalesce(array_length(ids,1),0) = 0 or coalesce(array_length(ids,1),0) <> coalesce(array_length(p_items,1),0) then return jsonb_build_object('error','items'); end if;
  if cf.stickers_free_with_card and cards = 0 and not exists (select 1 from lc_kit_items where kit_id = k.id and kind <> 'sticker' and status = 'ACTIVE')
    then return jsonb_build_object('error','card_first'); end if;
  if ty.mode = 'bundle' and ty.bundle_fee is not null then
    if exists (select 1 from lc_kit_items where kit_id = k.id and kind <> 'sticker' and status = 'ACTIVE') then return jsonb_build_object('error','bundle_done'); end if;
    select coalesce(array_agg(id), '{}') into ids from lc_kit_items where kit_id = k.id and status not in ('ACTIVE','BLOCKED','REPLACED');
    fee := ty.bundle_fee;
  end if;
  if cf.fee_incl_gst then total := fee; gst := round(fee - fee / (1 + cf.gst_pct / 100.0));  fee := total - gst;
  else gst := round(fee * cf.gst_pct / 100.0); total := fee + gst; end if;
  if total < 1 then return jsonb_build_object('error','free'); end if;
  -- kit still on the shop's shelf: activating it counts as the shop's sale
  if k.status = 'RETAILER' then
    update lc_kits set status = 'SOLD', channel = 'OFFLINE', sold_at = now(), sold_by = me, updated_at = now() where id = k.id;
    update lc_kit_items set status = 'SOLD', updated_at = now() where kit_id = k.id and status = 'RETAILER';
    insert into lc_kit_moves(kit_id, move_type, from_status, to_status, by_user, note) values (k.id, 'SOLD', 'RETAILER', 'SOLD', me, 'at activation');
    insert into lc_kit_sales_ledger(kit_id, channel, retailer_id, distributor_id, by_user) values (k.id, 'OFFLINE', k.retailer_id, k.distributor_id, me) on conflict (kit_id) do nothing;
  end if;
  loop acode := 'KA' || lc_kit_code(10); exit when not exists (select 1 from lc_kit_activations where code = acode); end loop;
  insert into lc_kit_activations(code, kit_id, item_ids, source, channel, user_id, cust_name, cust_mobile, cust_email, cust_business, consent_at,
     retailer_id, distributor_id, fee, gst, total, idem_key, expires_at, test, created_by)
   values (acode, k.id, ids, src, coalesce(k.channel, case when rt is not null then 'OFFLINE' else 'ONLINE' end),
     case when src = 'SELF' then me end, nm, mob, em, nullif(left(btrim(coalesce(p_business,'')),80),''), now(),
     rt, dist, fee, gst, total, case when char_length(coalesce(p_idem,'')) between 8 and 64 then p_idem end,
     now() + make_interval(mins => cf.pending_minutes), k.test, me) returning id into aid;
  update lc_kit_items set prev_status = status, status = 'ACTIVATION_PENDING', activation_id = aid, updated_at = now() where id = any(ids);
  perform lc_kit_audit_log('start', acode, jsonb_build_object('kit', k.kit_code, 'items', ids, 'total', total, 'src', src));
  return jsonb_build_object('ok', true, 'code', acode, 'fee', fee, 'gst', gst, 'total', total);
end $$;

-- pay page for an activation code (no login: the code is a 12-char secret shown only to the starter)
create or replace function lc_kit_act_info(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; k record; ty record; begin
  if not lc_kit_rate('act:' || lc_kit_ip(), 60, interval '1 minute') then return jsonb_build_object('error','slow'); end if;
  select * into a from lc_kit_activations where code = upper(left(coalesce(p_code,''), 14));
  if a.id is null then return jsonb_build_object('error','notfound'); end if;
  select * into k from lc_kits where id = a.kit_id; select * into ty from lc_kit_types where id = k.type_id;
  return jsonb_build_object('code', a.code, 'status', case when a.status = 'PENDING' and a.expires_at <= now() then 'EXPIRED' else a.status end,
    'kit', k.kit_code, 'type', ty.name, 'fee', a.fee, 'gst', a.gst, 'total', a.total,
    'items', (select jsonb_agg(jsonb_build_object('code', item_code, 'kind', kind) order by kind = 'sticker', id) from lc_kit_items where id = any(a.item_ids)),
    'name', left(a.cust_name, 1) || repeat('•', greatest(char_length(a.cust_name) - 1, 0)),
    'mobile', '••••••' || right(a.cust_mobile, 4), 'source', a.source,
    'link', (select lc_kit_route(c.card_id) from lc_kit_items c where c.id = a.item_ids[1]));
end $$;

-- ---------- server only: payment verified -> activate (atomic, idempotent) ----------
create or replace function lc_kit_paid(p_rzp_order text, p_payment text, p_paise bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a record; cf record; ty record; it record; uid uuid; d uuid; bad boolean := false; rpct numeric; dpct numeric; begin
  select * into a from lc_kit_activations where rzp_order_id = p_rzp_order for update;
  if a.id is null then return jsonb_build_object('error','notfound'); end if;
  if a.status in ('ACTIVE','PAID') then return jsonb_build_object('ok', true, 'already', true, 'code', a.code); end if;
  if a.status in ('REFUNDED','CONFLICT') then return jsonb_build_object('error', lower(a.status)); end if;
  if p_paise is distinct from (a.total::bigint * 100) then
    update lc_kit_activations set error = 'amount ' || coalesce(p_paise::text,'null'), updated_at = now() where id = a.id;
    return jsonb_build_object('error','amount'); end if;
  if exists (select 1 from lc_kit_activations where rzp_payment_id = p_payment and id <> a.id) then return jsonb_build_object('error','payment_used'); end if;
  select * into cf from lc_kit_cfg where id = 1;
  update lc_kit_activations set status = 'PAID', rzp_payment_id = p_payment, paid_at = now(), updated_at = now() where id = a.id;
  insert into lc_kit_pay_ledger(activation_id, fee, gst, total, status, rzp_payment_id) values (a.id, a.fee, a.gst, a.total, 'PAID', p_payment)
    on conflict (activation_id) do update set status = 'PAID', rzp_payment_id = excluded.rzp_payment_id, updated_at = now();
  -- an expired hold may have been released and taken by someone else meanwhile
  for it in select * from lc_kit_items where id = any(a.item_ids) for update loop
    if it.status = 'ACTIVE' or it.status in ('BLOCKED','REPLACED') or (it.activation_id is distinct from a.id and it.status in ('ACTIVATION_PENDING','PAYMENT_CONFIRMED')) then bad := true; end if;
  end loop;
  if bad then
    update lc_kit_activations set status = 'CONFLICT', error = 'item no longer free, refund needed', updated_at = now() where id = a.id;
    update lc_kit_pay_ledger set status = 'REFUND_DUE', updated_at = now() where activation_id = a.id;
    perform lc_notify_admin('alert', '⚠️ किट एक्टिवेशन ' || a.code || ': भुगतान मिला पर कार्ड पहले से लिया हुआ', 'रिफ़ंड करें · ₹' || a.total, '/studio/kits/#acts', null);
    return jsonb_build_object('error','conflict');
  end if;
  uid := a.user_id;
  if uid is null and a.cust_email is not null then select id into uid from auth.users where lower(email) = a.cust_email limit 1; end if;
  if uid is null then select id into uid from studio_profiles where lc_m10(phone) = a.cust_mobile order by created_at limit 1; end if;
  d := case when uid is not null then lc_kit_user_design(uid) end;
  update lc_kit_items set status = 'ACTIVE', activation_id = a.id, owner_user = uid, owner_mobile = a.cust_mobile, owner_email = a.cust_email,
     owner_name = a.cust_name, activated_at = now(), updated_at = now() where id = any(a.item_ids);
  update nfc_cards c set status = 'active', user_id = uid, design_id = coalesce(c.design_id, d), activated_at = now()
   where c.id in (select card_id from lc_kit_items where id = any(a.item_ids));
  if cf.stickers_free_with_card then   -- stickers of the kit go live with the first card
    update nfc_cards c set status = 'active', user_id = uid, design_id = coalesce(c.design_id, d), activated_at = now()
     where c.id in (select card_id from lc_kit_items where kit_id = a.kit_id and kind = 'sticker' and status not in ('ACTIVE','BLOCKED','REPLACED'));
    update lc_kit_items set status = 'ACTIVE', activation_id = a.id, owner_user = uid, owner_mobile = a.cust_mobile, owner_email = a.cust_email,
       owner_name = a.cust_name, activated_at = now(), updated_at = now()
     where kit_id = a.kit_id and kind = 'sticker' and status not in ('ACTIVE','BLOCKED','REPLACED');
  end if;
  update lc_kits k set status = case when not exists (select 1 from lc_kit_items i where i.kit_id = k.id and i.status <> 'ACTIVE') then 'ACTIVE' else 'PARTIAL' end,
     updated_at = now() where id = a.kit_id;
  insert into lc_kit_moves(kit_id, move_type, to_status, to_party, by_user, note) values (a.kit_id, 'ACTIVATED', 'ACTIVE', uid, null, a.code);
  update lc_kit_activations set status = 'ACTIVE', activated_at = now(), user_id = coalesce(user_id, uid), updated_at = now() where id = a.id;
  select t.retailer_pct, t.distributor_pct into rpct, dpct from lc_kit_types t join lc_kits k on k.type_id = t.id where k.id = a.kit_id;
  if a.retailer_id is not null and coalesce(rpct,0) > 0 and not a.test then
    insert into lc_kit_margin_ledger(activation_id, party_id, role, amount, release_at)
     values (a.id, a.retailer_id, 'retailer', floor(a.fee * rpct / 100.0), now() + make_interval(days => cf.hold_days)) on conflict do nothing; end if;
  if a.distributor_id is not null and coalesce(dpct,0) > 0 and not a.test then
    insert into lc_kit_margin_ledger(activation_id, party_id, role, amount, release_at)
     values (a.id, a.distributor_id, 'distributor', floor(a.fee * dpct / 100.0), now() + make_interval(days => cf.hold_days)) on conflict do nothing; end if;
  insert into lc_kit_audit(action, obj, data) values ('activated', a.code, jsonb_build_object('payment', p_payment, 'user', uid, 'items', a.item_ids));
  if not a.test then perform lc_notify_admin('order', '✅ किट कार्ड चालू: ' || a.code || ' · ₹' || a.total, a.cust_name, '/studio/kits/#acts', null); end if;
  return jsonb_build_object('ok', true, 'code', a.code, 'user', uid);
end $$;

create or replace function lc_kit_failed(p_rzp_order text, p_reason text) returns void language sql security definer set search_path = public as $$
  update lc_kit_activations set error = left(p_reason, 200), updated_at = now() where rzp_order_id = p_rzp_order and status = 'PENDING' $$;

-- an item activated for a mobile/email with no account yet is taken by that person after login
create or replace function lc_kit_claim() returns int language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); em text; ph text; n int := 0; d uuid; begin
  if me is null then return 0; end if;
  select lower(email) into em from auth.users where id = me;
  select lc_m10(phone) into ph from studio_profiles where id = me;
  d := lc_kit_user_design(me);
  with c as (update lc_kit_items set owner_user = me, updated_at = now()
     where status = 'ACTIVE' and owner_user is null and ((em is not null and owner_email = em) or (ph is not null and owner_mobile = ph)) returning card_id)
  update nfc_cards set user_id = me, design_id = coalesce(design_id, d) where id in (select card_id from c);
  get diagnostics n = row_count;
  if n > 0 then update lc_kit_activations a set user_id = me where user_id is null and exists (select 1 from lc_kit_items i where i.activation_id = a.id and i.owner_user = me); end if;
  return n; end $$;

create or replace function lc_kit_my() returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); begin
  if me is null then return jsonb_build_object('error','login'); end if;
  perform lc_kit_claim();
  update nfc_cards c set design_id = lc_kit_user_design(me) where c.user_id = me and c.design_id is null and c.id in (select card_id from lc_kit_items where owner_user = me);
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('code', i.item_code, 'kind', i.kind, 'kit', k.kit_code,
     'link', 'https://livecard.in/n/' || c.token, 'at', i.activated_at, 'card', c.design_id is not null) order by i.activated_at desc)
     from lc_kit_items i join lc_kits k on k.id = i.kit_id join nfc_cards c on c.id = i.card_id where i.owner_user = me), '[]'),
    'has_card', lc_kit_user_design(me) is not null);
end $$;

-- ---------- retailer (existing active resellers) ----------
create or replace function lc_kit_rt_me() returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if not lc_rs_is(me) and not studio_is_admin() then return jsonb_build_object('error','not_retailer'); end if;
  return jsonb_build_object('name', (select name from lc_resellers where user_id = me),
    'live', (select live from lc_kit_cfg where id = 1),
    'stock', (select count(*) from lc_kits where retailer_id = me and status = 'RETAILER'),
    'sold', (select count(*) from lc_kits where retailer_id = me and status in ('SOLD','PARTIAL','ACTIVE')),
    'activated', (select count(*) from lc_kit_items i join lc_kits k on k.id = i.kit_id where k.retailer_id = me and i.status = 'ACTIVE' and i.kind <> 'sticker'),
    'pending', (select count(*) from lc_kit_activations where retailer_id = me and status = 'PENDING' and expires_at > now()),
    'sales_inr', (select coalesce(sum(total),0) from lc_kit_activations where retailer_id = me and status = 'ACTIVE' and not test),
    'margin', (select jsonb_build_object('held', coalesce(sum(amount) filter (where state = 'held'),0), 'approved', coalesce(sum(amount) filter (where state = 'approved'),0),
        'paid', coalesce(sum(amount) filter (where state = 'paid'),0)) from lc_kit_margin_ledger where party_id = me and role = 'retailer'),
    'kits', coalesce((select jsonb_agg(jsonb_build_object('kit', k.kit_code, 'token', k.token, 'type', t.name, 'status', k.status, 'sold_at', k.sold_at,
        'active', (select count(*) from lc_kit_items i where i.kit_id = k.id and i.status = 'ACTIVE' and i.kind <> 'sticker'),
        'cards', (select count(*) from lc_kit_items i where i.kit_id = k.id and i.kind <> 'sticker')) order by k.status <> 'RETAILER', k.updated_at desc)
       from lc_kits k join lc_kit_types t on t.id = k.type_id where k.retailer_id = me), '[]'),
    'acts', coalesce((select jsonb_agg(x order by x->>'at' desc) from (select jsonb_build_object('code', a.code, 'kit', k.kit_code, 'status',
        case when a.status = 'PENDING' and a.expires_at <= now() then 'EXPIRED' else a.status end, 'total', a.total, 'name', a.cust_name,
        'mobile', '••••••' || right(a.cust_mobile, 4), 'at', a.created_at) x from lc_kit_activations a join lc_kits k on k.id = a.kit_id
        where a.retailer_id = me order by a.id desc limit 100) q), '[]'));
end $$;

create or replace function lc_kit_rt_find(p_q text) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); q text := btrim(coalesce(p_q,'')); t text; k record; begin
  if me is null or (not lc_rs_is(me) and not studio_is_admin()) then return jsonb_build_object('error','not_retailer'); end if;
  t := lower(regexp_replace(regexp_replace(q, '^.*/(n|k)/', ''), '[^a-z0-9]', '', 'g'));
  select k2.* into k from lc_kits k2 where upper(k2.kit_code) = upper(q) or k2.token = t
     or k2.id = (select i.kit_id from lc_kit_items i join nfc_cards c on c.id = i.card_id where c.token = t or upper(i.item_code) = upper(q) limit 1) limit 1;
  if k.id is null then return jsonb_build_object('error','notfound'); end if;
  if k.retailer_id is distinct from me and not studio_is_admin() then return jsonb_build_object('error','not_your_kit'); end if;
  return lc_kit_info(k.token) || jsonb_build_object('token', k.token);
end $$;

create or replace function lc_kit_rt_sell(p_kit text, p_price int) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k record; begin
  if me is null or (not lc_rs_is(me) and not studio_is_admin()) then return jsonb_build_object('error','not_retailer'); end if;
  select * into k from lc_kits where upper(kit_code) = upper(btrim(coalesce(p_kit,''))) for update;
  if k.id is null then return jsonb_build_object('error','notfound'); end if;
  if k.retailer_id is distinct from me then return jsonb_build_object('error','not_your_kit'); end if;
  if k.status <> 'RETAILER' then return jsonb_build_object('error','status', 'status', k.status); end if;
  update lc_kits set status = 'SOLD', channel = 'OFFLINE', sold_at = now(), sold_by = me, updated_at = now() where id = k.id;
  update lc_kit_items set status = 'SOLD', updated_at = now() where kit_id = k.id and status = 'RETAILER';
  insert into lc_kit_moves(kit_id, move_type, from_status, to_status, by_user) values (k.id, 'SOLD', k.status, 'SOLD', me);
  insert into lc_kit_sales_ledger(kit_id, channel, price, retailer_id, distributor_id, by_user)
    values (k.id, 'OFFLINE', case when p_price between 0 and 100000 then p_price end, me, k.distributor_id, me) on conflict (kit_id) do nothing;
  perform lc_kit_audit_log('sell', k.kit_code, jsonb_build_object('price', p_price));
  return jsonb_build_object('ok', true, 'token', k.token);
end $$;

-- ---------- admin ----------
create or replace function lc_kit_admin_get() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  return jsonb_build_object('cfg', (select to_jsonb(c) from lc_kit_cfg c where id = 1),
    'types', (select jsonb_agg(to_jsonb(t) order by sort, code) from lc_kit_types t),
    'batches', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'no', b.batch_no, 'type', t.name, 'qty', b.qty, 'date', b.mfg_date, 'test', b.test, 'note', b.note) order by b.id desc)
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
        'acts', (select count(*) from lc_kit_activations a where a.retailer_id = r.user_id and a.status = 'ACTIVE')) order by r.name)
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
  update lc_kit_cfg set
    live = coalesce((p->>'live')::boolean, live), old_cards_on = coalesce((p->>'old_cards_on')::boolean, old_cards_on),
    fee_pvc = coalesce((p->>'fee_pvc')::int, fee_pvc), fee_nfc = coalesce((p->>'fee_nfc')::int, fee_nfc), fee_sticker = coalesce((p->>'fee_sticker')::int, fee_sticker),
    fee_incl_gst = coalesce((p->>'fee_incl_gst')::boolean, fee_incl_gst), gst_pct = coalesce((p->>'gst_pct')::numeric, gst_pct),
    stickers_free_with_card = coalesce((p->>'stickers_free_with_card')::boolean, stickers_free_with_card),
    require_sms = coalesce((p->>'require_sms')::boolean, require_sms), hold_days = coalesce((p->>'hold_days')::int, hold_days),
    pending_minutes = coalesce((p->>'pending_minutes')::int, pending_minutes), updated_at = now(), updated_by = auth.uid() where id = 1;
  perform lc_kit_audit_log('cfg', 'cfg', jsonb_build_object('before', o, 'set', p));
  return jsonb_build_object('ok', true);
exception when others then return jsonb_build_object('error','value', 'msg', sqlerrm); end $$;

create or replace function lc_kit_admin_type_save(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare tid uuid := nullif(p->>'id','')::uuid; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  if tid is null then
    insert into lc_kit_types(code, name, descr, pvc, nfc, stickers, kit_price, mode, bundle_fee, retailer_pct, distributor_pct, active, sort)
    values (upper(p->>'code'), p->>'name', p->>'descr', coalesce((p->>'pvc')::int,0), coalesce((p->>'nfc')::int,0), coalesce((p->>'stickers')::int,5),
      nullif(p->>'kit_price','')::int, coalesce(p->>'mode','per_card'), nullif(p->>'bundle_fee','')::int,
      coalesce(nullif(p->>'retailer_pct','')::numeric,0), coalesce(nullif(p->>'distributor_pct','')::numeric,0), coalesce((p->>'active')::boolean,true), coalesce((p->>'sort')::int,9))
    returning id into tid;
  else
    -- contents are fixed once kits of this type exist (printed boxes)
    if exists (select 1 from lc_kits where type_id = tid) and ((p ? 'pvc') or (p ? 'nfc') or (p ? 'stickers'))
       and exists (select 1 from lc_kit_types where id = tid and (pvc, nfc, stickers) is distinct from (coalesce((p->>'pvc')::int,pvc), coalesce((p->>'nfc')::int,nfc), coalesce((p->>'stickers')::int,stickers)))
      then return jsonb_build_object('error','contents_locked'); end if;
    update lc_kit_types set name = coalesce(p->>'name', name), descr = coalesce(p->>'descr', descr),
      pvc = coalesce((p->>'pvc')::int, pvc), nfc = coalesce((p->>'nfc')::int, nfc), stickers = coalesce((p->>'stickers')::int, stickers),
      kit_price = case when p ? 'kit_price' then nullif(p->>'kit_price','')::int else kit_price end, mode = coalesce(p->>'mode', mode),
      bundle_fee = case when p ? 'bundle_fee' then nullif(p->>'bundle_fee','')::int else bundle_fee end,
      retailer_pct = coalesce(nullif(p->>'retailer_pct','')::numeric, retailer_pct), distributor_pct = coalesce(nullif(p->>'distributor_pct','')::numeric, distributor_pct),
      active = coalesce((p->>'active')::boolean, active), sort = coalesce((p->>'sort')::int, sort), updated_at = now() where id = tid;
  end if;
  perform lc_kit_audit_log('type', tid::text, p);
  return jsonb_build_object('ok', true, 'id', tid);
exception when others then return jsonb_build_object('error','value', 'msg', sqlerrm); end $$;

create or replace function lc_kit_admin_make_batch(p_type uuid, p_qty int, p_note text, p_test boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ty record; bid bigint; bno text; s int; i int; j int; kid bigint; tk text; cid uuid; ppvc uuid; pnfc uuid; pstk uuid; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  if p_qty is null or p_qty < 1 or p_qty > 1000 then return jsonb_build_object('error','qty'); end if;
  select * into ty from lc_kit_types where id = p_type and active; if ty.id is null then return jsonb_build_object('error','type'); end if;
  select id into ppvc from nfc_products where slug = 'qr-pvc'; select id into pnfc from nfc_products where slug = 'nfc-qr-pvc';
  select id into pstk from nfc_products where slug = 'smart-tag';
  bno := (case when p_test then 'T' else 'B' end) || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-' || ty.code || '-' ||
         lpad((select count(*) + 1 from lc_kit_batches where batch_no like (case when p_test then 'T' else 'B' end) || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-%')::text, 2, '0');
  insert into lc_kit_batches(batch_no, type_id, qty, note, test, created_by) values (bno, ty.id, p_qty, left(p_note, 200), coalesce(p_test,false), auth.uid()) returning id into bid;
  select coalesce(max(serial), 0) into s from lc_kits where type_id = ty.id and test = coalesce(p_test,false);
  for i in 1..p_qty loop
    s := s + 1;
    loop tk := nfc_new_token(); exit when not exists (select 1 from lc_kits where token = tk); end loop;
    insert into lc_kits(kit_code, serial, token, batch_id, type_id, status, test)
      values ('LC-' || ty.code || '-' || case when p_test then 'T' else '' end || lpad(s::text, 6, '0'), s, tk, bid, ty.id, 'IN_STOCK', coalesce(p_test,false)) returning id into kid;
    for j in 1..ty.pvc loop
      insert into nfc_cards(token, product_id, status, label) values (nfc_new_token(), ppvc, 'unassigned', 'kit') returning id into cid;
      insert into lc_kit_items(item_code, kind, kit_id, card_id) values ('LC-PVC-' || lpad(nextval('lc_kit_seq_pvc')::text, 6, '0'), 'pvc', kid, cid); end loop;
    for j in 1..ty.nfc loop
      insert into nfc_cards(token, product_id, status, label) values (nfc_new_token(), pnfc, 'unassigned', 'kit') returning id into cid;
      insert into lc_kit_items(item_code, kind, kit_id, card_id) values ('LC-NFC-' || lpad(nextval('lc_kit_seq_nfc')::text, 6, '0'), 'nfc', kid, cid); end loop;
    for j in 1..ty.stickers loop
      insert into nfc_cards(token, product_id, status, label) values (nfc_new_token(), pstk, 'unassigned', 'kit') returning id into cid;
      insert into lc_kit_items(item_code, kind, kit_id, card_id) values ('LC-STK-' || lpad(nextval('lc_kit_seq_stk')::text, 6, '0'), 'sticker', kid, cid); end loop;
    insert into lc_kit_moves(kit_id, move_type, to_status, by_user, note) values (kid, 'MANUFACTURED', 'IN_STOCK', auth.uid(), bno);
  end loop;
  perform lc_kit_audit_log('batch', bno, jsonb_build_object('type', ty.code, 'qty', p_qty, 'test', p_test));
  return jsonb_build_object('ok', true, 'batch', bid, 'no', bno);
end $$;

-- rows for printing: kit labels + every item's permanent link
create or replace function lc_kit_admin_batch_rows(p_batch bigint) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  return jsonb_build_object('batch', (select to_jsonb(b) from lc_kit_batches b where id = p_batch),
    'kits', coalesce((select jsonb_agg(jsonb_build_object('kit', k.kit_code, 'kit_url', 'https://livecard.in/k/' || k.token, 'status', k.status,
      'items', (select jsonb_agg(jsonb_build_object('code', i.item_code, 'kind', i.kind, 'url', 'https://livecard.in/n/' || c.token, 'status', i.status) order by i.kind = 'sticker', i.kind, i.id)
                 from lc_kit_items i join nfc_cards c on c.id = i.card_id where i.kit_id = k.id)) order by k.serial)
      from lc_kits k where k.batch_id = p_batch), '[]'));
end $$;

create or replace function lc_kit_admin_assign(p_kits text[], p_retailer uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := 0; k record; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  if p_retailer is not null and not lc_rs_is(p_retailer) then return jsonb_build_object('error','retailer'); end if;
  for k in select * from lc_kits where upper(kit_code) = any(select upper(x) from unnest(p_kits) x) and status in ('IN_STOCK','RETAILER','DISTRIBUTOR') for update loop
    update lc_kits set retailer_id = p_retailer, status = case when p_retailer is null then 'IN_STOCK' else 'RETAILER' end, updated_at = now() where id = k.id;
    update lc_kit_items set status = case when p_retailer is null then 'IN_STOCK' else 'RETAILER' end, updated_at = now()
      where kit_id = k.id and status in ('IN_STOCK','RETAILER','DISTRIBUTOR');
    insert into lc_kit_moves(kit_id, move_type, from_status, to_status, to_party, by_user) values (k.id, case when p_retailer is null then 'WAREHOUSE_RETURN' else 'RETAILER_ASSIGNED' end, k.status, case when p_retailer is null then 'IN_STOCK' else 'RETAILER' end, p_retailer, auth.uid());
    n := n + 1; end loop;
  perform lc_kit_audit_log('assign', p_retailer::text, jsonb_build_object('kits', p_kits, 'n', n));
  return jsonb_build_object('ok', true, 'n', n);
end $$;

create or replace function lc_kit_admin_sell_online(p_kit text, p_price int, p_order text) returns jsonb language plpgsql security definer set search_path = public as $$
declare k record; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  select * into k from lc_kits where upper(kit_code) = upper(btrim(p_kit)) for update;
  if k.id is null then return jsonb_build_object('error','notfound'); end if;
  if k.status not in ('IN_STOCK') then return jsonb_build_object('error','status','status',k.status); end if;
  update lc_kits set status = 'SOLD', channel = 'ONLINE', sold_at = now(), sold_by = auth.uid(), order_ref = left(p_order, 60), updated_at = now() where id = k.id;
  update lc_kit_items set status = 'SOLD', updated_at = now() where kit_id = k.id and status = 'IN_STOCK';
  insert into lc_kit_moves(kit_id, move_type, from_status, to_status, by_user, note) values (k.id, 'SOLD', k.status, 'SOLD', auth.uid(), p_order);
  insert into lc_kit_sales_ledger(kit_id, channel, price, order_ref, by_user) values (k.id, 'ONLINE', p_price, left(p_order,60), auth.uid()) on conflict (kit_id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function lc_kit_admin_block(p_code text, p_block boolean, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare it record; k record; n int := 0; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  for it in select i.* from lc_kit_items i join lc_kits k2 on k2.id = i.kit_id where upper(i.item_code) = upper(btrim(p_code)) or upper(k2.kit_code) = upper(btrim(p_code)) for update of i loop
    if p_block then update lc_kit_items set prev_status = case when status = 'BLOCKED' then prev_status else status end, status = 'BLOCKED', updated_at = now() where id = it.id;
      update nfc_cards set status = 'blocked' where id = it.card_id;
    elsif it.status = 'BLOCKED' then update lc_kit_items set status = coalesce(prev_status, 'IN_STOCK'), updated_at = now() where id = it.id;
      update nfc_cards set status = case when coalesce(it.prev_status,'') = 'ACTIVE' then 'active' else 'unassigned' end where id = it.card_id; end if;
    n := n + 1; end loop;
  perform lc_kit_audit_log(case when p_block then 'block' else 'unblock' end, p_code, jsonb_build_object('reason', p_reason, 'n', n));
  return jsonb_build_object('ok', true, 'n', n);
end $$;

-- refund (money returned by hand in Razorpay first): cards go back to unactivated, margin reversed
create or replace function lc_kit_admin_refund(p_code text, p_note text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  select * into a from lc_kit_activations where code = upper(btrim(p_code)) for update;
  if a.id is null then return jsonb_build_object('error','notfound'); end if;
  if a.status not in ('ACTIVE','PAID','CONFLICT') then return jsonb_build_object('error','status','status',a.status); end if;
  if a.status <> 'CONFLICT' then
    update nfc_cards set status = 'unassigned', user_id = null, design_id = null, activated_at = null
      where id in (select card_id from lc_kit_items where activation_id = a.id and status = 'ACTIVE');
    update lc_kit_items set status = 'SOLD', owner_user = null, owner_mobile = null, owner_email = null, owner_name = null, activated_at = null, activation_id = null, updated_at = now()
      where activation_id = a.id and status = 'ACTIVE';
    update lc_kits k set status = case when exists (select 1 from lc_kit_items i where i.kit_id = k.id and i.status = 'ACTIVE') then 'PARTIAL' else 'SOLD' end, updated_at = now() where id = a.kit_id;
  end if;
  update lc_kit_activations set status = 'REFUNDED', error = left(p_note, 200), updated_at = now() where id = a.id;
  update lc_kit_pay_ledger set status = 'REFUNDED', refund_inr = a.total, updated_at = now() where activation_id = a.id;
  update lc_kit_margin_ledger set state = 'reversed' where activation_id = a.id and state in ('held','approved');
  insert into lc_kit_moves(kit_id, move_type, by_user, note) values (a.kit_id, 'REFUNDED', auth.uid(), a.code);
  perform lc_kit_audit_log('refund', a.code, jsonb_build_object('note', p_note, 'total', a.total));
  return jsonb_build_object('ok', true);
end $$;

-- replace a damaged/lost item with a new item of the same kind from stock: owner moves to the new item, old one REPLACED
create or replace function lc_kit_admin_replace(p_old text, p_new text, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; n record; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  select * into o from lc_kit_items where upper(item_code) = upper(btrim(p_old)) for update;
  select * into n from lc_kit_items where upper(item_code) = upper(btrim(p_new)) for update;
  if o.id is null or n.id is null then return jsonb_build_object('error','notfound'); end if;
  if o.kind <> n.kind then return jsonb_build_object('error','kind'); end if;
  if o.status <> 'ACTIVE' or n.status not in ('IN_STOCK','RETAILER','SOLD') then return jsonb_build_object('error','status'); end if;
  update lc_kit_items set status = 'ACTIVE', activation_id = o.activation_id, owner_user = o.owner_user, owner_mobile = o.owner_mobile, owner_email = o.owner_email,
     owner_name = o.owner_name, activated_at = now(), updated_at = now() where id = n.id;
  update nfc_cards nc set status = 'active', user_id = oc.user_id, design_id = oc.design_id, activated_at = now() from nfc_cards oc where nc.id = n.card_id and oc.id = o.card_id;
  update lc_kit_items set status = 'REPLACED', updated_at = now() where id = o.id;
  update nfc_cards set status = 'replaced', replaced_by = n.card_id where id = o.card_id;
  insert into nfc_replacements(old_card, new_card, reason) values (o.card_id, n.card_id, left(p_reason, 200));
  perform lc_kit_audit_log('replace', o.item_code, jsonb_build_object('new', n.item_code, 'reason', p_reason));
  return jsonb_build_object('ok', true);
end $$;

create or replace function lc_kit_admin_margin_pay(p_party uuid, p_utr text) returns jsonb language plpgsql security definer set search_path = public as $$
declare n int; s int; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  if char_length(btrim(coalesce(p_utr,''))) < 6 then return jsonb_build_object('error','utr'); end if;
  update lc_kit_margin_ledger set state = 'paid', paid_utr = btrim(p_utr), paid_at = now() where party_id = p_party and state = 'approved';
  get diagnostics n = row_count;
  perform lc_kit_audit_log('margin_paid', p_party::text, jsonb_build_object('utr', p_utr, 'rows', n));
  return jsonb_build_object('ok', true, 'rows', n);
end $$;

-- ---------- jobs ----------
create or replace function lc_kit_tick() returns jsonb language plpgsql security definer set search_path = public as $$
declare c int; m int; k text; p int; begin
  with x as (update lc_kit_activations set status = 'CANCELLED', error = coalesce(error, 'expired'), updated_at = now()
     where status = 'PENDING' and expires_at < now() - interval '2 days' returning id)
  select count(*) into c from x;
  update lc_kit_items i set status = coalesce(i.prev_status, 'SOLD'), activation_id = null, updated_at = now()
   where i.status = 'ACTIVATION_PENDING' and exists (select 1 from lc_kit_activations a where a.id = i.activation_id and a.status = 'CANCELLED');
  with y as (update lc_kit_margin_ledger g set state = 'approved' where state = 'held' and release_at <= now()
     and exists (select 1 from lc_kit_activations a where a.id = g.activation_id and a.status = 'ACTIVE') returning id) select count(*) into m from y;
  -- payments made after the browser closed: ask the edge function to check open orders
  select count(*) into p from lc_kit_activations where status = 'PENDING' and rzp_order_id is not null and created_at > now() - interval '3 days';
  if p > 0 then select fn_key into k from lc_print_cfg where id = 1;
    if k is not null then perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-kit-pay',
      body := jsonb_build_object('action','sync'), headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000); end if; end if;
  return jsonb_build_object('cancelled', c, 'approved', m, 'open', p);
end $$;

-- ---------- old named-card ordering switch ----------
create or replace function lc_kit_old_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.is_test, false) then return new; end if;
  if new.design_id = (select id from studio_designs where slug = 'livecard')
     and not (select old_cards_on from lc_kit_cfg where id = 1) and not studio_is_admin() then
    raise exception 'old_cards_off' using errcode = 'P0001';
  end if;
  return new; end $$;
create or replace trigger a_lc_kit_old_guard before insert on studio_store_orders for each row execute function lc_kit_old_guard();

create or replace function lc_kit_public() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('live', c.live, 'old_cards_on', c.old_cards_on, 'fee_pvc', c.fee_pvc, 'fee_nfc', c.fee_nfc, 'incl_gst', c.fee_incl_gst,
    'types', (select jsonb_agg(jsonb_build_object('code', code, 'name', name, 'descr', descr, 'pvc', pvc, 'nfc', nfc, 'stickers', stickers, 'kit_price', kit_price, 'mode', mode, 'bundle_fee', bundle_fee) order by sort)
       from lc_kit_types where active)) from lc_kit_cfg c where id = 1 $$;

-- ---------- grants ----------
revoke all on function lc_kit_audit_log(text,text,jsonb), lc_kit_rate(text,int,interval), lc_kit_ip(), lc_kit_code(int), lc_kit_fee(text),
  lc_kit_user_design(uuid), lc_kit_route(uuid), lc_kit_paid(text,text,bigint), lc_kit_failed(text,text), lc_kit_tick() from public, anon, authenticated;
grant execute on function lc_kit_paid(text,text,bigint), lc_kit_failed(text,text), lc_kit_tick() to service_role;
revoke all on function lc_kit_info(text), lc_kit_act_info(text), lc_kit_public(), lc_kit_start(text,text[],text,text,text,text,boolean,text,boolean), lc_kit_claim(), lc_kit_my(),
  lc_kit_rt_me(), lc_kit_rt_find(text), lc_kit_rt_sell(text,int), lc_kit_admin_get(), lc_kit_admin_cfg_save(jsonb), lc_kit_admin_type_save(jsonb),
  lc_kit_admin_make_batch(uuid,int,text,boolean), lc_kit_admin_batch_rows(bigint), lc_kit_admin_assign(text[],uuid), lc_kit_admin_sell_online(text,int,text),
  lc_kit_admin_block(text,boolean,text), lc_kit_admin_refund(text,text), lc_kit_admin_replace(text,text,text), lc_kit_admin_margin_pay(uuid,text) from public;
grant execute on function lc_kit_info(text), lc_kit_act_info(text), lc_kit_public() to anon, authenticated;
grant execute on function lc_kit_start(text,text[],text,text,text,text,boolean,text,boolean), lc_kit_claim(), lc_kit_my(),
  lc_kit_rt_me(), lc_kit_rt_find(text), lc_kit_rt_sell(text,int), lc_kit_admin_get(), lc_kit_admin_cfg_save(jsonb), lc_kit_admin_type_save(jsonb),
  lc_kit_admin_make_batch(uuid,int,text,boolean), lc_kit_admin_batch_rows(bigint), lc_kit_admin_assign(text[],uuid), lc_kit_admin_sell_online(text,int,text),
  lc_kit_admin_block(text,boolean,text), lc_kit_admin_refund(text,text), lc_kit_admin_replace(text,text,text), lc_kit_admin_margin_pay(uuid,text) to authenticated;

select cron.schedule('lc-kit-tick', '*/10 * * * *', $$select public.lc_kit_tick()$$);
