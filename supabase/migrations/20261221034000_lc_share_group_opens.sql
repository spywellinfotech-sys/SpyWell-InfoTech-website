-- 21 Dec 2026 John: "Log share karne ki shart puri kiye bina use kar rahe hai" and
-- "5 logo ki jagah Group me share karne ki banao".
-- New rule (share_mode='group'): the user shares their card link in a WhatsApp/Facebook group; the app opens
-- again once 2 different people (not the owner's own phone/IP) have opened that link. Self-reported counts no longer unlock.
alter table public.lc_share_hits add column if not exists ipx text;
create table if not exists public.lc_owner_ips (user_id uuid not null references auth.users(id) on delete cascade, ipx text not null, at timestamptz not null default now(), primary key (user_id, ipx));
alter table public.lc_owner_ips enable row level security;

insert into public.studio_settings(k, v) values ('share_mode','group') on conflict (k) do update set v = excluded.v;
insert into public.studio_settings(k, v) values ('share_opens_need','2') on conflict (k) do update set v = excluded.v;

create or replace function public.lc_req_ipx() returns text language plpgsql stable set search_path to 'public' as $f$
declare h json; ip text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  ip := btrim(split_part(coalesce(h->>'x-forwarded-for', h->>'cf-connecting-ip', ''), ',', 1));
  return case when ip <> '' then md5('ip|' || ip) end;
end $f$;

create or replace function public.lc_share_owner(p_visitor text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare uid uuid := auth.uid(); v text := left(coalesce(p_visitor,''),40); x text := lc_req_ipx();
begin
  if uid is null then return; end if;
  if x is not null then insert into lc_owner_ips(user_id, ipx) values (uid, x) on conflict (user_id, ipx) do update set at = now(); end if;
  if length(v) < 8 then return; end if;
  insert into lc_owner_vids(user_id, visitor) values (uid, v) on conflict do nothing;
  delete from lc_share_hits where owner = uid and visitor = v;
end $function$;

create or replace function public.lc_share_hit_add(p_owner uuid, p_design uuid, p_visitor text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare v text := left(coalesce(p_visitor,''),40); h json; ip text; ua text; v_iph text;
begin
  if p_owner is null or length(v) < 8 then return; end if;
  if auth.uid() is not null and auth.uid() = p_owner then return; end if;
  if exists (select 1 from lc_owner_vids where visitor = v and user_id = p_owner) then return; end if;
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  ip := btrim(split_part(coalesce(h->>'x-forwarded-for', h->>'cf-connecting-ip', ''), ',', 1));
  ua := coalesce(h->>'user-agent', '');
  v_iph := case when ip <> '' then md5(ip || '|' || ua) end;
  if v_iph is not null and exists (select 1 from lc_share_hits x where x.owner = p_owner and x.iph = v_iph) then return; end if;
  insert into lc_share_hits(owner, visitor, iph, design_id, ipx) values (p_owner, v, v_iph, p_design, lc_req_ipx()) on conflict do nothing;
exception when unique_violation then return;
end $function$;
revoke all on function public.lc_share_hit_add(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.lc_share_hit(p_slug text, p_visitor text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare d record;
begin
  if p_slug is null or length(p_slug) not between 3 and 60 then return; end if;
  select id, user_id into d from studio_designs where slug = p_slug and status = 'published' limit 1;
  if not found or d.user_id is null then return; end if;
  perform lc_share_hit_add(d.user_id, d.id, p_visitor);
end $function$;

-- livecard.in/?r=<user no.> (Facebook and no-card shares land on the home page)
create or replace function public.lc_share_hit_ref(p_ref text, p_visitor text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare uid uuid; n bigint;
begin
  if p_ref is null or p_ref !~ '^[0-9]{3,9}$' then return; end if;
  n := p_ref::bigint;
  select id into uid from studio_profiles where user_no = n limit 1;
  if uid is null then return; end if;
  perform lc_share_hit_add(uid, null, p_visitor);
end $function$;
grant execute on function public.lc_share_hit_ref(text, text) to anon, authenticated;
grant execute on function public.lc_share_hit(text, text) to anon, authenticated;

create or replace function public.lc_share_status()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare uid uuid := auth.uid(); p record; why text; need int; shares int; opens int; vopens int; sups int; oneed int; mode text;
  gon boolean; gu timestamptz; gr boolean; sl record; done boolean;
begin
  if uid is null then return null; end if;
  select id, created_at, user_no, full_name into p from studio_profiles where id = uid;
  gon := coalesce((select v from studio_settings where k='share_gate'),'1') = '1';
  mode := coalesce((select v from studio_settings where k='share_mode'),'count');
  need := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_need'),'5'),'[^0-9]','','g'),'')::int, 5));
  oneed := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_opens_need'),'2'),'[^0-9]','','g'),'')::int, 2));
  why := lc_user_paid(uid);
  select count(*) into shares from lc_share_log where user_id = uid;
  select count(*) into opens from lc_share_hits where owner = uid;
  -- opens from the owner's own internet connection (seen when the owner uses the app) do not count
  select count(*) into vopens from lc_share_hits h where h.owner = uid
    and (h.ipx is null or not exists (select 1 from lc_owner_ips o where o.user_id = uid and o.ipx = h.ipx));
  select count(*) into sups from lc_referrals where ref_user = uid;
  gr := coalesce((select v from studio_settings where k='share_grace'),'0') = '1';
  -- 19 Dec 2026 John: new users must not hit the gate; 3 days (72 hours) after sign-up.
  gu := coalesce(p.created_at, now()) + interval '72 hours';
  if gr and p.created_at is not null and p.created_at < timestamptz '2026-12-17 08:00:00+00' then
    gu := greatest(gu, timestamptz '2026-12-19 18:29:59+00');
  end if;
  if gu <= now() then gu := null; end if;
  select slug, product_type into sl from studio_designs
    where user_id = uid and status = 'published' and slug is not null
    order by (product_type = 'visiting') desc, updated_at desc nulls last limit 1;
  if mode = 'group' then done := vopens >= oneed; else done := shares >= need; end if;
  return jsonb_build_object('on', gon, 'exempt', why is not null, 'why', why, 'mode', mode,
    'shares', shares, 'opens', opens, 'vopens', vopens, 'opens_need', oneed, 'signups', sups, 'need', need, 'done', done,
    'grace_until', gu, 'slug', sl.slug, 'ptype', sl.product_type, 'uno', p.user_no,
    'name', p.full_name,
    'locked', gon and why is null and not done and (gu is null or now() > gu));
end $function$;
