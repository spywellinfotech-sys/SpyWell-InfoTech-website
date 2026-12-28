-- 28 Dec 2026: the daily-post notification opens the share sheet straight away (/studio/today/?s=1)
do $$ declare f text; d text; begin
  foreach f in array array['lc_dp_push(boolean)','lc_dp_admin_test()','lc_dp_autogo()'] loop
    select pg_get_functiondef(('public.'||f)::regprocedure) into d;
    d := replace(d, '''/studio/today/''', '''/studio/today/?s=1''');
    execute d;
  end loop;
end $$;
