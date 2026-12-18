-- LiveCard Reward Points: every user has a points wallet.
-- Points are earned per task (each task has its own admin-editable value), kept in an append-only ledger,
-- and redeemed into the existing discount wallet (studio_wallet, kind 'points') which every checkout already
-- applies (plans, NFC, cart, car QR, manual UPI) and now also PVC/NFC smart-card orders. Points are not cash.

insert into public.studio_settings(k,v) values
  ('pts_enabled','1'),      -- 1 = points on
  ('pts_per_inr','10'),     -- 10 points = Rs 1 discount
  ('pts_min_redeem','100'), -- smallest redeem
  ('pts_max_30d','1000')    -- most points redeemable in any 30 days (= Rs 100)
on conflict (k) do nothing;

create table if not exists public.lc_reward_tasks(
  key text primary key,
  icon text not null default '⭐',
  title text not null,
  hint text not null default '',
  pts int not null check (pts >= 0 and pts <= 10000),
  repeat boolean not null default false,   -- false = once per user, true = per event
  day_cap int not null default 0,          -- repeat tasks: most awards per IST day (0 = no cap)
  sort int not null default 100,
  active boolean not null default true,
  updated_at timestamptz not null default now());

insert into public.lc_reward_tasks(key,icon,title,hint,pts,repeat,day_cap,sort) values
  ('first_login','📱','ऐप में पहली बार लॉगिन','LiveCard ऐप इंस्टॉल करके लॉगिन करें',10,false,0,10),
  ('card_live','🪪','अपना कार्ड लाइव करें','विज़िटिंग कार्ड बनाकर लाइव करें',20,false,0,20),
  ('add_photo','🤳','फ़ोटो या लोगो लगाएँ','कार्ड पर अपनी फ़ोटो या लोगो लगाएँ',10,false,0,30),
  ('add_social','📘','सोशल लिंक जोड़ें','Facebook, Instagram, YouTube या LinkedIn में से कोई एक',10,false,0,40),
  ('add_location','📌','लोकेशन जोड़ें','कार्ड पर Google Maps लोकेशन डालें',10,false,0,50),
  ('mini_site','🌐','मिनी वेबसाइट बनाएँ','कम से कम 1 सेवा/प्रोडक्ट और 1 फ़ोटो डालें',20,false,0,60),
  ('store_on','🛒','ऑनलाइन स्टोर चालू करें','स्टोर चालू करके 1 प्रोडक्ट डालें',20,false,0,70),
  ('card_100','💯','कार्ड 100% पूरा करें','कार्ड की सारी जानकारी भरें',50,false,0,80),
  ('share','📤','कार्ड शेयर करें','हर शेयर पर (दिन में 5 बार तक)',2,true,5,90),
  ('ref_join','🤝','आपके लिंक से कोई जुड़े','हर नए यूज़र पर (दिन में 10 तक)',10,true,10,100),
  ('ref_live','🚀','जुड़े दोस्त का कार्ड लाइव हो','आपके लिंक से जुड़ा दोस्त अपना कार्ड लाइव करे',25,true,0,110)
on conflict (key) do nothing;

-- append-only ledger: every credit/debit is its own row, never edited
create table if not exists public.lc_points(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  pts int not null check (pts <> 0),
  task text not null,            -- a reward task key, 'redeem' or 'admin'
  ref text,                      -- event id for awards (unique per user+task)
  note text not null default '',
  by_admin uuid,
  at timestamptz not null default now());
create index if not exists lc_points_user on public.lc_points(user_id, at desc);
create unique index if not exists lc_points_award_once on public.lc_points(user_id, task, ref) where ref is not null;

create or replace function public.lc_points_no_edit() returns trigger language plpgsql as $$
begin raise exception 'lc_points is append-only' using errcode='42501'; end $$;
drop trigger if exists lc_points_no_update on public.lc_points;
create trigger lc_points_no_update before update on public.lc_points for each row execute function public.lc_points_no_edit();

alter table public.lc_points enable row level security;
alter table public.lc_reward_tasks enable row level security;
drop policy if exists lp_sel on public.lc_points;
create policy lp_sel on public.lc_points for select to authenticated using (user_id=auth.uid() or public.studio_is_admin());
drop policy if exists lrt_sel on public.lc_reward_tasks;
create policy lrt_sel on public.lc_reward_tasks for select to anon, authenticated using (true);
revoke all on public.lc_points from anon, authenticated;
revoke all on public.lc_reward_tasks from anon, authenticated;
grant select on public.lc_points to authenticated;
grant select on public.lc_reward_tasks to anon, authenticated;

