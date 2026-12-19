-- LiveCard mail: send in small batches spread over the day so Zoho (info@spywell.in) does not block the account (19 Dec 2026).
-- One shared limit for every mail sent from info@ by lc-remind (reminders, tester invites):
--   batch_size per half-hour run, hour_cap per 60 minutes, daily_limit per IST day, only between win_from and win_to (IST).
-- Sending stays OFF (enabled = false) until the owner switches it on.
alter table public.lc_mail_cfg
  add column if not exists batch_size int not null default 2,
  add column if not exists hour_cap int not null default 4,
  add column if not exists win_from int not null default 9,
  add column if not exists win_to int not null default 21;
update public.lc_mail_cfg set daily_limit = least(daily_limit, 25), batch_size = 2, hour_cap = 4, win_from = 9, win_to = 21 where id = 1;

-- how many mails may go right now (0 = wait)
create or replace function public.lc_mail_room() returns int
language plpgsql stable security definer set search_path to 'public' as $$
declare c lc_mail_cfg; ist timestamp := now() at time zone 'Asia/Kolkata'; today int; hour int;
begin
  select * into c from lc_mail_cfg where id = 1;
  if extract(hour from ist) < c.win_from or extract(hour from ist) * 60 + extract(minute from ist) > c.win_to * 60 then return 0; end if;
  select count(*) into today from lc_mail_log
    where status in ('sent','sending') and (created_at at time zone 'Asia/Kolkata')::date = ist::date;
  select count(*) into hour from lc_mail_log where status in ('sent','sending') and created_at > now() - interval '60 minutes';
  return greatest(0, least(c.batch_size, c.daily_limit - today, c.hour_cap - hour));
end $$;
revoke all on function public.lc_mail_room() from public, anon, authenticated;
grant execute on function public.lc_mail_room() to service_role;

create or replace function public.lc_remind_tick() returns void
language plpgsql security definer set search_path to 'public' as $$
declare c lc_mail_cfg; n int;
begin
  select * into c from lc_mail_cfg where id = 1;
  if not c.enabled then return; end if;
  if c.smtp_ok_at is null or not exists(select 1 from vault.secrets where name = 'lc_smtp_pass') then
    update lc_mail_cfg set last_run_at = now(), last_run_res = jsonb_build_object('error', 'no_test') where id = 1;
    return;
  end if;
  n := lc_mail_room();
  if n <= 0 then return; end if;
  if not exists (select 1 from lc_remind_due(1)) then return; end if;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-lc-key', c.cron_key),
    body := jsonb_build_object('action', 'run', 'limit', n), timeout_milliseconds := 120000);
end $$;

-- every 30 minutes; lc_mail_room keeps it inside 9 AM to 9 PM IST
do $$ begin
  perform cron.unschedule(jobname) from cron.job where jobname in ('lc-remind-mail', 'lc-remind-mail-night');
end $$;
select cron.schedule('lc-remind-mail', '0,30 3-15 * * *', 'select public.lc_remind_tick()');

-- admin page shows the batch rules
do $$ declare d text; begin
  d := pg_get_functiondef('public.lc_mail_admin_get()'::regprocedure);
  if position('batch_size' in d) = 0 then
    d := replace(d, '''threshold'', c.threshold,', '''threshold'', c.threshold, ''batch_size'', c.batch_size, ''hour_cap'', c.hour_cap, ''win_from'', c.win_from, ''win_to'', c.win_to, ''room'', lc_mail_room(),');
    execute d;
  end if;
end $$;
