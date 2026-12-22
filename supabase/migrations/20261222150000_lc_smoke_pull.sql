-- Browser smoke test results (GitHub Action "Smoke test (browser)" in spywellinfotech-sys/livecard, every 6 h, read only)
-- are published to branch smoke-results; every 15 min the database reads result.json into lc_health 'smoke'
-- (red alert on "आपसे चाहिए" + admin panel when a step fails or the test hasn't run for 14 h).
create or replace function lc_smoke_pull() returns jsonb
language plpgsql security definer set search_path = public as $$
declare rid bigint; r record; j jsonb; prev timestamptz;
begin
  rid := (select (detail->>'id')::bigint from lc_health where k = 'smoke_req');
  if rid is not null then
    select status_code, content into r from net._http_response where id = rid;
    if r.status_code = 200 then
      begin j := r.content::jsonb; exception when others then j := null; end;
      prev := (select (detail->>'at')::timestamptz from lc_health where k = 'smoke');
      if j ? 'steps' and jsonb_typeof(j->'steps') = 'array' and (prev is null or (j->>'at')::timestamptz > prev) then
        insert into lc_health (k, ok, at, detail, fail_since)
        values ('smoke', coalesce((j->>'ok')::boolean, false), (j->>'at')::timestamptz,
                jsonb_build_object('at', j->>'at', 'run', j->>'run', 'steps', j->'steps'), case when coalesce((j->>'ok')::boolean, false) then null else (j->>'at')::timestamptz end)
        on conflict (k) do update set ok = excluded.ok, at = excluded.at, detail = excluded.detail,
          fail_since = case when excluded.ok then null else coalesce(lc_health.fail_since, excluded.at) end;
      end if;
    end if;
  end if;
  rid := net.http_get('https://raw.githubusercontent.com/spywellinfotech-sys/livecard/smoke-results/result.json?t=' || extract(epoch from now())::bigint);
  insert into lc_health (k, ok, at, detail) values ('smoke_req', true, now(), jsonb_build_object('id', rid))
  on conflict (k) do update set at = now(), detail = excluded.detail, ok = true;
  return (select to_jsonb(h) from lc_health h where k = 'smoke');
end $$;
revoke execute on function lc_smoke_pull() from public, anon, authenticated;
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'lc-smoke-pull';
  perform cron.schedule('lc-smoke-pull', '*/15 * * * *', 'select public.lc_smoke_pull();');
end $$;

-- outside watchdog: the hourly browser smoke test (GitHub) reads this and fails if the automatic jobs stop
create or replace function lc_health_public() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'sweep_min', (select round(extract(epoch from now() - at) / 60) from lc_health where k = 'sweep'),
    'flow_min', (select round(extract(epoch from now() - at) / 60) from lc_health where k = 'flow'),
    'flow_ok', (select ok from lc_health where k = 'flow'),
    'rzp_min', (select round(extract(epoch from now() - at) / 60) from lc_health where k = 'rzp_sync'),
    'cron_ok', (select bool_and(active) from cron.job where jobname in ('lc-print-retry','lc-flow-selftest','lc-rzp-sync','lc-smoke-pull'))) $$;
revoke execute on function lc_health_public() from public;
grant execute on function lc_health_public() to anon, authenticated;
-- smoke test now hourly: alert when it hasn't run for 3 hours (lc_pr_alerts patched in place: '14 hours' -> '3 hours')
