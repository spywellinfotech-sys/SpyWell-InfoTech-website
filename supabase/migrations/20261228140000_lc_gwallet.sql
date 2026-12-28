-- Google Wallet pass for a LiveCard visiting card (28 Dec 2026).
-- John: "Koi bhi technique jo abhi Apps me chalti hai vo hamare system se missing nahi honi chahiye" -> "Koi problem na ho Better kar do".
-- The card owner taps "Google Wallet में जोड़ें" (livecard.in/studio/protools/); edge fn lc-gwallet signs a save link with the
-- Google service account John adds once on the "आपसे चाहिए" page (#gw). OFF until then; 'test' = admin accounts only.
-- Issuer ID and service-account email are not secret (studio_settings); the private key is kept in Vault.

create table if not exists public.lc_gw_log (
  id bigserial primary key,
  design_id uuid references public.studio_designs(id) on delete cascade,
  user_id uuid,
  at timestamptz not null default now()
);
alter table public.lc_gw_log enable row level security;
revoke all on public.lc_gw_log from anon, authenticated;

create or replace function public.lc_gw_set(p_k text) returns text language sql stable security definer set search_path = public as $$
  select v from studio_settings where k = p_k $$;
revoke all on function public.lc_gw_set(text) from public, anon, authenticated;

create or replace function public.lc_gw_ready() returns boolean language sql stable security definer set search_path = public, vault as $$
  select coalesce(lc_gw_set('gw_issuer'),'') <> '' and coalesce(lc_gw_set('gw_sa_email'),'') <> ''
     and exists(select 1 from vault.secrets where name = 'lc_gw_key') $$;
revoke all on function public.lc_gw_ready() from public, anon, authenticated;

-- public: may pages show the button (no secrets). 'test' shows it to admins only.
create or replace function public.lc_gw_pub() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('mode', case when lc_gw_ready() then coalesce(lc_gw_set('gw_mode'),'off') else 'off' end) $$;
grant execute on function public.lc_gw_pub() to anon, authenticated;

-- edge function config (service role only)
create or replace function public.lc_gw_cfg() returns jsonb language sql stable security definer set search_path = public, vault as $$
  select jsonb_build_object('mode', coalesce(lc_gw_set('gw_mode'),'off'), 'issuer', lc_gw_set('gw_issuer'), 'email', lc_gw_set('gw_sa_email'),
    'key', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_gw_key' limit 1)) $$;
revoke all on function public.lc_gw_cfg() from public, anon, authenticated;
grant execute on function public.lc_gw_cfg() to service_role;

create or replace function public.lc_gw_admin_info() returns jsonb language plpgsql stable security definer set search_path = public, vault as $$
begin
  if not studio_is_admin() then return jsonb_build_object('error','denied'); end if;
  return jsonb_build_object('issuer', lc_gw_set('gw_issuer'), 'email', lc_gw_set('gw_sa_email'),
    'key_set', exists(select 1 from vault.secrets where name = 'lc_gw_key'),
    'mode', coalesce(lc_gw_set('gw_mode'),'off'), 'ready', lc_gw_ready(),
    'adds', (select count(*) from lc_gw_log), 'adds_7d', (select count(*) from lc_gw_log where at > now() - interval '7 days'),
    'cards', (select count(distinct design_id) from lc_gw_log));
end $$;
revoke all on function public.lc_gw_admin_info() from public, anon;
grant execute on function public.lc_gw_admin_info() to authenticated;

-- p: {issuer, sa (the service-account JSON file text), mode}
create or replace function public.lc_gw_admin_set(p jsonb) returns jsonb language plpgsql security definer set search_path = public, vault as $$
declare v text; sa jsonb; em text; pk text; sid uuid;
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  if p ? 'issuer' then v := regexp_replace(coalesce(p->>'issuer',''),'\s','','g');
    if v <> '' and v !~ '^\d{10,25}$' then return jsonb_build_object('ok', false, 'error', 'issuer'); end if;
    insert into studio_settings(k, v) values ('gw_issuer', v) on conflict (k) do update set v = excluded.v; end if;
  if coalesce(btrim(p->>'sa'),'') <> '' then
    begin sa := (p->>'sa')::jsonb; exception when others then return jsonb_build_object('ok', false, 'error', 'sa_json'); end;
    em := sa->>'client_email'; pk := sa->>'private_key';
    if coalesce(sa->>'type','') <> 'service_account' or coalesce(em,'') !~ '^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$'
       or coalesce(pk,'') not like '-----BEGIN PRIVATE KEY-----%' then return jsonb_build_object('ok', false, 'error', 'sa_json'); end if;
    select id into sid from vault.secrets where name = 'lc_gw_key';
    if sid is null then perform vault.create_secret(pk, 'lc_gw_key', 'LiveCard Google Wallet service account private key');
    else perform vault.update_secret(sid, pk); end if;
    insert into studio_settings(k, v) values ('gw_sa_email', em) on conflict (k) do update set v = excluded.v;
  end if;
  if p ? 'mode' then
    if p->>'mode' not in ('off','test','all') then return jsonb_build_object('ok', false, 'error', 'mode'); end if;
    insert into studio_settings(k, v) values ('gw_mode', p->>'mode') on conflict (k) do update set v = excluded.v; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.lc_gw_admin_set(jsonb) from public, anon;
grant execute on function public.lc_gw_admin_set(jsonb) to authenticated;
