-- 27 Dec 2026: the morning notification starts in "test" (admins only). Once an admin's phone has picked up that day's
-- test notification, it switches to "all" by itself and sends that day's notification to every app user (9:00 AM IST).
create or replace function lc_dp_autogo() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_day date := (now() at time zone 'Asia/Kolkata')::date; l record; v_got boolean; v_title text; v_body text; v_t text;
begin
  if (select v from studio_settings where k = 'dp_push_mode') <> 'test' then return jsonb_build_object('skip','mode'); end if;
  select * into l from lc_dp_log where d = v_day and mode = 'test';
  if not found or l.rows = 0 then return jsonb_build_object('skip','no test today'); end if;
  select exists(select 1 from lc_push_devices v join studio_roles r on r.user_id = v.user_id and r.role = 'admin'
                where v.app = 'user' and v.last_pull > l.at + interval '30 seconds') into v_got;
  if not v_got then return jsonb_build_object('skip','not picked up yet'); end if;
  update studio_settings set v = 'all' where k = 'dp_push_mode';
  select title into v_t from lc_dp_days where d = v_day;
  v_title := case when v_t is null then 'सुप्रभात! आज का पोस्ट तैयार है' else 'आज ' || v_t || ' है' end;
  v_body := case when v_t is null then 'आपके नाम और नंबर वाला सुप्रभात पोस्ट बनाकर WhatsApp स्टेटस पर लगाइए।' else 'आपके नाम और नंबर वाला एनिमेटेड पोस्ट तैयार है। एक टैप में बनाकर WhatsApp पर शेयर कीजिए।' end;
  insert into lc_notifs(user_id,kind,title,body,url,aud) values (null,'dailypost',v_title,v_body,'/studio/today/','user');
  update studio_settings set v = '1' where k = 'push_due';
  update lc_dp_log set mode = 'all', rows = rows + 1 where d = v_day;
  return jsonb_build_object('switched','all','title',v_title);
end $$;
revoke all on function lc_dp_autogo() from public, anon, authenticated;
select cron.unschedule('lc-dp-autogo') where exists(select 1 from cron.job where jobname = 'lc-dp-autogo');
select cron.schedule('lc-dp-autogo', '30 3 * * *', 'select public.lc_dp_autogo()');
