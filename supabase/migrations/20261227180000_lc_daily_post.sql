-- 27 Dec 2026: LiveCard "आज का पोस्ट" (daily special-day post). The post itself is made on the user's phone (/studio/today/);
-- the server only keeps the day titles for the morning notification, a small usage count, and the notification switch.
create table if not exists lc_dp_days (d date primary key, title text not null);
alter table lc_dp_days enable row level security;
create table if not exists lc_dp_stats (d date not null, kind text not null, n int not null default 0, primary key (d, kind));
alter table lc_dp_stats enable row level security;
create table if not exists lc_dp_log (d date primary key, mode text not null, title text, rows int not null default 0, at timestamptz not null default now());
alter table lc_dp_log enable row level security;
insert into studio_settings(k,v) values ('dp_push_mode','test') on conflict (k) do nothing;

-- usage count: one tiny upsert per action, no personal data
create or replace function lc_dp_hit(p_kind text, p_day date default null) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if p_kind not in ('view','video','photo','share','save') then return; end if;
  insert into lc_dp_stats(d,kind,n) values (coalesce(p_day,(now() at time zone 'Asia/Kolkata')::date), p_kind, 1)
    on conflict (d,kind) do update set n = lc_dp_stats.n + 1;
end $$;
grant execute on function lc_dp_hit(text,date) to anon, authenticated;

-- morning notification: test = admins only, special = only on special days, all = every day, off
create or replace function lc_dp_push(p_force boolean default false) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_mode text; v_day date := (now() at time zone 'Asia/Kolkata')::date; v_t text; v_title text; v_body text; v_n int := 0; u uuid;
begin
  select v into v_mode from studio_settings where k = 'dp_push_mode';
  v_mode := coalesce(v_mode,'off');
  if v_mode = 'off' then return jsonb_build_object('mode',v_mode,'sent',0); end if;
  if not p_force and exists(select 1 from lc_dp_log where d = v_day) then return jsonb_build_object('mode',v_mode,'sent',0,'already',true); end if;
  select title into v_t from lc_dp_days where d = v_day;
  if v_t is null and v_mode = 'special' then return jsonb_build_object('mode',v_mode,'sent',0,'special',false); end if;
  if v_t is null then
    v_title := 'सुप्रभात! आज का पोस्ट तैयार है';
    v_body := 'आपके नाम और नंबर वाला सुप्रभात पोस्ट बनाकर WhatsApp स्टेटस पर लगाइए।';
  else
    v_title := 'आज ' || v_t || ' है';
    v_body := 'आपके नाम और नंबर वाला एनिमेटेड पोस्ट तैयार है। एक टैप में बनाकर WhatsApp पर शेयर कीजिए।';
  end if;
  if v_mode = 'test' then
    for u in select distinct user_id from studio_roles where role = 'admin' loop
      continue when not exists(select 1 from lc_push_devices where user_id = u and app = 'user');
      insert into lc_notifs(user_id,kind,title,body,url,aud) values (u,'dailypost',v_title,v_body,'/studio/today/','user'); v_n := v_n + 1;
    end loop;
  else
    -- one row for everyone (the app and the push sender treat a row with no user as "all users")
    insert into lc_notifs(user_id,kind,title,body,url,aud) values (null,'dailypost',v_title,v_body,'/studio/today/','user'); v_n := 1;
  end if;
  if v_n > 0 then update studio_settings set v = '1' where k = 'push_due'; end if;
  if not p_force then insert into lc_dp_log(d,mode,title,rows) values (v_day,v_mode,v_title,v_n) on conflict (d) do nothing; end if;
  return jsonb_build_object('mode',v_mode,'sent',v_n,'title',v_title);
end $$;
revoke all on function lc_dp_push(boolean) from public, anon, authenticated;

