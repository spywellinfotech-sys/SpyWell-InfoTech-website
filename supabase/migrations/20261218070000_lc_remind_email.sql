-- LiveCard: reminder email for users whose visiting card is incomplete (18 Dec 2026).
-- Sent by edge function lc-remind (SMTP, Zoho, info@spywell.in). OFF by default: lc_mail_cfg.enabled=false.
-- Rules: confirmed real email, account older than 1 day, not unsubscribed, not admin;
--   no design at all  -> "make your card" mail;  visiting card below threshold or not live -> "finish your card" mail;
--   only invitation cards -> skipped.  Gap between mails and max mails per user from lc_mail_cfg.

create table if not exists public.lc_mail_cfg (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  gap_days int not null default 4 check (gap_days between 1 and 60),
  max_per_user int not null default 4 check (max_per_user between 1 and 20),
  daily_limit int not null default 40 check (daily_limit between 1 and 300),
  threshold int not null default 100 check (threshold between 20 and 100),
  smtp_host text not null default 'smtp.zoho.in',
  smtp_port int not null default 465,
  smtp_user text not null default 'info@spywell.in',
  from_name text not null default 'LiveCard',
  cron_key text not null default encode(gen_random_bytes(24), 'hex'),
  last_run_at timestamptz,
  last_run_res jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.lc_mail_cfg (id) values (1) on conflict do nothing;
alter table public.lc_mail_cfg enable row level security;

create table if not exists public.lc_mail_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  unsub boolean not null default false,
  unsub_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.lc_mail_prefs enable row level security;

create table if not exists public.lc_mail_log (
  id bigserial primary key,
  user_id uuid references auth.users(id) on delete set null,
  email text,
  kind text not null default 'card_remind',
  pct int,
  missing text[],
  status text not null check (status in ('sending','sent','failed','test')),
  error text,
  created_at timestamptz not null default now()
);
create index if not exists lc_mail_log_user on public.lc_mail_log (user_id, created_at desc);
alter table public.lc_mail_log enable row level security;

-- what is missing on a card, heaviest first (keys match lc-quickedit.js DONE list)
create or replace function public.lc_card_missing(c jsonb) returns text[]
language plpgsql immutable set search_path to 'public' as $$
declare f jsonb := coalesce(c->'fields','{}'::jsonb); i jsonb := coalesce(c->'images','{}'::jsonb);
  pro boolean := coalesce(c#>>'{style,kind}','') in ('portfolio','student'); m text[] := '{}';
begin
  if jsonb_typeof(f) <> 'object' then f := '{}'::jsonb; end if;
  if jsonb_typeof(i) <> 'object' then i := '{}'::jsonb; end if;
  if not (lc_has(f->>'name') and lc_has(f->>'mobile')) then m := array_append(m, 'base'::text); end if;
  if coalesce(i#>>'{photo,url}','') = '' then m := array_append(m, 'photo'::text); end if;
  if not lc_has(f->>(case when pro then 'skills' else 'business' end)) then m := array_append(m, (case when pro then 'skills' else 'business' end)::text); end if;
  if coalesce(i#>>'{logo,url}','') = '' then m := array_append(m, 'logo'::text); end if;
  if not lc_has(f->>'about') then m := array_append(m, 'about'::text); end if;
  if not lc_has(f->>'maplink') then m := array_append(m, 'maplink'::text); end if;
  if not lc_list(c->'services') then m := array_append(m, 'services'::text); end if;
  if not lc_has(f->>'email') then m := array_append(m, 'email'::text); end if;
  if not lc_has(f->>'address') then m := array_append(m, 'address'::text); end if;
  if not lc_has(f->>(case when pro then 'experience' else 'dealsin' end)) then m := array_append(m, (case when pro then 'experience' else 'dealsin' end)::text); end if;
  if not lc_gal(i) then m := array_append(m, 'gallery'::text); end if;
  if not lc_has(f->>'city') then m := array_append(m, 'city'::text); end if;
  if not lc_has(f->>'designation') then m := array_append(m, 'designation'::text); end if;
  if not lc_has(f->>(case when pro then 'education' else 'hours' end)) then m := array_append(m, (case when pro then 'education' else 'hours' end)::text); end if;
  if not lc_has(f->>'facebook') then m := array_append(m, 'facebook'::text); end if;
  if not lc_has(f->>'instagram') then m := array_append(m, 'instagram'::text); end if;
  if not lc_has(f->>'state') then m := array_append(m, 'state'::text); end if;
  if not lc_has(f->>'pin') then m := array_append(m, 'pin'::text); end if;
  if not lc_has(f->>'youtube') then m := array_append(m, 'youtube'::text); end if;
  if not lc_has(f->>'linkedin') then m := array_append(m, 'linkedin'::text); end if;
  if not lc_has(f->>'gbiz') then m := array_append(m, 'gbiz'::text); end if;
  if not lc_has(f->>'website') then m := array_append(m, 'website'::text); end if;
  return m;
end $$;

-- everyone the reminder is about, with where they stand (no send rules applied)
create or replace function public.lc_remind_people()
returns table (user_id uuid, email text, name text, design_id uuid, slug text, live boolean, pct int, missing text[],
  unsub boolean, sent_count int, last_sent timestamptz, joined timestamptz)
language sql stable security definer set search_path to 'public' as $$
  with best as (
    select distinct on (d.user_id) d.user_id, d.id, d.slug, d.status, d.content_json, lc_card_score(d.content_json) sc
    from studio_designs d where d.product_type = 'visiting'
    order by d.user_id, (d.status = 'published') desc, lc_card_score(d.content_json) desc, d.updated_at desc)
  select p.id, lower(u.email),
    coalesce(nullif(btrim(b.content_json#>>'{fields,name}'),''), nullif(btrim(p.full_name),''), nullif(btrim(u.raw_user_meta_data->>'full_name'),''), ''),
    b.id, b.slug, coalesce(b.status = 'published', false),
    b.sc, case when b.id is null then null else lc_card_missing(b.content_json) end,
    coalesce(mp.unsub, false),
    (select count(*)::int from lc_mail_log l where l.user_id = p.id and l.kind = 'card_remind' and l.status in ('sent','sending')),
    (select max(l.created_at) from lc_mail_log l where l.user_id = p.id and l.kind = 'card_remind' and l.status in ('sent','sending')),
    p.created_at
  from studio_profiles p
  join auth.users u on u.id = p.id
  left join best b on b.user_id = p.id
  left join lc_mail_prefs mp on mp.user_id = p.id
  where u.email ~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' and u.email !~* '(@mobile\.livecard\.in|\.invalid|@example\.)'
    and u.email_confirmed_at is not null
    and not exists (select 1 from studio_roles r where r.user_id = p.id and r.role = 'admin')
    and (b.id is not null or not exists (select 1 from studio_designs d2 where d2.user_id = p.id))
$$;
revoke all on function public.lc_remind_people() from public, anon, authenticated;

-- who is due a reminder now (send rules applied)
create or replace function public.lc_remind_due(p_limit int default null)
returns table (user_id uuid, email text, name text, design_id uuid, slug text, live boolean, pct int, missing text[], sent_count int, token text)
language plpgsql security definer set search_path to 'public' as $$
declare c lc_mail_cfg;
begin
  select * into c from lc_mail_cfg where id = 1;
  insert into lc_mail_prefs (user_id) select r.user_id from lc_remind_people() r on conflict do nothing;
  return query
    select r.user_id, r.email, r.name, r.design_id, r.slug, r.live, r.pct, r.missing, r.sent_count, mp.token
    from lc_remind_people() r join lc_mail_prefs mp on mp.user_id = r.user_id
    where not r.unsub and r.joined < now() - interval '1 day'
      and (r.design_id is null or r.pct < c.threshold or not r.live)
      and r.sent_count < c.max_per_user
      and (r.last_sent is null or r.last_sent < now() - make_interval(days => c.gap_days))
    order by r.sent_count, r.pct nulls first, r.joined
    limit coalesce(p_limit, c.daily_limit);
end $$;
revoke all on function public.lc_remind_due(int) from public, anon, authenticated;

-- unsubscribe / subscribe again from the email link (no login)
create or replace function public.lc_mail_unsub(p_token text, p_off boolean default true) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if coalesce(p_token,'') !~ '^[0-9a-f]{32}$' then return jsonb_build_object('ok', false); end if;
  update lc_mail_prefs set unsub = p_off, unsub_at = case when p_off then now() else null end where token = p_token;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n > 0, 'off', p_off);
end $$;
grant execute on function public.lc_mail_unsub(text, boolean) to anon, authenticated;

-- admin: settings + numbers + list + recent log
create or replace function public.lc_mail_admin_get() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c lc_mail_cfg; r jsonb;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  select * into c from lc_mail_cfg where id = 1;
  select jsonb_build_object(
    'cfg', jsonb_build_object('enabled', c.enabled, 'gap_days', c.gap_days, 'max_per_user', c.max_per_user, 'daily_limit', c.daily_limit,
       'threshold', c.threshold, 'smtp_host', c.smtp_host, 'smtp_port', c.smtp_port, 'smtp_user', c.smtp_user, 'from_name', c.from_name,
       'last_run_at', c.last_run_at, 'last_run_res', c.last_run_res,
       'smtp_pass_saved', exists(select 1 from vault.secrets where name = 'lc_smtp_pass')),
    'people', coalesce((select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'email', p.email, 'name', p.name, 'pct', p.pct, 'live', p.live,
        'has_card', p.design_id is not null, 'missing', p.missing, 'unsub', p.unsub, 'sent', p.sent_count, 'last_sent', p.last_sent,
        'complete', p.design_id is not null and p.live and p.pct >= c.threshold) order by p.pct nulls first) from lc_remind_people() p), '[]'),
    'due', (select count(*) from lc_remind_due(1000)),
    'log', coalesce((select jsonb_agg(x order by x.id desc) from (select l.id, l.email, l.pct, l.status, l.error, l.created_at, l.kind from lc_mail_log l order by l.id desc limit 40) x), '[]'),
    'sent_total', (select count(*) from lc_mail_log where status = 'sent'),
    'unsub_total', (select count(*) from lc_mail_prefs where unsub)
  ) into r;
  return r;
end $$;
grant execute on function public.lc_mail_admin_get() to authenticated;

create or replace function public.lc_mail_admin_set(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  update lc_mail_cfg set
    enabled = coalesce((p->>'enabled')::boolean, enabled),
    gap_days = coalesce((p->>'gap_days')::int, gap_days),
    max_per_user = coalesce((p->>'max_per_user')::int, max_per_user),
    daily_limit = coalesce((p->>'daily_limit')::int, daily_limit),
    threshold = coalesce((p->>'threshold')::int, threshold),
    smtp_host = coalesce(nullif(btrim(p->>'smtp_host'),''), smtp_host),
    smtp_port = coalesce((p->>'smtp_port')::int, smtp_port),
    smtp_user = coalesce(nullif(btrim(p->>'smtp_user'),''), smtp_user),
    from_name = coalesce(nullif(btrim(p->>'from_name'),''), from_name),
    updated_at = now(), updated_by = auth.uid()
  where id = 1;
  return lc_mail_admin_get()->'cfg';
end $$;
grant execute on function public.lc_mail_admin_set(jsonb) to authenticated;

-- admin types the Zoho app password once on the admin page; kept in Supabase Vault, never read back by the page
create or replace function public.lc_mail_admin_set_pass(p_pass text) returns boolean
language plpgsql security definer set search_path to 'public' as $$
declare sid uuid;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if length(coalesce(p_pass,'')) < 6 then raise exception 'short'; end if;
  select id into sid from vault.secrets where name = 'lc_smtp_pass';
  if sid is null then perform vault.create_secret(p_pass, 'lc_smtp_pass', 'LiveCard reminder email SMTP password');
  else perform vault.update_secret(sid, p_pass); end if;
  return true;
end $$;
grant execute on function public.lc_mail_admin_set_pass(text) to authenticated;

-- for the edge function only (service role)
create or replace function public.lc_mail_smtp() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('host', c.smtp_host, 'port', c.smtp_port, 'user', c.smtp_user, 'from_name', c.from_name, 'enabled', c.enabled,
    'cron_key', c.cron_key, 'pass', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_smtp_pass' limit 1))
  from lc_mail_cfg c where c.id = 1 $$;
revoke all on function public.lc_mail_smtp() from public, anon, authenticated;
grant execute on function public.lc_mail_smtp() to service_role;
grant execute on function public.lc_remind_due(int) to service_role;
grant execute on function public.lc_remind_people() to service_role;

-- daily tick: calls the edge function only when switched on
create or replace function public.lc_remind_tick() returns void
language plpgsql security definer set search_path to 'public' as $$
declare c lc_mail_cfg;
begin
  select * into c from lc_mail_cfg where id = 1;
  if not c.enabled then return; end if;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-lc-key', c.cron_key),
    body := jsonb_build_object('action', 'run'), timeout_milliseconds := 120000);
end $$;
revoke all on function public.lc_remind_tick() from public, anon, authenticated;

-- every day 11:00 IST
select cron.unschedule(jobid) from cron.job where jobname = 'lc-remind-mail';
select cron.schedule('lc-remind-mail', '30 5 * * *', 'select public.lc_remind_tick()');
