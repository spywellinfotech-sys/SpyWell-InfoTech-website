-- LiveCard: auto-post the daily post (आज का पोस्ट) to the user's own Facebook Page and Instagram professional account.
-- Tokens are encrypted by the lc-social edge function (AES-GCM, key in vault lc_social_key) and never readable by clients.
create table if not exists public.lc_social (
  user_id uuid primary key references auth.users(id) on delete cascade,
  fb_uid text, fb_name text,
  user_tok_enc text, user_tok_exp timestamptz,
  page_id text, page_name text, page_tok_enc text,
  ig_id text, ig_user text,
  on_fb boolean not null default true,
  on_ig boolean not null default true,
  enabled boolean not null default false,
  hour smallint not null default 10 check (hour in (8,10,13,18)),
  status text not null default 'ok' check (status in ('ok','nopage','expired','error')),
  last_err text,
  last_post_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.lc_social enable row level security;
create index if not exists lc_social_fb_uid on public.lc_social(fb_uid);

create table if not exists public.lc_social_posts (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  d date not null,
  target text not null check (target in ('fb','ig')),
  status text not null default 'pending' check (status in ('pending','ok','fail')),
  via text not null default 'auto' check (via in ('auto','phone')),
  media_path text,
  cont text,
  remote_id text,
  err text,
  tries int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, d, target)
);
alter table public.lc_social_posts enable row level security;

insert into public.studio_settings(k, v) values ('social_mode', 'test') on conflict (k) do nothing;

-- public bucket for the short-lived videos Meta fetches (random paths, removed after 3 days by lc-social)
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('lc-social', 'lc-social', true, 31457280, array['video/mp4','image/jpeg'])
on conflict (id) do nothing;

create or replace function public.lc_social_visible(p_uid uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select case coalesce((select v from studio_settings where k = 'social_mode'), 'off')
    when 'all' then true
    when 'test' then exists(select 1 from studio_roles where user_id = p_uid and role = 'admin')
    else false end
$$;
revoke all on function public.lc_social_visible(uuid) from public, anon, authenticated;

create or replace function public.lc_social_ready() returns boolean
language sql stable security definer set search_path to 'public', 'vault' as $$
  select coalesce((select v from studio_settings where k = 'meta_app_id'), '') <> ''
     and exists(select 1 from vault.secrets where name = 'lc_meta_app_secret')
$$;
revoke all on function public.lc_social_ready() from public, anon, authenticated;

-- user: my status
create or replace function public.lc_social_me() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); s lc_social; vis boolean;
begin
  if u is null then return jsonb_build_object('visible', false); end if;
  vis := lc_social_visible(u);
  if not vis then return jsonb_build_object('visible', false); end if;
  select * into s from lc_social where user_id = u;
  return jsonb_build_object(
    'visible', true, 'ready', lc_social_ready(),
    'mode', (select v from studio_settings where k = 'social_mode'),
    'connected', s.user_id is not null,
    'fb_name', s.fb_name, 'page_id', s.page_id, 'page_name', s.page_name, 'ig_user', s.ig_user,
    'on_fb', coalesce(s.on_fb, true), 'on_ig', coalesce(s.on_ig, true), 'enabled', coalesce(s.enabled, false),
    'hour', coalesce(s.hour, 10), 'status', s.status, 'last_err', s.last_err, 'last_post_at', s.last_post_at,
    'posts', coalesce((select jsonb_agg(jsonb_build_object('d', p.d, 'target', p.target, 'status', p.status, 'via', p.via, 'err', p.err, 'at', p.updated_at) order by p.id desc)
                       from (select * from lc_social_posts where user_id = u order by id desc limit 8) p), '[]'::jsonb));
end $$;
revoke all on function public.lc_social_me() from public, anon;
grant execute on function public.lc_social_me() to authenticated;

