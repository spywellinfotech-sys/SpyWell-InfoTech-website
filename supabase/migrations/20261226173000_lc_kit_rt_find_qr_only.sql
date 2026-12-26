-- John 26 Dec 2026: "Kit id manual nahi dali jayegi Activate karte hue", "Vo sealed envelope me jayega". A kit found by typing its
-- kit number (from the envelope) can be sold from stock, but activation needs the card's own QR (LCK link or card token):
-- only then does the result carry the kit token that lc_kit_start needs, or the card link. (Applied as lc_kit_rt_find_qr_only(_fix).)
create or replace function public.lc_kit_rt_find(p_q text) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); q text := btrim(coalesce(p_q,'')); t text; lk text; kid bigint; k record; byqr boolean := false; info jsonb; begin
  if me is null or (not lc_rs_is(me) and not studio_is_admin()) then return jsonb_build_object('error','not_retailer'); end if;
  lk := upper(substring(q from '(?i)(LCK[A-Z0-9]{8})'));
  t := lower(regexp_replace(regexp_replace(q, '^.*/(n|k)/', ''), '[^a-z0-9]', '', 'g'));
  if lk is not null then select i.kit_id into kid from lc_kit_items i where upper(i.link_id) = lk limit 1; byqr := kid is not null; end if;
  if kid is null and q ~* '/(n|k)/' then
    select k2.id into kid from lc_kits k2 where k2.token = t limit 1;
    if kid is null then select i.kit_id into kid from lc_kit_items i join nfc_cards c on c.id = i.card_id where c.token = t limit 1; end if;
    byqr := kid is not null;
  end if;
  if kid is null then
    select k2.id into kid from lc_kits k2 where upper(k2.kit_code) = upper(q) limit 1;
    if kid is null then select i.kit_id into kid from lc_kit_items i where upper(i.item_code) = upper(q) limit 1; end if;
  end if;
  if kid is null then return jsonb_build_object('error','notfound'); end if;
  select * into k from lc_kits where id = kid;
  if k.retailer_id is distinct from me and not studio_is_admin() then return jsonb_build_object('error','not_your_kit'); end if;
  info := lc_kit_info(k.token);
  if byqr then return info || jsonb_build_object('token', k.token, 'by_qr', true); end if;
  return (info - 'link') || jsonb_build_object('by_qr', false,
    'items', coalesce((select jsonb_agg(x - 'url' - 'link' - 'token') from jsonb_array_elements(info->'items') x), '[]'));
end $function$;
