-- 28 Dec 2026: LiveCard "आज के ट्रेंडिंग टॉपिक". Each morning the edge function lc-trends reads Google Trends India,
-- keeps only topics reported by trusted outlets (or .gov.in), drops unsafe ones and writes short Hindi text; the list is
-- stored here once a day. Users read it on /studio/trending/ and make a share post on their phone (/studio/today/?tt=..).
create table if not exists lc_tt_days (d date primary key, items jsonb not null, src text, ai boolean not null default false,
  fetched_at timestamptz not null default now());
alter table lc_tt_days enable row level security;
create table if not exists lc_tt_runs (id bigint generated always as identity primary key, at timestamptz not null default now(),
  d date, ok boolean, n int, src text, ai boolean, note text);
alter table lc_tt_runs enable row level security;
create table if not exists lc_tt_prefs (user_id uuid primary key references auth.users(id) on delete cascade,
  notify boolean not null default true, updated_at timestamptz not null default now());
alter table lc_tt_prefs enable row level security;
create table if not exists lc_tt_stats (d date not null, kind text not null, n int not null default 0, primary key (d, kind));
alter table lc_tt_stats enable row level security;
create table if not exists lc_tt_log (d date primary key, mode text not null, rows int not null default 0, at timestamptz not null default now());
alter table lc_tt_log enable row level security;
insert into studio_settings(k,v) values ('tt_push_mode','test'), ('tt_on','1') on conflict (k) do nothing;

create or replace function lc_tt_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- called only by the edge function (service role)
create or replace function lc_tt_save(p_d date, p_items jsonb, p_src text, p_ai boolean, p_note text) returns int language plpgsql security definer set search_path to 'public' as $$
declare v_n int := coalesce(jsonb_array_length(p_items), 0);
begin
  insert into lc_tt_runs(d, ok, n, src, ai, note) values (p_d, p_items is not null, v_n, p_src, p_ai, left(p_note, 600));
  delete from lc_tt_runs where at < now() - interval '60 days';
  if p_items is null or v_n < 3 then return 0; end if;
  insert into lc_tt_days(d, items, src, ai, fetched_at) values (p_d, p_items, p_src, p_ai, now())
    on conflict (d) do update set items = excluded.items, src = excluded.src, ai = excluded.ai, fetched_at = now();
  return v_n;
end $$;
revoke all on function lc_tt_save(date, jsonb, text, boolean, text) from public, anon, authenticated;
grant execute on function lc_tt_save(date, jsonb, text, boolean, text) to service_role;

