-- Brevo daily limit watch (24 Dec 2026). John: "Jab tak 300 mail daily se upar honge tab tak Paid plan ke payment ho jayegi".
-- lc-otp {action:'quota'} every 15 min (and after each code mail) stores Brevo's sends-left in lc_health 'brevo_quota'.
-- < 50 left: red alert (setup page, admin banner, Admin app push). < 30 left: printer / order / reminder mails wait, codes still go.
create or replace function public.lc_brevo_low() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (detail->>'left')::int < 30 from lc_health
                    where k = 'brevo_quota' and at > now() - interval '2 hours' and detail->>'left' is not null), false)
$$;
revoke all on function public.lc_brevo_low() from public, anon, authenticated;
grant execute on function public.lc_brevo_low() to service_role;

create or replace function public.lc_pr_kick(p_job bigint) returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if lc_brevo_low() then -- Brevo nearly used up today: mark it waiting; the 5-minute sweep sends it once sends are left again
    update lc_print_jobs set mail_state = 'wait', updated_at = now() where id = p_job and coalesce(mail_state, '') in ('', 'wait');
    return;
  end if;
  select fn_key into k from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-print',
    body := jsonb_build_object('action','send','job',p_job),
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000);
exception when others then raise warning 'lc_pr_kick % failed: %', p_job, sqlerrm;
end $$;

create or replace function public.lc_brevo_quota_kick() returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select fn_key into k from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-otp',
    body := jsonb_build_object('action','quota'),
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 30000);
exception when others then raise warning 'lc_brevo_quota_kick failed: %', sqlerrm;
end $$;
revoke all on function public.lc_brevo_quota_kick() from public, anon, authenticated;

select cron.unschedule(jobname) from cron.job where jobname = 'lc-brevo-quota';
select cron.schedule('lc-brevo-quota', '*/15 * * * *', 'select public.lc_brevo_quota_kick(); select public.lc_pr_alert_push();');

do $do$
declare d text := pg_get_functiondef('public.lc_pr_alerts'::regproc);
begin
  if position('brevo_quota' in d) = 0 then
    d := replace(d, $x$  return coalesce((select jsonb_agg(e order by (e->>'lvl') desc, e->>'since') from jsonb_array_elements(a) e), '[]'::jsonb);$x$,
      $x$  select * into h from lc_health where k = 'brevo_quota';
  if found and h.at > now() - interval '2 hours' and (h.detail->>'left') is not null and (h.detail->>'left')::int < 50 then
    a := a || jsonb_build_object('lvl','red','key','bq:'||to_char(now(),'YYYYMMDD'),'since',h.at,
      'msg','आज की Brevo मेल लगभग खत्म: सिर्फ़ '||(h.detail->>'left')||' बचीं (मुफ़्त प्लान 300 रोज़)',
      'fix','Brevo का पेड प्लान ले लें। तब तक लॉगिन कोड जाते रहेंगे, प्रिंटर की रुकी मेल कल अपने-आप जाएँगी');
  end if;
  return coalesce((select jsonb_agg(e order by (e->>'lvl') desc, e->>'since') from jsonb_array_elements(a) e), '[]'::jsonb);$x$);
    if position('brevo_quota' in d) = 0 then raise exception 'lc_pr_alerts patch failed'; end if;
    execute d;
  end if;
end $do$;
