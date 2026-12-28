-- LiveCard "हमारी सेवाएँ" (26 Dec 2026). John: "Is user id se hum apni Baki services bhi Customer ko bech sakenge", "Website software etc",
-- then yes to a services section on the dashboard where the customer sends an enquiry in one tap ("Ha", "Ye sahi rahega").
-- Signed-in customers see the active services (admin-editable list) on the studio home / app home / tiles home.
-- One tap -> lc_svc_enquire(): details come from the customer's own account (name, business, mobile, email, city, LC ID) + optional note.
-- Admin: push (lc_notify_admin 'svc'), page /studio/services/ (enquiries + service list), red count in the admin menu,
-- one Brevo mail per enquiry to admin@livecard.in (edge fn lc-svc). Brevo nearly used up (lc_brevo_low) -> mail waits, cron sends later.
-- Nothing is ever sent to the customer. Admin's own enquiries are TEST rows (no push, mail subject [TEST]).

create table if not exists public.lc_services (
  id bigserial primary key,
  sort int not null default 100,
  active boolean not null default true,
  title text not null,
  sub text,
  icon text not null default 'globe',
  tone text not null default 'red',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.lc_services enable row level security;
revoke all on public.lc_services from anon, authenticated;

create table if not exists public.lc_svc_enq (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  user_id uuid,
  service_id bigint references public.lc_services(id) on delete set null,
  service text not null,
  name text, business text, mobile text, email text, city text, lc_id text,
  card_slug text,
  note text,
  status text not null default 'new' check (status in ('new','contacted','won','closed')),
  admin_note text, status_at timestamptz,
  mail_state text, mail_at timestamptz, mail_err text,
  is_test boolean not null default false
);
alter table public.lc_svc_enq enable row level security;
revoke all on public.lc_svc_enq from anon, authenticated;
create index if not exists lc_svc_enq_created on public.lc_svc_enq(created_at desc);
create index if not exists lc_svc_enq_user on public.lc_svc_enq(user_id, created_at desc);

insert into public.lc_services(sort, title, sub, icon, tone)
select * from (values
  (10, 'बिज़नेस वेबसाइट बनवाएँ', 'अपना डोमेन, मोबाइल पर सुंदर, Google पर दिखे', 'globe', 'red'),
  (20, 'बिलिंग और बिज़नेस सॉफ़्टवेयर', 'बिल, स्टॉक, उधार और हिसाब एक जगह', 'receipt', 'blue'),
  (30, 'अपना मोबाइल ऐप बनवाएँ', 'आपके बिज़नेस के नाम से Android ऐप', 'phone', 'violet'),
  (40, 'डिजिटल शादी / फ़ंक्शन कार्ड', 'फ़ोटो, वीडियो और लोकेशन वाला निमंत्रण', 'invite', 'rose'),
  (90, 'कुछ और बनवाना है?', 'बताइए, हम सही हल बताएँगे', 'spark', 'amber')
) v(sort, title, sub, icon, tone)
where not exists (select 1 from public.lc_services);

-- what the signed-in customer sees (active services + the details that will go with an enquiry)
create or replace function public.lc_svc_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid(); p record; f jsonb; em text;
begin
  if u is null then return jsonb_build_object('ok', false); end if;
  select sp.full_name, sp.phone, sp.user_no into p from studio_profiles sp where sp.id = u;
  select d.content_json->'fields' into f from studio_designs d
    where d.user_id = u and d.product_type = 'visiting' order by (d.status = 'published') desc, d.updated_at desc nulls last limit 1;
  select email::text into em from auth.users where id = u;
  return jsonb_build_object('ok', true,
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'sub', s.sub, 'icon', s.icon, 'tone', s.tone) order by s.sort, s.id)
                          from lc_services s where s.active), '[]'::jsonb),
    'me', jsonb_build_object(
      'name', coalesce(nullif(btrim(f->>'name'), ''), nullif(btrim(p.full_name), '')),
      'business', nullif(btrim(f->>'business'), ''),
      'mobile', coalesce(nullif(right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 10), ''), nullif(right(regexp_replace(coalesce(f->>'mobile', ''), '\D', '', 'g'), 10), '')),
      'city', nullif(btrim(f->>'city'), ''),
      'lc_id', case when p.user_no is not null then 'LC' || lpad(p.user_no::text, 7, '0') end),
    'sent', coalesce((select jsonb_object_agg(service_id::text, at) from (
               select e.service_id, max(e.created_at) at from lc_svc_enq e
               where e.user_id = u and e.service_id is not null and e.created_at > now() - interval '30 days' group by e.service_id) t), '{}'::jsonb));
