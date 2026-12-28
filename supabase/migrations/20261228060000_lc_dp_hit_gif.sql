-- Dec 28 2026: daily post makes GIF in place of photo; count it.
create or replace function lc_dp_hit(p_kind text, p_day date default null) returns void language plpgsql security definer set search_path to 'public' as $fn$
begin
  if p_kind not in ('view','video','photo','gif','share','save') then return; end if;
  insert into lc_dp_stats(d,kind,n) values (coalesce(p_day,(now() at time zone 'Asia/Kolkata')::date), p_kind, 1)
  on conflict (d,kind) do update set n = lc_dp_stats.n + 1;
end $fn$;
