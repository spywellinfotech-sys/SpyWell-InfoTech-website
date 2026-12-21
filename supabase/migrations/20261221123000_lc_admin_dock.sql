-- 21 Dec 2026: numbers for the admin side panel in the LiveCard app (public/studio/lc-admdock.js)
create or replace function public.lc_admin_dock()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare tz text := 'Asia/Kolkata'; d0 timestamptz := date_trunc('day', now() at time zone tz) at time zone tz;
begin
  if not coalesce(studio_is_admin(), false) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from studio_profiles),
    'users_today', (select count(*) from studio_profiles where created_at >= d0),
    'live_cards', (select count(*) from studio_designs where status = 'published'),
    'drafts', (select count(*) from studio_designs where status = 'draft'),
    'cards_today', (select count(*) from studio_designs where created_at >= d0),
    'leads_new', (select count(*) from studio_card_requests where status = 'new'),
    'leads_today', (select count(*) from studio_card_requests where created_at >= d0),
    'visits_today', (select count(*) from lc_site_views where at >= d0),
    'visitors_today', (select count(distinct vid) from lc_site_views where at >= d0),
    'card_views_today', (select count(*) from studio_views where viewed_at >= d0),
    'shares_today', (select count(*) from lc_share_log where at >= d0),
    'online', (select count(*) from lc_live where last_at >= now() - interval '5 minutes'),
    'app_today', (select count(*) from lc_app_devices where last_seen >= d0),
    'store_new', (select count(*) from studio_store_orders where status = 'new'),
    'at', now());
end $$;
revoke all on function public.lc_admin_dock() from public, anon;
grant execute on function public.lc_admin_dock() to authenticated;