-- newest list (today, or the last good day if today's is not ready); hidden topics left out
create or replace function lc_tt_list() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r record; v_on text;
begin
  select v into v_on from studio_settings where k = 'tt_on';
  if coalesce(v_on,'1') <> '1' then return jsonb_build_object('on', false); end if;
  select * into r from lc_tt_days where d <= lc_tt_today() order by d desc limit 1;
  if r.d is null then return jsonb_build_object('on', true, 'items', '[]'::jsonb); end if;
  return jsonb_build_object('on', true, 'd', r.d, 'fresh', r.d = lc_tt_today(), 'at', r.fetched_at,
    'items', coalesce((select jsonb_agg(x - 'hide' - 'tpl' order by (x->>'i')::int) from jsonb_array_elements(r.items) x where coalesce((x->>'hide')::boolean, false) = false), '[]'::jsonb));
end $$;
grant execute on function lc_tt_list() to anon, authenticated;

create or replace function lc_tt_hit(p_kind text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if p_kind not in ('view','open','read','src','post','video','photo','share','save','off','on') then return; end if;
  insert into lc_tt_stats(d,kind,n) values (lc_tt_today(), p_kind, 1) on conflict (d,kind) do update set n = lc_tt_stats.n + 1;
end $$;
grant execute on function lc_tt_hit(text) to anon, authenticated;

create or replace function lc_tt_me() returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then return null; end if;
  return jsonb_build_object('notify', coalesce((select notify from lc_tt_prefs where user_id = auth.uid()), true),
    'device', exists(select 1 from lc_push_devices where user_id = auth.uid() and app = 'user'));
end $$;
grant execute on function lc_tt_me() to authenticated;

create or replace function lc_tt_set(p_notify boolean) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'login' using errcode = '42501'; end if;
  insert into lc_tt_prefs(user_id, notify) values (auth.uid(), coalesce(p_notify,true))
    on conflict (user_id) do update set notify = coalesce(p_notify, lc_tt_prefs.notify), updated_at = now();
  return lc_tt_me();
end $$;
grant execute on function lc_tt_set(boolean) to authenticated;

-- notification text from today's list
create or replace function lc_tt_body() returns text language plpgsql stable security definer set search_path to 'public' as $$
declare v jsonb := lc_tt_list(); t text[]; n int;
begin
  select array_agg(x->>'title' order by (x->>'i')::int) into t from jsonb_array_elements(coalesce(v->'items','[]'::jsonb)) x;
  n := coalesce(array_length(t,1),0);
  if n = 0 then return null; end if;
  return 'आज चर्चा में: '||t[1]||case when n > 1 then ', '||t[2] else '' end||case when n > 2 then ' और '||(n-2)||' और टॉपिक' else '' end||'। पढ़ें और अपना पोस्ट शेयर करें।';
end $$;
revoke all on function lc_tt_body() from public, anon, authenticated;

create or replace function lc_tt_send_one(u uuid, b text) returns int language plpgsql security definer set search_path to 'public' as $$
begin
  insert into lc_notifs(user_id,kind,title,body,url,aud) values (u,'trending','आज के ट्रेंडिंग टॉपिक',b,'/studio/trending/?n=1','user');
  return 1;
end $$;
revoke all on function lc_tt_send_one(uuid, text) from public, anon, authenticated;

-- one notification per app user (9:30 AM IST), only when today's list is ready; never to someone who switched it off
create or replace function lc_tt_push(p_force boolean default false) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_mode text; v_day date := lc_tt_today(); v_n int := 0; u uuid; b text;
begin
  select v into v_mode from studio_settings where k = 'tt_push_mode';
  v_mode := coalesce(v_mode,'off');
  if v_mode = 'off' or (select v from studio_settings where k = 'tt_on') <> '1' then return jsonb_build_object('mode',v_mode,'sent',0); end if;
  if not p_force and exists(select 1 from lc_tt_log where d = v_day) then return jsonb_build_object('mode',v_mode,'sent',0,'already',true); end if;
  if not exists(select 1 from lc_tt_days where d = v_day) then return jsonb_build_object('mode',v_mode,'sent',0,'not_ready',true); end if;
  b := lc_tt_body(); if b is null then return jsonb_build_object('mode',v_mode,'sent',0,'empty',true); end if;
  for u in select distinct dv.user_id from lc_push_devices dv
           where dv.app = 'user' and dv.user_id is not null
             and (v_mode = 'all' or exists(select 1 from studio_roles r where r.user_id = dv.user_id and r.role = 'admin'))
             and not exists(select 1 from lc_tt_prefs p where p.user_id = dv.user_id and p.notify = false) loop
    v_n := v_n + lc_tt_send_one(u, b);
  end loop;
  if v_n > 0 then update studio_settings set v = '1' where k = 'push_due'; end if;
  if not p_force then insert into lc_tt_log(d,mode,rows) values (v_day,v_mode,v_n) on conflict (d) do nothing; end if;
  return jsonb_build_object('mode',v_mode,'sent',v_n);
end $$;
revoke all on function lc_tt_push(boolean) from public, anon, authenticated;

-- ask the edge function to fetch today's topics (skips when today's list is already there, unless forced)
create or replace function lc_tt_kick(p_force boolean default false) returns void language plpgsql security definer set search_path to 'public' as $$
declare v_key text;
begin
  if (select v from studio_settings where k = 'tt_on') <> '1' then return; end if;
  if not p_force and exists(select 1 from lc_tt_days where d = lc_tt_today()) then return; end if;
  select fn_key into v_key from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-trends', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',v_key), timeout_milliseconds := 120000);
