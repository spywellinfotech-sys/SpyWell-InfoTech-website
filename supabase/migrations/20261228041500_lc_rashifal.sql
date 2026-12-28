-- 28 Dec 2026: LiveCard "आज का राशिफल". The text for all 12 rashis is made on the phone from the date (public/studio/rf/rf.js);
-- the server keeps only each user's rashi + notification switch, a small usage count and one morning notification per user.
create table if not exists lc_rf_prefs (user_id uuid primary key references auth.users(id) on delete cascade,
  rashi smallint check (rashi between 1 and 12), notify boolean not null default true, updated_at timestamptz not null default now());
alter table lc_rf_prefs enable row level security;
create table if not exists lc_rf_stats (d date not null, kind text not null, n int not null default 0, primary key (d, kind));
alter table lc_rf_stats enable row level security;
create table if not exists lc_rf_log (d date primary key, mode text not null, rows int not null default 0, at timestamptz not null default now());
alter table lc_rf_log enable row level security;
insert into studio_settings(k,v) values ('rf_push_mode','test') on conflict (k) do nothing;

create or replace function lc_rf_name(p smallint) returns text language sql immutable as $$
  select (array['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुंभ','मीन'])[p] $$;

create or replace function lc_rf_me() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare p record;
begin
  if auth.uid() is null then return null; end if;
  select * into p from lc_rf_prefs where user_id = auth.uid();
  return jsonb_build_object('rashi', p.rashi, 'notify', coalesce(p.notify, true),
    'device', exists(select 1 from lc_push_devices where user_id = auth.uid() and app = 'user'));
end $$;
grant execute on function lc_rf_me() to authenticated;

-- p_rashi 1..12 sets the rashi, 0 clears it, null keeps it; p_notify null keeps the switch
create or replace function lc_rf_set(p_rashi int default null, p_notify boolean default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'login' using errcode = '42501'; end if;
  if p_rashi is not null and (p_rashi < 0 or p_rashi > 12) then raise exception 'bad rashi'; end if;
  insert into lc_rf_prefs(user_id, rashi, notify) values (auth.uid(), nullif(p_rashi,0), coalesce(p_notify,true))
  on conflict (user_id) do update set
    rashi = case when p_rashi is null then lc_rf_prefs.rashi else nullif(p_rashi,0) end,
    notify = coalesce(p_notify, lc_rf_prefs.notify), updated_at = now();
  return lc_rf_me();
end $$;
grant execute on function lc_rf_set(int, boolean) to authenticated;

create or replace function lc_rf_hit(p_kind text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if p_kind not in ('view','open','pick','off','on') then return; end if;
  insert into lc_rf_stats(d,kind,n) values ((now() at time zone 'Asia/Kolkata')::date, p_kind, 1)
    on conflict (d,kind) do update set n = lc_rf_stats.n + 1;
end $$;
grant execute on function lc_rf_hit(text) to anon, authenticated;

-- one notification per app user each morning (7:00 AM IST), never to someone who switched it off
create or replace function lc_rf_send_one(u uuid) returns int language plpgsql security definer set search_path to 'public' as $$
declare v_r smallint;
begin
  select rashi into v_r from lc_rf_prefs where user_id = u;
  if v_r is null then
    insert into lc_notifs(user_id,kind,title,body,url,aud) values (u,'rashifal','आज का राशिफल',
      'अपनी राशि चुनें और रोज़ सुबह अपना राशिफल पढ़ें।','/studio/rashifal/?n=1','user');
  else
    insert into lc_notifs(user_id,kind,title,body,url,aud) values (u,'rashifal','आज का राशिफल · '||lc_rf_name(v_r),
      'आपकी राशि का आज का हाल, शुभ रंग और शुभ अंक तैयार हैं। पढ़ने के लिए टैप करें।','/studio/rashifal/?n=1','user');
  end if;
  return 1;
end $$;
revoke all on function lc_rf_send_one(uuid) from public, anon, authenticated;

create or replace function lc_rf_push(p_force boolean default false) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_mode text; v_day date := (now() at time zone 'Asia/Kolkata')::date; v_n int := 0; u uuid;
begin
  select v into v_mode from studio_settings where k = 'rf_push_mode';
  v_mode := coalesce(v_mode,'off');
  if v_mode = 'off' then return jsonb_build_object('mode',v_mode,'sent',0); end if;
  if not p_force and exists(select 1 from lc_rf_log where d = v_day) then return jsonb_build_object('mode',v_mode,'sent',0,'already',true); end if;
  for u in select distinct dv.user_id from lc_push_devices dv
           where dv.app = 'user' and dv.user_id is not null
             and (v_mode = 'all' or exists(select 1 from studio_roles r where r.user_id = dv.user_id and r.role = 'admin'))
             and not exists(select 1 from lc_rf_prefs p where p.user_id = dv.user_id and p.notify = false) loop
    v_n := v_n + lc_rf_send_one(u);
  end loop;
  if v_n > 0 then update studio_settings set v = '1' where k = 'push_due'; end if;
  if not p_force then insert into lc_rf_log(d,mode,rows) values (v_day,v_mode,v_n) on conflict (d) do nothing; end if;
  return jsonb_build_object('mode',v_mode,'sent',v_n);
end $$;
revoke all on function lc_rf_push(boolean) from public, anon, authenticated;

create or replace function lc_rf_admin() returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'mode', (select v from studio_settings where k = 'rf_push_mode'),
    'devices', (select count(distinct user_id) from lc_push_devices where app = 'user'),
    'picked', (select count(*) from lc_rf_prefs where rashi is not null),
    'off', (select count(*) from lc_rf_prefs where notify = false),
    'by', coalesce((select jsonb_object_agg(rashi, n) from (select rashi, count(*) n from lc_rf_prefs where rashi is not null group by rashi) x), '{}'::jsonb),
    'log', coalesce((select jsonb_agg(to_jsonb(l) order by l.d desc) from (select * from lc_rf_log order by d desc limit 14) l), '[]'::jsonb),
    'stats', coalesce((select jsonb_agg(jsonb_build_object('d',d,'kind',kind,'n',n)) from lc_rf_stats where d >= (now() at time zone 'Asia/Kolkata')::date - 13), '[]'::jsonb));
end $$;
grant execute on function lc_rf_admin() to authenticated;

create or replace function lc_rf_admin_set(p_mode text) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_mode not in ('off','test','all') then raise exception 'bad mode'; end if;
  update studio_settings set v = p_mode where k = 'rf_push_mode';
  return p_mode;
end $$;
grant execute on function lc_rf_admin_set(text) to authenticated;

create or replace function lc_rf_admin_test() returns int language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if not exists(select 1 from lc_push_devices where user_id = auth.uid() and app = 'user') then return 0; end if;
  if (select count(*) from lc_notifs where user_id = auth.uid() and kind = 'rashifal' and created_at > now() - interval '10 minutes') >= 3 then return -1; end if;
  perform lc_rf_send_one(auth.uid());
  update studio_settings set v = '1' where k = 'push_due';
  return 1;
end $$;
grant execute on function lc_rf_admin_test() to authenticated;

-- every morning 7:00 AM India time (01:30 UTC), an hour before the daily post notification
select cron.unschedule('lc-rf-push') where exists(select 1 from cron.job where jobname = 'lc-rf-push');
select cron.schedule('lc-rf-push', '30 1 * * *', 'select public.lc_rf_push()');
