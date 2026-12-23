-- 23 Dec 2026: Firebase card on the "आपसे चाहिए" setup page; the test reaches both the user app and the Admin app.
create or replace function lc_fcm_admin_test() returns boolean language plpgsql security definer set search_path to 'public' as $function$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  perform lc_notify(auth.uid(), 'test', '🔔 LiveCard टेस्ट नोटिफ़िकेशन', 'ऐप बंद होने पर भी नोटिफ़िकेशन आ रहे हैं।', '/studio/', null);
  perform lc_notify_admin('test', '🔔 एडमिन ऐप टेस्ट नोटिफ़िकेशन', 'ऐप बंद होने पर भी एडमिन नोटिफ़िकेशन आ रहे हैं।', '/studio/setup/');
  return true;
end $function$;

create or replace function lc_fcm_admin_get() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare c lc_fcm_cfg;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  select * into c from lc_fcm_cfg where id = 1;
  return jsonb_build_object(
    'gs_project', c.gs#>>'{project_info,project_id}',
    'sa_project', c.sa_project,
    'sa_saved', exists (select 1 from vault.secrets where name = 'lc_fcm_sa'),
    'phones', (select count(*) from lc_push_devices where fcm_token is not null),
    'my_phones', (select count(*) from lc_push_devices where fcm_token is not null and user_id = auth.uid()),
    'admin_phones', (select count(*) from lc_push_devices where fcm_token is not null and app = 'admin'),
    'updated_at', c.updated_at);
end $function$;
