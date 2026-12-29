-- 29 Dec 2026 (John): user taps "Pro tools चालू करवाएँ" -> request goes to admin.
-- Admin still turns Premium on/off per user from the admin panel (lc_qr_grant_set) with or without a request.
create table if not exists public.lc_pro_requests(
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.lc_pro_requests enable row level security;
-- no client policies: only through the functions below

create or replace function public.lc_pro_request()
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if lc_user_premium(auth.uid()) then return true; end if;
  insert into lc_pro_requests(user_id) values (auth.uid())
    on conflict (user_id) do update set created_at = now();
  return true;
end $$;
revoke all on function public.lc_pro_request() from public, anon;
grant execute on function public.lc_pro_request() to authenticated;

create or replace function public.lc_pro_request_ids()
returns setof uuid language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  return query select user_id from lc_pro_requests;
end $$;
revoke all on function public.lc_pro_request_ids() from public, anon;
grant execute on function public.lc_pro_request_ids() to authenticated;

create or replace function public.lc_pro_request_clear(p_user uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  delete from lc_pro_requests where user_id = p_user;
  return true;
end $$;
revoke all on function public.lc_pro_request_clear(uuid) from public, anon;
grant execute on function public.lc_pro_request_clear(uuid) to authenticated;
