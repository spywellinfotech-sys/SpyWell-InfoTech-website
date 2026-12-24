-- 24 Dec 2026 (John): "Naye visitor ka card banane ka flow check karo ... login ke baad uske profile me koi data nahi milta"
-- and "Naya user jab Card banata hai to us se puri details lo ... sab ke card incomplete hai".
-- 1. lc_wz_drafts: the visitor's wizard answers are kept on the server too (before login), so the card is made after
--    login even if the phone's storage was lost (other browser, app <-> Chrome, Gmail link, > 6 hours later).
--    Claimed by the browser token, or by the mobile number once the account has it.
-- 2. Profile name/phone filled from the user's own card (24 users had a card but an empty profile phone).
-- 3. lc_card_need / lc_my_card_todo: what a visiting card still needs (used by lc-complete.js, required step).
-- 4. lc_newuser_selftest: hourly rolled-back test of visitor -> new account -> card in profile -> second login.

create table if not exists public.lc_wz_drafts (
  id bigserial primary key,
  tok text unique not null,
  kind text not null default 'visiting',
  occ text,
  site boolean not null default false,
  fields jsonb not null default '{}'::jsonb,
  mobile text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  claimed_by uuid,
  claimed_at timestamptz,
  design_id uuid
);
alter table public.lc_wz_drafts enable row level security;
revoke all on public.lc_wz_drafts from anon, authenticated;
create index if not exists lc_wz_drafts_mob on public.lc_wz_drafts (mobile) where claimed_at is null;

create or replace function public.lc_mob10(p text) returns text language sql immutable as $$
  select case when right(regexp_replace(coalesce(p,''),'\D','','g'),10) ~ '^[6-9][0-9]{9}$'
              then right(regexp_replace(coalesce(p,''),'\D','','g'),10) end $$;

