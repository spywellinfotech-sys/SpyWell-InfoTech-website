-- 23 Dec 2026, part 2: switch every slug to the LC ID and keep old links as aliases (see 20261223090000_lc_id_urls.sql)

-- slug follows the LC code; old slug / old code stay as aliases; a claimed card moves to the new owner's own LC ID
create or replace function public.lc_slug_sync()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare un bigint;
begin
  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id and new.lc_code is not null then
    select user_no into un from studio_profiles where id = new.user_id;
    if un is not null and not coalesce(lc_is_admin_uid(new.user_id), false)
       and split_part(new.lc_code, '-', 1) <> 'LC' || lpad(un::text, 7, '0') then
      new.lc_code := lc_next_code(un, new.id);
    end if;
  end if;
  if tg_op = 'UPDATE' and old.lc_code is not null and new.lc_code is distinct from old.lc_code
     and (old.slug is not null or old.status = 'published') then
    insert into lc_slug_alias(product_type, old_slug, design_id) values (old.product_type, lower(old.lc_code), new.id)
      on conflict (product_type, old_slug) do update set design_id = excluded.design_id;
  end if;
  if new.slug is not null and new.lc_code is not null and new.org_id is null and new.slug <> 'livecard'
     and new.slug <> lower(new.lc_code) then
    if tg_op = 'UPDATE' and old.slug is not null and old.slug <> 'livecard' and old.slug <> lower(new.lc_code) then
      insert into lc_slug_alias(product_type, old_slug, design_id) values (old.product_type, old.slug, new.id)
        on conflict (product_type, old_slug) do update set design_id = excluded.design_id;
    end if;
    new.slug := lower(new.lc_code);
  end if;
  if tg_op = 'UPDATE' and old.slug is not null and new.slug is distinct from old.slug
     and new.content_json->'fields'->>'miniweb' ~* ('^https?://(www\.)?livecard\.in/web/' || old.slug || '/?$') then
    new.content_json := jsonb_set(new.content_json, '{fields,miniweb}', to_jsonb('https://livecard.in/web/' || case when new.slug ~ '^lc[0-9]{7}(-[0-9]+)?$' then upper(new.slug) else new.slug end), true);
  end if;
  if new.slug is not null then delete from lc_slug_alias where product_type = new.product_type and old_slug = new.slug and design_id = new.id; end if;
  return new;
end $$;
drop trigger if exists studio_designs_lc_slug on public.studio_designs;
create trigger studio_designs_lc_slug before insert or update on public.studio_designs
  for each row execute function public.lc_slug_sync();

-- rows that store a slug follow the change (share log, referrals, contacts, saved library, old card orders)
create or replace function public.lc_slug_follow()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if old.slug is not null and new.slug is not null and old.slug <> new.slug then
    update lc_share_log set slug = new.slug where slug = old.slug;
    update lc_referrals set slug = new.slug where slug = old.slug;
    update studio_contacts set card_slug = new.slug where card_slug = old.slug and coalesce(card_type, 'visiting') = new.product_type;
    update studio_saved_cards set slug = new.slug where slug = old.slug and product_type = new.product_type;
    update card_orders set slug = new.slug where slug = old.slug;
  end if;
  return null;
end $$;
drop trigger if exists studio_designs_lc_follow on public.studio_designs;
create trigger studio_designs_lc_follow after update of slug on public.studio_designs
  for each row execute function public.lc_slug_follow();

-- card made by admin / reseller for someone else: its own LC number until that person logs in
create or replace function public.lc_handover_code()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.claimed_at is null then
    perform set_config('app.lc_recode', '1', true);
    update studio_designs set lc_code = 'LC' || lpad(nextval('public.studio_user_no_down_seq')::text, 7, '0')
      where id = new.design_id and user_id = new.created_by;
    perform set_config('app.lc_recode', '', true);
  end if;
  return null;
end $$;
drop trigger if exists lc_handover_code on public.studio_handover;
create trigger lc_handover_code after insert on public.studio_handover
  for each row execute function public.lc_handover_code();

-- backfill ---------------------------------------------------------------
-- 1. invitations get codes too
do $$ declare r record; begin  -- one row at a time, so two items of one user get -2, -3 (not the same code)
  for r in select d.id, p.user_no from studio_designs d join studio_profiles p on p.id = d.user_id
           where d.lc_code is null and p.user_no is not null order by d.created_at loop
    update studio_designs set lc_code = lc_next_code(r.user_no, r.id) where id = r.id;
  end loop;
end $$;

-- 2. unclaimed admin / reseller cards made for someone else: own reserved number (old code stays as alias)
do $$ declare r record; begin
  perform set_config('app.lc_recode', '1', true);
  for r in select distinct h.design_id from studio_handover h join studio_designs d on d.id = h.design_id
           where h.claimed_at is null and d.user_id = h.created_by loop
    update studio_designs set lc_code = 'LC' || lpad(nextval('public.studio_user_no_down_seq')::text, 7, '0') where id = r.design_id;
  end loop;
  perform set_config('app.lc_recode', '', true);
end $$;

-- 3. every slug becomes the LC ID (trigger keeps old slug as alias); LiveCard's own brand store 'livecard' stays
update studio_designs set slug = slug where slug is not null and lc_code is not null and slug <> 'livecard' and slug <> lower(lc_code);

insert into studio_settings(k, v) values ('rebuild_due', now()::text) on conflict (k) do update set v = excluded.v;
