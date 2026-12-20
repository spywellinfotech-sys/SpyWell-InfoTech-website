-- "Become a reseller" requests (20 Dec 2026, John: "Become reseller ka option kaha milega?").
-- A logged-in user fills name, mobile, city, shop; admin approves on the admin panel -> user becomes reseller.
create table if not exists public.lc_reseller_requests (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, mobile text not null, city text not null, shop text, note text,
  status text not null default 'new' check (status in ('new','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz, decided_by uuid
);
create unique index if not exists lc_reseller_requests_open on public.lc_reseller_requests (user_id) where status = 'new';
alter table public.lc_reseller_requests enable row level security;
revoke all on public.lc_reseller_requests from anon, authenticated;

create or replace function public.lc_rs_apply(p_name text, p_mobile text, p_city text, p_shop text default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10); nm text := left(btrim(coalesce(p_name,'')),80);
        ct text := left(btrim(coalesce(p_city,'')),40); a record; rid bigint;
begin
  if me is null then return jsonb_build_object('ok',false,'error','login'); end if;
  if exists (select 1 from lc_resellers where user_id = me and active) then return jsonb_build_object('ok',false,'error','already'); end if;
  if length(nm) < 2 then return jsonb_build_object('ok',false,'error','name'); end if;
  if mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if length(ct) < 2 then return jsonb_build_object('ok',false,'error','city'); end if;
  if exists (select 1 from lc_reseller_requests where user_id = me and status = 'new') then
    update lc_reseller_requests set name = nm, mobile = mob, city = ct, shop = nullif(left(btrim(coalesce(p_shop,'')),80),''), note = nullif(left(btrim(coalesce(p_note,'')),300),'')
     where user_id = me and status = 'new';
    return jsonb_build_object('ok',true,'again',true);
  end if;
  if (select count(*) from lc_reseller_requests where user_id = me and created_at > now() - interval '1 day') >= 3 then return jsonb_build_object('ok',false,'error','limit'); end if;
  insert into lc_reseller_requests (user_id, name, mobile, city, shop, note)
  values (me, nm, mob, ct, nullif(left(btrim(coalesce(p_shop,'')),80),''), nullif(left(btrim(coalesce(p_note,'')),300),'')) returning id into rid;
  for a in select user_id from studio_roles where role = 'admin' loop
    begin perform lc_notify(a.user_id, 'reseller', '🤝 नया रीसेलर अनुरोध', nm || ' (' || ct || ') रीसेलर बनना चाहते हैं।', '/studio/admin/#resellers', null);
    exception when others then null; end;
  end loop;
  return jsonb_build_object('ok',true,'id',rid);
end $$;

create or replace function public.lc_rs_my_request() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select to_jsonb(x) from (select id, name, mobile, city, shop, status, created_at, decided_at from lc_reseller_requests
    where user_id = auth.uid() order by created_at desc limit 1) x $$;

create or replace function public.lc_rs_admin_requests() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'user_id', q.user_id, 'name', q.name, 'mobile', q.mobile, 'city', q.city,
      'shop', q.shop, 'note', q.note, 'status', q.status, 'at', q.created_at, 'email', u.email, 'uno', p.user_no) order by q.created_at desc)
    from lc_reseller_requests q left join auth.users u on u.id = q.user_id left join studio_profiles p on p.id = q.user_id
    where q.status = 'new' or q.created_at > now() - interval '30 days'), '[]'::jsonb);
end $$;

create or replace function public.lc_rs_admin_request_set(p_id bigint, p_ok boolean, p_code text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare q lc_reseller_requests; r jsonb;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  select * into q from lc_reseller_requests where id = p_id;
  if not found then return jsonb_build_object('ok',false,'error','notfound'); end if;
  if p_ok then
    r := lc_rs_admin_add(coalesce((select user_no::text from studio_profiles where id = q.user_id), (select email from auth.users where id = q.user_id)), p_code, q.name, q.city, null, null);
    if r is null or not coalesce((r->>'ok')::boolean,false) then return coalesce(r, jsonb_build_object('ok',false)); end if;
    update lc_resellers set mobile = q.mobile, note = coalesce(note, nullif(concat_ws(' · ', q.shop, q.note),'')) where user_id = q.user_id;
  end if;
  update lc_reseller_requests set status = case when p_ok then 'approved' else 'rejected' end, decided_at = now(), decided_by = auth.uid() where id = p_id;
  begin
    perform lc_notify(q.user_id, 'reseller', case when p_ok then '🎉 आप LiveCard रीसेलर बन गए' else 'रीसेलर अनुरोध' end,
      case when p_ok then 'अपना रीसेलर पैनल खोलें और ग्राहकों के कार्ड बनाना शुरू करें।' else 'अभी आपका रीसेलर अनुरोध मंज़ूर नहीं हुआ।' end, '/studio/reseller/', null);
  exception when others then null; end;
  return jsonb_build_object('ok',true) || coalesce(r, '{}'::jsonb);
end $$;

do $$ declare f text; begin
  foreach f in array array['lc_rs_apply(text,text,text,text,text)','lc_rs_my_request()','lc_rs_admin_requests()','lc_rs_admin_request_set(bigint,boolean,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