end $$;
revoke all on function public.lc_svc_list() from public, anon;
grant execute on function public.lc_svc_list() to authenticated;

-- mail kick (edge fn lc-svc with x-lc-key); waits while Brevo is nearly used up
create or replace function public.lc_svc_mail_kick(p_id bigint default null)
returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if p_id is null and not exists(select 1 from lc_svc_enq where mail_state = 'wait' and created_at > now() - interval '7 days') then return; end if;
  if lc_brevo_low() then
    if p_id is not null then update lc_svc_enq set mail_state = 'wait' where id = p_id and coalesce(mail_state, '') in ('', 'wait'); end if;
    return;
  end if;
  select fn_key into k from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-svc',
    body := case when p_id is null then jsonb_build_object('action','retry') else jsonb_build_object('action','send','id',p_id) end,
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',k), timeout_milliseconds := 60000);
exception when others then raise warning 'lc_svc_mail_kick failed: %', sqlerrm;
end $$;
revoke all on function public.lc_svc_mail_kick(bigint) from public, anon, authenticated;

-- one tap from the dashboard
create or replace function public.lc_svc_enquire(p_service bigint, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); s record; p record; f jsonb; slug text; em text; adm boolean; v_id bigint; nm text; mob text;
begin
  if u is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into s from lc_services where id = p_service and active;
  if not found then return jsonb_build_object('ok', false, 'error', 'service'); end if;
  -- same service again within a day: no second row, the first one already reached us
  if exists(select 1 from lc_svc_enq where user_id = u and service_id = s.id and created_at > now() - interval '1 day') then
    return jsonb_build_object('ok', true, 'dup', true);
  end if;
  if (select count(*) from lc_svc_enq where user_id = u and created_at > now() - interval '1 day') >= 6
     or (select count(*) from lc_svc_enq where created_at > now() - interval '1 hour') >= 120 then
    return jsonb_build_object('ok', false, 'error', 'limit');
  end if;
  select sp.full_name, sp.phone, sp.user_no into p from studio_profiles sp where sp.id = u;
  select d.content_json->'fields', d.slug into f, slug from studio_designs d
    where d.user_id = u and d.product_type = 'visiting' order by (d.status = 'published') desc, d.updated_at desc nulls last limit 1;
  select email::text into em from auth.users where id = u;
  adm := coalesce(studio_is_admin(), false);
  nm := left(coalesce(nullif(btrim(f->>'name'), ''), nullif(btrim(p.full_name), ''), 'LiveCard ग्राहक'), 80);
  mob := coalesce(nullif(right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 10), ''), nullif(right(regexp_replace(coalesce(f->>'mobile', ''), '\D', '', 'g'), 10), ''));
  insert into lc_svc_enq(user_id, service_id, service, name, business, mobile, email, city, lc_id, card_slug, note, is_test)
  values (u, s.id, s.title, nm, left(nullif(btrim(f->>'business'), ''), 120), mob,
          left(coalesce(nullif(lower(btrim(em)), ''), nullif(lower(btrim(f->>'email')), '')), 120), left(nullif(btrim(f->>'city'), ''), 60),
          case when p.user_no is not null then 'LC' || lpad(p.user_no::text, 7, '0') end, slug,
          nullif(left(btrim(coalesce(p_note, '')), 500), ''), adm)
  returning id into v_id;
  if not adm then
    begin
      perform lc_notify_admin('svc', '🧩 नई सेवा पूछताछ · ' || left(s.title, 60), nm || coalesce(' · ' || mob, ''), '/studio/services/');
    exception when others then null;
    end;
  end if;
  perform lc_svc_mail_kick(v_id);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
revoke all on function public.lc_svc_enquire(bigint, text) from public, anon;
grant execute on function public.lc_svc_enquire(bigint, text) to authenticated;

