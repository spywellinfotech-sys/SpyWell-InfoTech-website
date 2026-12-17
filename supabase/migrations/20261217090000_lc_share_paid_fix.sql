-- Share gate fix (17 Dec 2026): the free 30-day starting period that every published card got
-- (studio_subs rows with no payment) made free users look paid, so they never saw the 5-share popup.
-- A plan now counts only when it was paid (Razorpay order paid, manual UPI approved) or an admin gave it.
create or replace function public.lc_user_paid(p_uid uuid)
returns text language plpgsql stable security definer set search_path to 'public' as $$
begin
  if p_uid is null then return null; end if;
  if exists (select 1 from studio_roles where user_id = p_uid and role = 'admin') then return 'admin'; end if;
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
  return null;
end $$;
revoke all on function public.lc_user_paid(uuid) from public, anon, authenticated;
