-- 2026-12-17: free users share LiveCard 5 times to keep using it free.
-- John's rule: a share tap counts (whether or not the link is opened). Paid users exempt.
-- Opens of the user's card (unique visitors, owner excluded) and sign-ups through the
-- user's link (?r=<user no.>) are tracked as extra info for the admin; they don't gate.
-- Settings (studio_settings): share_gate '1' on / '0' off; share_need number of shares (default 5).

create table if not exists public.lc_share_log(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  via text, slug text,
  at timestamptz not null default now());
create index if not exists lc_share_log_user on public.lc_share_log(user_id, at desc);

create table if not exists public.lc_share_hits(
  owner uuid not null references auth.users(id) on delete cascade,
  visitor text not null,
  iph text,
  design_id uuid,
  at timestamptz not null default now(),
  primary key(owner, visitor));
create unique index if not exists lc_share_hits_iph on public.lc_share_hits(owner, iph) where iph is not null;

create table if not exists public.lc_owner_vids(
  user_id uuid not null references auth.users(id) on delete cascade,
  visitor text not null,
  at timestamptz not null default now(),
  primary key(visitor, user_id));

create table if not exists public.lc_referrals(
  new_user uuid primary key references auth.users(id) on delete cascade,
  ref_user uuid not null references auth.users(id) on delete cascade,
  slug text,
  at timestamptz not null default now());
create index if not exists lc_referrals_ref on public.lc_referrals(ref_user);

alter table public.lc_share_log enable row level security;
alter table public.lc_share_hits enable row level security;
alter table public.lc_owner_vids enable row level security;
alter table public.lc_referrals enable row level security;
revoke all on public.lc_share_log, public.lc_share_hits, public.lc_owner_vids, public.lc_referrals from anon, authenticated;

insert into studio_settings(k, v) values ('share_gate','1') on conflict (k) do nothing;
insert into studio_settings(k, v) values ('share_need','5') on conflict (k) do nothing;

-- Paid at user level (same idea as lc_qr_tier): admin, live plan incl. grace, PVC/NFC card bought.
create or replace function public.lc_user_paid(p_uid uuid)
returns text language plpgsql stable security definer set search_path to 'public' as $$
begin
  if p_uid is null then return null; end if;
  if exists (select 1 from studio_roles where user_id = p_uid and role = 'admin') then return 'admin'; end if;
  if exists (select 1 from studio_subs s join studio_designs d on d.id = s.design_id
             where d.user_id = p_uid and s.paid_until is not null
               and now() <= s.paid_until + make_interval(days => studio_sub_grace())) then return 'plan'; end if;
  if exists (select 1 from nfc_orders o where o.user_id = p_uid and o.paid_at is not null
             and coalesce(o.status,'') not in ('cancelled','canceled','refunded','failed')) then return 'card'; end if;
  if exists (select 1 from nfc_entitlements e where e.user_id = p_uid
             and coalesce(e.status,'') not in ('revoked','cancelled','canceled','refunded')) then return 'card'; end if;
  if exists (select 1 from card_orders c join studio_designs d on d.slug = c.slug
             where d.user_id = p_uid and c.paid_at is not null) then return 'card'; end if;
  return null;
end $$;
revoke all on function public.lc_user_paid(uuid) from public, anon, authenticated;

create or replace function public.lc_share_status()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); p record; why text; need int; shares int; opens int; sups int;
  gon boolean; gu timestamptz; sl record; done boolean;
begin
  if uid is null then return null; end if;
  select id, created_at, user_no, full_name into p from studio_profiles where id = uid;
  gon := coalesce((select v from studio_settings where k='share_gate'),'1') = '1';
  need := greatest(1, coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k='share_need'),'5'),'[^0-9]','','g'),'')::int, 5));
  why := lc_user_paid(uid);
  select count(*) into shares from lc_share_log where user_id = uid;
  select count(*) into opens from lc_share_hits where owner = uid;
  select count(*) into sups from lc_referrals where ref_user = uid;
  -- grace: new users 24 hours; users from before the rule until 19 Dec 2026 night (IST)
  gu := coalesce(p.created_at, now()) + interval '24 hours';
  if p.created_at is not null and p.created_at < timestamptz '2026-12-17 08:00:00+00' then
    gu := greatest(gu, timestamptz '2026-12-19 18:29:59+00');
  end if;
  select slug, product_type into sl from studio_designs
    where user_id = uid and status = 'published' and slug is not null
    order by (product_type = 'visiting') desc, updated_at desc nulls last limit 1;
  done := shares >= need;
  return jsonb_build_object('on', gon, 'exempt', why is not null, 'why', why,
    'shares', shares, 'opens', opens, 'signups', sups, 'need', need, 'done', done,
    'grace_until', gu, 'slug', sl.slug, 'ptype', sl.product_type, 'uno', p.user_no,
    'name', p.full_name,
    'locked', gon and why is null and not done and sl.slug is not null and now() > gu);
end $$;
revoke all on function public.lc_share_status() from public, anon;
grant execute on function public.lc_share_status() to authenticated;

