-- 24 Dec 2026 John: "Jo Fb or whatsApp pe share karne ka lock lagta hai, vo login karte hi nahi aana chahiye,
-- chahe user purana ho ya naya". The full-screen share lock never shows any more (not on login, not on app open),
-- for new and old users. 'locked' is always false; 'due' tells the page that today's share is still pending,
-- so only the small home banner with WhatsApp / Facebook buttons asks for it.
create or replace function public.lc_share_status()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare uid uuid := auth.uid(); p record; why text; need int; shares int; opens int; vopens int; sups int; oneed int; mode text; daily boolean;
  dd date := (now() at time zone 'Asia/Kolkata')::date; today_sh int;
  gon boolean; gu timestamptz; gr boolean; sl record; done boolean;
begin
  if uid is null then return null; end if;
  select id, created_at, user_no, full_name into p from studio_profiles where id = uid;
  gon := coalesce((select v from studio_settings where k='share_gate'),'1') = '1';
  mode := coalesce((select v from studio_settings where k='share_mode'),'count');
  daily := coalesce((select v from studio_settings where k='share_daily'),'0') = '1';
  need := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_need'),'5'),'[^0-9]','','g'),'')::int, 5));
  oneed := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_opens_need'),'2'),'[^0-9]','','g'),'')::int, 2));
  why := lc_user_paid(uid);
  select count(*) into shares from lc_share_log where user_id = uid;
  select count(*) into today_sh from lc_share_log where user_id = uid and (at at time zone 'Asia/Kolkata')::date = dd;
  select count(*) into opens from lc_share_hits where owner = uid;
  select count(*) into vopens from lc_share_hits h where h.owner = uid
    and (not daily or h.day = dd)
    and (h.ipx is null or not exists (select 1 from lc_owner_ips o where o.user_id = uid and o.ipx = h.ipx));
  select count(*) into sups from lc_referrals where ref_user = uid;
  gr := coalesce((select v from studio_settings where k='share_grace'),'0') = '1';
  gu := coalesce(p.created_at, now()) + interval '72 hours';
  if gr and p.created_at is not null and p.created_at < timestamptz '2026-12-17 08:00:00+00' then
    gu := greatest(gu, timestamptz '2026-12-19 18:29:59+00');
  end if;
  if gu <= now() then gu := null; end if;
  select slug, product_type into sl from studio_designs
    where user_id = uid and status = 'published' and slug is not null
    order by (product_type = 'visiting') desc, updated_at desc nulls last limit 1;
  if mode = 'daily_share' then done := today_sh >= 1;
  elsif mode = 'group' then done := vopens >= oneed;
  else done := shares >= need; end if;
  return jsonb_build_object('on', gon, 'exempt', why is not null, 'why', why, 'mode', mode, 'daily', daily or mode = 'daily_share',
    'shares', shares, 'today_shares', today_sh, 'opens', opens, 'vopens', vopens, 'opens_need', oneed, 'signups', sups, 'need', need, 'done', done,
    'grace_until', gu, 'slug', sl.slug, 'ptype', sl.product_type, 'uno', p.user_no,
    'name', p.full_name,
    'due', gon and why is null and not done,
    'locked', false);
end $function$;
