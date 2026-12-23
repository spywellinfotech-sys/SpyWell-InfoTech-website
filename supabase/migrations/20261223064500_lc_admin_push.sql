-- 23 Dec 2026 (John): "एडमिन ऐप में नोटिफिकेशन आने चाहिए ... कोई भी ऑनलाइन रहता है, कोई भी ऑर्डर आता है"
-- "यूज़र ऐप के नोटिफिकेशन यूज़र ऐप में ... एडमिन के एडमिन में आने चाहिए जो एडमिन के काम के हों"
-- Every notification now has an audience (aud: user | admin) and every device an app (user | admin).
-- The user app gets only the logged-in user's own notifications; the LiveCard Admin app gets only admin ones.

alter table lc_notifs add column if not exists aud text not null default 'user';
alter table lc_push_devices add column if not exists app text not null default 'user';
do $$ begin
  alter table lc_notifs add constraint lc_notifs_aud_chk check (aud in ('user','admin'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table lc_push_devices add constraint lc_push_devices_app_chk check (app in ('user','admin'));
exception when duplicate_object then null; end $$;

-- old admin-type notifications (online, alerts, claim/reseller requests) become admin ones
update lc_notifs set aud = 'admin'
 where aud = 'user' and user_id in (select user_id from studio_roles where role = 'admin')
   and (kind in ('live','alert','claim') or coalesce(url,'') ~ '^/studio/(admin|setup|siteins|printers|smartorders|seo|kit)(/|$|\?|#)');

create or replace function lc_is_admin_uid(p uuid) returns boolean language sql stable security definer set search_path to 'public'
as $$ select p is not null and exists(select 1 from studio_roles where user_id = p and role = 'admin') $$;

-- user notification (old signature kept). Admin-type kinds / admin pages go to the admin app.
create or replace function lc_notify(p_user uuid, p_kind text, p_title text, p_body text, p_url text, p_ref uuid default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_aud text := 'user';
begin
  if p_user is null then return; end if;
  if (p_kind in ('live','alert','claim') or p_kind like 'adm\_%'
      or coalesce(p_url,'') ~ '^/studio/(admin|setup|siteins|printers|smartorders|seo|kit)(/|$|\?|#)')
     and lc_is_admin_uid(p_user) then v_aud := 'admin'; end if;
  if not exists(select 1 from lc_push_devices where user_id = p_user and app = v_aud) then return; end if;
  if v_aud = 'user' and p_ref is not null and p_kind in ('view','lead','remind')
     and exists(select 1 from studio_handover h where h.design_id = p_ref and h.claimed_at is null) then return; end if;
  insert into lc_notifs(user_id,kind,title,body,url,ref,aud) values (p_user,p_kind,left(p_title,120),left(coalesce(p_body,''),240),p_url,p_ref,v_aud);
  update studio_settings set v = '1' where k = 'push_due';
end $function$;

-- admin notification: to every LiveCard admin's Admin app (and admin web)
create or replace function lc_notify_admin(p_kind text, p_title text, p_body text, p_url text, p_ref uuid default null)
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare n int := 0; u uuid;
begin
  for u in select distinct user_id from studio_roles where role = 'admin' loop
    continue when not exists(select 1 from lc_push_devices where user_id = u and app = 'admin');
    insert into lc_notifs(user_id,kind,title,body,url,ref,aud)
    values (u, 'adm_' || regexp_replace(coalesce(p_kind,'x'), '^adm_', ''), left(p_title,120), left(coalesce(p_body,''),240), coalesce(nullif(p_url,''),'/studio/admin/'), p_ref, 'admin');
    n := n + 1;
  end loop;
  if n > 0 then update studio_settings set v = '1' where k = 'push_due'; end if;
  return n;
end $function$;
revoke all on function lc_notify_admin(text,text,text,text,uuid) from public, anon, authenticated;
revoke all on function lc_notify(uuid,text,text,text,text,uuid) from public, anon, authenticated;

-- app pulls: only its own audience
create or replace function lc_push_pull(p_key text, p_since bigint)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare dv record;
begin
  select * into dv from lc_push_devices where key = p_key;
  if not found then return jsonb_build_object('gone',true); end if;
  update lc_push_devices set last_pull = now() where key = p_key;
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id',id,'t',title,'b',body,'u',url,'k',kind) order by id) from (
    select * from lc_notifs where id > coalesce(p_since,0) and aud = dv.app
      and (user_id = dv.user_id or (user_id is null and dv.app = 'user'))
      and created_at >= greatest(dv.created_at, now()-interval '2 days') order by id limit 8) x),'[]'::jsonb));
