-- 23 Dec 2026 (John: "Ye thik karo"): cards a user (admin or reseller) made for customers and not yet claimed,
-- so "मेरा कार्ड" in the user app lists only the user's own cards (works in user app, admin app and reseller panel).
create or replace function public.lc_my_handover_ids()
returns uuid[] language sql stable security definer set search_path to 'public' as $$
  select coalesce(array_agg(distinct h.design_id), '{}'::uuid[])
  from studio_handover h join studio_designs d on d.id = h.design_id
  where h.created_by = auth.uid() and h.claimed_at is null and d.user_id = auth.uid()
$$;
revoke execute on function public.lc_my_handover_ids() from public, anon;
grant execute on function public.lc_my_handover_ids() to authenticated;
