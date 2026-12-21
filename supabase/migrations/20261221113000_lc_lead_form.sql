-- livecard.in/lead/ lead form for social posts (21 Dec 2026): interest (digital / PVC / NFC), status 'contacted'
alter table public.studio_card_requests add column if not exists interest text;
alter table public.studio_card_requests drop constraint if exists studio_card_requests_interest_chk;
alter table public.studio_card_requests add constraint studio_card_requests_interest_chk check (interest is null or interest in ('digital','pvc','nfc'));
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid='public.studio_card_requests'::regclass and pg_get_constraintdef(oid) like '%status = ANY%';
  if c is not null then execute format('alter table public.studio_card_requests drop constraint %I', c); end if;
end $$;
alter table public.studio_card_requests add constraint studio_card_requests_status_check check (status in ('new','contacted','done','rejected'));

drop function if exists public.studio_card_request(text,text,text,text,text,text,text,text,jsonb,text);
create or replace function public.studio_card_request(p_name text, p_mobile text, p_email text default null, p_business text default null,
  p_city text default null, p_kind text default 'visiting', p_note text default null,
  p_source text default null, p_utm jsonb default null, p_hp text default null, p_interest text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10); nm text := left(trim(coalesce(p_name,'')),80);
        em text := nullif(lower(trim(coalesce(p_email,''))),'');
        ip text; iph text; src text; u jsonb; it text := case when p_interest in ('digital','pvc','nfc') then p_interest end;
begin
  -- honeypot: bots fill the hidden field; pretend success, store nothing
  if coalesce(trim(p_hp),'') <> '' then return jsonb_build_object('ok',true); end if;
  if nm = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if mob !~ '^[6-9][0-9]{9}$' or mob ~ '^(\d)\1{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then em := null; end if;
  begin
    ip := split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for',''),',',1);
  exception when others then ip := null; end;
  iph := case when coalesce(trim(ip),'') = '' then null else md5('lcreq:'||trim(ip)) end;
  if (select count(*) from studio_card_requests where mobile = mob and created_at > now() - interval '1 day') >= 3
     or (iph is not null and (select count(*) from studio_card_requests where ip_hash = iph and created_at > now() - interval '1 hour') >= 5)
     or (select count(*) from studio_card_requests where created_at > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('ok',false,'error','limit');
  end if;
  src := nullif(left(lower(regexp_replace(coalesce(p_source,''),'[^a-zA-Z0-9_.-]','','g')),30),'');
  if jsonb_typeof(p_utm) = 'object' then
    select jsonb_object_agg(k, left(v,80)) into u from (
      select key k, value #>> '{}' v from jsonb_each(p_utm)
      where key in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term','src','ref','page','post') and jsonb_typeof(value)='string' limit 9) t;
  end if;
  insert into studio_card_requests(name, mobile, email, business, city, kind, note, by_user, source, utm, ip_hash, interest)
  values (nm, mob, left(em,120), nullif(left(trim(coalesce(p_business,'')),100),''), nullif(left(trim(coalesce(p_city,'')),60),''),
          case when p_kind='invitation' then 'invitation' else 'visiting' end, nullif(left(trim(coalesce(p_note,'')),400),''), auth.uid(),
          coalesce(src,'card-banwaiye'), u, iph, it);
  return jsonb_build_object('ok',true);
end $function$;
revoke all on function public.studio_card_request(text,text,text,text,text,text,text,text,jsonb,text,text) from public;
grant execute on function public.studio_card_request(text,text,text,text,text,text,text,text,jsonb,text,text) to anon, authenticated;

create or replace function public.studio_admin_card_request_set(p_id uuid, p_status text)
returns boolean language plpgsql security definer set search_path to 'public' as $function$
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  update studio_card_requests set status = case when p_status in ('new','contacted','done','rejected') then p_status else status end,
         done_at = case when p_status in ('done','rejected') then now() else null end where id = p_id;
  return found;
end $function$;

create or replace function public.studio_admin_card_requests()
returns setof studio_card_requests language sql stable security definer set search_path to 'public' as $function$
  select * from studio_card_requests where studio_is_admin() order by (status in ('new','contacted')) desc, created_at desc limit 300 $function$;
