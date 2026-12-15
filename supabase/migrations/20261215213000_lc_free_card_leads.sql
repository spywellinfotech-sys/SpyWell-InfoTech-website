-- livecard.in/free lead form (Instagram bio etc.): reuse studio_card_requests, add source/utm, honeypot, per-IP limit
alter table public.studio_card_requests add column if not exists source text;
alter table public.studio_card_requests add column if not exists utm jsonb;
alter table public.studio_card_requests add column if not exists ip_hash text;
create index if not exists studio_card_requests_ip_idx on public.studio_card_requests(ip_hash, created_at);

drop function if exists public.studio_card_request(text,text,text,text,text,text,text);
create or replace function public.studio_card_request(p_name text, p_mobile text, p_email text default null, p_business text default null,
  p_city text default null, p_kind text default 'visiting', p_note text default null,
  p_source text default null, p_utm jsonb default null, p_hp text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10); nm text := left(trim(coalesce(p_name,'')),80);
        em text := nullif(lower(trim(coalesce(p_email,''))),'');
        ip text; iph text; src text; u jsonb;
begin
  -- honeypot: bots fill the hidden field; pretend success, store nothing
  if coalesce(trim(p_hp),'') <> '' then return jsonb_build_object('ok',true); end if;
  if nm = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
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
      where key in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term','src','ref','page') and jsonb_typeof(value)='string' limit 8) t;
  end if;
  insert into studio_card_requests(name, mobile, email, business, city, kind, note, by_user, source, utm, ip_hash)
  values (nm, mob, left(em,120), nullif(left(trim(coalesce(p_business,'')),100),''), nullif(left(trim(coalesce(p_city,'')),60),''),
          case when p_kind='invitation' then 'invitation' else 'visiting' end, nullif(left(trim(coalesce(p_note,'')),400),''), auth.uid(),
          coalesce(src,'card-banwaiye'), u, iph);
  return jsonb_build_object('ok',true);
end $function$;
revoke all on function public.studio_card_request(text,text,text,text,text,text,text,text,jsonb,text) from public;
grant execute on function public.studio_card_request(text,text,text,text,text,text,text,text,jsonb,text) to anon, authenticated;

-- admin delete (for test entries / spam)
create or replace function public.studio_admin_card_request_del(p_id uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $function$
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  delete from studio_card_requests where id = p_id; return found;
end $function$;
revoke all on function public.studio_admin_card_request_del(uuid) from public, anon;
grant execute on function public.studio_admin_card_request_del(uuid) to authenticated;
