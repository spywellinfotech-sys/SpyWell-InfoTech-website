-- Visitor chat: Delivered / Seen status for admin messages
alter table public.lc_vchat add column if not exists delivered_at timestamptz;
alter table public.lc_vchat add column if not exists seen_at timestamptz;
alter table public.lc_vchat add column if not exists track boolean not null default true;
-- messages sent before this feature: status unknown -> no ticks,
-- except admin messages sent after the visitor's last ping (surely not delivered yet; will show when they come back)
update public.lc_vchat c set track=false
 where c.track and not (c.from_admin and c.created_at > now()-interval '2 days'
   and exists(select 1 from public.lc_live l where l.vid=c.vid and l.last_at < c.created_at));

-- ping: when the visitor's page gets the newest message id, mark those messages delivered
CREATE OR REPLACE FUNCTION public.lc_live_ping(p_vid text, p_path text, p_dev text DEFAULT NULL::text, p_app boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_new boolean; v_admin uuid := '342ae688-bae3-4115-a6df-cdc0eac9c0d5'; v_last text; v_m bigint;
begin
  if p_vid is null or length(p_vid)<6 or length(p_vid)>64 then return null; end if;
  select (last_at < now()-interval '30 minutes') into v_new from lc_live where vid=p_vid;
  v_new := coalesce(v_new, true);
  insert into lc_live(vid,uid,path,dev,app,first_at,last_at)
  values (p_vid, auth.uid(), left(coalesce(p_path,''),200), left(coalesce(p_dev,''),20), coalesce(p_app,false), now(), now())
  on conflict (vid) do update set
    uid=coalesce(auth.uid(), lc_live.uid),
    path=excluded.path, dev=excluded.dev, app=excluded.app or lc_live.app,
    first_at=case when lc_live.last_at < now()-interval '30 minutes' then now() else lc_live.first_at end,
    last_at=now();
  if v_new and auth.uid() is distinct from v_admin then
    begin
      select v into v_last from studio_settings where k='live_notif_at';
      if v_last is null or v_last::timestamptz < now()-interval '2 minutes' then
        insert into studio_settings(k,v) values ('live_notif_at', now()::text)
          on conflict (k) do update set v=excluded.v;
        perform lc_notify(v_admin,'live','🟢 कोई अभी ऑनलाइन है',
          'पेज: '||coalesce(nullif(left(p_path,80),''),'/')||case when coalesce(p_app,false) then ' · ऐप' else '' end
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

-- visitor page: chat box is open on a visible screen -> mark seen (and delivered)
CREATE OR REPLACE FUNCTION public.lc_vchat_ack(p_vid text, p_upto bigint)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n integer;
begin
  if p_vid is null or length(p_vid) not between 6 and 64 or p_upto is null then return 0; end if;
  update lc_vchat set delivered_at=coalesce(delivered_at,now()), seen_at=now()
   where vid=p_vid and from_admin and seen_at is null and id<=p_upto;
  get diagnostics n = row_count;
  return n;
end $function$;
revoke all on function public.lc_vchat_ack(text,bigint) from public;
grant execute on function public.lc_vchat_ack(text,bigint) to anon, authenticated;

-- admin chat: messages now carry delivered (d), seen (s), track (k)
CREATE OR REPLACE FUNCTION public.lc_vchat_admin_get(p_vid text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'a',from_admin,'b',body,'t',created_at,'d',delivered_at,'s',seen_at,'k',track) order by id) from (select * from lc_vchat where vid=p_vid order by id desc limit 100) x),'[]'::jsonb);
end $function$;

-- admin chat: is the visitor still on the site?
CREATE OR REPLACE FUNCTION public.lc_vchat_admin_peer(p_vid text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return (select jsonb_build_object('last',last_at,'path',path,'now',now()) from lc_live where vid=p_vid);
end $function$;
revoke all on function public.lc_vchat_admin_peer(text) from public, anon;
grant execute on function public.lc_vchat_admin_peer(text) to authenticated;
