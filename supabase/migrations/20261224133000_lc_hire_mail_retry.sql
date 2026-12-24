-- Job application mails held back (Brevo nearly used up / error) are sent by lc-apply every 30 minutes.
create or replace function public.lc_hire_mail_kick()
returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not exists(select 1 from lc_hire_apps where mail_state = 'wait' and created_at > now() - interval '7 days') then return; end if;
  if lc_brevo_low() then return; end if;
  select fn_key into k from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-apply',
    body := jsonb_build_object('action','retry'),
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000);
exception when others then raise warning 'lc_hire_mail_kick failed: %', sqlerrm;
end $$;
revoke all on function public.lc_hire_mail_kick() from public, anon, authenticated;
select cron.unschedule('lc-hire-mail') where exists(select 1 from cron.job where jobname = 'lc-hire-mail');
select cron.schedule('lc-hire-mail', '*/30 * * * *', 'select public.lc_hire_mail_kick()');