-- A share tap. Counted when at least 10 seconds after the last counted one.
create or replace function public.lc_share_tap(p_via text default null, p_slug text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); last timestamptz;
begin
  if uid is null then return null; end if;
  select max(at) into last from lc_share_log where user_id = uid;
  if last is null or now() - last >= interval '10 seconds' then
    insert into lc_share_log(user_id, via, slug) values (uid, left(coalesce(p_via,''),20), left(coalesce(p_slug,''),60));
  end if;
  return lc_share_status();
end $$;
revoke all on function public.lc_share_tap(text, text) from public, anon;
grant execute on function public.lc_share_tap(text, text) to authenticated;

-- Card opened by someone. Owner's own opens skipped (signed in as owner, or a device the owner uses).
create or replace function public.lc_share_hit(p_slug text, p_visitor text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare d record; v text := left(coalesce(p_visitor,''),40); h json; ip text; ua text; v_iph text;
begin
  if p_slug is null or length(p_slug) not between 3 and 60 or length(v) < 8 then return; end if;
  select id, user_id into d from studio_designs where slug = p_slug and status = 'published' limit 1;
  if not found or d.user_id is null then return; end if;
  if auth.uid() is not null and auth.uid() = d.user_id then return; end if;
  if exists (select 1 from lc_owner_vids where visitor = v and user_id = d.user_id) then return; end if;
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  ip := btrim(split_part(coalesce(h->>'x-forwarded-for', h->>'cf-connecting-ip', ''), ',', 1));
  ua := coalesce(h->>'user-agent', '');
  v_iph := case when ip <> '' then md5(ip || '|' || ua) end;
  if v_iph is not null and exists (select 1 from lc_share_hits x where x.owner = d.user_id and x.iph = v_iph) then return; end if;
  insert into lc_share_hits(owner, visitor, iph, design_id) values (d.user_id, v, v_iph, d.id) on conflict do nothing;
exception when unique_violation then return;
end $$;
revoke all on function public.lc_share_hit(text, text) from public;
grant execute on function public.lc_share_hit(text, text) to anon, authenticated;

-- The signed-in owner's browser id: its opens never count, and earlier ones are removed.
create or replace function public.lc_share_owner(p_visitor text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); v text := left(coalesce(p_visitor,''),40);
begin
  if uid is null or length(v) < 8 then return; end if;
  insert into lc_owner_vids(user_id, visitor) values (uid, v) on conflict do nothing;
  delete from lc_share_hits where owner = uid and visitor = v;
end $$;
revoke all on function public.lc_share_owner(text) from public, anon;
grant execute on function public.lc_share_owner(text) to authenticated;

-- New user came through someone's link (?r=<user no.>). Counted once, only for a new account (3 days).
create or replace function public.lc_ref_claim(p_ref text, p_slug text default null)
returns text language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); me record; rid uuid; n bigint;
begin
  if uid is null then return 'auth'; end if;
  n := nullif(regexp_replace(coalesce(p_ref,''),'[^0-9]','','g'),'')::bigint;
  if n is null then return 'bad'; end if;
  select id, created_at into me from studio_profiles where id = uid;
  if not found then return 'noprof'; end if;
  if me.created_at < now() - interval '3 days' then return 'old'; end if;
  select id into rid from studio_profiles where user_no = n;
  if rid is null or rid = uid then return 'skip'; end if;
  insert into lc_referrals(new_user, ref_user, slug) values (uid, rid, left(coalesce(p_slug,''),60)) on conflict do nothing;
  return 'ok';
end $$;
revoke all on function public.lc_ref_claim(text, text) from public, anon;
grant execute on function public.lc_ref_claim(text, text) to authenticated;

-- Admin customer list: shares, opens, sign-ups.
drop function if exists public.studio_admin_customers(text);
create function public.studio_admin_customers(p_search text default ''::text)
 returns table(id uuid, full_name text, phone text, email text, created_at timestamptz, designs bigint, published bigint, user_no bigint,
               shares bigint, share_opens bigint, share_signups bigint, share_exempt text)
 language plpgsql stable security definer set search_path to 'public' as $function$
declare s text := btrim(coalesce(p_search,'')); n text;
begin
  if not public.studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  n := case when s ~* '^lc\s*-?\s*[0-9]+$' then regexp_replace(s,'[^0-9]','','g') when s ~ '^[0-9]{3,6}$' then s else null end;
  return query
    select p.id, p.full_name, p.phone, u.email::text, p.created_at,
           (select count(*) from studio_designs d where d.user_id=p.id),
           (select count(*) from studio_designs d where d.user_id=p.id and d.status='published'),
           p.user_no,
           (select count(*) from lc_share_log l where l.user_id=p.id),
           (select count(*) from lc_share_hits h where h.owner=p.id),
           (select count(*) from lc_referrals r where r.ref_user=p.id),
           lc_user_paid(p.id)
    from studio_profiles p join auth.users u on u.id=p.id
    where s='' or p.full_name ilike '%'||s||'%' or p.phone ilike '%'||s||'%' or u.email ilike '%'||s||'%'
       or (n is not null and p.user_no::text = n)
    order by (n is not null and p.user_no::text = n) desc, p.created_at desc limit 300;
end $function$;
revoke all on function public.studio_admin_customers(text) from public, anon;
grant execute on function public.studio_admin_customers(text) to authenticated;
