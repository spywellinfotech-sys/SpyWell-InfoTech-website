-- Free vs paid QR fix (17 Dec 2026): the free 30-day starting period (studio_subs rows with no payment)
-- was counted as a paid plan. Same rule as lc_user_paid: a plan counts only when paid
-- (Razorpay order paid, manual UPI approved) or given by an admin. PVC/NFC orders and admin owners unchanged.
create or replace function public.lc_qr_tier(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare d record; paid boolean := false; why text := null; s record; uno bigint;
begin
  select id, user_id, slug into d from studio_designs where id = p_id;
  if not found or (d.user_id <> auth.uid() and not studio_is_admin()) then return null; end if;
  if not exists (select 1 from studio_handover h where h.design_id = p_id and h.claimed_by is null) then
    select user_no into uno from studio_profiles where id = d.user_id;
  end if;
  if coalesce((select v from studio_settings where k='qr_split'),'1') <> '1' then
    return jsonb_build_object('paid', true, 'why', 'split_off', 'uno', uno);
  end if;
  if studio_owner_is_admin(p_id) then paid := true; why := 'admin'; end if;
  if not paid then
    select * into s from studio_subs where design_id = p_id;
    if found and s.paid_until is not null and now() <= s.paid_until + make_interval(days => studio_sub_grace())
       and (exists (select 1 from studio_pub_orders o where o.design_id = p_id and o.paid_at is not null)
            or exists (select 1 from studio_manual_pays m where m.design_id = p_id
                       and lower(coalesce(m.status,'')) in ('approved','paid','done','accepted'))
            or exists (select 1 from studio_audit a where a.action = 'set_plan' and a.target = p_id::text))
    then paid := true; why := 'plan'; end if;
  end if;
  if not paid and exists (select 1 from nfc_orders o where o.user_id = d.user_id and o.paid_at is not null
       and coalesce(o.status,'') not in ('cancelled','canceled','refunded','failed')) then paid := true; why := 'card'; end if;
  if not paid and exists (select 1 from nfc_entitlements e where e.user_id = d.user_id and coalesce(e.status,'') not in ('revoked','cancelled','canceled','refunded')) then paid := true; why := 'card'; end if;
  if not paid and d.slug is not null and exists (select 1 from card_orders c where c.slug = d.slug and c.paid_at is not null) then paid := true; why := 'card'; end if;
  return jsonb_build_object('paid', paid, 'why', why, 'uno', uno);
end $$;
revoke all on function public.lc_qr_tier(uuid) from public, anon;
grant execute on function public.lc_qr_tier(uuid) to authenticated;
