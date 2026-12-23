-- 23 Dec 2026 (John: "Sab ke URL lc id wale bana do", "Sab LC1234567", "Format me mobile no. Nahi hona chahiye")
-- Every public link (card /v/, mini website /web/, store /shop/, invitation /inv/, short link) uses the LiveCard ID:
-- the design's slug becomes lower(lc_code) (LC + 7 digits, second item of the same user -2, -3 ...).
-- Old slugs (mobile numbers, names) and old codes are kept in lc_slug_alias and keep opening the same card forever.
-- Cards made by admin / reseller for someone else get their own reserved LC number until the person logs in;
-- on claim the card moves to that person's own LC ID (old link keeps working).

create table if not exists public.lc_slug_alias (
  product_type text not null,
  old_slug text not null,
  design_id uuid not null references public.studio_designs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (product_type, old_slug));
create index if not exists lc_slug_alias_design on public.lc_slug_alias(design_id);
alter table public.lc_slug_alias enable row level security;
revoke all on public.lc_slug_alias from anon, authenticated;

-- next free code for a user number (never reuses a code that an old link still points to)
create or replace function public.lc_next_code(p_uno bigint, p_self uuid default null)
returns text language plpgsql stable security definer set search_path to 'public' as $$
declare base text := 'LC' || lpad(p_uno::text, 7, '0'); c text; n int := 1;
begin
  loop
    c := case when n = 1 then base else base || '-' || n end;
    exit when not exists (select 1 from studio_designs where lc_code = c and id is distinct from p_self)
          and not exists (select 1 from lc_slug_alias where old_slug = lower(c) and design_id is distinct from p_self);
    n := n + 1;
  end loop;
  return c;
end $$;
revoke execute on function public.lc_next_code(bigint, uuid) from public, anon, authenticated;

-- codes for every design type (visiting and invitation)
create or replace function public.lc_assign_code()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare un bigint;
begin
  if new.lc_code is not null then return new; end if;
  select user_no into un from studio_profiles where id = new.user_id;
  if un is null then return new; end if;
  new.lc_code := lc_next_code(un, new.id);
  return new;
end $$;

create or replace function public.lc_code_lock()
returns trigger language plpgsql as $$
begin
  if old.lc_code is not null and new.lc_code is distinct from old.lc_code
     and coalesce(current_setting('app.lc_recode', true), '') <> '1' then new.lc_code := old.lc_code; end if;
  return new;
end $$;

-- resolve any link (current slug, old slug/mobile, LC code in any case) to the current published slug
create or replace function public.lc_slug_resolve(p_slug text, p_type text default 'visiting')
returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select slug from studio_designs where slug = lower(btrim(p_slug)) and product_type = p_type and status = 'published' limit 1),
    (select d.slug from lc_slug_alias a join studio_designs d on d.id = a.design_id
       where a.old_slug = lower(btrim(p_slug)) and a.product_type = p_type and d.status = 'published' limit 1),
    (select slug from studio_designs where lc_code = upper(btrim(p_slug)) and product_type = p_type and status = 'published' limit 1))
$$;
grant execute on function public.lc_slug_resolve(text, text) to anon, authenticated;

create or replace function public.lc_resolve_code(p_code text)
returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select slug from studio_designs where lc_code = upper(trim(p_code)) and status = 'published' and product_type = 'visiting' limit 1),
    (select d.slug from lc_slug_alias a join studio_designs d on d.id = a.design_id
       where a.old_slug = lower(trim(p_code)) and a.product_type = 'visiting' and d.status = 'published' limit 1))
$$;

-- old link -> current slug, for the link-preview pages built on deploy (old links keep a preview and open the new link)
create or replace function public.lc_slug_aliases()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('o', a.old_slug, 't', a.product_type, 's', d.slug) order by a.old_slug), '[]'::jsonb)
  from lc_slug_alias a join studio_designs d on d.id = a.design_id
  where d.status = 'published' and d.slug is not null and a.old_slug <> d.slug
$$;
grant execute on function public.lc_slug_aliases() to anon, authenticated;

-- NFC / QR tag links open the LC link
create or replace function public.nfc_resolve(p_token text, p_src text default 'link')
returns text language plpgsql security definer set search_path to 'public' as $$
declare c record; s text; lc text; begin
  select id,status,design_id into c from nfc_cards where token=lower(left(coalesce(p_token,''),24));
  if c.id is null then return null; end if;
  if c.status<>'active' then return 'blocked'; end if;
  insert into nfc_events(card_id,src) values(c.id, case when p_src in ('nfc','qr') then p_src else 'link' end);
  select slug, case when product_type='visiting' then lc_code end into s, lc from studio_designs where id=c.design_id and status='published';
  if s is null then return 'pending'; end if; return '/v/'||coalesce(lc, s); end $$;

-- mini website address in the card uses the LC link
create or replace function public.studio_site_url_fill()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare u text;
begin
  if new.product_type='visiting' and new.slug is not null and new.slug<>'' and (
       coalesce(new.content_json->'style'->>'site','')='true'
       or exists(select 1 from studio_subs s where s.design_id=new.id and s.plan in ('site','domain'))) then
    u := 'https://livecard.in/web/'||case when new.slug ~ '^lc[0-9]{7}(-[0-9]+)?$' then upper(new.slug) else new.slug end;
    new.content_json := jsonb_set(coalesce(new.content_json,'{}'::jsonb),'{fields}',coalesce(new.content_json->'fields','{}'::jsonb)||jsonb_build_object('miniweb',u),true);
    if new.content_json->'fields'->>'website' = u then
      new.content_json := jsonb_set(new.content_json,'{fields}',(new.content_json->'fields')-'website',true);
    end if;
  end if;
  return new;
end $$;
