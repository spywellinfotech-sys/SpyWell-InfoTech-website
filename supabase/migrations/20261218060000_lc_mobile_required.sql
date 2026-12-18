-- LiveCard: mobile number required for every user (John, 18 Dec 2026).
-- lc_my_phone(): the signed-in user's saved mobile + a suggestion from their own card, if any.
-- lc_set_phone(p_phone): saves a valid Indian mobile (10 digits, starts 6-9) on the user's own profile.
-- card_json.mobile / whatsapp are filled only when empty, nothing else is changed.
create or replace function public.lc_my_phone()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); p record; sug text;
begin
  if uid is null then return jsonb_build_object('ok', false, 'err', 'login'); end if;
  select phone, card_json into p from studio_profiles where id = uid;
  if not found then return jsonb_build_object('ok', true, 'profile', false); end if;
  sug := regexp_replace(coalesce(p.card_json->>'mobile', ''), '\D', '', 'g');
  if sug !~ '^[6-9][0-9]{9}$' then
    select regexp_replace(coalesce(d.content_json->'fields'->>'mobile', ''), '\D', '', 'g') into sug
      from studio_designs d
      where d.user_id = uid and d.product_type = 'visiting'
        and regexp_replace(coalesce(d.content_json->'fields'->>'mobile', ''), '\D', '', 'g') ~ '^(91)?[6-9][0-9]{9}$'
      order by (d.status = 'published') desc, d.updated_at desc nulls last limit 1;
  end if;
  sug := right(coalesce(sug, ''), 10);
  return jsonb_build_object('ok', true, 'profile', true,
    'phone', case when regexp_replace(coalesce(p.phone, ''), '\D', '', 'g') ~ '^(91)?[6-9][0-9]{9}$' then right(regexp_replace(p.phone, '\D', '', 'g'), 10) end,
    'suggest', case when sug ~ '^[6-9][0-9]{9}$' then sug end);
end $$;

create or replace function public.lc_set_phone(p_phone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m text; cj jsonb; nm text;
begin
  if uid is null then return jsonb_build_object('ok', false, 'err', 'login'); end if;
  m := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  if m !~ '^[6-9][0-9]{9}$' or m ~ '^(\d)\1{9}$' then return jsonb_build_object('ok', false, 'err', 'bad'); end if;
  select card_json into cj from studio_profiles where id = uid;
  if not found then
    select left(coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name'), 80) into nm from auth.users where id = uid;
    insert into studio_profiles (id, full_name, phone) values (uid, nullif(nm, ''), m) on conflict (id) do update set phone = excluded.phone;
    return jsonb_build_object('ok', true, 'phone', m);
  end if;
  cj := coalesce(cj, '{}'::jsonb);
  if coalesce(cj->>'mobile', '') = '' then cj := cj || jsonb_build_object('mobile', m); end if;
  if coalesce(cj->>'whatsapp', '') = '' then cj := cj || jsonb_build_object('whatsapp', m); end if;
  update studio_profiles set phone = m, card_json = cj, updated_at = now() where id = uid;
  return jsonb_build_object('ok', true, 'phone', m);
end $$;

revoke all on function public.lc_my_phone() from public, anon;
revoke all on function public.lc_set_phone(text) from public, anon;
grant execute on function public.lc_my_phone() to authenticated;
grant execute on function public.lc_set_phone(text) to authenticated;
