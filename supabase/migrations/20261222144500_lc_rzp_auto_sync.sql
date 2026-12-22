-- Razorpay webhook is not set up, so every 10 minutes the database asks lc-store-pay "sync" (x-lc-key) to check unpaid online
-- orders with Razorpay; a captured payment marks the order paid and it goes to the printer by itself (John: "Automatically sab hona chahiye").
create or replace function lc_rzp_sync_kick() returns bigint
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select fn_key into k from lc_print_cfg where id = 1;
  if k is null then return null; end if;
  return net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-store-pay',
    body := jsonb_build_object('action','sync'), headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000);
end $$;
revoke execute on function lc_rzp_sync_kick() from public, anon, authenticated;
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'lc-rzp-sync';
  perform cron.schedule('lc-rzp-sync', '*/10 * * * *', 'select public.lc_rzp_sync_kick();');
end $$;
