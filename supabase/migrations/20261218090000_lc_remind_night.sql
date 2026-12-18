-- second daily reminder run at 9 PM IST (15:30 UTC); per-customer 4-day gap still applies, so nobody gets two in a day
select cron.schedule('lc-remind-mail-night', '30 15 * * *', 'select public.lc_remind_tick()');
