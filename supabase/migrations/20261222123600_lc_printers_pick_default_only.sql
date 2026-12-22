-- John: "Default print vendor hum select karenge" -> orders go only to the default printer the admin picked; no default = order waits in the queue.
create or replace function public.lc_pr_pick() returns bigint
language sql stable security definer set search_path to 'public' as $$
  select p.id from lc_printers p
   where p.active and p.is_default and not p.is_test and coalesce(btrim(p.email),'') <> ''
   order by p.id limit 1 $$;
revoke all on function public.lc_pr_pick() from public, anon, authenticated;