-- admin
create or replace function public.lc_admin_svc()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(studio_is_admin(), false) then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'enq', coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc) from (select * from lc_svc_enq order by created_at desc limit 500) e), '[]'::jsonb),
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'sort', s.sort, 'active', s.active, 'title', s.title, 'sub', s.sub, 'icon', s.icon, 'tone', s.tone,
                   'n', (select count(*) from lc_svc_enq e where e.service_id = s.id and not e.is_test)) order by s.sort, s.id) from lc_services s), '[]'::jsonb));
end $$;

create or replace function public.lc_admin_svc_new()
returns int language sql stable security definer set search_path = public as $$
  select case when coalesce(studio_is_admin(), false) then (select count(*)::int from lc_svc_enq where status = 'new' and not is_test) else 0 end
$$;

create or replace function public.lc_admin_svc_set(p_id bigint, p_status text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(studio_is_admin(), false) then raise exception 'admin only'; end if;
  update lc_svc_enq set
    status = case when p_status in ('new','contacted','won','closed') then p_status else status end,
    status_at = case when p_status in ('new','contacted','won','closed') and p_status <> status then now() else status_at end,
    admin_note = case when p_note is null then admin_note else nullif(left(btrim(p_note), 500), '') end
  where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

create or replace function public.lc_admin_svc_del(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(studio_is_admin(), false) then raise exception 'admin only'; end if;
  delete from lc_svc_enq where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

-- add / change one service: p = {id?, title, sub, icon, tone, sort, active}
create or replace function public.lc_admin_svc_save(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id bigint := nullif(p->>'id', '')::bigint; t text := left(btrim(coalesce(p->>'title', '')), 60);
        ic text := coalesce(nullif(p->>'icon', ''), 'globe'); tn text := coalesce(nullif(p->>'tone', ''), 'red');
begin
  if not coalesce(studio_is_admin(), false) then raise exception 'admin only'; end if;
  if t = '' then return jsonb_build_object('ok', false, 'error', 'title'); end if;
  if ic not in ('globe','receipt','phone','invite','spark','cart','megaphone','camera','map','shield','code','card') then ic := 'globe'; end if;
  if tn not in ('red','blue','violet','rose','amber','green','teal','slate') then tn := 'red'; end if;
  if v_id is null then
    insert into lc_services(sort, active, title, sub, icon, tone)
    values (coalesce(nullif(p->>'sort', '')::int, 50), coalesce((p->>'active')::boolean, true), t, nullif(left(btrim(coalesce(p->>'sub', '')), 90), ''), ic, tn)
    returning id into v_id;
  else
    update lc_services set title = t, sub = nullif(left(btrim(coalesce(p->>'sub', '')), 90), ''), icon = ic, tone = tn,
      sort = coalesce(nullif(p->>'sort', '')::int, sort), active = coalesce((p->>'active')::boolean, active), updated_at = now()
    where id = v_id;
    if not found then return jsonb_build_object('ok', false, 'error', 'missing'); end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- remove a service: kept (switched off) when it already has enquiries, so old enquiries keep their name
create or replace function public.lc_admin_svc_remove(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(studio_is_admin(), false) then raise exception 'admin only'; end if;
  if exists(select 1 from lc_svc_enq where service_id = p_id) then
    update lc_services set active = false, updated_at = now() where id = p_id; return jsonb_build_object('ok', found, 'off', true);
  end if;
  delete from lc_services where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

grant execute on function public.lc_admin_svc(), public.lc_admin_svc_new(), public.lc_admin_svc_set(bigint,text,text), public.lc_admin_svc_del(bigint),
  public.lc_admin_svc_save(jsonb), public.lc_admin_svc_remove(bigint) to authenticated;
revoke all on function public.lc_admin_svc(), public.lc_admin_svc_new(), public.lc_admin_svc_set(bigint,text,text), public.lc_admin_svc_del(bigint),
  public.lc_admin_svc_save(jsonb), public.lc_admin_svc_remove(bigint) from anon, public;

select cron.unschedule('lc-svc-mail') where exists(select 1 from cron.job where jobname = 'lc-svc-mail');
select cron.schedule('lc-svc-mail', '*/30 * * * *', 'select public.lc_svc_mail_kick(null)');
