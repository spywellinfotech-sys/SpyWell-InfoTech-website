-- John 24 Dec 2026: "Job pe Sales executive/Reseller" -> applicant picks Sales Executive, Reseller or both (lc_hire_apps.role).
do $$ declare s text;
begin
  select pg_get_functiondef('public.lc_hire_apply(jsonb,text)'::regprocedure) into s;
  s := replace(s, 'insert into lc_hire_apps(name, mobile,', 'insert into lc_hire_apps(role, name, mobile,');
  s := replace(s, 'values (nm, mob, left(em,120), ci,', 'values (case when p->>''role'' in (''sales_executive'',''reseller'',''both'') then p->>''role'' else ''sales_executive'' end, nm, mob, left(em,120), ci,');
  execute s;
end $$;
alter table public.lc_hire_apps drop constraint if exists lc_hire_apps_role_chk;
alter table public.lc_hire_apps add constraint lc_hire_apps_role_chk check (role in ('sales_executive','reseller','both'));