exception when others then raise warning 'lc_tt_kick failed: %', sqlerrm;
end $$;
revoke all on function lc_tt_kick(boolean) from public, anon, authenticated;

-- admin
create or replace function lc_tt_admin() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r record;
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into r from lc_tt_days order by d desc limit 1;
  return jsonb_build_object(
    'on', (select v from studio_settings where k = 'tt_on'), 'mode', (select v from studio_settings where k = 'tt_push_mode'),
    'devices', (select count(distinct user_id) from lc_push_devices where app = 'user'),
    'off', (select count(*) from lc_tt_prefs where notify = false),
    'd', r.d, 'at', r.fetched_at, 'ai', r.ai, 'src', r.src, 'items', coalesce(r.items, '[]'::jsonb),
    'runs', coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (select at, d, ok, n, src, ai, note from lc_tt_runs order by at desc limit 8) x), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(to_jsonb(l) order by l.d desc) from (select * from lc_tt_log order by d desc limit 14) l), '[]'::jsonb),
    'stats', coalesce((select jsonb_agg(jsonb_build_object('d',d,'kind',kind,'n',n)) from lc_tt_stats where d >= lc_tt_today() - 13), '[]'::jsonb));
end $$;
grant execute on function lc_tt_admin() to authenticated;

create or replace function lc_tt_admin_set(p_k text, p_v text) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_k = 'mode' and p_v in ('off','test','all') then update studio_settings set v = p_v where k = 'tt_push_mode';
  elsif p_k = 'on' and p_v in ('0','1') then update studio_settings set v = p_v where k = 'tt_on';
  else raise exception 'bad setting'; end if;
  return p_v;
end $$;
grant execute on function lc_tt_admin_set(text, text) to authenticated;

create or replace function lc_tt_admin_hide(p_d date, p_i int, p_hide boolean) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update lc_tt_days set items = (select jsonb_agg(case when (x->>'i')::int = p_i then x || jsonb_build_object('hide', p_hide) else x end order by (x->>'i')::int) from jsonb_array_elements(items) x)
   where d = p_d;
end $$;
grant execute on function lc_tt_admin_hide(date, int, boolean) to authenticated;

create or replace function lc_tt_admin_refresh() returns int language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if (select count(*) from lc_tt_runs where at > now() - interval '30 minutes') >= 4 then return -1; end if;
  perform lc_tt_kick(true);
  return 1;
end $$;
grant execute on function lc_tt_admin_refresh() to authenticated;

create or replace function lc_tt_admin_test() returns int language plpgsql security definer set search_path to 'public' as $$
declare b text;
begin
  if not studio_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if not exists(select 1 from lc_push_devices where user_id = auth.uid() and app = 'user') then return 0; end if;
  if (select count(*) from lc_notifs where user_id = auth.uid() and kind = 'trending' and created_at > now() - interval '10 minutes') >= 3 then return -1; end if;
  b := lc_tt_body(); if b is null then return -2; end if;
  perform lc_tt_send_one(auth.uid(), b);
  update studio_settings set v = '1' where k = 'push_due';
  return 1;
end $$;
grant execute on function lc_tt_admin_test() to authenticated;

-- schedule (UTC): fetch 6:10 AM IST, retries 7:40 / 9:10 / 12:40 IST only if today's list is missing;
-- notification 9:30 AM IST, retries 11:30 AM / 1:30 PM IST if the list came late (once a day per user)
select cron.unschedule(j) from (values ('lc-tt-fetch'),('lc-tt-retry'),('lc-tt-push')) v(j) where exists(select 1 from cron.job where jobname = v.j);
select cron.schedule('lc-tt-fetch', '40 0 * * *', 'select public.lc_tt_kick()');
select cron.schedule('lc-tt-retry', '10 2,3,7 * * *', 'select public.lc_tt_kick()');
select cron.schedule('lc-tt-push', '0 4,6,8 * * *', 'select public.lc_tt_push()');
