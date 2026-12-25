-- LiveCard "ऐप डाउनलोड" sheet: does the signed-in user already have the app / is a Play tester?
-- Read-only. 'anon' | 'none' | 'tester' | 'apk' | 'apk_tester' | 'play'
create or replace function public.lc_my_app_state()
returns text language sql stable security definer set search_path = public as $$
  with d as (
    select coalesce(max(ver), -1) mv, count(*) n from lc_app_devices
    where user_id = auth.uid() and last_seen > now() - interval '60 days'
  ), t as (select exists(select 1 from lc_play_tester where user_id = auth.uid()) ok)
  select case
    when auth.uid() is null then 'anon'
    when (select mv from d) >= 2000 then 'play'
    when (select n from d) > 0 and (select ok from t) then 'apk_tester'
    when (select n from d) > 0 then 'apk'
    when (select ok from t) then 'tester'
    else 'none' end
$$;
revoke all on function public.lc_my_app_state() from public;
grant execute on function public.lc_my_app_state() to anon, authenticated;
