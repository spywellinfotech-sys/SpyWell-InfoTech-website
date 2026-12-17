-- Share gate (17 Dec 2026): no grace period, and shares counted per real share.
insert into studio_settings(k, v) values ('share_grace', '0') on conflict (k) do update set v = excluded.v;

create or replace function public.lc_share_status()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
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
  -- grace only when share_grace='1': new users 24 hours; earlier users until 19 Dec 2026 night (IST).
  -- 17 Dec 2026 John: "19 dec wali chhoot ko hata do", so share_grace is '0'.
  gr := coalesce((select v from studio_settings where k='share_grace'),'0') = '1';
  gu := coalesce(p.created_at, now()) + interval '24 hours';
  if p.created_at is not null and p.created_at < timestamptz '2026-12-17 08:00:00+00' then
    gu := greatest(gu, timestamptz '2026-12-19 18:29:59+00');
  end if;
  if not gr then gu := null; end if;
  select slug, product_type into sl from studio_designs
    where user_id = uid and status = 'published' and slug is not null
    order by (product_type = 'visiting') desc, updated_at desc nulls last limit 1;
  done := shares >= need;
  return jsonb_build_object('on', gon, 'exempt', why is not null, 'why', why,
    'shares', shares, 'opens', opens, 'signups', sups, 'need', need, 'done', done,
    'grace_until', gu, 'slug', sl.slug, 'ptype', sl.product_type, 'uno', p.user_no,
    'name', p.full_name,
    'locked', gon and why is null and not done and sl.slug is not null and (gu is null or now() > gu));
end $$;
revoke all on function public.lc_share_status() from public, anon;
grant execute on function public.lc_share_status() to authenticated;

-- A share counts only from the new popup (17 Dec 2026): the page sends how many people were reached
-- after the app actually went to WhatsApp/Telegram/Facebook and came back. WhatsApp/Telegram: 1-5 people.
-- Facebook: one share completes the whole count. At most one counted share every 10 seconds.
-- The old 2-argument version is dropped so old cached pages can no longer count bare taps.
drop function if exists public.lc_share_tap(text, text);
create or replace function public.lc_share_tap(p_via text, p_slug text, p_n int)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); last timestamptz; n int; need int;
begin
  if uid is null then return null; end if;
  need := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_need'),'5'),'[^0-9]','','g'),'')::int, 5));
  n := least(greatest(coalesce(p_n, 1), 1), 5);
  if lower(coalesce(p_via,'')) = 'fb' then n := need; end if;
  select max(at) into last from lc_share_log where user_id = uid;
  if last is null or now() - last >= interval '10 seconds' then
    insert into lc_share_log(user_id, via, slug)
      select uid, left(coalesce(p_via,''),20), left(coalesce(p_slug,''),60) from generate_series(1, n);
  end if;
  return lc_share_status();
end $$;
revoke all on function public.lc_share_tap(text, text, int) from public, anon;
grant execute on function public.lc_share_tap(text, text, int) to authenticated;
