-- Kits polish (26 Dec 2026): shorter masked name on the pay page; a refund keeps the kit's stickers alive while another card of the kit is paid.
create or replace function lc_kit_act_info(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; k record; ty record; begin
  if not lc_kit_rate('act:' || lc_kit_ip(), 60, interval '1 minute') then return jsonb_build_object('error','slow'); end if;
  select * into a from lc_kit_activations where code = upper(left(coalesce(p_code,''), 14));
  if a.id is null then return jsonb_build_object('error','notfound'); end if;
  select * into k from lc_kits where id = a.kit_id; select * into ty from lc_kit_types where id = k.type_id;
  return jsonb_build_object('code', a.code, 'status', case when a.status = 'PENDING' and a.expires_at <= now() then 'EXPIRED' else a.status end,
    'kit', k.kit_code, 'type', ty.name, 'fee', a.fee, 'gst', a.gst, 'total', a.total,
    'items', (select jsonb_agg(jsonb_build_object('code', item_code, 'kind', kind) order by kind = 'sticker', id) from lc_kit_items where id = any(a.item_ids)),
    'name', left(a.cust_name, 1) || '•••', 'mobile', '••••••' || right(a.cust_mobile, 4), 'source', a.source,
    'link', (select lc_kit_route(c.card_id) from lc_kit_items c where c.id = a.item_ids[1]));
end $$;

create or replace function lc_kit_admin_refund(p_code text, p_note text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; other bigint; begin
  if not studio_is_admin() then return jsonb_build_object('error','admin'); end if;
  select * into a from lc_kit_activations where code = upper(btrim(p_code)) for update;
  if a.id is null then return jsonb_build_object('error','notfound'); end if;
  if a.status not in ('ACTIVE','PAID','CONFLICT') then return jsonb_build_object('error','status','status',a.status); end if;
  if a.status <> 'CONFLICT' then
    select i.activation_id into other from lc_kit_items i where i.kit_id = a.kit_id and i.kind <> 'sticker' and i.status = 'ACTIVE' and i.activation_id <> a.id limit 1;
    if other is not null then update lc_kit_items set activation_id = other, updated_at = now() where activation_id = a.id and kind = 'sticker' and status = 'ACTIVE'; end if;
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
