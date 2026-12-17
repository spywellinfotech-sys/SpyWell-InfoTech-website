-- 17 Dec 2026 John: "Online user ki location Or interest bhi dikhne chahiye"
-- Live presence now keeps a rough place (city/state/country, sent by the visitor's browser
-- from a free IP lookup, country also from the Cloudflare header) and the trail of pages
-- seen in this visit. No IP address is stored. Existing rows are kept.
alter table public.lc_live add column if not exists city text;
alter table public.lc_live add column if not exists region text;
alter table public.lc_live add column if not exists country text;
alter table public.lc_live add column if not exists trail jsonb not null default '[]'::jsonb;

drop function if exists public.lc_live_ping(text, text, text, boolean);
create or replace function public.lc_live_ping(p_vid text, p_path text, p_dev text default null, p_app boolean default false, p_geo jsonb default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_new boolean; v_admin uuid := '342ae688-bae3-4115-a6df-cdc0eac9c0d5'; v_last text; v_m bigint;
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
  values (p_vid, auth.uid(), v_path, left(coalesce(p_dev,''),20), coalesce(p_app,false), now(), now(), v_city, v_reg, coalesce(v_cty, v_hdr),
          jsonb_build_array(jsonb_build_object('p',v_path,'t',now())))
  on conflict (vid) do update set
    uid=coalesce(auth.uid(), lc_live.uid),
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
  if v_new and auth.uid() is distinct from v_admin then
    begin
      select v into v_last from studio_settings where k='live_notif_at';
      if v_last is null or v_last::timestamptz < now()-interval '2 minutes' then
        insert into studio_settings(k,v) values ('live_notif_at', now()::text)
          on conflict (k) do update set v=excluded.v;
        perform lc_notify(v_admin,'live','🟢 कोई अभी ऑनलाइन है',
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
grant execute on function public.lc_live_ping(text, text, text, boolean, jsonb) to anon, authenticated;

create or replace function public.lc_admin_live(p_min integer default 5)
 returns jsonb language plpgsql security definer set search_path to 'public', 'auth'
as $function$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object(
    'now',(select count(*) from lc_live where last_at>=now()-make_interval(mins=>p_min)),
    'users',(select count(distinct uid) from lc_live where uid is not null and last_at>=now()-make_interval(mins=>p_min)),
    'h1',(select count(*) from lc_live where last_at>=now()-interval '1 hour'),
    'list',coalesce((select jsonb_agg(x order by x->>'last' desc) from (
      select jsonb_build_object('vid',right(l.vid,5),'key',l.vid,'uid',l.uid,'name',p.full_name,'email',u.email,'path',l.path,'dev',l.dev,'app',l.app,
        'first',l.first_at,'last',l.last_at,'city',l.city,'region',l.region,'country',l.country,'trail',l.trail,
        'cards',(select jsonb_object_agg(d.slug, d.title) from studio_designs d where d.slug in (
            select coalesce(substring(e->>'p' from '[?&]s=([^&#]+)'), substring(e->>'p' from '^/(?:v|w|inv)/([^/?#]+)'))
            from jsonb_array_elements(coalesce(l.trail,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('p',l.path))) e)),
        'unread',(select count(*) from lc_vchat c where c.vid=l.vid and not c.from_admin and c.id > coalesce((select max(id) from lc_vchat c2 where c2.vid=l.vid and c2.from_admin),0))) x
      from lc_live l left join studio_profiles p on p.id=l.uid left join auth.users u on u.id=l.uid
      where l.last_at>=now()-interval '1 hour' and not exists(select 1 from studio_roles r where r.user_id=l.uid and r.role='admin')
      order by l.last_at desc limit 100) q),'[]'::jsonb));
end $function$;
