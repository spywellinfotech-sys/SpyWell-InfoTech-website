-- 23 Dec 2026 (John): "एडमिन ऐप में नोटिफिकेशन बेल भी लगाओ, और अलग अलग नोटिफिकेशन जो डिसेबल करना होता है वो उसमें हटाने का ऑप्शन भी होना चाहिए हर नोटिफिकेशन में अलग अलग"
-- Bell list of admin notifications + per-type on/off for each admin.

create table if not exists lc_admin_notif_off (
  user_id uuid not null, kind text not null, at timestamptz not null default now(),
  primary key (user_id, kind));
alter table lc_admin_notif_off enable row level security;
create table if not exists lc_admin_notif_seen (user_id uuid primary key, seen_id bigint not null default 0, at timestamptz not null default now());
alter table lc_admin_notif_seen enable row level security;

-- the admin kinds and their names (Hindi), in the order shown in settings
create or replace function lc_admin_notif_kinds() returns jsonb language sql immutable as $$
  select '[{"k":"order","n":"🛒 नया ऑर्डर"},{"k":"pay","n":"💰 पेमेंट मिला"},{"k":"live","n":"🟢 कोई ऑनलाइन आया"},
           {"k":"lead","n":"📝 नई लीड"},{"k":"user","n":"👤 नया यूज़र जुड़ा"},{"k":"card","n":"🪪 नया कार्ड लाइव"},
           {"k":"print","n":"🖨 प्रिंटर / डिलीवरी"},{"k":"vchat","n":"💬 विज़िटर का मैसेज"},{"k":"claim","n":"🙋 कार्ड का दावा"},
           {"k":"reseller","n":"🤝 रीसेलर अनुरोध"},{"k":"req","n":"🗑️ खाता / 🌐 डोमेन अनुरोध"},{"k":"alert","n":"⚠️ सिस्टम अलर्ट (ऑर्डर अटका आदि)"},
           {"k":"test","n":"🔔 टेस्ट"}]'::jsonb $$;

create or replace function lc_admin_kind(p_kind text) returns text language sql immutable as $$ select regexp_replace(coalesce(p_kind,''), '^adm_', '') $$;

create or replace function lc_notify_admin(p_kind text, p_title text, p_body text, p_url text, p_ref uuid default null)
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare n int := 0; u uuid; v_k text := lc_admin_kind(coalesce(p_kind,'x'));
begin
  for u in select distinct user_id from studio_roles where role = 'admin' loop
    continue when not exists(select 1 from lc_push_devices where user_id = u and app = 'admin');
    continue when v_k <> 'test' and exists(select 1 from lc_admin_notif_off where user_id = u and kind = v_k);
    insert into lc_notifs(user_id,kind,title,body,url,ref,aud)
    values (u, 'adm_' || v_k, left(p_title,120), left(coalesce(p_body,''),240), coalesce(nullif(p_url,''),'/studio/admin/'), p_ref, 'admin');
    n := n + 1;
  end loop;
  if n > 0 then update studio_settings set v = '1' where k = 'push_due'; end if;
  return n;
end $function$;
revoke all on function lc_notify_admin(text,text,text,text,uuid) from public, anon, authenticated;

create or replace function lc_notify(p_user uuid, p_kind text, p_title text, p_body text, p_url text, p_ref uuid default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_aud text := 'user';
begin
  if p_user is null then return; end if;
  if (p_kind in ('live','alert','claim') or p_kind like 'adm\_%'
      or coalesce(p_url,'') ~ '^/studio/(admin|setup|siteins|printers|smartorders|seo|kit)(/|$|\?|#)')
     and lc_is_admin_uid(p_user) then v_aud := 'admin'; end if;
  if not exists(select 1 from lc_push_devices where user_id = p_user and app = v_aud) then return; end if;
  if v_aud = 'admin' and exists(select 1 from lc_admin_notif_off where user_id = p_user and kind = lc_admin_kind(p_kind)) then return; end if;
  if v_aud = 'user' and p_ref is not null and p_kind in ('view','lead','remind')
     and exists(select 1 from studio_handover h where h.design_id = p_ref and h.claimed_at is null) then return; end if;
  insert into lc_notifs(user_id,kind,title,body,url,ref,aud) values (p_user,p_kind,left(p_title,120),left(coalesce(p_body,''),240),p_url,p_ref,v_aud);
  update studio_settings set v = '1' where k = 'push_due';
end $function$;
revoke all on function lc_notify(uuid,text,text,text,text,uuid) from public, anon, authenticated;

-- bell: latest admin notifications (30 days), unread count, and the per-type switches
create or replace function lc_admin_bell(p_limit int default 60) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); s bigint;
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select seen_id into s from lc_admin_notif_seen where user_id = me;
  return jsonb_build_object(
    'seen', coalesce(s,0),
    'unread', (select count(*) from lc_notifs where user_id = me and aud = 'admin' and id > coalesce(s,0) and created_at > now() - interval '30 days'),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id',id,'k',lc_admin_kind(kind),'t',title,'b',body,'u',url,'at',created_at) order by id desc) from (
        select * from lc_notifs where user_id = me and aud = 'admin' and created_at > now() - interval '30 days' order by id desc limit least(greatest(coalesce(p_limit,60),1),200)) x),'[]'::jsonb),
    'kinds', (select jsonb_agg(e || jsonb_build_object('on', not exists(select 1 from lc_admin_notif_off o where o.user_id = me and o.kind = e->>'k'))) from jsonb_array_elements(lc_admin_notif_kinds()) e));
end $function$;

create or replace function lc_admin_bell_seen(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  insert into lc_admin_notif_seen(user_id, seen_id) values (auth.uid(), coalesce(p_id,0))
    on conflict (user_id) do update set seen_id = greatest(lc_admin_notif_seen.seen_id, excluded.seen_id), at = now();
end $function$;

create or replace function lc_admin_bell_set(p_kind text, p_on boolean) returns boolean language plpgsql security definer set search_path to 'public' as $function$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if not exists(select 1 from jsonb_array_elements(lc_admin_notif_kinds()) e where e->>'k' = p_kind) then raise exception 'kind'; end if;
  if p_on then delete from lc_admin_notif_off where user_id = auth.uid() and kind = p_kind;
  else insert into lc_admin_notif_off(user_id, kind) values (auth.uid(), p_kind) on conflict do nothing; end if;
  insert into studio_audit(admin_id,action,target,detail) values (auth.uid(),'admin_notif_set',p_kind,jsonb_build_object('on',p_on));
  return p_on;
end $function$;
grant execute on function lc_admin_bell(int), lc_admin_bell_seen(bigint), lc_admin_bell_set(text,boolean) to authenticated;
