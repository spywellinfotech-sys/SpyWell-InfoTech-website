-- 24 Dec 2026 (John: "Mere account se Popup hata do"): owner / admin / test accounts (admin role, or email in setting
-- lc_no_popup_emails: spywellinfotech@gmail.com, turbancorpn@gmail.com) see no card-details step, mini website popup or buy-card/share popup.
-- Applied via MCP as lc_owner_no_popup: lc_popup_exempt(uuid), lc_popup_exempt_me(), lc_my_card_todo() returns [] for them,
-- lc_share_status(): why := 'owner' (exempt) for them (patched in place after "why := lc_user_paid(uid);").
insert into studio_settings (k, v) values ('lc_no_popup_emails', 'spywellinfotech@gmail.com,turbancorpn@gmail.com') on conflict (k) do nothing;
create or replace function public.lc_popup_exempt(p_uid uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select p_uid is not null and (
    exists (select 1 from studio_roles r where r.user_id = p_uid and r.role = 'admin')
    or exists (select 1 from auth.users u where u.id = p_uid and lower(u.email) = any (
         string_to_array(replace(lower(coalesce((select v from studio_settings where k = 'lc_no_popup_emails'), '')), ' ', ''), ','))))
$$;
revoke all on function public.lc_popup_exempt(uuid) from public, anon, authenticated;
create or replace function public.lc_popup_exempt_me() returns boolean
language sql stable security definer set search_path to 'public' as $$ select lc_popup_exempt(auth.uid()) $$;
revoke all on function public.lc_popup_exempt_me() from public, anon;
grant execute on function public.lc_popup_exempt_me() to authenticated;
