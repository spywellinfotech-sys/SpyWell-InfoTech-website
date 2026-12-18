-- Dec 18 2026 (John): the user's own card QR (screen + download) only for people who bought a physical
-- PVC/NFC card, admins, or users an admin turns on by hand. Everyone else is sent to the store to order the card.
-- Printed QR codes keep working: /v/<slug> links are not touched.
create table if not exists public.lc_qr_grants(
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid,
  note text,
  created_at timestamptz not null default now()
);
alter table public.lc_qr_grants enable row level security;
-- no client policies: read/write only through the functions below

insert into public.studio_settings(k,v) values ('own_qr_lock','1'),('qr_store_url','/studio/store/view/?s=livecard')
  on conflict (k) do nothing;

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
  elsif exists (select 1 from lc_qr_grants g where g.user_id = d.user_id) then ok := true; why := 'manual';
  elsif exists (select 1 from nfc_orders o where o.user_id = d.user_id and o.paid_at is not null
       and coalesce(o.status,'') not in ('cancelled','canceled','refunded','failed')) then ok := true; why := 'card';
  elsif exists (select 1 from nfc_entitlements e where e.user_id = d.user_id
       and coalesce(e.status,'') not in ('revoked','cancelled','canceled','refunded')) then ok := true; why := 'card';
  elsif d.slug is not null and exists (select 1 from card_orders c where c.slug = d.slug and c.paid_at is not null) then ok := true; why := 'card';
  end if;
  return jsonb_build_object('ok', ok, 'why', why, 'uno', uno, 'store', st);
end $$;
revoke all on function public.lc_qr_own(uuid) from public, anon;
grant execute on function public.lc_qr_own(uuid) to authenticated;

-- admin: turn own QR on/off for a user by hand
create or replace function public.lc_qr_grant_set(p_user uuid, p_on boolean, p_note text default null)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  if p_on then
    insert into lc_qr_grants(user_id, granted_by, note) values (p_user, auth.uid(), p_note)
      on conflict (user_id) do update set granted_by = excluded.granted_by, note = coalesce(excluded.note, lc_qr_grants.note), created_at = now();
  else
    delete from lc_qr_grants where user_id = p_user;
  end if;
  return p_on;
end $$;
revoke all on function public.lc_qr_grant_set(uuid, boolean, text) from public, anon;
grant execute on function public.lc_qr_grant_set(uuid, boolean, text) to authenticated;

create or replace function public.lc_qr_grant_get(p_user uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select studio_is_admin() and exists (select 1 from lc_qr_grants where user_id = p_user)
$$;
revoke all on function public.lc_qr_grant_get(uuid) from public, anon;
grant execute on function public.lc_qr_grant_get(uuid) to authenticated;