-- admin page
create or replace function lc_dp_admin() returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'mode', (select v from studio_settings where k = 'dp_push_mode'),
    'devices', (select count(distinct user_id) from lc_push_devices where app = 'user'),
    'log', coalesce((select jsonb_agg(to_jsonb(l) order by l.d desc) from (select * from lc_dp_log order by d desc limit 14) l), '[]'::jsonb),
    'stats', coalesce((select jsonb_agg(jsonb_build_object('d',d,'kind',kind,'n',n)) from lc_dp_stats where d >= (now() at time zone 'Asia/Kolkata')::date - 13), '[]'::jsonb));
end $$;
grant execute on function lc_dp_admin() to authenticated;

create or replace function lc_dp_admin_set(p_mode text) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_mode not in ('off','test','special','all') then raise exception 'bad mode'; end if;
  update studio_settings set v = p_mode where k = 'dp_push_mode';
  return p_mode;
end $$;
grant execute on function lc_dp_admin_set(text) to authenticated;

-- "send me a test now": only to the admin who presses it
create or replace function lc_dp_admin_test() returns int language plpgsql security definer set search_path to 'public' as $$
declare v_day date := (now() at time zone 'Asia/Kolkata')::date; v_t text;
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if not exists(select 1 from lc_push_devices where user_id = auth.uid() and app = 'user') then return 0; end if;
  if (select count(*) from lc_notifs where user_id = auth.uid() and kind = 'dailypost' and created_at > now() - interval '10 minutes') >= 3 then return -1; end if;
  select title into v_t from lc_dp_days where d = v_day;
  insert into lc_notifs(user_id,kind,title,body,url,aud) values (auth.uid(),'dailypost',
    case when v_t is null then 'सुप्रभात! आज का पोस्ट तैयार है' else 'आज ' || v_t || ' है' end,
    'आपके नाम और नंबर वाला एनिमेटेड पोस्ट तैयार है। एक टैप में बनाकर WhatsApp पर शेयर कीजिए।', '/studio/today/', 'user');
  update studio_settings set v = '1' where k = 'push_due';
  return 1;
end $$;
grant execute on function lc_dp_admin_test() to authenticated;

-- every morning 8:00 AM India time (02:30 UTC); never at night
select cron.unschedule('lc-dp-push') where exists(select 1 from cron.job where jobname = 'lc-dp-push');
select cron.schedule('lc-dp-push', '30 2 * * *', 'select public.lc_dp_push()');

