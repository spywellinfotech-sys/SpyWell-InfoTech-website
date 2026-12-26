alter table public.lc_kit_activations drop constraint if exists lc_kit_activations_source_check;
alter table public.lc_kit_activations add constraint lc_kit_activations_source_check check (source in ('SELF','RETAILER_ASSISTED','ONLINE_ORDER','PORT','ADMIN_LINK'));
alter table public.lc_kit_activations drop constraint if exists lc_kit_activations_total_check;
alter table public.lc_kit_activations add constraint lc_kit_activations_total_check check (total >= 1 or source in ('ONLINE_ORDER','PORT','ADMIN_LINK'));
alter table public.lc_kit_activations add column if not exists port_old bigint[];
alter table public.lc_kit_cfg add column if not exists port_fee int not null default 0 check (port_fee between 0 and 100000);

-- 26 Dec 2026 (John): "Kit id ka URL bane or LC ID pe redirect ho", "Fir LC id koi bhi ho",
-- "mujhe Unko bhi pehle se hi Ready kit Bhejni hai Kit sari ek bar print karwani hai".
-- Every kit card (and its stickers) carries one permanent Kit link: https://livecard.in/LCK7H2M9QX (8 random characters,
-- never changes). The server decides where it goes: Activate page before activation, the linked card's LC ID after.
-- Online buyers (PVC/NFC paid on the website) get any ready kit from stock: admin links it to the order, or the buyer
-- scans it and taps once; no second fee. Admin can re-link a kit card to any LC ID (replacement).

-- undo the 6-digit search branch (the separate 6-digit series is not used)
create or replace function public.studio_admin_customers(p_search text default '')
returns table(id uuid, full_name text, phone text, email text, created_at timestamptz, designs bigint, published bigint, user_no bigint, shares bigint, share_opens bigint, share_signups bigint, share_exempt text)
language plpgsql stable security definer set search_path to 'public' as $$
declare s text := btrim(coalesce(p_search,'')); n bigint;
begin
  if not public.studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  n := case when s ~* '^lc\s*-?\s*[0-9]{1,7}$' then regexp_replace(s,'[^0-9]','','g')::bigint
            when s ~ '^[0-9]{4,7}$' then s::bigint else null end;
  return query
    select p.id, p.full_name, p.phone, u.email::text, p.created_at,
           (select count(*) from studio_designs d where d.user_id=p.id),
           (select count(*) from studio_designs d where d.user_id=p.id and d.status='published'),
           p.user_no,
           (select count(*) from lc_share_log l where l.user_id=p.id),
           (select count(*) from lc_share_hits h where h.owner=p.id),
           (select count(*) from lc_referrals r where r.ref_user=p.id),
           lc_user_paid(p.id)
    from studio_profiles p join auth.users u on u.id=p.id
    where s='' or p.full_name ilike '%'||s||'%' or p.phone ilike '%'||s||'%' or u.email ilike '%'||s||'%'
       or (n is not null and (p.user_no = n or p.user_no_old = n))
    order by (n is not null and (p.user_no = n or p.user_no_old = n)) desc, p.created_at desc limit 300;
end $$;

alter table public.lc_kit_items add column if not exists link_id text;
create unique index if not exists lc_kit_items_link on public.lc_kit_items(lower(link_id)) where link_id is not null;
alter table public.lc_kit_activations add column if not exists order_id bigint;
create index if not exists lc_kit_act_order on public.lc_kit_activations(order_id) where order_id is not null;

create or replace function public.lc_kit_new_link() returns text language plpgsql volatile security definer set search_path = public as $$
declare a text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; c text; i int; begin
  loop
    c := 'LCK';
    for i in 1..8 loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
    exit when not exists (select 1 from lc_kit_items where lower(link_id) = lower(c))
          and not exists (select 1 from studio_designs where slug = lower(c))
          and not exists (select 1 from lc_slug_alias where old_slug = lower(c));
  end loop;
  return c;
end $$;
revoke execute on function public.lc_kit_new_link() from public, anon, authenticated;

