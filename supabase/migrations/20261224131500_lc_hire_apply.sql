-- LiveCard job applications (24 Dec 2026). John: "Application Form bana do Website pe Ek", "URL DO MUJHE PEHLE www.livecard.in/apply".
-- Public form livecard.in/apply/ -> edge fn lc-apply (service role) -> lc_hire_apply() insert; resume in private bucket lc-hire-resumes.
-- Admin: lc_admin_hire_apps / _set / _del, count in lc_admin_hire_apps_new. RLS on, no direct access for anon/auth users.
create table if not exists public.lc_hire_apps (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  role text not null default 'sales_executive',
  name text not null, mobile text not null, email text, city text not null,
  experience text, current_work text, two_wheeler boolean, languages text[], why text,
  resume_path text, resume_name text, resume_type text, resume_size int,
  source text, utm jsonb, ip_hash text,
  status text not null default 'new' check (status in ('new','called','selected','rejected')),
  admin_note text, status_at timestamptz,
  mail_state text, mail_at timestamptz, mail_err text,
  is_test boolean not null default false
);
alter table public.lc_hire_apps enable row level security;
revoke all on public.lc_hire_apps from anon, authenticated;
create index if not exists lc_hire_apps_created on public.lc_hire_apps(created_at desc);
create index if not exists lc_hire_apps_mobile on public.lc_hire_apps(mobile, created_at);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('lc-hire-resumes','lc-hire-resumes', false, 5242880, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "lc hire resumes admin read" on storage.objects;
create policy "lc hire resumes admin read" on storage.objects for select to authenticated
  using (bucket_id = 'lc-hire-resumes' and public.studio_is_admin());
drop policy if exists "lc hire resumes admin delete" on storage.objects;
create policy "lc hire resumes admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'lc-hire-resumes' and public.studio_is_admin());

-- called only by edge fn lc-apply (service role); returns id or error
create or replace function public.lc_hire_apply(p jsonb, p_ip text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare mob text := right(regexp_replace(coalesce(p->>'mobile',''),'\D','','g'),10);
        nm text := left(trim(coalesce(p->>'name','')),80);
        em text := nullif(lower(trim(coalesce(p->>'email',''))),'');
        ci text := left(trim(coalesce(p->>'city','')),60);
        iph text := case when coalesce(trim(p_ip),'') = '' then null else md5('lcjob:'||trim(p_ip)) end;
        langs text[]; v_id bigint; u jsonb;
begin
  if nm = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if mob !~ '^[6-9][0-9]{9}$' or mob ~ '^(\d)\1{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if ci = '' then return jsonb_build_object('ok',false,'error','city'); end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then em := null; end if;
  if (select count(*) from lc_hire_apps where mobile = mob and created_at > now() - interval '1 day') >= 2
     or (iph is not null and (select count(*) from lc_hire_apps where ip_hash = iph and created_at > now() - interval '1 hour') >= 5)
     or (select count(*) from lc_hire_apps where created_at > now() - interval '1 hour') >= 80 then
    return jsonb_build_object('ok',false,'error','limit');
  end if;
  if jsonb_typeof(p->'languages') = 'array' then
    select array_agg(left(x,30)) into langs from (select jsonb_array_elements_text(p->'languages') x limit 8) t where trim(x) <> '';
  end if;
  if jsonb_typeof(p->'utm') = 'object' then
    select jsonb_object_agg(k, left(v,80)) into u from (
      select key k, value #>> '{}' v from jsonb_each(p->'utm')
      where key in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term','src','ref') and jsonb_typeof(value)='string' limit 7) t;
  end if;
  insert into lc_hire_apps(name, mobile, email, city, experience, current_work, two_wheeler, languages, why, source, utm, ip_hash, is_test)
  values (nm, mob, left(em,120), ci,
          nullif(left(trim(coalesce(p->>'experience','')),40),''), nullif(left(trim(coalesce(p->>'current_work','')),200),''),
          case p->>'two_wheeler' when 'yes' then true when 'no' then false end, langs,
          nullif(left(trim(coalesce(p->>'why','')),500),''),
          nullif(left(lower(regexp_replace(coalesce(p->>'source',''),'[^a-zA-Z0-9_.-]','','g')),30),''), u, iph,
          coalesce((p->>'is_test')::boolean, false))
  returning id into v_id;
  return jsonb_build_object('ok',true,'id',v_id);
end $$;
revoke all on function public.lc_hire_apply(jsonb, text) from public, anon, authenticated;

create or replace function public.lc_admin_hire_apps()
returns setof public.lc_hire_apps language plpgsql stable security definer set search_path = public as $$
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  return query select * from lc_hire_apps order by created_at desc limit 500;
end $$;

create or replace function public.lc_admin_hire_apps_new()
returns int language sql stable security definer set search_path = public as $$
  select case when studio_is_admin() then (select count(*)::int from lc_hire_apps where status = 'new' and not is_test) else 0 end
$$;

create or replace function public.lc_admin_hire_set(p_id bigint, p_status text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  update lc_hire_apps set
    status = case when p_status in ('new','called','selected','rejected') then p_status else status end,
    status_at = case when p_status in ('new','called','selected','rejected') and p_status <> status then now() else status_at end,
    admin_note = case when p_note is null then admin_note else nullif(left(trim(p_note),500),'') end
  where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

create or replace function public.lc_admin_hire_del(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rp text;
begin
  if not studio_is_admin() then raise exception 'admin only'; end if;
  delete from lc_hire_apps where id = p_id returning resume_path into rp;
  return jsonb_build_object('ok', found, 'resume', rp);
end $$;

grant execute on function public.lc_admin_hire_apps(), public.lc_admin_hire_apps_new(), public.lc_admin_hire_set(bigint,text,text), public.lc_admin_hire_del(bigint) to authenticated;
revoke all on function public.lc_admin_hire_apps(), public.lc_admin_hire_apps_new(), public.lc_admin_hire_set(bigint,text,text), public.lc_admin_hire_del(bigint) from anon;
