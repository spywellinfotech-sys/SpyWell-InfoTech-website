-- 19 Dec 2026 John: "Naye user ko bhi share karne ka gate aa rha hai" / "Isliye naye user nahi ban rahe".
-- New accounts get 3 days (72 hours) from sign-up before the share lock. Older accounts unchanged.
create or replace function public.lc_share_status()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare uid uuid := auth.uid(); p record; why text; need int; shares int; opens int; sups int;
  gon boolean; gu timestamptz; gr boolean; sl record; done boolean;
begin
  if uid is null then return null; end if;
  select id, created_at, user_no, full_name into p from studio_profiles where id = uid;
  gon := coalesce((select v from studio_settings where k='share_gate'),'1') = '1';
  need := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_need'),'5'),'[^0-9]','','g'),'')::int, 5));
  why := lc_user_paid(uid);
  select count(*) into shares from lc_share_log where user_id = uid;
  select count(*) into opens from lc_share_hits where owner = uid;
  select count(*) into sups from lc_referrals where ref_user = uid;
  gr := coalesce((select v from studio_settings where k='share_grace'),'0') = '1';
  -- 19 Dec 2026 John: new users must not hit the gate; 3 days (72 hours) after sign-up.
  gu := coalesce(p.created_at, now()) + interval '72 hours';
  if gr and p.created_at is not null and p.created_at < timestamptz '2026-12-17 08:00:00+00' then
    gu := greatest(gu, timestamptz '2026-12-19 18:29:59+00');
  end if;
  if gu <= now() then gu := null; end if;
  select slug, product_type into sl from studio_designs
    where user_id = uid and status = 'published' and slug is not null
    order by (product_type = 'visiting') desc, updated_at desc nulls last limit 1;
  done := shares >= need;
  return jsonb_build_object('on', gon, 'exempt', why is not null, 'why', why,
    'shares', shares, 'opens', opens, 'signups', sups, 'need', need, 'done', done,
    'grace_until', gu, 'slug', sl.slug, 'ptype', sl.product_type, 'uno', p.user_no,
    'name', p.full_name,
    'locked', gon and why is null and not done and (gu is null or now() > gu));
end $function$;