-- user: switches
create or replace function public.lc_social_set(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); h int;
begin
  if u is null or not lc_social_visible(u) then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  if not exists(select 1 from lc_social where user_id = u) then return jsonb_build_object('ok', false, 'error', 'notconnected'); end if;
  h := nullif(p->>'hour','')::int;
  if h is not null and h not in (8,10,13,18) then return jsonb_build_object('ok', false, 'error', 'hour'); end if;
  update lc_social set
    enabled = coalesce((p->>'enabled')::boolean, enabled),
    on_fb = coalesce((p->>'on_fb')::boolean, on_fb),
    on_ig = coalesce((p->>'on_ig')::boolean, on_ig),
    hour = coalesce(h, hour),
    updated_at = now()
  where user_id = u;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.lc_social_set(jsonb) from public, anon;
grant execute on function public.lc_social_set(jsonb) to authenticated;

-- admin: setup page info
create or replace function public.lc_social_admin_info() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'vault' as $$
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  return jsonb_build_object('ok', true,
    'app_id', (select v from studio_settings where k = 'meta_app_id'),
    'secret_set', exists(select 1 from vault.secrets where name = 'lc_meta_app_secret'),
    'mode', coalesce((select v from studio_settings where k = 'social_mode'), 'off'),
    'connected', (select count(*) from lc_social),
    'enabled', (select count(*) from lc_social where enabled),
    'today_ok', (select count(*) from lc_social_posts where d = (now() at time zone 'Asia/Kolkata')::date and status = 'ok'),
    'today_fail', (select count(*) from lc_social_posts where d = (now() at time zone 'Asia/Kolkata')::date and status = 'fail'),
    'last', (select jsonb_agg(x) from (select p.d, p.target, p.status, p.err, p.updated_at from lc_social_posts p order by p.id desc limit 6) x));
end $$;
revoke all on function public.lc_social_admin_info() from public, anon;
grant execute on function public.lc_social_admin_info() to authenticated;

-- admin: save App ID / App Secret / mode (secret goes to vault, never shown back)
create or replace function public.lc_social_admin_set(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public', 'vault' as $$
declare a text := btrim(coalesce(p->>'app_id','')); s text := btrim(coalesce(p->>'secret','')); m text := p->>'mode'; sid uuid;
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  if p ? 'app_id' then
    if a <> '' and a !~ '^\d{8,20}$' then return jsonb_build_object('ok', false, 'error', 'app_id'); end if;
    if a = '' then delete from studio_settings where k = 'meta_app_id';
    else insert into studio_settings(k, v) values ('meta_app_id', a) on conflict (k) do update set v = excluded.v; end if;
  end if;
  if s <> '' then
    if s !~ '^[0-9a-f]{32}$' then return jsonb_build_object('ok', false, 'error', 'secret'); end if;
    select id into sid from vault.secrets where name = 'lc_meta_app_secret';
    if sid is null then perform vault.create_secret(s, 'lc_meta_app_secret', 'LiveCard Meta (Facebook) app secret');
    else perform vault.update_secret(sid, s); end if;
  end if;
  if m is not null then
    if m not in ('off','test','all') then return jsonb_build_object('ok', false, 'error', 'mode'); end if;
    insert into studio_settings(k, v) values ('social_mode', m) on conflict (k) do update set v = excluded.v;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.lc_social_admin_set(jsonb) from public, anon;
grant execute on function public.lc_social_admin_set(jsonb) to authenticated;

-- edge function only: config incl. secrets (creates the token key once)
create or replace function public.lc_social_cfg() returns jsonb
language plpgsql security definer set search_path to 'public', 'vault', 'extensions' as $$
declare v_key text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'lc_social_key' limit 1;
  if v_key is null then
    v_key := encode(extensions.gen_random_bytes(32), 'hex');
    perform vault.create_secret(v_key, 'lc_social_key', 'LiveCard social tokens AES key');
  end if;
  return jsonb_build_object(
    'app_id', (select v from studio_settings where k = 'meta_app_id'),
    'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_meta_app_secret' limit 1),
    'key', v_key,
    'mode', coalesce((select v from studio_settings where k = 'social_mode'), 'off'));
end $$;
revoke all on function public.lc_social_cfg() from public, anon, authenticated;
grant execute on function public.lc_social_cfg() to service_role;
grant execute on function public.lc_social_visible(uuid) to service_role;
