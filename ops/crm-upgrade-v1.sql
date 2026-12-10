-- LiveCard Mini CRM upgrade v1 — additive only (no drops, no data loss)

-- 1) Lead fields on the existing contact book (Mini CRM contacts = leads)
alter table public.studio_contacts
  add column if not exists email text,
  add column if not exists whatsapp text,
  add column if not exists designation text,
  add column if not exists lead_source text,
  add column if not exists interest text,
  add column if not exists lead_value bigint,
  add column if not exists stage text,
  add column if not exists stage_at timestamptz,
  add column if not exists card_slug text,
  add column if not exists card_type text,
  add column if not exists updated_at timestamptz;

do $$ begin
  alter table public.studio_contacts add constraint studio_contacts_stage_chk check (stage is null or stage in ('new','contacted','interested','followup','negotiation','converted','lost'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.studio_contacts add constraint studio_contacts_source_chk check (lead_source is null or lead_source in ('card','network','website','whatsapp','referral','manual','calllog','other'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.studio_contacts add constraint studio_contacts_value_chk check (lead_value is null or lead_value >= 0);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.studio_contacts add constraint studio_contacts_email_chk check (email is null or email = '' or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
exception when duplicate_object then null; end $$;

create index if not exists studio_contacts_stage_idx on public.studio_contacts(user_id, stage);

alter table public.studio_followups add column if not exists purpose text;

-- call result -> pipeline stage
create or replace function public.crm_stage_for(p_outcome text) returns text language sql immutable as $$
  select case p_outcome
    when 'ऑर्डर मिला' then 'converted' when 'पेमेंट बाकी' then 'converted'
    when 'रुचि है' then 'interested'
    when 'कोटेशन/रेट भेजा' then 'negotiation' when 'मीटिंग तय' then 'negotiation'
    when 'बाद में कॉल' then 'followup'
    when 'व्यस्त था' then 'contacted' when 'फ़ोन नहीं उठा' then 'contacted' when 'स्विच ऑफ़' then 'contacted'
    when 'ग़लत नंबर' then 'lost' when 'रुचि नहीं' then 'lost'
    else null end $$;

-- 2) Activity timeline
create table if not exists public.studio_crm_activity(
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid references public.studio_contacts(id) on delete cascade,
  kind text not null check (kind in ('created','stage','call_result','note','wa','call','fu_scheduled','fu_done','fu_moved','converted','imported','edited')),
  detail text,
  meta jsonb,
  created_at timestamptz not null default now()
);
create index if not exists studio_crm_activity_contact_idx on public.studio_crm_activity(contact_id, created_at desc);
create index if not exists studio_crm_activity_user_idx on public.studio_crm_activity(user_id, created_at desc);
alter table public.studio_crm_activity enable row level security;
drop policy if exists crm_act_select on public.studio_crm_activity;
create policy crm_act_select on public.studio_crm_activity for select to authenticated using (user_id = auth.uid());
grant select on public.studio_crm_activity to authenticated;

-- find the user's contact for a follow-up row
create or replace function public.crm_contact_of(p_user uuid, p_ref uuid, p_mobile text) returns uuid language sql stable security definer set search_path to 'public' as $$
  select id from studio_contacts where user_id = p_user and (
      (p_ref is not null and id = p_ref)
      or (p_mobile is not null and length(regexp_replace(p_mobile,'\D','','g')) >= 10 and right(regexp_replace(mobile,'\D','','g'),10) = right(regexp_replace(p_mobile,'\D','','g'),10)))
  order by (id = p_ref) desc nulls last limit 1 $$;
revoke all on function public.crm_contact_of(uuid,uuid,text) from public, anon, authenticated;

-- contacts: log created / stage change / keep timestamps
create or replace function public.crm_tg_contact() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'INSERT' then
    insert into studio_crm_activity(user_id, contact_id, kind, detail) values (new.user_id, new.id, 'created', coalesce(new.lead_source, new.src, 'manual'));
    return null;
  end if;
  if old.stage is not null and new.stage is distinct from old.stage then
    insert into studio_crm_activity(user_id, contact_id, kind, detail, meta) values (new.user_id, new.id, case when new.stage='converted' then 'converted' else 'stage' end, new.stage, jsonb_build_object('from', old.stage, 'to', new.stage));
  end if;
  return null;
exception when others then return null; end $$;
create or replace function public.crm_tg_contact_before() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.stage := coalesce(new.stage, 'new'); new.stage_at := coalesce(new.stage_at, now());
    new.lead_source := coalesce(new.lead_source, case when new.src in ('scan') then 'card' else 'manual' end);
  else
    if new.stage is distinct from old.stage then new.stage_at := now(); end if;
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists crm_contact_before on public.studio_contacts;
create trigger crm_contact_before before insert or update on public.studio_contacts for each row execute function public.crm_tg_contact_before();
drop trigger if exists crm_contact_after on public.studio_contacts;
create trigger crm_contact_after after insert or update on public.studio_contacts for each row execute function public.crm_tg_contact();

-- follow-ups: log + move the lead along the pipeline from call results
create or replace function public.crm_tg_followup() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare cid uuid; st text;
begin
  cid := crm_contact_of(new.user_id, new.ref_id, new.mobile);
  if cid is null then return null; end if;
  if tg_op = 'INSERT' then
    if new.kind = 'call' then
      insert into studio_crm_activity(user_id, contact_id, kind, detail, meta) values (new.user_id, cid, 'call_result', new.outcome, jsonb_build_object('note', new.note, 'amount', new.amount));
      st := crm_stage_for(new.outcome);
      update studio_contacts set stage = coalesce(st, case when stage = 'new' then 'contacted' else stage end),
        lead_value = coalesce(new.amount, lead_value) where id = cid;
    elsif new.kind = 'task' then
      insert into studio_crm_activity(user_id, contact_id, kind, detail, meta) values (new.user_id, cid, 'fu_scheduled', new.purpose, jsonb_build_object('due', new.due_at, 'note', new.note));
      update studio_contacts set stage = 'followup' where id = cid and stage in ('new','contacted');
    end if;
  elsif tg_op = 'UPDATE' and new.kind = 'task' then
    if new.status = 'done' and old.status is distinct from 'done' then
      insert into studio_crm_activity(user_id, contact_id, kind, detail) values (new.user_id, cid, 'fu_done', new.purpose);
    elsif new.due_at is distinct from old.due_at then
      insert into studio_crm_activity(user_id, contact_id, kind, meta) values (new.user_id, cid, 'fu_moved', jsonb_build_object('from', old.due_at, 'to', new.due_at));
    end if;
  elsif tg_op = 'UPDATE' and new.kind = 'call' and (new.outcome is distinct from old.outcome or new.amount is distinct from old.amount) then
    insert into studio_crm_activity(user_id, contact_id, kind, detail, meta) values (new.user_id, cid, 'call_result', new.outcome, jsonb_build_object('note', new.note, 'amount', new.amount));
    st := crm_stage_for(new.outcome);
    update studio_contacts set stage = coalesce(st, stage), lead_value = coalesce(new.amount, lead_value) where id = cid;
  end if;
  return null;
exception when others then return null; end $$;
drop trigger if exists crm_followup_after on public.studio_followups;
create trigger crm_followup_after after insert or update on public.studio_followups for each row execute function public.crm_tg_followup();

-- 3) Log a click / note from the app (only on own contacts)
create or replace function public.crm_log(p_contact uuid, p_kind text, p_detail text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'login' using errcode='42501'; end if;
  if p_kind not in ('wa','call','note') then raise exception 'bad_kind'; end if;
  if not exists(select 1 from studio_contacts where id = p_contact and user_id = auth.uid()) then raise exception 'not_found' using errcode='42501'; end if;
  insert into studio_crm_activity(user_id, contact_id, kind, detail) values (auth.uid(), p_contact, p_kind, left(p_detail, 500));
end $$;
grant execute on function public.crm_log(uuid,text,text) to authenticated;

-- 4) Convert a saved card / an enquiry / a card visitor into a CRM lead (no duplicates: one row per mobile)
create or replace function public.crm_import(p_src text, p_id uuid)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); nm text; mb text; biz text; ind text; slug text; ptype text; src text; note text; city text; cid uuid;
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
  else raise exception 'bad_src'; end if;
  if nm is null and mb is null then raise exception 'not_found' using errcode='42501'; end if;
  mb := right(regexp_replace(coalesce(mb,''),'\D','','g'),10);
  if length(mb) <> 10 then raise exception 'no_mobile'; end if;
  select id into cid from studio_contacts where user_id = u and right(regexp_replace(mobile,'\D','','g'),10) = mb limit 1;
  if cid is null then
    insert into studio_contacts(user_id, name, mobile, business, industry, note, city, lead_source, card_slug, card_type, src)
      values (u, coalesce(nullif(nm,''), '+91 '||mb), mb, biz, ind, note, city, src, slug, ptype, 'manual') returning id into cid;
    insert into studio_crm_activity(user_id, contact_id, kind, detail) values (u, cid, 'imported', p_src);
  else
    update studio_contacts set card_slug = coalesce(card_slug, slug), card_type = coalesce(card_type, ptype), business = coalesce(business, biz) where id = cid;
  end if;
  return cid;
end $$;
grant execute on function public.crm_import(text,uuid) to authenticated;

-- 5) New leads that are not in the CRM yet (enquiries + card visitors on the user's own cards)
create or replace function public.crm_inbox(p_days int default 30)
returns table(src text, id uuid, name text, mobile text, message text, card text, created_at timestamptz) language sql stable security definer set search_path to 'public' as $$
  select 'enquiry', e.id, e.name, e.mobile, e.message, d.title, e.created_at from studio_enquiries e join studio_designs d on d.id = e.design_id
   where d.user_id = auth.uid() and e.created_at > now() - make_interval(days => least(greatest(p_days,1),365))
     and coalesce(e.mobile,'') <> '' and not exists(select 1 from studio_contacts c where c.user_id = auth.uid() and right(regexp_replace(c.mobile,'\D','','g'),10) = right(regexp_replace(e.mobile,'\D','','g'),10))
  union all
  select 'cardlead', l.id, l.name, l.mobile, null, d.title, l.created_at from studio_card_leads l join studio_designs d on d.id = l.design_id
   where d.user_id = auth.uid() and l.created_at > now() - make_interval(days => least(greatest(p_days,1),365))
     and coalesce(l.mobile,'') <> '' and not exists(select 1 from studio_contacts c where c.user_id = auth.uid() and right(regexp_replace(c.mobile,'\D','','g'),10) = right(regexp_replace(l.mobile,'\D','','g'),10))
  order by 7 desc limit 200 $$;
grant execute on function public.crm_inbox(int) to authenticated;

-- 6) Backfill existing contacts: stage + value from their latest call result (no rows removed)
update public.studio_contacts c set
  stage = coalesce(c.stage, (select crm_stage_for(f.outcome) from studio_followups f where f.user_id = c.user_id and f.kind='call' and (f.ref_id = c.id or right(regexp_replace(f.mobile,'\D','','g'),10) = right(regexp_replace(c.mobile,'\D','','g'),10)) order by f.done_at desc nulls last limit 1), 'new'),
  lead_value = coalesce(c.lead_value, (select f.amount from studio_followups f where f.user_id = c.user_id and f.kind='call' and f.amount is not null and (f.ref_id = c.id or right(regexp_replace(f.mobile,'\D','','g'),10) = right(regexp_replace(c.mobile,'\D','','g'),10)) order by f.done_at desc nulls last limit 1)),
  lead_source = coalesce(c.lead_source, case when c.src = 'scan' then 'card' else 'manual' end),
  stage_at = coalesce(c.stage_at, c.created_at)
where c.stage is null or c.lead_source is null;

-- 7) Plan gate (future paid CRM plans) — OFF, nothing is restricted
insert into public.studio_settings(k, v) values ('crm_plan_gate', 'off') on conflict (k) do nothing;
