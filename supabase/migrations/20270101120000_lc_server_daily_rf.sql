-- LiveCard: Move Daily Post content and Rashifal data onto Supabase server (reusing existing lc_dp_days & lc_tt_days pattern).
-- Safe, idempotent migration with strict RLS: everyone can read today's post/rashifal; only Admin / Edge Function (service_role) can write.

create table if not exists public.lc_dp_content (
  d date primary key,
  title text not null,
  h text not null,
  m jsonb not null default '[]'::jsonb,
  th text not null default 'suvichar',
  tag text not null default '',
  src text not null default 'server',
  ai boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.lc_dp_content enable row level security;
drop policy if exists lc_dp_content_read on public.lc_dp_content;
create policy lc_dp_content_read on public.lc_dp_content for select to anon, authenticated using (true);
revoke insert, update, delete on public.lc_dp_content from public, anon, authenticated;
grant select on public.lc_dp_content to anon, authenticated;

create table if not exists public.lc_rf_days (
  d date primary key,
  items jsonb not null,
  src text not null default 'server',
  ai boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.lc_rf_days enable row level security;
drop policy if exists lc_rf_days_read on public.lc_rf_days;
create policy lc_rf_days_read on public.lc_rf_days for select to anon, authenticated using (true);
revoke insert, update, delete on public.lc_rf_days from public, anon, authenticated;
grant select on public.lc_rf_days to anon, authenticated;

-- Public read RPC: today's (IST) Daily Post, falling back to latest saved post
create or replace function public.lc_dp_today()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select to_jsonb(x) from public.lc_dp_content x where x.d = (now() at time zone 'Asia/Kolkata')::date),
    (select to_jsonb(x) from public.lc_dp_content x order by x.d desc limit 1)
  );
$$;
revoke all on function public.lc_dp_today() from public;
grant execute on function public.lc_dp_today() to anon, authenticated;

-- Public read RPC: today's (IST) 12-Rashi Rashifal, falling back to latest saved day
create or replace function public.lc_rf_today()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select to_jsonb(x) from public.lc_rf_days x where x.d = (now() at time zone 'Asia/Kolkata')::date),
    (select to_jsonb(x) from public.lc_rf_days x order by x.d desc limit 1)
  );
$$;
revoke all on function public.lc_rf_today() from public;
grant execute on function public.lc_rf_today() to anon, authenticated;

-- Save RPC (Admin or service_role Edge Function): updates lc_dp_content AND lc_dp_days (push title)
create or replace function public.lc_dp_save(
  p_d date, p_title text, p_h text, p_m jsonb, p_th text default 'suvichar',
  p_tag text default '', p_ai boolean default false, p_src text default 'server'
)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if current_setting('role', true) <> 'service_role' and not public.studio_is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.lc_dp_content (d, title, h, m, th, tag, ai, src, updated_at)
  values (p_d, left(trim(p_title), 140), left(trim(p_h), 140), coalesce(p_m, '[]'::jsonb), coalesce(nullif(p_th, ''), 'suvichar'), left(coalesce(p_tag, ''), 160), coalesce(p_ai, false), coalesce(nullif(p_src, ''), 'server'), now())
  on conflict (d) do update set
    title = excluded.title, h = excluded.h, m = excluded.m, th = excluded.th,
    tag = excluded.tag, ai = excluded.ai, src = excluded.src, updated_at = now();
  insert into public.lc_dp_days (d, title) values (p_d, left(trim(p_title), 140))
  on conflict (d) do update set title = excluded.title;
  return true;
end $$;
revoke all on function public.lc_dp_save(date, text, text, jsonb, text, text, boolean, text) from public, anon;
grant execute on function public.lc_dp_save(date, text, text, jsonb, text, text, boolean, text) to authenticated, service_role;

-- Save RPC (Admin or service_role Edge Function): updates lc_rf_days (12 rashis JSON array)
create or replace function public.lc_rf_save(
  p_d date, p_items jsonb, p_ai boolean default false, p_src text default 'server'
)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if current_setting('role', true) <> 'service_role' and not public.studio_is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 12 then
    raise exception 'need 12 rashis' using errcode = '22023';
  end if;
  insert into public.lc_rf_days (d, items, ai, src, updated_at)
  values (p_d, p_items, coalesce(p_ai, false), coalesce(nullif(p_src, ''), 'server'), now())
  on conflict (d) do update set
    items = excluded.items, ai = excluded.ai, src = excluded.src, updated_at = now();
  return true;
end $$;
revoke all on function public.lc_rf_save(date, jsonb, boolean, text) from public, anon;
grant execute on function public.lc_rf_save(date, jsonb, boolean, text) to authenticated, service_role;
