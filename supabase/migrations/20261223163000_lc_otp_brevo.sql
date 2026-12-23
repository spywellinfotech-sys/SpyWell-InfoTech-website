-- Login / sign-up codes go out through Brevo (edge function lc-otp), not Supabase Auth's Zoho SMTP. 23 Dec 2026.
create table if not exists public.lc_otp_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  email text not null,
  ip text,
  kind text,
  ok boolean not null default false,
  err text,
  msg_id text
);
create index if not exists lc_otp_log_at on public.lc_otp_log (at desc);
create index if not exists lc_otp_log_email on public.lc_otp_log (email, at desc);
create index if not exists lc_otp_log_ip on public.lc_otp_log (ip, at desc);
alter table public.lc_otp_log enable row level security;
revoke all on public.lc_otp_log from anon, authenticated;

create or replace function public.lc_otp_user_exists(p_email text) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.users where lower(email) = lower(p_email))
$$;
revoke all on function public.lc_otp_user_exists(text) from public, anon, authenticated;
grant execute on function public.lc_otp_user_exists(text) to service_role;

-- hourly (cron lc-brevo-health, :07): also check the code-mail path
create or replace function public.lc_brevo_health_kick() returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select fn_key into k from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-print',
    body := jsonb_build_object('action','health'),
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000);
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-otp',
    body := jsonb_build_object('action','health'),
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000);
exception when others then raise warning 'lc_brevo_health_kick failed: %', sqlerrm;
end $$;

-- red alert on the setup page / admin app when the code mail path breaks or its check stops
do $do$
declare d text := pg_get_functiondef('public.lc_pr_alerts'::regproc);
begin
  if position('otp_mail' in d) = 0 then
    d := replace(d, $x$    elsif h.k = 'rzp_sync' and not h.ok then msg_t := 'Razorpay से पेमेंट मिलान नहीं हो पा रहा';$x$,
      $x$    elsif h.k = 'rzp_sync' and not h.ok then msg_t := 'Razorpay से पेमेंट मिलान नहीं हो पा रहा';
    elsif h.k = 'otp_mail' and not h.ok then msg_t := 'नए यूज़र को लॉगिन कोड (OTP) की मेल नहीं जा रही';
    elsif h.k = 'otp_mail' and h.at < now() - interval '3 hours' then msg_t := 'लॉगिन कोड मेल की जाँच 3 घंटे से नहीं चली';$x$);
    if position('otp_mail' in d) = 0 then raise exception 'lc_pr_alerts patch failed'; end if;
    execute d;
  end if;
end $do$;