update public.lc_kit_items set link_id = public.lc_kit_new_link() where link_id is null and kind in ('pvc','nfc');

-- the Kit link a kit item carries (stickers carry their kit's first card's link)
create or replace function public.lc_kit_item_link(p_item bigint) returns text language sql stable security definer set search_path = public as $$
  select coalesce(i.link_id, (select j.link_id from lc_kit_items j where j.kit_id = i.kit_id and j.link_id is not null order by j.kind = 'nfc', j.id limit 1))
  from lc_kit_items i where i.id = p_item
$$;
revoke execute on function public.lc_kit_item_link(bigint) from public, anon, authenticated;

-- livecard.in/LCK… is resolved by the same NFC/QR resolver
create or replace function public.nfc_resolve(p_token text, p_src text default 'link') returns text
language plpgsql security definer set search_path = public as $$
declare c record; s text; lc text; k text; t text := lower(left(coalesce(p_token,''), 24)); begin
  select id, status, design_id into c from nfc_cards where token = t;
  if c.id is null and t ~ '^lck[a-z0-9]{8}$' then
    select n.id, n.status, n.design_id into c from lc_kit_items i join nfc_cards n on n.id = i.card_id where lower(i.link_id) = t;
  end if;
  if c.id is null then return null; end if;
  insert into nfc_events(card_id, src) values (c.id, case when p_src in ('nfc','qr') then p_src else 'link' end);
  k := lc_kit_route(c.id);                 -- kit items (26 Dec 2026)
  if k is not null then return k; end if;
  if c.status <> 'active' then return 'blocked'; end if;
  select slug, case when product_type = 'visiting' then lc_code end into s, lc from studio_designs where id = c.design_id and status = 'published';
  if s is null then return 'pending'; end if; return '/v/' || coalesce(lc, s); end $$;

-- new batches: every card gets its Kit link
CREATE OR REPLACE FUNCTION public.lc_kit_admin_make_batch(p_type uuid, p_qty integer, p_note text, p_test boolean DEFAULT false)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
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
      insert into lc_kit_items(item_code, kind, kit_id, card_id, link_id) values ('LC-PVC-' || lpad(nextval('lc_kit_seq_pvc')::text, 6, '0'), 'pvc', kid, cid, lc_kit_new_link()); end loop;
    for j in 1..ty.nfc loop
      insert into nfc_cards(token, product_id, status, label) values (nfc_new_token(), pnfc, 'unassigned', 'kit') returning id into cid;
      insert into lc_kit_items(item_code, kind, kit_id, card_id, link_id) values ('LC-NFC-' || lpad(nextval('lc_kit_seq_nfc')::text, 6, '0'), 'nfc', kid, cid, lc_kit_new_link()); end loop;
    for j in 1..ty.stickers loop
      insert into nfc_cards(token, product_id, status, label) values (nfc_new_token(), pstk, 'unassigned', 'kit') returning id into cid;
      insert into lc_kit_items(item_code, kind, kit_id, card_id) values ('LC-STK-' || lpad(nextval('lc_kit_seq_stk')::text, 6, '0'), 'sticker', kid, cid); end loop;
    insert into lc_kit_moves(kit_id, move_type, to_status, by_user, note) values (kid, 'MANUFACTURED', 'IN_STOCK', auth.uid(), bno);
  end loop;
  perform lc_kit_audit_log('batch', bno, jsonb_build_object('type', ty.code, 'qty', p_qty, 'test', p_test));
  return jsonb_build_object('ok', true, 'batch', bid, 'no', bno);
end $function$;

