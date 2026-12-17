-- 2026-12-17: free vs paid QR. Free = plain QR with LiveCard mark, screen only.
-- Paid (live plan incl. grace, NFC/PVC card bought, or admin owner) = own-logo QR + download + print file.
-- Setting qr_split='0' in studio_settings turns the split off (everyone gets the paid QR).
create or replace function public.lc_qr_tier(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare d record; paid boolean := false; why text := null; s record;
begin
  select id, user_id, slug into d from studio_designs where id = p_id;
  if not found or (d.user_id <> auth.uid() and not studio_is_admin()) then return null; end if;
  if coalesce((select v from studio_settings where k='qr_split'),'1') <> '1' then
    return jsonb_build_object('paid', true, 'why', 'split_off');
  end if;
  if studio_owner_is_admin(p_id) then paid := true; why := 'admin'; end if;
  if not paid then
    select * into s from studio_subs where design_id = p_id;
    if found and s.paid_until is not null and now() <= s.paid_until + make_interval(days => studio_sub_grace()) then paid := true; why := 'plan'; end if;
  end if;
  if not paid and exists (select 1 from nfc_orders o where o.user_id = d.user_id and o.paid_at is not null
       and coalesce(o.status,'') not in ('cancelled','canceled','refunded','failed')) then paid := true; why := 'card'; end if;
  if not paid and exists (select 1 from nfc_entitlements e where e.user_id = d.user_id and coalesce(e.status,'') not in ('revoked','cancelled','canceled','refunded')) then paid := true; why := 'card'; end if;
  if not paid and d.slug is not null and exists (select 1 from card_orders c where c.slug = d.slug and c.paid_at is not null) then paid := true; why := 'card'; end if;
  return jsonb_build_object('paid', paid, 'why', why);
end $$;
revoke all on function public.lc_qr_tier(uuid) from public, anon;
grant execute on function public.lc_qr_tier(uuid) to authenticated;
insert into studio_settings(k, v) values ('qr_split','1') on conflict (k) do nothing;