-- visitor (no login) saves the wizard answers
create or replace function public.lc_wz_save(p_tok text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare f jsonb := '{}'::jsonb; k text; v jsonb; n int := 0; kind text; mob text;
begin
  if p_tok is null or p_tok !~ '^[a-z0-9]{16,40}$' or p_d is null or pg_column_size(p_d) > 12000 then return jsonb_build_object('ok', false); end if;
  if (select count(*) from lc_wz_drafts where created_at > now() - interval '1 hour') > 400 then return jsonb_build_object('ok', false, 'err', 'busy'); end if;
  for k, v in select * from jsonb_each(case when jsonb_typeof(p_d->'fields') = 'object' then p_d->'fields' else '{}'::jsonb end) loop
    exit when n >= 40;
    if k ~ '^[a-z_0-9]{1,30}$' and jsonb_typeof(v) = 'string' and length(trim(v #>> '{}')) > 0 then
      f := f || jsonb_build_object(k, left(trim(v #>> '{}'), 500)); n := n + 1;
    end if;
  end loop;
  kind := case when p_d->>'type' = 'invitation' then 'invitation' else 'visiting' end;
  mob := lc_mob10(coalesce(f->>'mobile', f->>'c1_phone'));
  insert into lc_wz_drafts (tok, kind, occ, site, fields, mobile)
    values (p_tok, kind, left(nullif(p_d->>'occ',''), 30), coalesce((p_d->>'site')::boolean, false), f, mob)
  on conflict (tok) do update set kind = excluded.kind, occ = excluded.occ, site = excluded.site, fields = excluded.fields,
    mobile = excluded.mobile, updated_at = now()
    where lc_wz_drafts.claimed_at is null;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.lc_wz_save(text, jsonb) from public;
grant execute on function public.lc_wz_save(text, jsonb) to anon, authenticated;

-- own visiting cards of a user (not the ones the user made for customers)
create or replace function public.lc_own_card_ids(p_uid uuid, p_kind text default 'visiting') returns setof uuid
language sql stable security definer set search_path to 'public' as $$
  select d.id from studio_designs d
   where d.user_id = p_uid and d.product_type = p_kind and d.org_id is null
     and not exists (select 1 from studio_handover h where h.design_id = d.id and h.created_by = p_uid and h.claimed_at is null)
$$;
revoke all on function public.lc_own_card_ids(uuid, text) from public, anon, authenticated;

-- makes the card for p_uid from draft d (internal)
create or replace function public.lc_wz_take(p_uid uuid, p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare d lc_wz_drafts; ex uuid; tpl text; nid uuid; cj jsonb; ttl text; pr studio_profiles; mob text;
begin
  select * into d from lc_wz_drafts where id = p_id for update;
  if not found then return jsonb_build_object('state','none'); end if;
  if d.claimed_at is not null then
    return case when d.claimed_by = p_uid then jsonb_build_object('state','done','id',d.design_id) else jsonb_build_object('state','taken') end;
  end if;
  -- the page may have made the card itself a moment ago: use that one, no second card
  select x.id into ex from studio_designs x where x.user_id = p_uid and x.product_type = d.kind
     and x.created_at > d.created_at - interval '10 minutes' and x.created_at > now() - interval '1 day'
     order by x.created_at limit 1;
  if ex is null then
    select t.id into tpl from studio_templates t where t.active and t.product_type = d.kind
       and (d.kind <> 'invitation' or coalesce(t.config->>'occasion','wedding') = coalesce(d.occ,'wedding')) order by t.sort, t.id limit 1;
    if tpl is null then select t.id into tpl from studio_templates t where t.active and t.product_type = d.kind order by t.sort, t.id limit 1; end if;
    if tpl is null then return jsonb_build_object('state','error','err','no_template'); end if;
    cj := jsonb_build_object('fields', d.fields, 'images', '{}'::jsonb);
    if d.kind = 'visiting' and d.fields ? 'mobile' and not d.fields ? 'whatsapp' then cj := jsonb_set(cj, '{fields,whatsapp}', d.fields->'mobile'); end if;
    if d.site then cj := cj || jsonb_build_object('style', jsonb_build_object('site', true)); end if;
    ttl := case when d.kind = 'invitation'
                then coalesce(nullif(concat_ws(' ♥ ', nullif(d.fields->>'bride',''), nullif(d.fields->>'groom','')), ''), 'नया कार्ड')
                else coalesce(nullif(left(d.fields->>'name',60),''), nullif(left(d.fields->>'business',60),''), 'नया विज़िटिंग कार्ड') end;
    insert into studio_designs (user_id, template_id, product_type, title, content_json)
      values (p_uid, tpl, d.kind, left(ttl, 120), cj) returning id into nid;
  else nid := ex; end if;
  update lc_wz_drafts set claimed_by = p_uid, claimed_at = now(), design_id = nid where id = d.id;
  -- profile gets the name / mobile the visitor typed (only if empty, and the number is nobody else's)
  if d.kind = 'visiting' then
    select * into pr from studio_profiles where id = p_uid;
    mob := lc_mob10(d.fields->>'mobile');
    if found then
      update studio_profiles set
        full_name = coalesce(nullif(trim(full_name),''), left(nullif(d.fields->>'name',''),80)),
        phone = case when lc_mob10(phone) is not null then phone
                     when mob is not null and not exists (select 1 from studio_profiles q where q.id <> p_uid and lc_mob10(q.phone) = mob) then mob
                     else phone end
      where id = p_uid and (coalesce(trim(full_name),'') = '' or lc_mob10(phone) is null);
    end if;
  end if;
  return jsonb_build_object('state', case when ex is null then 'made' else 'exists' end, 'id', nid);
end $$;
revoke all on function public.lc_wz_take(uuid, bigint) from public, anon, authenticated;

-- after login: the page sends its token; without one, the account's mobile number finds the draft
create or replace function public.lc_wz_claim(p_tok text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := auth.uid(); did bigint; mob text;
begin
  if uid is null then return jsonb_build_object('state','anon'); end if;
  if p_tok is not null and p_tok ~ '^[a-z0-9]{16,40}$' then
    select id into did from lc_wz_drafts where tok = p_tok and created_at > now() - interval '14 days';
  end if;
  if did is null then
    select lc_mob10(phone) into mob from studio_profiles where id = uid;
    if mob is not null and not exists (select 1 from lc_own_card_ids(uid, 'visiting')) then
      select id into did from lc_wz_drafts where claimed_at is null and kind = 'visiting' and mobile = mob
         and created_at > now() - interval '7 days' order by created_at desc limit 1;
    end if;
  end if;
  if did is null then return jsonb_build_object('state','none'); end if;
  return lc_wz_take(uid, did);
end $$;
revoke all on function public.lc_wz_claim(text) from public, anon;
grant execute on function public.lc_wz_claim(text) to authenticated;

-- when a user saves their mobile (mobile step / sign-up), a waiting draft with that number becomes their card
create or replace function public.lc_wz_phone_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.phone is not null and auth.uid() = new.id and (tg_op = 'INSERT' or old.phone is distinct from new.phone) then
    begin perform lc_wz_claim(null); exception when others then null; end;
  end if;
  return new;
end $$;
drop trigger if exists lc_wz_phone on public.studio_profiles;
create trigger lc_wz_phone after insert or update of phone on public.studio_profiles for each row execute function public.lc_wz_phone_trg();

-- what a visiting card still needs before it counts as complete (mini website / portfolio items are NOT here: John, 24 Dec)
create or replace function public.lc_card_need(cj jsonb) returns text[]
language sql immutable as $$
  with v as (select coalesce(cj->'fields','{}'::jsonb) f, coalesce(cj->'images','{}'::jsonb) i,
                    coalesce(cj->'style'->>'kind','') in ('portfolio','student') pro)
  select array_remove(array[
    case when coalesce(trim(f->>'name'),'') = '' then 'name' end,
    case when lc_mob10(f->>'mobile') is null then 'mobile' end,
    case when not pro and coalesce(trim(f->>'business'),'') = '' then 'business' end,
    case when coalesce(trim(f->>'designation'),'') = '' then 'designation' end,
    case when not pro and coalesce(trim(f->>'dealsin'),'') = '' then 'dealsin' end,
    case when coalesce(trim(f->>'city'),'') = '' then 'city' end,
    case when coalesce(trim(f->>'address'),'') = '' then 'address' end,
    case when coalesce(f->>'email','') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then 'email' end,
    case when coalesce(i->'photo'->>'url','') = '' and coalesce(i->'logo'->>'url','') = '' then 'pic' end
  ], null) from v $$;

create or replace function public.lc_my_card_todo() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or coalesce(studio_is_admin(), false) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', d.id, 'title', d.title, 'status', d.status, 'created_at', d.created_at,
      'kind', coalesce(d.content_json->'style'->>'kind',''), 'site', coalesce((d.content_json->'style'->>'site')::boolean, false),
      'about', coalesce(trim(d.content_json->'fields'->>'about'),'') <> '',
      'missing', to_jsonb(lc_card_need(d.content_json)))
      order by (d.status = 'published') desc, d.created_at desc)
    from studio_designs d where d.id in (select lc_own_card_ids(uid, 'visiting'))), '[]'::jsonb);
end $$;
revoke all on function public.lc_my_card_todo() from public, anon;
grant execute on function public.lc_my_card_todo() to authenticated;

-- repair: profile name / phone from the user's own card (number must be nobody else's)
with pc as (
  select distinct on (d.user_id) d.user_id, nullif(trim(d.content_json->'fields'->>'name'),'') nm, lc_mob10(d.content_json->'fields'->>'mobile') mob
    from studio_designs d where d.product_type = 'visiting' and d.org_id is null
     and not exists (select 1 from studio_handover h where h.design_id = d.id and h.created_by = d.user_id and h.claimed_at is null)
   order by d.user_id, (d.status = 'published') desc, d.created_at desc)
update studio_profiles p set
  full_name = coalesce(nullif(trim(p.full_name),''), left(pc.nm, 80)),
  phone = case when lc_mob10(p.phone) is not null then p.phone
               when pc.mob is not null and not exists (select 1 from studio_profiles q where q.id <> p.id and lc_mob10(q.phone) = pc.mob) then pc.mob
               else p.phone end
from pc where pc.user_id = p.id
  and ((lc_mob10(p.phone) is null and pc.mob is not null) or (coalesce(trim(p.full_name),'') = '' and pc.nm is not null));

-- hourly test (everything rolled back): visitor wizard -> new account -> card in the account -> second login no copy
create or replace function public.lc_newuser_selftest() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare st jsonb := '[]'::jsonb; ok_all boolean; uid uuid := gen_random_uuid(); v_tok text := 'selftest' || substr(md5(random()::text), 1, 20);
  r jsonb; r2 jsonb; nid uuid; n int; todo jsonb; t0 timestamptz := clock_timestamp(); mob text := '60000' || lpad((floor(random() * 99999))::int::text, 5, '0');
begin
  begin
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    r := lc_wz_save(v_tok, jsonb_build_object('type','visiting','fields', jsonb_build_object('name','Self Test','mobile',mob,'business','Test Traders',
           'designation','मालिक','dealsin','टेस्ट','city','Saharanpur','address','Test Road')));
    st := st || jsonb_build_object('s','1 विज़िटर ने कार्ड भरा (लॉगिन से पहले सेव)','ok', coalesce((r->>'ok')::boolean,false), 'n', '');
    insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
      values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'selftest+' || substr(v_tok, 9, 8) || '@livecard.in', now(),
              '{"provider":"google","providers":["google"]}', '{"app":"studio","full_name":"Self Test"}', now(), now());
    perform set_config('request.jwt.claims', jsonb_build_object('sub', uid, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', uid::text, true);
    insert into studio_profiles (id, full_name, phone) values (uid, 'Self Test', null);
    st := st || jsonb_build_object('s','2 Google से नया खाता बना','ok', exists (select 1 from studio_profiles where id = uid), 'n', '');
    r := lc_wz_claim(v_tok); nid := (r->>'id')::uuid;
    st := st || jsonb_build_object('s','3 लॉगिन के बाद कार्ड उसी खाते में','ok', r->>'state' = 'made' and exists (select 1 from studio_designs where id = nid and user_id = uid), 'n', coalesce(r->>'state',''));
    st := st || jsonb_build_object('s','4 कार्ड में भरी हुई जानकारी','ok', exists (select 1 from studio_designs where id = nid and content_json->'fields'->>'business' = 'Test Traders' and content_json->'fields'->>'whatsapp' = mob), 'n', '');
    st := st || jsonb_build_object('s','5 प्रोफ़ाइल में नाम और मोबाइल','ok', exists (select 1 from studio_profiles where id = uid and phone = mob and full_name = 'Self Test'), 'n', '');
    r2 := lc_wz_claim(v_tok); select count(*) into n from studio_designs where user_id = uid;
    st := st || jsonb_build_object('s','6 दोबारा लॉगिन: वही कार्ड, दूसरा नहीं बना','ok', r2->>'state' = 'done' and (r2->>'id')::uuid = nid and n = 1, 'n', n || ' कार्ड');
    todo := lc_my_card_todo();
    st := st || jsonb_build_object('s','7 अधूरी जानकारी पहचानी (ईमेल, फ़ोटो)','ok', jsonb_array_length(todo) = 1 and (todo->0->'missing') ? 'pic' and (todo->0->'missing') ? 'email' and not (todo->0->'missing') ? 'name', 'n', coalesce(todo->0->>'missing',''));
    -- other path: the page lost the token, the mobile number finds the draft
    delete from studio_designs where user_id = uid; update lc_wz_drafts set claimed_at = null, claimed_by = null, design_id = null where tok = v_tok;
    update studio_profiles set phone = null where id = uid; update studio_profiles set phone = mob where id = uid;
    select count(*) into n from studio_designs where user_id = uid;
    st := st || jsonb_build_object('s','8 बिना टोकन: मोबाइल नंबर से कार्ड खाते में आया','ok', n = 1, 'n', n || ' कार्ड');
    raise exception 'lc_selftest_end';
  exception when others then
    if sqlerrm <> 'lc_selftest_end' then st := st || jsonb_build_object('s','रुका: ' || left(sqlerrm, 120), 'ok', false, 'n', ''); end if;
  end;
  ok_all := jsonb_array_length(st) >= 8 and not exists (select 1 from jsonb_array_elements(st) e where not coalesce((e->>'ok')::boolean, false));
  perform lc_health_set('newuser', ok_all, jsonb_build_object('steps', st, 'ms', round(extract(epoch from clock_timestamp() - t0) * 1000)));
  return jsonb_build_object('ok', ok_all, 'steps', st);
end $$;
revoke all on function public.lc_newuser_selftest() from public, anon, authenticated;

-- old drafts go after 30 days
select cron.unschedule(jobid) from cron.job where jobname in ('lc-newuser-selftest', 'lc-wz-clean');
select cron.schedule('lc-newuser-selftest', '29 * * * *', 'select public.lc_newuser_selftest()');
select cron.schedule('lc-wz-clean', '17 3 * * *', $$delete from public.lc_wz_drafts where created_at < now() - interval '30 days'$$);

-- admin alert when the new-user test fails or stops running
do $do$
declare src text;
begin
  src := pg_get_functiondef('public.lc_pr_alerts'::regproc);
  if position('''newuser''' in src) = 0 then
    src := replace(src, $q$    elsif h.k = 'otp_mail' and not h.ok then$q$,
      $q$    elsif h.k = 'newuser' and not h.ok then msg_t := 'नए यूज़र का कार्ड-लॉगिन जाँच फ़ेल: ' || coalesce((select string_agg(e->>'s', ', ') from jsonb_array_elements(h.detail->'steps') e where not coalesce((e->>'ok')::boolean, false)), '?');
    elsif h.k = 'newuser' and h.at < now() - interval '3 hours' then msg_t := 'नए यूज़र की कार्ड जाँच 3 घंटे से नहीं चली';
    elsif h.k = 'otp_mail' and not h.ok then$q$);
    execute src;
  end if;
end $do$;

-- (applied separately as lc_health_public_newuser) outside watchdog also sees the new-user test
CREATE OR REPLACE FUNCTION public.lc_health_public()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'sweep_min', (select round(extract(epoch from now() - at) / 60) from lc_health where k = 'sweep'),
    'flow_min', (select round(extract(epoch from now() - at) / 60) from lc_health where k = 'flow'),
    'flow_ok', (select ok from lc_health where k = 'flow'),
    'rzp_min', (select round(extract(epoch from now() - at) / 60) from lc_health where k = 'rzp_sync'),
    'newuser_ok', (select ok from lc_health where k = 'newuser'),
    'newuser_min', (select round(extract(epoch from now() - at) / 60) from lc_health where k = 'newuser'),
    'cron_ok', (select bool_and(active) from cron.job where jobname in ('lc-print-retry','lc-flow-selftest','lc-rzp-sync','lc-smoke-pull','lc-newuser-selftest'))) $function$;