-- print rows: the printed QR / NFC link is the Kit link
CREATE OR REPLACE FUNCTION public.lc_kit_admin_batch_rows(p_batch bigint)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  return jsonb_build_object('batch', (select to_jsonb(b) from lc_kit_batches b where id = p_batch),
    'kits', coalesce((select jsonb_agg(jsonb_build_object('kit', k.kit_code, 'kit_url', 'https://livecard.in/k/' || k.token, 'status', k.status,
      'link', (select string_agg(j.link_id, ', ' order by j.kind = 'nfc', j.id) from lc_kit_items j where j.kit_id = k.id and j.link_id is not null),
      'items', (select jsonb_agg(jsonb_build_object('code', i.item_code, 'kind', i.kind, 'link', lc_kit_item_link(i.id),
                   'url', coalesce('https://livecard.in/' || lc_kit_item_link(i.id), 'https://livecard.in/n/' || c.token),
                   'status', i.status) order by i.kind = 'sticker', i.kind, i.id)
                 from lc_kit_items i join nfc_cards c on c.id = i.card_id where i.kit_id = k.id)) order by k.serial)
      from lc_kits k where k.batch_id = p_batch), '[]'));
end $function$;

-- link one kit card (+ its stickers if none active yet) to a user's card, with no fee (online order / admin re-link)
create or replace function public.lc_kit_bind(p_item bigint, p_user uuid, p_design uuid, p_source text, p_order bigint, p_by uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it record; k record; acode text; aid bigint; sticker_ids bigint[]; begin
  select * into it from lc_kit_items where id = p_item for update;
  if it.id is null or it.kind = 'sticker' then return jsonb_build_object('error','notfound'); end if;
  select * into k from lc_kits where id = it.kit_id for update;
  loop acode := lc_kit_code(); exit when not exists (select 1 from lc_kit_activations where code = acode); end loop;
  select coalesce(array_agg(id), '{}') into sticker_ids from lc_kit_items
    where kit_id = it.kit_id and kind = 'sticker' and status not in ('ACTIVE','BLOCKED');
  insert into lc_kit_activations(code, kit_id, item_ids, user_id, fee, gst, total, status, source, test, order_id, paid_at, activated_at, consent_at, idem_key, expires_at, created_by)
    values (acode, it.kit_id, array[it.id] || sticker_ids, p_user, 0, 0, 0, 'ACTIVE', p_source, k.test, p_order, now(), now(), now(), 'bind:' || acode, now(), p_by)
    returning id into aid;
  update lc_kit_items set status = 'ACTIVE', owner_user = p_user, design_id = p_design, activation_id = aid, activated_at = now(), updated_at = now()
    where id = any(array[it.id] || sticker_ids);
  update nfc_cards set status = 'active', user_id = p_user, design_id = p_design, activated_at = now()
    where id in (select card_id from lc_kit_items where id = any(array[it.id] || sticker_ids));
  update lc_kits set status = case when exists (select 1 from lc_kit_items i where i.kit_id = k.id and i.kind <> 'sticker' and i.status <> 'ACTIVE') then 'PARTIAL' else 'ACTIVE' end,
     channel = coalesce(channel, case when p_order is not null then 'ONLINE' else channel end),
     sold_at = coalesce(sold_at, now()), updated_at = now() where id = k.id;
  insert into lc_kit_moves(kit_id, move_type, from_status, to_status, by_user, note)
    values (k.id, 'LINKED', k.status, 'ACTIVE', p_by, p_source || coalesce(' order ' || p_order, ''));
  perform lc_kit_audit_log('bind', it.item_code, jsonb_build_object('user', p_user, 'order', p_order, 'source', p_source));
  return jsonb_build_object('ok', true, 'code', acode, 'link', lc_kit_route(it.card_id));
end $$;
revoke execute on function public.lc_kit_bind(bigint, uuid, uuid, text, bigint, uuid) from public, anon, authenticated;

-- paid website card orders (PVC / NFC) that still wait for a kit
create or replace function public.lc_kit_order_kind(p_order bigint) returns text language sql stable security definer set search_path = public as $$
  select case when coalesce(nfc_write, false) then 'nfc' else 'pvc' end from studio_store_orders where id = p_order
$$;
revoke execute on function public.lc_kit_order_kind(bigint) from public, anon, authenticated;

create or replace function public.lc_kit_order_open(p_order bigint) returns int language sql stable security definer set search_path = public as $$
  select greatest(0, coalesce((select sum(greatest(1, coalesce((x->>'q')::int, 1))) from studio_store_orders o, jsonb_array_elements(o.items) x where o.id = p_order), 1)::int
         - (select count(*) from lc_kit_activations a where a.order_id = p_order and a.status = 'ACTIVE')::int)
$$;
revoke execute on function public.lc_kit_order_open(bigint) from public, anon, authenticated;

create or replace function public.lc_kit_admin_orders() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  return jsonb_build_object('orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'code', o.code, 'name', o.cust_name, 'city', o.cust_city,
      'kind', lc_kit_order_kind(o.id), 'open', lc_kit_order_open(o.id), 'test', o.is_test, 'at', coalesce(o.paid_at, o.created_at),
      'lc', (select lc_code from studio_designs d where d.id = o.print_design_id),
      'kits', (select jsonb_agg(jsonb_build_object('kit', k.kit_code, 'link', i.link_id)) from lc_kit_activations a join lc_kit_items i on i.id = a.item_ids[1] join lc_kits k on k.id = a.kit_id where a.order_id = o.id and a.status = 'ACTIVE'))
      order by o.id desc)
    from studio_store_orders o
    where o.status in ('ok','sent','done') and o.print_design_id is not null and o.created_at > now() - interval '120 days'), '[]'));
