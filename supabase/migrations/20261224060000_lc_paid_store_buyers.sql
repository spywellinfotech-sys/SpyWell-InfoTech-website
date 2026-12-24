-- 24 Dec 2026 John: "Jo card kharid le usko popup band ho jaye". A PVC/NFC card bought in LiveCard's own store
-- (studio_store_orders on the 'livecard' store, paid or confirmed, not test/cancelled) now counts as a card buyer in
-- lc_user_paid -> lc_share_status().exempt, so the buy-card popup (and the share ask) never shows to them.
-- Matched by buyer account, or by the order mobile = the user's profile mobile (guest checkout).
create or replace function public.lc_user_paid(p_uid uuid)
 returns text language plpgsql stable security definer set search_path to 'public'
as $function$
declare ph text;
begin
  if p_uid is null then return null; end if;
  if exists (select 1 from studio_subs s join studio_designs d on d.id = s.design_id
             where d.user_id = p_uid and s.paid_until is not null
               and now() <= s.paid_until + make_interval(days => studio_sub_grace())
               and (exists (select 1 from studio_pub_orders o where o.design_id = s.design_id and o.paid_at is not null)
                    or exists (select 1 from studio_manual_pays m where m.design_id = s.design_id
                               and lower(coalesce(m.status,'')) in ('approved','paid','done','accepted'))
                    or exists (select 1 from studio_audit a where a.action = 'set_plan' and a.target = s.design_id::text))
            ) then return 'plan'; end if;
  if exists (select 1 from nfc_orders o where o.user_id = p_uid and o.paid_at is not null
             and coalesce(o.status,'') not in ('cancelled','canceled','refunded','failed')) then return 'card'; end if;
  if exists (select 1 from nfc_entitlements e where e.user_id = p_uid
             and coalesce(e.status,'') not in ('revoked','cancelled','canceled','refunded')) then return 'card'; end if;
  if exists (select 1 from card_orders c join studio_designs d on d.slug = c.slug
             where d.user_id = p_uid and c.paid_at is not null) then return 'card'; end if;
  if exists (select 1 from lc_qr_grants g where g.user_id = p_uid) then return 'card'; end if;
  select right(regexp_replace(coalesce(phone,''),'\D','','g'),10) into ph from studio_profiles where id = p_uid;
  if exists (select 1 from studio_store_orders o join studio_designs d on d.id = o.design_id
             where d.slug = 'livecard' and not coalesce(o.is_test,false)
               and lower(coalesce(o.status,'')) not in ('cancelled','canceled','refunded','failed','rejected')
               and (o.paid_at is not null or lower(coalesce(o.status,'')) not in ('','new','pending'))
               and (o.buyer_id = p_uid
                    or (length(coalesce(ph,'')) = 10 and right(regexp_replace(coalesce(o.cust_mobile,''),'\D','','g'),10) = ph))
            ) then return 'card'; end if;
  if exists (select 1 from lc_resellers r where r.user_id = p_uid and r.active) then return 'reseller'; end if;
  return null;
end $function$;
