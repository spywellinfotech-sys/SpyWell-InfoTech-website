-- Gmail shows "Unsubscribe" on Brevo mails; if a printer presses it, Brevo blocklists the address and later order mails are dropped.
-- lc-print v17: checks the blocklist before every printer mail (mail_state 'blocked') and on action 'health' (lc_health 'brevo').
-- DB: sweep retries 'blocked' jobs every 30 min, alerts show blocked printers / bad key / unverified sender, hourly health kick.
-- (Applied 22 Dec 2026 via execute_sql; DO blocks patch the live function text and are idempotent.)
do $$ declare d text := pg_get_functiondef('lc_pr_sweep'::regproc); begin
  if position('''blocked''' in d) = 0 then
    d := replace(d, $x$or (j.mail_state = 'nokey' and has_key)$x$, $x$or (j.mail_state = 'nokey' and has_key)
         or (j.mail_state = 'blocked' and j.mail_tries < 60 and j.updated_at < now() - interval '30 minutes')$x$);
    execute d;
  end if; end $$;
-- lc_pr_alerts: 'blocked' fix text in the mail alert + Brevo health block (bv:key, bv:snd, bl:<email>, bv:stale) before the final return.
-- See the live definition for the exact text (patched with the same replace() as in the session log).
create or replace function public.lc_brevo_health_kick() returns void language plpgsql security definer set search_path to 'public' as $f$
declare k text;
begin
  select fn_key into k from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-print',
    body := jsonb_build_object('action','health'),
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000);
exception when others then raise warning 'lc_brevo_health_kick failed: %', sqlerrm;
end $f$;
revoke all on function public.lc_brevo_health_kick() from public, anon, authenticated;
select cron.schedule('lc-brevo-health', '7 * * * *', 'select public.lc_brevo_health_kick()');