end $$;

-- admin: ship a ready kit against a paid online order (scan or type the Kit link / kit code)
create or replace function public.lc_kit_admin_ship_order(p_order bigint, p_kit text) returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; q text := btrim(coalesce(p_kit,'')); lk text; it record; kd text; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  select * into o from studio_store_orders where id = p_order for update;
  if o.id is null then return jsonb_build_object('error','order'); end if;
  if o.status not in ('ok','sent','done') then return jsonb_build_object('error','not_paid'); end if;
  if o.print_design_id is null or coalesce(o.buyer_id, (select user_id from studio_designs where id = o.print_design_id)) is null then return jsonb_build_object('error','no_card'); end if;
  if lc_kit_order_open(o.id) < 1 then return jsonb_build_object('error','already'); end if;
  kd := lc_kit_order_kind(o.id);
  lk := upper(substring(q from '(?i)(LCK[A-Z0-9]{8})'));
  select i.* into it from lc_kit_items i join lc_kits k on k.id = i.kit_id
   where i.kind = kd and i.status in ('IN_STOCK','RETAILER','SOLD')
     and ((lk is not null and upper(i.link_id) = lk) or upper(k.kit_code) = upper(q) or upper(i.item_code) = upper(q))
   order by i.id limit 1;
  if it.id is null then
    if exists (select 1 from lc_kit_items i join lc_kits k on k.id = i.kit_id where (lk is not null and upper(i.link_id) = lk) or upper(k.kit_code) = upper(q)) then
      return jsonb_build_object('error','kit_mismatch', 'need', kd); end if;
    return jsonb_build_object('error','kit_notfound'); end if;
  if (select test from lc_kits where id = it.kit_id) and not coalesce(o.is_test, false) then return jsonb_build_object('error','test_kit'); end if;
  return lc_kit_bind(it.id, coalesce(o.buyer_id, (select user_id from studio_designs where id = o.print_design_id)), o.print_design_id, 'ONLINE_ORDER', o.id, auth.uid());
end $$;

