-- LiveCard Mini CRM v2 (15 Dec 2026) — additive, no data removed
-- 1) longer notes (UI allows 1000; old limit 200 made saves fail)
alter table public.studio_contacts drop constraint if exists studio_contacts_note_check;
alter table public.studio_contacts add constraint studio_contacts_note_check check (char_length(note) <= 1000);

-- 2) import: trim long fields so an import never fails on length; check mobile; admin can pull livecard.in/free requests
create or replace function public.crm_import(p_src text, p_id uuid)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); nm text; mb text; biz text; ind text; slug text; ptype text; src text; note text; city text; em text; cid uuid;
begin
  if u is null then raise exception 'login' using errcode='42501'; end if;
  if p_src = 'saved' then
    select title, coalesce(nullif(mobile,''), whatsapp), subtitle, industry, s.slug, product_type into nm, mb, biz, ind, slug, ptype from studio_saved_cards s where id = p_id and user_id = u;
    src := 'network';
  elsif p_src = 'enquiry' then
    select e.name, e.mobile, e.message, e.city into nm, mb, note, city from studio_enquiries e join studio_designs d on d.id = e.design_id where e.id = p_id and d.user_id = u;
    src := 'card';
  elsif p_src = 'cardlead' then
    select l.name, l.mobile into nm, mb from studio_card_leads l join studio_designs d on d.id = l.design_id where l.id = p_id and d.user_id = u;
    src := 'card';
  elsif p_src = 'request' then
    if not studio_is_admin() then raise exception 'not_found' using errcode='42501'; end if;
    select r.name, r.mobile, r.business, r.city, r.email,
           concat_ws(' · ', nullif(r.note,''), 'source: '||coalesce(r.source,'—'))
      into nm, mb, biz, city, em, note from studio_card_requests r where r.id = p_id;
    src := 'website';
  else raise exception 'bad_src'; end if;
  if nm is null and mb is null then raise exception 'not_found' using errcode='42501'; end if;
  mb := right(regexp_replace(coalesce(mb,''),'\D','','g'),10);
  if mb !~ '^[6-9][0-9]{9}$' then raise exception 'no_mobile'; end if;
  if em is not null and em !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then em := null; end if;
  select id into cid from studio_contacts where user_id = u and right(regexp_replace(mobile,'\D','','g'),10) = mb limit 1;
  if cid is null then
    insert into studio_contacts(user_id, name, mobile, business, industry, note, city, email, lead_source, card_slug, card_type, src)
      values (u, left(coalesce(nullif(trim(nm),''), '+91 '||mb),80), mb, nullif(left(trim(biz),80),''), nullif(left(trim(ind),30),''),
              nullif(left(trim(note),1000),''), nullif(left(trim(city),60),''), em, src, slug, ptype, 'manual') returning id into cid;
    insert into studio_crm_activity(user_id, contact_id, kind, detail) values (u, cid, 'imported', p_src);
  else
    update studio_contacts set card_slug = coalesce(card_slug, slug), card_type = coalesce(card_type, ptype), business = coalesce(business, nullif(left(trim(biz),80),'')) where id = cid;
  end if;
  return cid;
end $$;
grant execute on function public.crm_import(text,uuid) to authenticated;

-- 3) inbox: for LiveCard admins also show new livecard.in/free (and card-banwaiye) requests
create or replace function public.crm_inbox(p_days int default 30)
returns table(src text, id uuid, name text, mobile text, message text, card text, created_at timestamptz) language sql stable security definer set search_path to 'public' as $$
  select * from (
  select 'enquiry'::text, e.id, e.name, e.mobile, e.message, d.title, e.created_at from studio_enquiries e join studio_designs d on d.id = e.design_id
   where d.user_id = auth.uid() and coalesce(d.product_type,'') <> 'invitation' and e.created_at > now() - make_interval(days => least(greatest(p_days,1),365))
     and coalesce(e.mobile,'') <> '' and not exists(select 1 from studio_contacts c where c.user_id = auth.uid() and right(regexp_replace(c.mobile,'\D','','g'),10) = right(regexp_replace(e.mobile,'\D','','g'),10))
  union all
  select 'cardlead', l.id, l.name, l.mobile, null, d.title, l.created_at from studio_card_leads l join studio_designs d on d.id = l.design_id
   where d.user_id = auth.uid() and coalesce(d.product_type,'') <> 'invitation' and l.created_at > now() - make_interval(days => least(greatest(p_days,1),365))
     and coalesce(l.mobile,'') <> '' and not exists(select 1 from studio_contacts c where c.user_id = auth.uid() and right(regexp_replace(c.mobile,'\D','','g'),10) = right(regexp_replace(l.mobile,'\D','','g'),10))
  union all
  select 'request', r.id, r.name, r.mobile, concat_ws(' · ', r.business, r.city), 'livecard.in/free', r.created_at from studio_card_requests r
   where studio_is_admin() and r.status = 'new' and r.created_at > now() - make_interval(days => least(greatest(p_days,1),365))
     and not exists(select 1 from studio_contacts c where c.user_id = auth.uid() and right(regexp_replace(c.mobile,'\D','','g'),10) = r.mobile)
  ) t order by 7 desc limit 200 $$;
grant execute on function public.crm_inbox(int) to authenticated;

-- 4) blank optional fields: page sends null, table needs '' (business/industry/note/coll are NOT NULL default '')
create or replace function public.crm_tg_contact_before() returns trigger language plpgsql as $$
begin
  new.business := left(coalesce(new.business, ''), 80);
  new.industry := left(coalesce(new.industry, ''), 30);
  new.note := left(coalesce(new.note, ''), 1000);
  new.coll := left(coalesce(new.coll, ''), 30);
  new.name := left(new.name, 80);
  if tg_op = 'INSERT' then
    new.stage := coalesce(new.stage, 'new'); new.stage_at := coalesce(new.stage_at, now());
    new.lead_source := coalesce(new.lead_source, case when new.src in ('scan') then 'card' else 'manual' end);
  else
    if new.stage is distinct from old.stage then new.stage_at := now(); end if;
    new.updated_at := now();
  end if;
  return new;
end $$;
