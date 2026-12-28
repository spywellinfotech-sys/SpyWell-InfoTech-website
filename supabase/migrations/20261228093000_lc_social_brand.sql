-- LiveCard's OWN Facebook Page, Instagram and YouTube: reels posted from the Admin app (each post is the admin's press).
create table if not exists public.lc_social_brand (
  id int primary key default 1 check (id = 1),
  fb_uid text, fb_name text, user_tok_enc text,
  page_id text, page_name text, page_tok_enc text,
  ig_id text, ig_user text,
  yt_tok_enc text, yt_channel text, yt_title text,
  updated_at timestamptz not null default now()
);
alter table public.lc_social_brand enable row level security;

create table if not exists public.lc_social_brand_posts (
  id bigserial primary key,
  created_by uuid references auth.users(id) on delete set null,
  media_url text not null,
  title text,
  caption text not null default '',
  targets text[] not null,
  run_at timestamptz not null default now(),
  state text not null default 'wait' check (state in ('wait','run','done','part','fail','cancel')),
  res jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.lc_social_brand_posts enable row level security;
create index if not exists lc_social_brand_posts_due on public.lc_social_brand_posts(run_at) where state in ('wait','run');

-- admin: brand accounts + recent posts
create or replace function public.lc_social_brand_info() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'vault' as $$
declare b lc_social_brand;
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  select * into b from lc_social_brand where id = 1;
  return jsonb_build_object('ok', true,
    'meta_ready', lc_social_ready(),
    'yt_ready', coalesce((select v from studio_settings where k = 'yt_client_id'), '') <> '' and exists(select 1 from vault.secrets where name = 'lc_yt_client_secret'),
    'fb', b.page_name, 'ig', b.ig_user, 'yt', b.yt_title,
    'posts', coalesce((select jsonb_agg(x order by x.id desc) from (select id, title, left(caption, 140) caption, targets, run_at, state, res, created_at from lc_social_brand_posts order by id desc limit 15) x), '[]'::jsonb));
end $$;
revoke all on function public.lc_social_brand_info() from public, anon;
grant execute on function public.lc_social_brand_info() to authenticated;

create or replace function public.lc_social_brand_cancel(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  update lc_social_brand_posts set state = 'cancel', updated_at = now() where id = p_id and state = 'wait';
  return jsonb_build_object('ok', found);
end $$;
revoke all on function public.lc_social_brand_cancel(bigint) from public, anon;
grant execute on function public.lc_social_brand_cancel(bigint) to authenticated;

-- admin setup now also takes the Google (YouTube) OAuth client
create or replace function public.lc_social_admin_set(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public', 'vault' as $$
declare a text := btrim(coalesce(p->>'app_id','')); s text := btrim(coalesce(p->>'secret','')); m text := p->>'mode';
  gi text := btrim(coalesce(p->>'yt_id','')); gs text := btrim(coalesce(p->>'yt_secret','')); sid uuid;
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
  if p ? 'yt_id' then
    if gi <> '' and gi !~ '^[0-9]+-[0-9a-z]+\.apps\.googleusercontent\.com$' then return jsonb_build_object('ok', false, 'error', 'yt_id'); end if;
    if gi = '' then delete from studio_settings where k = 'yt_client_id';
    else insert into studio_settings(k, v) values ('yt_client_id', gi) on conflict (k) do update set v = excluded.v; end if;
  end if;
  if gs <> '' then
    if gs !~ '^GOCSPX-[A-Za-z0-9_-]{20,}$' then return jsonb_build_object('ok', false, 'error', 'yt_secret'); end if;
    select id into sid from vault.secrets where name = 'lc_yt_client_secret';
    if sid is null then perform vault.create_secret(gs, 'lc_yt_client_secret', 'LiveCard Google OAuth client secret (YouTube)');
    else perform vault.update_secret(sid, gs); end if;
  end if;
  if m is not null then
    if m not in ('off','test','all') then return jsonb_build_object('ok', false, 'error', 'mode'); end if;
    insert into studio_settings(k, v) values ('social_mode', m) on conflict (k) do update set v = excluded.v;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.lc_social_admin_info() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'vault' as $$
declare b lc_social_brand;
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  select * into b from lc_social_brand where id = 1;
  return jsonb_build_object('ok', true,
    'app_id', (select v from studio_settings where k = 'meta_app_id'),
    'secret_set', exists(select 1 from vault.secrets where name = 'lc_meta_app_secret'),
    'yt_id', (select v from studio_settings where k = 'yt_client_id'),
    'yt_secret_set', exists(select 1 from vault.secrets where name = 'lc_yt_client_secret'),
    'mode', coalesce((select v from studio_settings where k = 'social_mode'), 'off'),
    'brand_fb', b.page_name, 'brand_ig', b.ig_user, 'brand_yt', b.yt_title,
    'connected', (select count(*) from lc_social),
    'enabled', (select count(*) from lc_social where enabled),
    'today_ok', (select count(*) from lc_social_posts where d = (now() at time zone 'Asia/Kolkata')::date and status = 'ok'),
    'today_fail', (select count(*) from lc_social_posts where d = (now() at time zone 'Asia/Kolkata')::date and status = 'fail'),
    'last', (select jsonb_agg(x) from (select p.d, p.target, p.status, p.err, p.updated_at from lc_social_posts p order by p.id desc limit 6) x));
end $$;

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
    'yt_id', (select v from studio_settings where k = 'yt_client_id'),
    'yt_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_yt_client_secret' limit 1),
    'key', v_key,
    'fn_key', (select fn_key from lc_print_cfg where id = 1),
    'mode', coalesce((select v from studio_settings where k = 'social_mode'), 'off'));
end $$;

-- old short-lived media (Meta / YouTube fetch it within minutes)
create or replace function public.lc_social_old_media() returns setof text
language sql stable security definer set search_path to 'public', 'storage' as $$
  select name from storage.objects where bucket_id = 'lc-social' and created_at < now() - interval '3 days' limit 200
$$;
revoke all on function public.lc_social_old_media() from public, anon, authenticated;
grant execute on function public.lc_social_old_media() to service_role;

-- every 5 minutes: scheduled LiveCard reels, unfinished Instagram uploads, cleanup
create or replace function public.lc_social_kick() returns void language plpgsql security definer set search_path to 'public' as $$
declare v_key text;
begin
  if not exists(select 1 from lc_social_brand_posts where state in ('wait','run') and run_at <= now() + interval '1 minute')
     and not exists(select 1 from lc_social_posts where status = 'pending' and updated_at < now() - interval '2 minutes' and created_at > now() - interval '1 day')
     and extract(minute from now())::int not between 0 and 4 then return; end if;
  select fn_key into v_key from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-social', body := '{"a":"tick"}'::jsonb,
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',v_key), timeout_milliseconds := 150000);
exception when others then raise warning 'lc_social_kick failed: %', sqlerrm;
end $$;
revoke all on function public.lc_social_kick() from public, anon, authenticated;

select cron.unschedule('lc-social-tick') where exists(select 1 from cron.job where jobname = 'lc-social-tick');
select cron.schedule('lc-social-tick', '*/5 * * * *', 'select public.lc_social_kick()');
