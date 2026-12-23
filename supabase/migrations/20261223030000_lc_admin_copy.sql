-- John: "Printer ke sath sath ek email admin ko bhi jani chahiye" -> lc-print v18 sends a copy of every printer order mail to admin@livecard.in.
alter table lc_print_jobs add column if not exists admin_mail_at timestamptz, add column if not exists admin_mail_err text;
alter table lc_print_cfg add column if not exists admin_email text default 'admin@livecard.in';
update lc_print_cfg set admin_email = 'admin@livecard.in' where id = 1 and coalesce(admin_email,'') = '';
-- sweep retries a failed admin copy (printer mail already sent) after 20 min, for 2 days
do $$ declare d text := pg_get_functiondef('lc_pr_sweep'::regproc); begin
  if position('admin_mail_err' in d) = 0 then
    d := replace(d, $x$or (j.mail_state = 'nokey' and has_key)$x$, $x$or (j.mail_state = 'nokey' and has_key)
         or (j.mail_state = 'sent' and j.admin_mail_at is null and j.admin_mail_err is not null and j.mail_at > now() - interval '2 days' and j.updated_at < now() - interval '20 minutes')$x$);
    execute d;
  end if; end $$;