-- day titles for the morning notification (same list as public/studio/dp/days.js)
insert into lc_dp_days(d,title) values
('2026-12-31','साल 2026 को अलविदा'),
('2027-01-01','नव वर्ष 2027'),
('2027-01-09','प्रवासी भारतीय दिवस'),
('2027-01-12','राष्ट्रीय युवा दिवस'),
('2027-01-14','लोहड़ी'),
('2027-01-15','मकर संक्रांति'),
('2027-01-16','राष्ट्रीय स्टार्टअप दिवस'),
('2027-01-23','पराक्रम दिवस'),
('2027-01-24','राष्ट्रीय बालिका दिवस'),
('2027-01-25','राष्ट्रीय मतदाता दिवस'),
('2027-01-26','गणतंत्र दिवस'),
('2027-01-30','शहीद दिवस'),
('2027-02-04','विश्व कैंसर दिवस'),
('2027-02-11','बसंत पंचमी'),
('2027-02-19','छत्रपति शिवाजी महाराज जयंती'),
('2027-02-20','गुरु रविदास जयंती'),
('2027-02-28','राष्ट्रीय विज्ञान दिवस'),
('2027-03-06','महाशिवरात्रि'),
('2027-03-08','अंतरराष्ट्रीय महिला दिवस'),
('2027-03-10','ईद-उल-फ़ित्र'),
('2027-03-15','विश्व उपभोक्ता अधिकार दिवस'),
('2027-03-22','होलिका दहन'),
('2027-03-23','होली'),
('2027-03-26','गुड फ़्राइडे'),
('2027-03-28','ईस्टर'),
('2027-04-07','हिंदू नव वर्ष'),
('2027-04-08','नवरात्रि का दूसरा दिन'),
('2027-04-09','नवरात्रि का तीसरा दिन'),
('2027-04-10','नवरात्रि का चौथा दिन'),
('2027-04-11','नवरात्रि का पाँचवाँ दिन'),
('2027-04-12','नवरात्रि का छठा दिन'),
('2027-04-13','नवरात्रि का सातवाँ दिन'),
('2027-04-14','डॉ. आंबेडकर जयंती'),
('2027-04-15','राम नवमी'),
('2027-04-19','महावीर जयंती'),
('2027-04-20','हनुमान जयंती'),
('2027-04-22','पृथ्वी दिवस'),
('2027-05-01','मज़दूर दिवस'),
('2027-05-08','परशुराम जयंती'),
('2027-05-09','अक्षय तृतीया'),
('2027-05-11','राष्ट्रीय प्रौद्योगिकी दिवस'),
('2027-05-17','ईद-उल-अज़हा'),
('2027-05-20','बुद्ध पूर्णिमा'),
('2027-05-31','विश्व तंबाकू निषेध दिवस'),
('2027-06-05','विश्व पर्यावरण दिवस'),
('2027-06-20','पितृ दिवस'),
('2027-06-21','अंतरराष्ट्रीय योग दिवस'),
('2027-06-27','MSME दिवस'),
('2027-07-01','राष्ट्रीय डॉक्टर्स डे'),
('2027-07-05','जगन्नाथ रथ यात्रा'),
('2027-07-18','गुरु पूर्णिमा'),
('2027-07-19','सावन का पहला सोमवार'),
('2027-07-26','कारगिल विजय दिवस'),
('2027-08-01','फ़्रेंडशिप डे'),
('2027-08-04','हरियाली तीज'),
('2027-08-06','नाग पंचमी'),
('2027-08-07','राष्ट्रीय हथकरघा दिवस'),
('2027-08-15','स्वतंत्रता दिवस'),
('2027-08-17','रक्षाबंधन'),
('2027-08-25','जन्माष्टमी'),
('2027-08-29','राष्ट्रीय खेल दिवस'),
('2027-09-03','हरतालिका तीज'),
('2027-09-04','गणेश चतुर्थी'),
('2027-09-05','शिक्षक दिवस'),
('2027-09-12','ओणम'),
('2027-09-14','हिंदी दिवस'),
('2027-09-15','इंजीनियर्स डे'),
('2027-09-17','विश्वकर्मा पूजा'),
('2027-09-30','शारदीय नवरात्रि'),
('2027-10-01','नवरात्रि का दूसरा दिन'),
('2027-10-02','गांधी जयंती'),
('2027-10-03','नवरात्रि का चौथा दिन'),
('2027-10-04','नवरात्रि का पाँचवाँ दिन'),
('2027-10-05','नवरात्रि का छठा दिन'),
('2027-10-06','नवरात्रि का सातवाँ दिन'),
('2027-10-07','नवरात्रि का आठवाँ दिन'),
('2027-10-08','नवरात्रि का नौवाँ दिन'),
('2027-10-09','दशहरा'),
('2027-10-14','शरद पूर्णिमा'),
('2027-10-15','वाल्मीकि जयंती'),
('2027-10-18','करवा चौथ'),
('2027-10-27','धनतेरस'),
('2027-10-28','छोटी दिवाली'),
('2027-10-29','दीपावली'),
('2027-10-30','गोवर्धन पूजा'),
('2027-10-31','भाई दूज'),
('2027-11-04','छठ पूजा'),
('2027-11-10','देवउठनी एकादशी'),
('2027-11-14','गुरु नानक जयंती'),
('2027-11-24','गुरु तेग बहादुर शहीदी दिवस'),
('2027-11-26','संविधान दिवस'),
('2027-12-04','नौसेना दिवस'),
('2027-12-09','गीता जयंती'),
('2027-12-23','किसान दिवस'),
('2027-12-25','क्रिसमस'),
('2027-12-31','साल 2027 को अलविदा')
on conflict (d) do update set title = excluded.title;
