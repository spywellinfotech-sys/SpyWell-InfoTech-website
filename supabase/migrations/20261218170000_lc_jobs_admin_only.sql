-- Dec 18 2026 (John): Jobs is not live yet. Only admins, and users an admin turns on by hand, see and use Jobs.
-- Code and tables stay; set studio_settings jobs_public='1' later to open it to everyone.
create table if not exists public.lc_jobs_access(
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid,
  created_at timestamptz not null default now()
);
alter table public.lc_jobs_access enable row level security;
-- no client policies: read/write only through the functions below

insert into public.studio_settings(k,v) values ('jobs_public','0') on conflict (k) do nothing;

create or replace function public.lc_jobs_ok()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select v from studio_settings where k='jobs_public'),'0') = '1'
      or (auth.uid() is not null and (studio_is_admin() or exists (select 1 from lc_jobs_access a where a.user_id = auth.uid())))
$$;
revoke all on function public.lc_jobs_ok() from public;
grant execute on function public.lc_jobs_ok() to anon, authenticated;

create or replace function public.lc_jobs_access_set(p_user uuid, p_on boolean)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  if p_on then
    insert into lc_jobs_access(user_id, granted_by) values (p_user, auth.uid())
      on conflict (user_id) do update set granted_by = excluded.granted_by, created_at = now();
  else
    delete from lc_jobs_access where user_id = p_user;
  end if;
  return p_on;
end $$;
revoke all on function public.lc_jobs_access_set(uuid, boolean) from public, anon;
grant execute on function public.lc_jobs_access_set(uuid, boolean) to authenticated;

create or replace function public.lc_admin_jobs_map()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select case when studio_is_admin() then coalesce((select jsonb_object_agg(user_id::text, true) from lc_jobs_access), '{}'::jsonb) else '{}'::jsonb end
$$;
revoke all on function public.lc_admin_jobs_map() from public, anon;
grant execute on function public.lc_admin_jobs_map() to authenticated;

-- nobody else can post jobs, profiles, applications or offers while Jobs is closed
drop policy if exists lc_jobs_gate_ins on public.lc_jobs;
create policy lc_jobs_gate_ins on public.lc_jobs as restrictive for insert to authenticated with check (public.lc_jobs_ok());
drop policy if exists lc_talent_gate_ins on public.lc_talent;
create policy lc_talent_gate_ins on public.lc_talent as restrictive for insert to authenticated with check (public.lc_jobs_ok());
drop policy if exists lc_apps_gate_ins on public.lc_job_apps;
create policy lc_apps_gate_ins on public.lc_job_apps as restrictive for insert to authenticated with check (public.lc_jobs_ok());
drop policy if exists lc_offers_gate_ins on public.lc_job_offers;
create policy lc_offers_gate_ins on public.lc_job_offers as restrictive for insert to authenticated with check (public.lc_jobs_ok());
