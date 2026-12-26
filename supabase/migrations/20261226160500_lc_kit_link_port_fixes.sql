-- 26 Dec 2026: fixes applied right after 20261226160000_lc_kit_link_port.sql
-- 1. the card a kit item opens lives on nfc_cards.design_id (lc_kit_items has no design column)
do $$ declare f record; src text; n0 text; begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('lc_kit_bind','lc_kit_admin_relink','lc_kit_port','lc_kit_info','lc_kit_paid') loop
    src := pg_get_functiondef(f.oid); n0 := src;
    if f.proname = 'lc_kit_bind' then
      src := replace(src, 'owner_user = p_user, design_id = p_design, activation_id = aid', 'owner_user = p_user, activation_id = aid');
    elsif f.proname = 'lc_kit_admin_relink' then
      src := replace(src, 'set owner_user = d.user_id, design_id = d.id, updated_at = now()', 'set owner_user = d.user_id, updated_at = now()');
    elsif f.proname = 'lc_kit_port' then
      src := replace(src, 'd := coalesce(o.design_id, lc_kit_user_design(me));', 'd := coalesce((select design_id from nfc_cards where id = o.card_id), lc_kit_user_design(me));');
    elsif f.proname = 'lc_kit_info' then
      src := replace(src, 'coalesce(oi.design_id, lc_kit_user_design(me))', 'coalesce((select nc.design_id from nfc_cards nc where nc.id = oi.card_id), lc_kit_user_design(me))');
    else
      src := replace(src, '(select design_id from lc_kit_items where id = a.port_old[1])', '(select nc.design_id from lc_kit_items oi join nfc_cards nc on nc.id = oi.card_id where oi.id = a.port_old[1])');
      src := replace(src, 'update lc_kit_items set design_id = d where id = any(a.item_ids);', 'update nfc_cards set design_id = d where id in (select card_id from lc_kit_items where id = any(a.item_ids));');
    end if;
    if src <> n0 then execute src; end if;
  end loop;
end $$;
-- 2. activation codes use lc_kit_code(10)
do $$ declare f record; src text; begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('lc_kit_bind','lc_kit_port') loop
    src := pg_get_functiondef(f.oid);
    if position('acode := lc_kit_code();' in src) > 0 then execute replace(src, 'acode := lc_kit_code();', 'acode := ''KA'' || lc_kit_code(10);'); end if;
  end loop;
end $$;
-- 3. an online buyer can link a real kit only after go-live (test kits always)
do $$ declare src text; begin
  select pg_get_functiondef(p.oid) into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'lc_kit_order_claim';
  if position('not_live' in src) = 0 then
    src := replace(src, '  if it.status not in (''IN_STOCK'',''RETAILER'',''SOLD'') then return jsonb_build_object(''error'',''status''); end if;',
      '  if it.status not in (''IN_STOCK'',''RETAILER'',''SOLD'') then return jsonb_build_object(''error'',''status''); end if;
  if not ((select live from lc_kit_cfg where id = 1) or (select test from lc_kits where id = it.kit_id)) then return jsonb_build_object(''error'',''not_live''); end if;');
    execute src;
  end if;
end $$;