end $function$;

drop function if exists lc_push_register(text, text, jsonb);
create or replace function lc_push_register(p_key text, p_platform text, p_sub jsonb default null, p_app text default 'user')
returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare v_app text := case when p_app = 'admin' and studio_is_admin() then 'admin' else 'user' end;
begin
  if auth.uid() is null then raise exception 'login' using errcode='42501'; end if;
  if p_key is null or length(p_key) not between 32 and 80 or p_platform not in ('android','web') then raise exception 'bad'; end if;
  insert into lc_push_devices(key,user_id,platform,web_sub,app) values (p_key,auth.uid(),p_platform,p_sub,v_app)
    on conflict (key) do update set user_id = auth.uid(), platform = excluded.platform, app = excluded.app,
      web_sub = coalesce(excluded.web_sub, lc_push_devices.web_sub);
  delete from lc_push_devices where user_id = auth.uid() and app = v_app and key in
    (select key from lc_push_devices where user_id = auth.uid() and app = v_app order by created_at desc offset 5);
  return coalesce((select max(id) from lc_notifs),0);
end $function$;
grant execute on function lc_push_register(text,text,jsonb,text) to authenticated;

-- Firebase settings: the Admin app may use the user app's Firebase entry if it has none of its own
create or replace function lc_fcm_app_cfg(p_pkg text) returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('app_id', x#>>'{client_info,mobilesdk_app_id}', 'api_key', x#>>'{api_key,0,current_key}',
         'project_id', c.gs#>>'{project_info,project_id}', 'sender', c.gs#>>'{project_info,project_number}')
  from lc_fcm_cfg c, jsonb_array_elements(c.gs->'client') x
  where c.id = 1 and c.gs is not null
    and x#>>'{client_info,android_client_info,package_name}' in (p_pkg, case when p_pkg = 'com.spywell.livecard.admin' then 'com.spywell.vicard' end)
    and exists (select 1 from vault.secrets where name = 'lc_fcm_sa')
  order by (x#>>'{client_info,android_client_info,package_name}' = p_pkg) desc
  limit 1 $function$;

-- ===== events for the Admin app =====

-- store orders: every new order (any store); the owner's own notice stays in the user app, but not for LiveCard's own store
create or replace function lc_tg_store_order() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare its text; st text; own_adm boolean;
begin
  select string_agg((x->>'name')||' × '||(x->>'q'), ', ') into its from (select jsonb_array_elements(coalesce(new.items,'[]'::jsonb)) x limit 3) t;
  own_adm := lc_is_admin_uid(new.user_id);
  if not own_adm then
    begin
      perform lc_notify(new.user_id,'order','🛒 नया ऑर्डर #'||new.id||' · ₹'||coalesce(new.total,0)||' · '||coalesce(nullif(btrim(new.cust_name),''),'ग्राहक'),
        coalesce(its,''), '/studio/store/?t=ord&d='||new.design_id, new.design_id);
    exception when others then null; end;
  end if;
  if not coalesce(new.is_test,false) then
    select title into st from studio_designs where id = new.design_id;
    perform lc_notify_admin('order', '🛒 नया ऑर्डर #'||new.id||' · ₹'||coalesce(new.total,0)||' · '||coalesce(nullif(btrim(new.cust_name),''),'ग्राहक'),
      coalesce(its,'')||' · '||case new.pay when 'rzp' then 'ऑनलाइन' when 'upi' then 'UPI' when 'cod' then 'COD' else coalesce(new.pay,'') end
        ||case when own_adm then '' else ' · स्टोर: '||coalesce(nullif(st,''),'—') end
        ||coalesce(' · '||nullif(btrim(new.cust_city),''),''),
      case when own_adm then '/studio/store/?t=ord&d='||new.design_id else '/studio/admin/' end, new.design_id);
  end if;
  return null;
exception when others then return null; end $function$;

-- payment received / order confirmed
create or replace function lc_tg_admin_order_upd() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare own_adm boolean := lc_is_admin_uid(new.user_id); u text;
begin
  if coalesce(new.is_test,false) then return null; end if;
  u := case when own_adm then '/studio/store/?t=ord&d='||new.design_id else '/studio/admin/' end;
  if new.paid_at is not null and old.paid_at is null then
    perform lc_notify_admin('pay', '💰 पेमेंट मिला · ऑर्डर #'||new.id||' · ₹'||coalesce(new.total,0),
      coalesce(nullif(btrim(new.cust_name),''),'ग्राहक')||coalesce(' · '||nullif(btrim(new.cust_city),''),''), u, new.design_id);
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    perform lc_notify_admin('order', '❌ ऑर्डर #'||new.id||' रद्द हुआ', coalesce(nullif(btrim(new.cust_name),''),'ग्राहक')||' · ₹'||coalesce(new.total,0), u, new.design_id);
  end if;
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_order_upd on studio_store_orders;
create trigger lc_admin_order_upd after update on studio_store_orders for each row execute function lc_tg_admin_order_upd();

-- cart / plan payments
create or replace function lc_tg_admin_cart() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare nm text;
begin
  if new.paid_at is not null and (tg_op = 'INSERT' or old.paid_at is null) then
    select coalesce(nullif(full_name,''), phone, 'यूज़र') into nm from studio_profiles where id = new.user_id;
    perform lc_notify_admin('pay', '💳 पेमेंट मिला · ₹'||round(coalesce(new.amount_paise,0)/100.0), coalesce(nm,'यूज़र')||' · कार्ट/प्लान', '/studio/admin/', null);
  end if;
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_cart on studio_cart_orders;
create trigger lc_admin_cart after insert or update on studio_cart_orders for each row execute function lc_tg_admin_cart();

-- new user
create or replace function lc_tg_admin_newuser() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if lc_is_admin_uid(new.id) then return null; end if;
  perform lc_notify_admin('user', '👤 नया यूज़र जुड़ा', coalesce(nullif(btrim(new.full_name),''),'नाम अभी नहीं')
    ||coalesce(' · '||nullif(btrim(new.phone),''),'')||coalesce(' · LC'||new.user_no,''), '/studio/admin/?newu=30', null);
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_newuser on studio_profiles;
create trigger lc_admin_newuser after insert on studio_profiles for each row execute function lc_tg_admin_newuser();

-- card goes live for the first time (cards made by the admin are left out)
create or replace function lc_tg_admin_newcard() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare nm text;
begin
  if new.published_at is null or (tg_op = 'UPDATE' and old.published_at is not null) then return null; end if;
  if lc_is_admin_uid(new.user_id) then return null; end if;
  select coalesce(nullif(full_name,''), phone) into nm from studio_profiles where id = new.user_id;
  perform lc_notify_admin('card', '🪪 नया कार्ड लाइव: '||coalesce(nullif(btrim(new.title),''),new.slug,'कार्ड'),
    coalesce(nm,'यूज़र')||coalesce(' · livecard.in/v/'||new.slug,''), coalesce('/v/'||new.slug,'/studio/admin/'), new.id);
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_newcard on studio_designs;
create trigger lc_admin_newcard after insert or update of published_at on studio_designs for each row execute function lc_tg_admin_newcard();

-- lead form
create or replace function lc_tg_admin_lead() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  perform lc_notify_admin('lead', '📝 नई लीड: '||coalesce(nullif(btrim(new.name),''),'कोई ग्राहक'),
    concat_ws(' · ', nullif(btrim(new.business),''), nullif(btrim(new.city),''), nullif(btrim(new.mobile),''), nullif(btrim(new.source),'')), '/studio/#lcadm=leads', null);
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_lead on studio_card_requests;
create trigger lc_admin_lead after insert on studio_card_requests for each row execute function lc_tg_admin_lead();

-- account delete / domain requests
create or replace function lc_tg_admin_req() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare nm text;
begin
  select coalesce(nullif(full_name,''), phone, 'यूज़र') into nm from studio_profiles where id = new.user_id;
  if tg_table_name = 'lc_account_delete_requests' then
    perform lc_notify_admin('req', '🗑️ खाता हटाने का अनुरोध', coalesce(nm,'यूज़र'), '/studio/admin/', null);
  else
    perform lc_notify_admin('req', '🌐 डोमेन का अनुरोध: '||coalesce(new.domain,''), coalesce(nm,'यूज़र'), '/studio/admin/', null);
  end if;
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_req on lc_account_delete_requests;
create trigger lc_admin_req after insert on lc_account_delete_requests for each row execute function lc_tg_admin_req();
drop trigger if exists lc_admin_req on studio_domain_requests;
create trigger lc_admin_req after insert on studio_domain_requests for each row execute function lc_tg_admin_req();

-- visitor chat message (one notice per visitor per 10 minutes)
create or replace function lc_tg_admin_vchat() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.from_admin then return null; end if;
  if exists(select 1 from lc_vchat where vid = new.vid and not from_admin and id <> new.id and created_at > now() - interval '10 minutes') then return null; end if;
  perform lc_notify_admin('vchat', '💬 विज़िटर का मैसेज', left(coalesce(new.body,''),200), '/studio/siteins/', null);
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_vchat on lc_vchat;
create trigger lc_admin_vchat after insert on lc_vchat for each row execute function lc_tg_admin_vchat();

-- printer progress
create or replace function lc_tg_admin_printjob() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare o studio_store_orders; pn text;
begin
  if new.status is not distinct from old.status or new.status not in ('received','printed','shipped','delivered') then return null; end if;
  select * into o from studio_store_orders where id = new.order_id;
  if coalesce(o.is_test,false) then return null; end if;
  select coalesce(nullif(shop,''), name) into pn from lc_printers where id = new.printer_id;
  perform lc_notify_admin('print', case new.status when 'received' then '🖨 प्रिंटर ने ऑर्डर #'||new.order_id||' लिया'
      when 'printed' then '📦 ऑर्डर #'||new.order_id||' छप गया' when 'shipped' then '🚚 ऑर्डर #'||new.order_id||' भेजा गया'
      else '✅ ऑर्डर #'||new.order_id||' पहुँच गया' end,
    concat_ws(' · ', nullif(pn,''), nullif(btrim(o.cust_name),''), case when new.status = 'shipped' then concat_ws(' ', nullif(new.courier,''), nullif(new.tracking_no,'')) end),
    '/studio/printers/', o.design_id);
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_printjob on lc_print_jobs;
create trigger lc_admin_printjob after update of status on lc_print_jobs for each row execute function lc_tg_admin_printjob();

-- someone online: logged-in users by name (once per visit), other visitors at most once every 2 minutes
create or replace function public.lc_live_ping(p_vid text, p_path text, p_dev text default null::text, p_app boolean default false, p_geo jsonb default null::jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_new boolean; v_last text; v_m bigint; v_nm text; v_uid uuid := auth.uid();
  v_path text := left(coalesce(p_path,''),200); v_city text; v_reg text; v_cty text; v_hdr text;
begin
  if p_vid is null or length(p_vid)<6 or length(p_vid)>64 then return null; end if;
  if p_geo is not null and jsonb_typeof(p_geo)='object' then
    v_city := nullif(left(btrim(coalesce(p_geo->>'city','')),60),'');
    v_reg  := nullif(left(btrim(coalesce(p_geo->>'region','')),60),'');
    v_cty  := nullif(left(btrim(coalesce(p_geo->>'country','')),60),'');
  end if;
  begin
    v_hdr := nullif(upper(left(current_setting('request.headers',true)::json->>'cf-ipcountry',2)),'');
    if v_hdr in ('XX','T1') then v_hdr := null; end if;
  exception when others then v_hdr := null; end;
  select (last_at < now()-interval '30 minutes') into v_new from lc_live where vid=p_vid;
  v_new := coalesce(v_new, true);
  insert into lc_live(vid,uid,path,dev,app,first_at,last_at,city,region,country,trail)
  values (p_vid, v_uid, v_path, left(coalesce(p_dev,''),20), coalesce(p_app,false), now(), now(), v_city, v_reg, coalesce(v_cty, v_hdr),
          jsonb_build_array(jsonb_build_object('p',v_path,'t',now())))
  on conflict (vid) do update set
    uid=coalesce(v_uid, lc_live.uid),
    path=excluded.path, dev=excluded.dev, app=excluded.app or lc_live.app,
    city=coalesce(excluded.city, lc_live.city), region=coalesce(excluded.region, lc_live.region), country=coalesce(v_cty, lc_live.country, v_hdr),
    trail=case
      when lc_live.last_at < now()-interval '30 minutes' then excluded.trail
      when coalesce(lc_live.trail->-1->>'p','') = excluded.path then lc_live.trail
      else (select coalesce(jsonb_agg(e order by o),'[]'::jsonb) from (
              select e, o from jsonb_array_elements(lc_live.trail || excluded.trail) with ordinality a(e,o)
              order by o desc limit 20) z) end,
    first_at=case when lc_live.last_at < now()-interval '30 minutes' then now() else lc_live.first_at end,
    last_at=now();
  if v_new and not lc_is_admin_uid(v_uid) then
    begin
      if v_uid is not null then
        select coalesce(nullif(btrim(full_name),''), nullif(btrim(phone),'')) into v_nm from studio_profiles where id = v_uid;
      end if;
      select v into v_last from studio_settings where k='live_notif_at';
      if v_uid is not null or v_last is null or v_last::timestamptz < now()-interval '2 minutes' then
        if v_uid is null then
          insert into studio_settings(k,v) values ('live_notif_at', now()::text) on conflict (k) do update set v=excluded.v;
        end if;
        perform lc_notify_admin('live',
          case when v_uid is not null then '🟢 '||coalesce(v_nm,'एक यूज़र')||' अभी ऑनलाइन है' else '🟢 कोई अभी ऑनलाइन है' end,
          'पेज: '||coalesce(nullif(left(p_path,80),''),'/')||case when coalesce(p_app,false) then ' · ऐप' else '' end
          ||coalesce(' · '||coalesce(v_city, v_reg, v_cty, v_hdr),'')
          ||' · अभी ऑनलाइन: '||(select count(*) from lc_live where last_at>now()-interval '2 minutes'),
          '/studio/siteins/');
      end if;
    exception when others then null;
    end;
  end if;
  if random()<0.02 then delete from lc_live where last_at < now()-interval '2 days'; end if;
  select max(id) into v_m from lc_vchat where vid=p_vid and from_admin and created_at > now()-interval '2 days';
  if v_m is not null then
    update lc_vchat set delivered_at=now() where vid=p_vid and from_admin and delivered_at is null and id<=v_m;
  end if;
  return jsonb_build_object('m', v_m);
end $function$;

-- red alerts (stuck orders etc.) -> Admin app
create or replace function lc_pr_alert_push() returns integer language plpgsql security definer set search_path to 'public' as $function$
declare e jsonb; n int := 0;
begin
  for e in select * from jsonb_array_elements(lc_pr_alerts()) loop
    continue when e->>'lvl' <> 'red';
    insert into lc_alert_seen (key) values (e->>'key') on conflict do nothing;
    continue when not found;
    begin perform lc_notify_admin('alert', '⚠️ ' || left(e->>'msg', 110), coalesce(e->>'fix',''), '/studio/setup/'); exception when others then null; end;
    n := n + 1;
  end loop;
  delete from lc_alert_seen where at < now() - interval '90 days';
  return n;
end $function$;
