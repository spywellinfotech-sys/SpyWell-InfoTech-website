-- 21 Dec 2026 John: "ye din me ek baar honi chahiye" / "Har ek feature pe".
-- The group-share condition resets every day (IST): each day a free user shares once (WhatsApp group or
-- Facebook) and 2 other people open the link that day; that unlocks every feature for the rest of the day.
alter table public.lc_share_hits add column if not exists day date;
update public.lc_share_hits set day = (at at time zone 'Asia/Kolkata')::date where day is null;
alter table public.lc_share_hits alter column day set default ((now() at time zone 'Asia/Kolkata')::date);
alter table public.lc_share_hits alter column day set not null;
alter table public.lc_share_hits drop constraint if exists lc_share_hits_pkey;
drop index if exists public.lc_share_hits_iph;
create unique index if not exists lc_share_hits_day_vis on public.lc_share_hits(owner, visitor, day);
create unique index if not exists lc_share_hits_day_iph on public.lc_share_hits(owner, iph, day) where iph is not null;
insert into public.studio_settings(k, v) values ('share_daily','1') on conflict (k) do update set v = excluded.v;

create or replace function public.lc_share_hit_add(p_owner uuid, p_design uuid, p_visitor text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare v text := left(coalesce(p_visitor,''),40); h json; ip text; ua text; v_iph text; dd date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if p_owner is null or length(v) < 8 then return; end if;
  if auth.uid() is not null and auth.uid() = p_owner then return; end if;
  if exists (select 1 from lc_owner_vids where visitor = v and user_id = p_owner) then return; end if;
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  ip := btrim(split_part(coalesce(h->>'x-forwarded-for', h->>'cf-connecting-ip', ''), ',', 1));
  ua := coalesce(h->>'user-agent', '');
  v_iph := case when ip <> '' then md5(ip || '|' || ua) end;
  if v_iph is not null and exists (select 1 from lc_share_hits x where x.owner = p_owner and x.iph = v_iph and x.day = dd) then return; end if;
  insert into lc_share_hits(owner, visitor, iph, design_id, ipx, day) values (p_owner, v, v_iph, p_design, lc_req_ipx(), dd) on conflict do nothing;
exception when unique_violation then return;
end $function$;
revoke all on function public.lc_share_hit_add(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.lc_share_status()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare uid uuid := auth.uid(); p record; why text; need int; shares int; opens int; vopens int; sups int; oneed int; mode text; daily boolean;
  dd date := (now() at time zone 'Asia/Kolkata')::date;
  gon boolean; gu timestamptz; gr boolean; sl record; done boolean;
begin
  if uid is null then return null; end if;
  select id, created_at, user_no, full_name into p from studio_profiles where id = uid;
  gon := coalesce((select v from studio_settings where k='share_gate'),'1') = '1';
  mode := coalesce((select v from studio_settings where k='share_mode'),'count');
  daily := coalesce((select v from studio_settings where k='share_daily'),'0') = '1';
  need := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_need'),'5'),'[^0-9]','','g'),'')::int, 5));
  oneed := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_opens_need'),'2'),'[^0-9]','','g'),'')::int, 2));
  why := lc_user_paid(uid);
  select count(*) into shares from lc_share_log where user_id = uid;
  select count(*) into opens from lc_share_hits where owner = uid;
  -- opens from the owner's own internet connection do not count; with share_daily only today's (IST) opens count
  select count(*) into vopens from lc_share_hits h where h.owner = uid
    and (not daily or h.day = dd)
    and (h.ipx is null or not exists (select 1 from lc_owner_ips o where o.user_id = uid and o.ipx = h.ipx));
  select count(*) into sups from lc_referrals where ref_user = uid;
  gr := coalesce((select v from studio_settings where k='share_grace'),'0') = '1';
  gu := coalesce(p.created_at, now()) + interval '72 hours';
  if gr and p.created_at is not null and p.created_at < timestamptz '2026-12-17 08:00:00+00' then
    gu := greatest(gu, timestamptz '2026-12-19 18:29:59+00');
  end if;
  if gu <= now() then gu := null; end if;
  select slug, product_type into sl from studio_designs
    where user_id = uid and status = 'published' and slug is not null
    order by (product_type = 'visiting') desc, updated_at desc nulls last limit 1;
  if mode = 'group' then done := vopens >= oneed; else done := shares >= need; end if;
  return jsonb_build_object('on', gon, 'exempt', why is not null, 'why', why, 'mode', mode, 'daily', daily,
    'shares', shares, 'opens', opens, 'vopens', vopens, 'opens_need', oneed, 'signups', sups, 'need', need, 'done', done,
    'grace_until', gu, 'slug', sl.slug, 'ptype', sl.product_type, 'uno', p.user_no,
    'name', p.full_name,
    'locked', gon and why is null and not done and (gu is null or now() > gu));
end $function$;
