-- reminder email: customers get mail only after a test mail to the admin worked with the saved password
alter table public.lc_mail_cfg add column if not exists smtp_ok_at timestamptz;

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
       'smtp_pass_saved', exists(select 1 from vault.secrets where name = 'lc_smtp_pass'),
       'smtp_ok', c.smtp_ok_at is not null, 'smtp_ok_at', c.smtp_ok_at),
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
    smtp_ok_at = case when coalesce(nullif(btrim(p->>'smtp_host'),''), smtp_host) is distinct from smtp_host
                        or coalesce((p->>'smtp_port')::int, smtp_port) is distinct from smtp_port
                        or coalesce(nullif(btrim(p->>'smtp_user'),''), smtp_user) is distinct from smtp_user then null else smtp_ok_at end,
    updated_at = now(), updated_by = auth.uid()
  where id = 1;
  return lc_mail_admin_get()->'cfg';
end $$;

create or replace function public.lc_mail_admin_set_pass(p_pass text) returns boolean
language plpgsql security definer set search_path to 'public' as $$
declare sid uuid;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if length(coalesce(p_pass,'')) < 6 then raise exception 'short'; end if;
  select id into sid from vault.secrets where name = 'lc_smtp_pass';
  if sid is null then perform vault.create_secret(p_pass, 'lc_smtp_pass', 'LiveCard reminder email SMTP password');
  else perform vault.update_secret(sid, p_pass); end if;
  update lc_mail_cfg set smtp_ok_at = null, updated_at = now(), updated_by = auth.uid() where id = 1;
  return true;
end $$;

create or replace function public.lc_mail_smtp() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('host', c.smtp_host, 'port', c.smtp_port, 'user', c.smtp_user, 'from_name', c.from_name, 'enabled', c.enabled,
    'cron_key', c.cron_key, 'ok', c.smtp_ok_at is not null, 'pass', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_smtp_pass' limit 1))
  from lc_mail_cfg c where c.id = 1 $$;

create or replace function public.lc_remind_tick() returns void
language plpgsql security definer set search_path to 'public' as $$
declare c lc_mail_cfg;
begin
  select * into c from lc_mail_cfg where id = 1;
  if not c.enabled then return; end if;
  if c.smtp_ok_at is null or not exists(select 1 from vault.secrets where name = 'lc_smtp_pass') then
    update lc_mail_cfg set last_run_at = now(), last_run_res = jsonb_build_object('error', 'no_test') where id = 1;
    return;
  end if;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-lc-key', c.cron_key),
    body := jsonb_build_object('action', 'run'), timeout_milliseconds := 120000);
end $$;
