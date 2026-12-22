-- Meta Pixel ID for livecard.in (read publicly by /studio/lc-px.js via studio_settings, written only by admin on /studio/setup/)
create or replace function public.lc_admin_set_pixel(p_id text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v text := regexp_replace(coalesce(p_id, ''), '\s', '', 'g');
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'admin'); end if;
  if v <> '' and v !~ '^\d{10,20}$' then return jsonb_build_object('ok', false, 'error', 'id'); end if;
  if v = '' then
    delete from studio_settings where k = 'meta_pixel_id';
  else
    insert into studio_settings (k, v) values ('meta_pixel_id', v)
    on conflict (k) do update set v = excluded.v;
  end if;
  return jsonb_build_object('ok', true, 'id', nullif(v, ''));
end $$;
revoke all on function public.lc_admin_set_pixel(text) from public, anon;
grant execute on function public.lc_admin_set_pixel(text) to authenticated;
