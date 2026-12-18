-- Dec 18 2026 (John): physical-card buyers are premium users with a Verified tag.
-- One flag for QR unlock + Verified badge: bought a PVC/NFC card, or turned on by an admin (lc_qr_grants).
create or replace function public.lc_user_premium(p_uid uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select p_uid is not null and (
    exists (select 1 from lc_qr_grants g where g.user_id = p_uid)
    or exists (select 1 from nfc_orders o where o.user_id = p_uid and o.paid_at is not null
               and coalesce(o.status,'') not in ('cancelled','canceled','refunded','failed'))
    or exists (select 1 from nfc_entitlements e where e.user_id = p_uid
               and coalesce(e.status,'') not in ('revoked','cancelled','canceled','refunded'))
    or exists (select 1 from card_orders c join studio_designs d on d.slug = c.slug
               where d.user_id = p_uid and c.paid_at is not null))
$$;
revoke all on function public.lc_user_premium(uuid) from public, anon, authenticated;

-- public card / mini website: is this card's owner Verified?
create or replace function public.lc_pub_verified(p_slug text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select lc_user_premium(d.user_id) from studio_designs d
    where d.slug = p_slug and d.status = 'published' limit 1), false)
$$;
revoke all on function public.lc_pub_verified(text) from public;
grant execute on function public.lc_pub_verified(text) to anon, authenticated;

-- app: am I premium?
create or replace function public.lc_me_premium()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select lc_user_premium(auth.uid())
$$;
revoke all on function public.lc_me_premium() from public, anon;
grant execute on function public.lc_me_premium() to authenticated;

-- own QR uses the same flag (plus admins)
create or replace function public.lc_qr_own(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare d record; ok boolean := false; why text := null; uno bigint;
  st text := coalesce((select v from studio_settings where k='qr_store_url'),'/studio/store/view/?s=livecard');
begin
  select id, user_id, slug into d from studio_designs where id = p_id;
  if not found or (d.user_id <> auth.uid() and not studio_is_admin()) then return null; end if;
  if not exists (select 1 from studio_handover h where h.design_id = p_id and h.claimed_by is null) then
    select user_no into uno from studio_profiles where id = d.user_id;
  end if;
  if coalesce((select v from studio_settings where k='own_qr_lock'),'1') <> '1' then ok := true; why := 'lock_off';
  elsif studio_owner_is_admin(p_id) then ok := true; why := 'admin';
  elsif lc_user_premium(d.user_id) then ok := true; why := 'card';
  end if;
  return jsonb_build_object('ok', ok, 'why', why, 'uno', uno, 'store', st);
end $$;

-- Directory / search: Verified = admin's directory tick OR premium (card buyer / manual)
do $m$
declare f text; s text;
begin
  foreach f in array array['public.studio_dir_list(text,text,text,integer,integer)','public.studio_discover(text,text,integer,integer,text)','public.studio_dir_sponsored(text)'] loop
    s := pg_get_functiondef(f::regprocedure);
    if position('lc_user_premium' in s) = 0 then
      s := replace(s, '''verified'',x.verified,', '''verified'',(x.verified or lc_user_premium(d.user_id)),');
      s := replace(s, 'x.verified,', '(x.verified or lc_user_premium(d.user_id)) verified,');
      execute s;
    end if;
  end loop;
end $m$;

-- admin users list: who is premium (card bought or turned on by hand)
create or replace function public.lc_admin_premium_map()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then return '{}'::jsonb; end if;
  return coalesce((select jsonb_object_agg(u.id::text, case when exists(select 1 from lc_qr_grants g where g.user_id=u.id) then 'manual' else 'card' end)
    from studio_profiles u where lc_user_premium(u.id)), '{}'::jsonb);
end $$;
revoke all on function public.lc_admin_premium_map() from public, anon;
grant execute on function public.lc_admin_premium_map() to authenticated;