create or replace function public.lc_set_int(p_k text, p_def int) returns int language sql stable security definer set search_path=public as $$
  select coalesce((select nullif(regexp_replace(v,'[^0-9]','','g'),'')::int from studio_settings where k=p_k), p_def) $$;
revoke all on function public.lc_set_int(text,int) from public, anon, authenticated;

create or replace function public.lc_points_bal(p_user uuid) returns int language sql stable security definer set search_path=public as $$
  select coalesce(sum(pts),0)::int from lc_points where user_id=p_user $$;
revoke all on function public.lc_points_bal(uuid) from public, anon, authenticated;

create or replace function public.lc_has(v text) returns boolean language sql immutable as $$
  select coalesce(btrim(v),'') <> '' and btrim(v) !~* '^none$' $$;
create or replace function public.lc_list(v jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(v)='array' and exists(select 1 from jsonb_array_elements(v) e
    where (jsonb_typeof(e)='string' and public.lc_has(e#>>'{}')) or jsonb_typeof(e) in ('object','array','number','boolean')) $$;
create or replace function public.lc_gal(i jsonb) returns boolean language sql immutable as $$
  select exists(select 1 from unnest(array['g1','g2','g3','g4','g5','g6','cover']) k where coalesce(i#>>array[k,'url'],'') <> '') $$;

-- same scoring as LCQuickEdit.score() in /studio/lc-quickedit.js (10..100)
create or replace function public.lc_card_score(c jsonb) returns int language plpgsql immutable set search_path=public as $$
declare f jsonb := coalesce(c->'fields','{}'::jsonb); i jsonb := coalesce(c->'images','{}'::jsonb);
  pro boolean := coalesce(c#>>'{style,kind}','') in ('portfolio','student'); got int := 0;
begin
  if jsonb_typeof(f) <> 'object' then f := '{}'::jsonb; end if;
  if jsonb_typeof(i) <> 'object' then i := '{}'::jsonb; end if;
  if lc_has(f->>'name') and lc_has(f->>'mobile') then got := got + 10; end if;
  if coalesce(i#>>'{photo,url}','') <> '' then got := got + 10; end if;
  if coalesce(i#>>'{logo,url}','') <> '' then got := got + 7; end if;
  if lc_has(f->>(case when pro then 'skills' else 'business' end)) then got := got + 8; end if;
  if lc_has(f->>'designation') then got := got + 3; end if;
  if lc_has(f->>'email') then got := got + 5; end if;
  if lc_has(f->>'address') then got := got + 5; end if;
  if lc_has(f->>'city') then got := got + 3; end if;
  if lc_has(f->>'state') then got := got + 2; end if;
  if lc_has(f->>'pin') then got := got + 2; end if;
  if lc_has(f->>'maplink') then got := got + 6; end if;
  if lc_has(f->>(case when pro then 'experience' else 'dealsin' end)) then got := got + 5; end if;
  if lc_has(f->>'about') then got := got + 7; end if;
  if lc_has(f->>(case when pro then 'education' else 'hours' end)) then got := got + 3; end if;
  if lc_has(f->>'facebook') then got := got + 3; end if;
  if lc_has(f->>'instagram') then got := got + 3; end if;
  if lc_has(f->>'youtube') then got := got + 2; end if;
  if lc_has(f->>'linkedin') then got := got + 2; end if;
  if lc_has(f->>'gbiz') then got := got + 2; end if;
  if lc_has(f->>'website') then got := got + 2; end if;
  if lc_list(c->'services') then got := got + 6; end if;
  if lc_gal(i) then got := got + 4; end if;
  return greatest(10, least(100, got));
end $$;

-- one-time task state, checked from the database (not from the phone)
create or replace function public.lc_task_done(p_user uuid, p_key text) returns boolean language plpgsql stable security definer set search_path=public as $$
begin
  case p_key
  when 'first_login' then return exists(select 1 from lc_app_devices where user_id=p_user);
  when 'card_live' then return exists(select 1 from studio_designs where user_id=p_user and product_type='visiting' and status='published' and slug is not null);
  when 'add_photo' then return exists(select 1 from studio_designs where user_id=p_user and product_type='visiting'
      and (coalesce(content_json#>>'{images,photo,url}','')<>'' or coalesce(content_json#>>'{images,logo,url}','')<>''));
  when 'add_social' then return exists(select 1 from studio_designs where user_id=p_user and product_type='visiting'
      and (lc_has(content_json#>>'{fields,facebook}') or lc_has(content_json#>>'{fields,instagram}') or lc_has(content_json#>>'{fields,youtube}') or lc_has(content_json#>>'{fields,linkedin}')));
  when 'add_location' then return exists(select 1 from studio_designs where user_id=p_user and product_type='visiting' and lc_has(content_json#>>'{fields,maplink}'));
  when 'mini_site' then return exists(select 1 from studio_designs where user_id=p_user and product_type='visiting'
      and lc_list(content_json->'services') and lc_gal(coalesce(content_json->'images','{}'::jsonb)));
  when 'store_on' then return exists(select 1 from studio_store st join studio_designs d on d.id=st.design_id
      where d.user_id=p_user and st.enabled and exists(select 1 from studio_store_products p where p.design_id=st.design_id));
  when 'card_100' then return exists(select 1 from studio_designs where user_id=p_user and product_type='visiting' and lc_card_score(content_json)>=100);
  else return false;
  end case;
end $$;
revoke all on function public.lc_task_done(uuid,text) from public, anon, authenticated;

-- give every point the user has earned and not yet got (safe to call any number of times)
create or replace function public.lc_points_sync(p_user uuid) returns int language plpgsql security definer set search_path=public as $$
declare t record; e record; n int := 0; c int; dkey date;
begin
  if p_user is null or lc_set_int('pts_enabled',1) <> 1 then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('lc_points:'||p_user::text));
  for t in select * from lc_reward_tasks where active and pts > 0 and not repeat loop
    if not exists(select 1 from lc_points where user_id=p_user and task=t.key) and lc_task_done(p_user, t.key) then
      insert into lc_points(user_id,pts,task,ref,note) values (p_user,t.pts,t.key,'once',t.title) on conflict do nothing;
      if found then n := n + t.pts; end if;
    end if;
  end loop;
  -- repeat tasks: shares (lc_share_log), sign-ups through the user's link (lc_referrals + old studio_referrals),
  -- and those friends' cards going live
  for t in select * from lc_reward_tasks where active and pts > 0 and repeat loop
    for e in
      select x.ref, x.at from (
        select s.id::text ref, s.at from lc_share_log s where t.key='share' and s.user_id=p_user
        union all
        select r.new_user::text, r.at from lc_referrals r where t.key in ('ref_join','ref_live') and r.ref_user=p_user
        union all
        select r.referred_id::text, r.created_at from studio_referrals r where t.key in ('ref_join','ref_live') and r.referrer_id=p_user
          and not exists(select 1 from lc_referrals l where l.new_user=r.referred_id)
      ) x
      where not exists(select 1 from lc_points p where p.user_id=p_user and p.task=t.key and p.ref=x.ref)
        and (t.key <> 'ref_live' or exists(select 1 from studio_designs d where d.user_id::text=x.ref and d.product_type='visiting' and d.status='published' and d.slug is not null))
      order by x.at
    loop
      dkey := (e.at at time zone 'Asia/Kolkata')::date;
      if t.day_cap > 0 then
        select count(*) into c from lc_points p where p.user_id=p_user and p.task=t.key and p.ref is not null
          and p.note like '%'||to_char(dkey,'YYYY-MM-DD')||'%';
        if c >= t.day_cap then continue; end if;
      end if;
      insert into lc_points(user_id,pts,task,ref,note) values (p_user,t.pts,t.key,e.ref,t.title||' · '||to_char(dkey,'YYYY-MM-DD')) on conflict do nothing;
      if found then n := n + t.pts; end if;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function public.lc_points_sync(uuid) from public, anon, authenticated;

-- the user's wallet: syncs first, then balance, tasks (done / not done), history, redeem rules
create or replace function public.lc_points_me() returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid := auth.uid(); got int; rate int; used30 int; mx int;
begin
  if uid is null then return null; end if;
  got := lc_points_sync(uid);
  rate := greatest(lc_set_int('pts_per_inr',10),1); mx := lc_set_int('pts_max_30d',1000);
  select coalesce(-sum(pts),0) into used30 from lc_points where user_id=uid and task='redeem' and at > now()-interval '30 days';
  return jsonb_build_object(
    'on', lc_set_int('pts_enabled',1)=1,
    'balance', lc_points_bal(uid), 'new', got,
    'earned', coalesce((select sum(pts) from lc_points where user_id=uid and pts>0),0),
    'rate', rate, 'min', lc_set_int('pts_min_redeem',100), 'max30', mx, 'left30', greatest(mx-used30,0),
    'wallet_inr', studio_wallet_bal(uid),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('key',t.key,'icon',t.icon,'title',t.title,'hint',t.hint,'pts',t.pts,'repeat',t.repeat,'cap',t.day_cap,
        'done', case when t.repeat then null else exists(select 1 from lc_points p where p.user_id=uid and p.task=t.key) end,
        'count', (select count(*) from lc_points p where p.user_id=uid and p.task=t.key),
        'today', case when t.repeat then (select count(*) from lc_points p where p.user_id=uid and p.task=t.key and p.note like '%'||to_char((now() at time zone 'Asia/Kolkata')::date,'YYYY-MM-DD')||'%') end
      ) order by t.sort) from lc_reward_tasks t where t.active),'[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('pts',pts,'task',task,'note',note,'at',at) order by at desc) from (select * from lc_points where user_id=uid order by at desc, id desc limit 50) z),'[]'::jsonb));
end $$;
revoke all on function public.lc_points_me() from public, anon;
grant execute on function public.lc_points_me() to authenticated;

-- light read for the home tile (no sync)
create or replace function public.lc_points_peek() returns jsonb language sql stable security definer set search_path=public as $$
  select case when auth.uid() is null then null else jsonb_build_object('on', lc_set_int('pts_enabled',1)=1, 'balance', lc_points_bal(auth.uid())) end $$;
revoke all on function public.lc_points_peek() from public, anon;
grant execute on function public.lc_points_peek() to authenticated;

-- redeem points into the discount wallet (used automatically at the next checkout); not cash
create or replace function public.lc_points_redeem(p_pts int) returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid := auth.uid(); rate int; mn int; mx int; used30 int; bal int; inr int;
begin
  if uid is null then return jsonb_build_object('error','login'); end if;
  if lc_set_int('pts_enabled',1) <> 1 then return jsonb_build_object('error','off'); end if;
  perform pg_advisory_xact_lock(hashtext('lc_points:'||uid::text));
  rate := greatest(lc_set_int('pts_per_inr',10),1); mn := lc_set_int('pts_min_redeem',100); mx := lc_set_int('pts_max_30d',1000);
  if p_pts is null or p_pts < mn then return jsonb_build_object('error','min','min',mn); end if;
  if p_pts % rate <> 0 then return jsonb_build_object('error','step','step',rate); end if;
  bal := lc_points_bal(uid);
  if p_pts > bal then return jsonb_build_object('error','low','balance',bal); end if;
  select coalesce(-sum(pts),0) into used30 from lc_points where user_id=uid and task='redeem' and at > now()-interval '30 days';
  if used30 + p_pts > mx then return jsonb_build_object('error','cap','left',greatest(mx-used30,0)); end if;
  inr := p_pts / rate;
  insert into lc_points(user_id,pts,task,note) values (uid,-p_pts,'redeem','₹'||inr||' की छूट में बदला');
  insert into studio_wallet(user_id,amount,kind,note) values (uid,inr,'points',p_pts||' Reward Points से');
  return jsonb_build_object('ok',true,'inr',inr,'balance',bal-p_pts,'wallet_inr',studio_wallet_bal(uid));
end $$;
revoke all on function public.lc_points_redeem(int) from public, anon;
grant execute on function public.lc_points_redeem(int) to authenticated;

-- admin: balances for the customer list
create or replace function public.lc_admin_points_map() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_object_agg(user_id, b) from (select user_id, sum(pts)::int b from lc_points group by user_id) z),'{}'::jsonb);
end $$;
revoke all on function public.lc_admin_points_map() from public, anon;
grant execute on function public.lc_admin_points_map() to authenticated;

-- admin: one user's points (syncs first) with history
create or replace function public.lc_admin_points_of(p_user uuid) returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  perform lc_points_sync(p_user);
  return jsonb_build_object('balance', lc_points_bal(p_user),
    'history', coalesce((select jsonb_agg(jsonb_build_object('pts',pts,'task',task,'note',note,'at',at) order by at desc) from (select * from lc_points where user_id=p_user order by at desc, id desc limit 30) z),'[]'::jsonb));
end $$;
revoke all on function public.lc_admin_points_of(uuid) from public, anon;
grant execute on function public.lc_admin_points_of(uuid) to authenticated;

-- admin: add or remove points, reason required
create or replace function public.lc_admin_points_adjust(p_user uuid, p_pts int, p_note text) returns jsonb language plpgsql security definer set search_path=public as $$
declare nt text := left(btrim(coalesce(p_note,'')),120);
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if p_pts is null or p_pts = 0 or abs(p_pts) > 100000 then return jsonb_build_object('error','bad_amount'); end if;
  if char_length(nt) < 2 then return jsonb_build_object('error','reason'); end if;
  if not exists(select 1 from auth.users where id=p_user) then return jsonb_build_object('error','user'); end if;
  perform pg_advisory_xact_lock(hashtext('lc_points:'||p_user::text));
  if p_pts < 0 and lc_points_bal(p_user) + p_pts < 0 then return jsonb_build_object('error','low_balance','balance',lc_points_bal(p_user)); end if;
  insert into lc_points(user_id,pts,task,note,by_admin) values (p_user,p_pts,'admin',nt,auth.uid());
  insert into studio_audit(admin_id,action,target,detail) values (auth.uid(),'points_adjust',p_user::text,jsonb_build_object('pts',p_pts,'note',nt));
  return jsonb_build_object('ok',true,'balance',lc_points_bal(p_user));
end $$;
revoke all on function public.lc_admin_points_adjust(uuid,int,text) from public, anon;
grant execute on function public.lc_admin_points_adjust(uuid,int,text) to authenticated;

-- admin: change a task's points / on-off / daily cap, and the redeem settings
create or replace function public.lc_admin_reward_task_set(p_key text, p_pts int, p_active boolean, p_cap int default null) returns jsonb language plpgsql security definer set search_path=public as $$
declare o lc_reward_tasks;
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into o from lc_reward_tasks where key=p_key;
  if not found then return jsonb_build_object('error','task'); end if;
  if p_pts is null or p_pts < 0 or p_pts > 10000 then return jsonb_build_object('error','bad_pts'); end if;
  if p_cap is not null and (p_cap < 0 or p_cap > 1000) then return jsonb_build_object('error','bad_cap'); end if;
  update lc_reward_tasks set pts=p_pts, active=coalesce(p_active,active), day_cap=coalesce(p_cap,day_cap), updated_at=now() where key=p_key;
  insert into studio_audit(admin_id,action,target,detail) values (auth.uid(),'reward_task_set',p_key,jsonb_build_object('from',o.pts,'to',p_pts,'active',p_active,'cap',p_cap));
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_admin_reward_task_set(text,int,boolean,int) from public, anon;
grant execute on function public.lc_admin_reward_task_set(text,int,boolean,int) to authenticated;

create or replace function public.lc_admin_points_config(p_on boolean, p_rate int, p_min int, p_max30 int) returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if p_rate is null or p_rate < 1 or p_rate > 1000 or p_min is null or p_min < 1 or p_max30 is null or p_max30 < 0 then return jsonb_build_object('error','bad'); end if;
  insert into studio_settings(k,v) values ('pts_enabled',case when p_on then '1' else '0' end),('pts_per_inr',p_rate::text),('pts_min_redeem',p_min::text),('pts_max_30d',p_max30::text)
    on conflict (k) do update set v=excluded.v;
  insert into studio_audit(admin_id,action,target,detail) values (auth.uid(),'points_config','pts',jsonb_build_object('on',p_on,'rate',p_rate,'min',p_min,'max30',p_max30));
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_admin_points_config(boolean,int,int,int) from public, anon;
grant execute on function public.lc_admin_points_config(boolean,int,int,int) to authenticated;

create or replace function public.lc_admin_points_stats() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('on', lc_set_int('pts_enabled',1)=1, 'rate', lc_set_int('pts_per_inr',10), 'min', lc_set_int('pts_min_redeem',100), 'max30', lc_set_int('pts_max_30d',1000),
    'earned', coalesce((select sum(pts) from lc_points where pts>0 and task<>'admin'),0),
    'admin', coalesce((select sum(pts) from lc_points where task='admin'),0),
    'redeemed', coalesce((select -sum(pts) from lc_points where task='redeem'),0),
    'open', coalesce((select sum(pts) from lc_points),0),
    'users', (select count(distinct user_id) from lc_points),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('key',t.key,'icon',t.icon,'title',t.title,'pts',t.pts,'repeat',t.repeat,'cap',t.day_cap,'active',t.active,
        'given',(select count(*) from lc_points p where p.task=t.key)) order by t.sort) from lc_reward_tasks t),'[]'::jsonb));
end $$;
revoke all on function public.lc_admin_points_stats() from public, anon;
grant execute on function public.lc_admin_points_stats() to authenticated;

-- PVC / NFC smart-card orders: apply the discount wallet like every other checkout.
-- The amount to pay is reduced now; the wallet is spent only when the order is marked paid.
alter table public.nfc_orders add column if not exists wallet_used int not null default 0;

create or replace function public.smart_order_create(p_product text, p_design uuid, p_qty integer, p_card jsonb, p_name text, p_phone text, p_email text, p_addr text, p_pin text, p_ship text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); pr record; d record; q int; sh int; oid uuid; ph text; tot int; wu int;
begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if coalesce((select v from studio_settings where k='smart_physical_on'),'1')<>'1' and not studio_is_admin() then return jsonb_build_object('error','soon'); end if;
  select * into pr from nfc_products where slug=p_product and active and slug in ('qr-pvc','nfc-qr-pvc');
  if pr.id is null then return jsonb_build_object('error','product'); end if;
  select id,user_id,slug,status into d from studio_designs where id=p_design;
  if d.id is null or d.user_id<>me then return jsonb_build_object('error','design'); end if;
  q := least(greatest(coalesce(p_qty,1),1),10);
  ph := right(regexp_replace(coalesce(p_phone,''),'\D','','g'),10);
  if ph !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('error','phone'); end if;
  if char_length(btrim(coalesce(p_addr,'')))<10 then return jsonb_build_object('error','addr'); end if;
  if coalesce(p_pin,'') !~ '^[1-9][0-9]{5}$' then return jsonb_build_object('error','pin'); end if;
  if p_ship not in ('local','courier','express') then return jsonb_build_object('error','ship'); end if;
  if (select count(*) from nfc_orders where user_id=me and status='placed' and created_at>now()-interval '1 day')>=5 then return jsonb_build_object('error','many'); end if;
  sh := coalesce((select v::int from studio_settings where k='ship_'||p_ship||'_inr'),0);
  tot := pr.price_inr*q+sh;
  -- wallet already promised to other unpaid smart-card orders is not offered twice
  wu := greatest(least(studio_wallet_bal(me) - coalesce((select sum(wallet_used) from nfc_orders where user_id=me and paid_at is null and status='placed'),0), tot-1), 0);
  insert into nfc_orders(user_id,cust_name,cust_phone,cust_email,ship_address,ship_pin,amount_inr,product_inr,ship_inr,ship_method,status,design_id,card_json,cost_inr,history,wallet_used)
  values (me,left(btrim(p_name),80),ph,left(coalesce(p_email,''),120),left(btrim(p_addr),400),p_pin,tot-wu,pr.price_inr*q,sh,p_ship,'placed',d.id,p_card,pr.cost_inr*q,
          jsonb_build_array(jsonb_build_object('s','placed','at',now())),wu)
  returning id into oid;
  update nfc_orders set design_ok_at=now() where id=oid;
  insert into nfc_order_items(order_id,product_id,qty,unit_price,custom) values (oid,pr.id,q,pr.price_inr,p_card);
  return jsonb_build_object('ok',true,'id',oid,'product',pr.price_inr*q,'ship',sh,'wallet',wu,'total',tot-wu);
end $function$;

create or replace function public.lc_nfc_wallet_spend() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.wallet_used > 0 and old.paid_at is null and new.paid_at is not null then
    perform studio_wallet_spend(new.user_id, new.wallet_used, 'स्मार्ट कार्ड ऑर्डर में उपयोग');
  end if;
  return new;
end $$;
revoke all on function public.lc_nfc_wallet_spend() from public, anon, authenticated;
drop trigger if exists lc_nfc_wallet_spend on public.nfc_orders;
create trigger lc_nfc_wallet_spend after update of paid_at on public.nfc_orders for each row execute function public.lc_nfc_wallet_spend();