-- buyer scans the kit that came with their online order: one tap links it, no fee
create or replace function public.lc_kit_order_claim(p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t text := lower(regexp_replace(left(coalesce(p_token,''), 24), '[^a-z0-9]', '', 'g')); it record; o record; begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if not lc_kit_rate('oclaim:' || me, 20, interval '10 minutes') then return jsonb_build_object('error','slow'); end if;
  select i.* into it from lc_kit_items i join nfc_cards c on c.id = i.card_id where c.token = t and i.kind <> 'sticker';
  if it.id is null then return jsonb_build_object('error','notfound'); end if;
  if it.status not in ('IN_STOCK','RETAILER','SOLD') then return jsonb_build_object('error','status'); end if;
  select so.* into o from studio_store_orders so
   where so.buyer_id = me and so.status in ('ok','sent','done') and so.print_design_id is not null
     and lc_kit_order_kind(so.id) = it.kind and lc_kit_order_open(so.id) > 0
     and coalesce(so.is_test, false) = (select test from lc_kits where id = it.kit_id)
   order by so.id limit 1 for update;
  if o.id is null then return jsonb_build_object('error','no_order'); end if;
  return lc_kit_bind(it.id, me, o.print_design_id, 'ONLINE_ORDER', o.id, me);
end $$;
grant execute on function public.lc_kit_order_claim(text) to authenticated;

-- admin: point a kit card to any LC ID (replacement, mistakes)
create or replace function public.lc_kit_admin_relink(p_kit text, p_lc text) returns jsonb language plpgsql security definer set search_path = public as $$
declare q text := btrim(coalesce(p_kit,'')); lk text; it record; d record; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  lk := upper(substring(q from '(?i)(LCK[A-Z0-9]{8})'));
  select i.* into it from lc_kit_items i where i.kind <> 'sticker' and ((lk is not null and upper(i.link_id) = lk) or upper(i.item_code) = upper(q)) limit 1;
  if it.id is null then return jsonb_build_object('error','kit_notfound'); end if;
  select id, user_id into d from studio_designs where upper(lc_code) = upper(btrim(coalesce(p_lc,''))) and product_type = 'visiting' and status = 'published' limit 1;
  if d.id is null then select dd.id, dd.user_id into d from lc_slug_alias a join studio_designs dd on dd.id = a.design_id where a.old_slug = lower(btrim(coalesce(p_lc,''))) and a.product_type = 'visiting' limit 1; end if;
  if d.id is null then return jsonb_build_object('error','lc_notfound'); end if;
  if it.status = 'ACTIVE' then
    update lc_kit_items set owner_user = d.user_id, design_id = d.id, updated_at = now() where activation_id = it.activation_id and status = 'ACTIVE';
    update nfc_cards set user_id = d.user_id, design_id = d.id where id in (select card_id from lc_kit_items where activation_id = it.activation_id and status = 'ACTIVE');
    update lc_kit_activations set user_id = d.user_id, updated_at = now() where id = it.activation_id;
    insert into lc_kit_moves(kit_id, move_type, by_user, note) values (it.kit_id, 'RELINKED', auth.uid(), upper(p_lc));
    perform lc_kit_audit_log('relink', it.item_code, jsonb_build_object('lc', upper(p_lc)));
    return jsonb_build_object('ok', true, 'link', lc_kit_route(it.card_id));
  end if;
  if it.status in ('BLOCKED','REPLACED') then return jsonb_build_object('error','status'); end if;
  return lc_kit_bind(it.id, d.user_id, d.id, 'ADMIN_LINK', null, auth.uid());
end $$;

-- activation page: tell a logged-in online buyer that their fee is already paid
do $$ declare src text; begin
  select pg_get_functiondef(p.oid) into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'lc_kit_info';
  src := replace(src, '''stickers_free'', cf.stickers_free_with_card);',
    '''stickers_free'', cf.stickers_free_with_card, ''link'', (select lc_kit_item_link(coalesce(self_item, 0))),
    ''order_paid'', case when me is null or self_item is null then null else (select so.code from studio_store_orders so
       where so.buyer_id = me and so.status in (''ok'',''sent'',''done'') and so.print_design_id is not null
         and lc_kit_order_kind(so.id) = (select kind from lc_kit_items where id = self_item) and lc_kit_order_open(so.id) > 0
         and coalesce(so.is_test, false) = k.test order by so.id limit 1) end);');
  execute src;
end $$;

-- buyer list shows the Kit link
do $$ declare src text; begin
  select pg_get_functiondef(p.oid) into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'lc_kit_my';
  src := replace(src, '''link'', ''https://livecard.in/n/'' || c.token', '''link'', coalesce(''https://livecard.in/'' || lc_kit_item_link(i.id), ''https://livecard.in/n/'' || c.token)');
  execute src;
end $$;

-- retailer search accepts the Kit link
CREATE OR REPLACE FUNCTION public.lc_kit_rt_find(p_q text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); q text := btrim(coalesce(p_q,'')); t text; lk text; k record; begin
  if me is null or (not lc_rs_is(me) and not studio_is_admin()) then return jsonb_build_object('error','not_retailer'); end if;
  lk := upper(substring(q from '(?i)(LCK[A-Z0-9]{8})'));
  t := lower(regexp_replace(regexp_replace(q, '^.*/(n|k)/', ''), '[^a-z0-9]', '', 'g'));
  select k2.* into k from lc_kits k2 where upper(k2.kit_code) = upper(q) or k2.token = t
     or k2.id = (select i.kit_id from lc_kit_items i join nfc_cards c on c.id = i.card_id
                 where c.token = t or upper(i.item_code) = upper(q) or (lk is not null and upper(i.link_id) = lk) limit 1) limit 1;
  if k.id is null then return jsonb_build_object('error','notfound'); end if;
  if k.retailer_id is distinct from me and not studio_is_admin() then return jsonb_build_object('error','not_your_kit'); end if;
  return lc_kit_info(k.token) || jsonb_build_object('token', k.token);
end $function$;

grant execute on function public.lc_kit_admin_orders(), public.lc_kit_admin_ship_order(bigint, text), public.lc_kit_admin_relink(text, text) to authenticated;

-- ---------- portability: a new kit card takes the place of a damaged one, same LC ID ----------
create or replace function public.lc_kit_replace_old(p_old bigint[], p_by uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update nfc_cards set status = 'replaced' where id in (select card_id from lc_kit_items where id = any(p_old) and kind <> 'sticker' and status = 'ACTIVE');
  update lc_kit_items set status = 'REPLACED', updated_at = now() where id = any(p_old) and kind <> 'sticker' and status = 'ACTIVE';
  insert into lc_kit_moves(kit_id, move_type, by_user, note) select distinct kit_id, 'REPLACED', p_by, 'ported' from lc_kit_items where id = any(p_old);
end $$;
revoke execute on function public.lc_kit_replace_old(bigint[], uuid) from public, anon, authenticated;

create or replace function public.lc_kit_port(p_token text, p_old text) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t text := lower(regexp_replace(left(coalesce(p_token,''), 24), '[^a-z0-9]', '', 'g'));
  q text := btrim(coalesce(p_old,'')); it record; o record; k record; cf record; d uuid; r jsonb; acode text; fee int; gst int; begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if not lc_kit_rate('port:' || me, 10, interval '10 minutes') then return jsonb_build_object('error','slow'); end if;
  select * into cf from lc_kit_cfg where id = 1;
  select i.* into it from lc_kit_items i join nfc_cards c on c.id = i.card_id where c.token = t and i.kind <> 'sticker' for update;
  if it.id is null then return jsonb_build_object('error','notfound'); end if;
  select * into k from lc_kits where id = it.kit_id;
  if not (cf.live or k.test) then return jsonb_build_object('error','not_live'); end if;
  if it.status not in ('IN_STOCK','RETAILER','SOLD') then return jsonb_build_object('error','item_taken'); end if;
  select i.* into o from lc_kit_items i where i.owner_user = me and i.status = 'ACTIVE' and i.kind <> 'sticker' and i.id <> it.id
     and (upper(i.item_code) = upper(q) or upper(i.link_id) = upper(q)) for update;
  if o.id is null then return jsonb_build_object('error','no_old'); end if;
  d := coalesce(o.design_id, lc_kit_user_design(me));
  if coalesce(cf.port_fee, 0) <= 0 then
    r := lc_kit_bind(it.id, me, d, 'PORT', null, me);
    if r ? 'error' then return r; end if;
    update lc_kit_activations set port_old = array[o.id] where code = r->>'code';
    perform lc_kit_replace_old(array[o.id], me);
    perform lc_kit_audit_log('port', it.item_code, jsonb_build_object('old', o.item_code, 'user', me));
    return r || jsonb_build_object('free', true);
  end if;
  -- paid replacement: normal payment page, then the same swap
  fee := cf.port_fee; gst := case when cf.fee_incl_gst then fee - round(fee / (1 + cf.gst_pct / 100.0)) else round(fee * cf.gst_pct / 100.0) end;
  loop acode := lc_kit_code(); exit when not exists (select 1 from lc_kit_activations where code = acode); end loop;
  update lc_kit_activations set status = 'CANCELLED', updated_at = now()
   where user_id = me and source = 'PORT' and status = 'PENDING' and it.id = any(item_ids);
  insert into lc_kit_activations(code, kit_id, item_ids, source, user_id, cust_name, cust_mobile, cust_email, consent_at, fee, gst, total, status, expires_at, test, port_old, idem_key, created_by)
    select acode, it.kit_id, array[it.id], 'PORT', me, coalesce(o.owner_name, p.full_name), coalesce(o.owner_mobile, lc_m10(p.phone)), coalesce(o.owner_email, lower(u.email)), now(),
           case when cf.fee_incl_gst then fee - gst else fee end, gst, case when cf.fee_incl_gst then fee else fee + gst end,
           'PENDING', now() + make_interval(mins => cf.pending_minutes), k.test, array[o.id], 'port:' || acode, me
      from auth.users u left join studio_profiles p on p.id = u.id where u.id = me;
  update lc_kit_items set status = 'ACTIVATION_PENDING', activation_id = (select id from lc_kit_activations where code = acode), updated_at = now() where id = it.id;
  return jsonb_build_object('ok', true, 'code', acode, 'total', case when cf.fee_incl_gst then fee else fee + gst end);
end $$;
grant execute on function public.lc_kit_port(text, text) to authenticated;

-- paid replacement: after payment the new card takes the old one's LC ID and the old card is closed
do $$ declare src text; begin
  select pg_get_functiondef(p.oid) into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'lc_kit_paid';
  src := replace(src, '  d := case when uid is not null then lc_kit_user_design(uid) end;',
    '  d := case when uid is not null then lc_kit_user_design(uid) end;
  if a.port_old is not null then d := coalesce((select design_id from lc_kit_items where id = a.port_old[1]), d); end if;');
  src := replace(src, '  insert into lc_kit_audit(action, obj, data) values (''activated'',',
    '  if a.port_old is not null then
    update lc_kit_items set design_id = d where id = any(a.item_ids);
    perform lc_kit_replace_old(a.port_old, uid);
  end if;
  insert into lc_kit_audit(action, obj, data) values (''activated'',');
  if position('a.port_old' in src) = 0 then raise exception 'lc_kit_paid patch failed'; end if;
  execute src;
end $$;

-- activation page: list a logged-in owner's active kit cards that a new card can replace, and the replacement fee
do $$ declare src text; begin
  select pg_get_functiondef(p.oid) into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'lc_kit_info';
  src := replace(src, '''order_paid'', case when me is null',
    '''port_fee'', cf.port_fee,
    ''port'', case when me is null then null else (select jsonb_agg(jsonb_build_object(''code'', oi.item_code, ''kind'', oi.kind, ''link'', oi.link_id,
        ''lc'', (select dd.lc_code from studio_designs dd where dd.id = coalesce(oi.design_id, lc_kit_user_design(me))), ''at'', oi.activated_at) order by oi.activated_at desc)
       from lc_kit_items oi where oi.owner_user = me and oi.status = ''ACTIVE'' and oi.kind <> ''sticker'' and oi.kit_id <> k.id) end,
    ''order_paid'', case when me is null');
  if position('''port_fee''' in src) = 0 then raise exception 'lc_kit_info patch failed'; end if;
  execute src;
end $$;

-- admin settings: replacement fee
do $$ declare src text; begin
  select pg_get_functiondef(p.oid) into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'lc_kit_admin_cfg_save';
  src := replace(src, 'pending_minutes = coalesce((p->>''pending_minutes'')::int, pending_minutes),',
    'pending_minutes = coalesce((p->>''pending_minutes'')::int, pending_minutes), port_fee = coalesce((p->>''port_fee'')::int, port_fee),');
  if position('port_fee' in src) = 0 then raise exception 'cfg patch failed'; end if;
  execute src;
end $$;
