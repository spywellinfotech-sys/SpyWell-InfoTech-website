-- Reseller invites (20 Dec 2026, John: "Reseller invite Karne ka form and button").
-- Admin fills name + mobile (+ city, code, commission) -> personal link livecard.in/studio/reseller/?inv=TOKEN, sent by WhatsApp.
-- The invited person logs in, taps once and becomes a reseller (already approved). Link works once, for 30 days.
create table if not exists public.lc_reseller_invites (
  id bigserial primary key,
  token text not null unique,
  name text not null, mobile text not null, city text, code text,
  comm_pvc int check (comm_pvc between 0 and 5000), comm_nfc int check (comm_nfc between 0 and 5000),
  created_at timestamptz not null default now(), created_by uuid,
  expires_at timestamptz not null default now() + interval '30 days',
  used_by uuid, used_at timestamptz, cancelled boolean not null default false
);
alter table public.lc_reseller_invites enable row level security;
revoke all on public.lc_reseller_invites from anon, authenticated;

create or replace function public.lc_rs_admin_invite_create(p_name text, p_mobile text, p_city text default null, p_code text default null,
  p_pvc int default null, p_nfc int default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare nm text := left(btrim(coalesce(p_name,'')),80); mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10);
        c text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g')); t text; iid bigint;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if length(nm) < 2 then return jsonb_build_object('ok',false,'error','name'); end if;
  if mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if c <> '' and c !~ '^[A-Z0-9]{3,12}$' then return jsonb_build_object('ok',false,'error','code'); end if;
  if c <> '' and (exists (select 1 from lc_resellers where code = c) or exists (select 1 from lc_reseller_invites where code = c and used_at is null and not cancelled and expires_at > now())) then
    return jsonb_build_object('ok',false,'error','code_taken'); end if;
  if (p_pvc is not null and (p_pvc < 0 or p_pvc > 5000)) or (p_nfc is not null and (p_nfc < 0 or p_nfc > 5000)) then return jsonb_build_object('ok',false,'error','amount'); end if;
  t := lower(substr(replace(gen_random_uuid()::text,'-',''),1,16));
  insert into lc_reseller_invites (token, name, mobile, city, code, comm_pvc, comm_nfc, created_by)
  values (t, nm, mob, nullif(left(btrim(coalesce(p_city,'')),40),''), nullif(c,''), p_pvc, p_nfc, auth.uid()) returning id into iid;
  return jsonb_build_object('ok',true,'id',iid,'token',t,'url','https://livecard.in/studio/reseller/?inv='||t);
end $$;

create or replace function public.lc_rs_admin_invites() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'token', i.token, 'name', i.name, 'mobile', i.mobile, 'city', i.city, 'code', i.code,
      'comm_pvc', i.comm_pvc, 'comm_nfc', i.comm_nfc, 'at', i.created_at, 'expires', i.expires_at, 'used_at', i.used_at, 'cancelled', i.cancelled,
      'used_name', (select coalesce(nullif(p.full_name,''), u.email) from auth.users u left join studio_profiles p on p.id = u.id where u.id = i.used_by),
      'state', case when i.used_at is not null then 'used' when i.cancelled then 'cancelled' when i.expires_at < now() then 'expired' else 'open' end) order by i.created_at desc)
    from lc_reseller_invites i where i.created_at > now() - interval '60 days'), '[]'::jsonb);
end $$;

create or replace function public.lc_rs_admin_invite_cancel(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  update lc_reseller_invites set cancelled = true where id = p_id and used_at is null;
  return jsonb_build_object('ok', found);
end $$;

-- invited person: what the link says (only the name they were invited with)
create or replace function public.lc_rs_invite_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare i lc_reseller_invites;
begin
  select * into i from lc_reseller_invites where token = lower(btrim(coalesce(p_token,'')));
  if not found then return jsonb_build_object('state','bad'); end if;
  if i.used_at is not null then return jsonb_build_object('state', case when i.used_by = auth.uid() then 'mine' else 'used' end); end if;
  if i.cancelled or i.expires_at < now() then return jsonb_build_object('state','expired'); end if;
  return jsonb_build_object('state','open','name',i.name,'city',i.city);
end $$;

create or replace function public.lc_rs_invite_accept(p_token text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); i lc_reseller_invites; c text; p record; n int := 0;
begin
  if me is null then return jsonb_build_object('ok',false,'error','login'); end if;
  select * into i from lc_reseller_invites where token = lower(btrim(coalesce(p_token,''))) for update;
  if not found then return jsonb_build_object('ok',false,'error','bad'); end if;
  if i.used_at is not null then return jsonb_build_object('ok', i.used_by = me, 'error', case when i.used_by = me then null else 'used' end); end if;
  if i.cancelled or i.expires_at < now() then return jsonb_build_object('ok',false,'error','expired'); end if;
  if exists (select 1 from lc_resellers where user_id = me) then
    update lc_resellers set active = true,
      comm_pvc = coalesce(i.comm_pvc, comm_pvc), comm_nfc = coalesce(i.comm_nfc, comm_nfc),
      mobile = coalesce(mobile, i.mobile), city = coalesce(city, i.city) where user_id = me;
  else
    select full_name, user_no into p from studio_profiles where id = me;
    c := coalesce(i.code, 'LC' || coalesce(p.user_no::text, upper(substr(md5(me::text),1,5))));
    while exists (select 1 from lc_resellers where code = c) loop n := n + 1; c := left(coalesce(i.code, 'LC' || coalesce(p.user_no::text,'')), 10) || n::text; end loop;
    insert into lc_resellers (user_id, code, name, mobile, city, comm_pvc, comm_nfc, created_by, note)
    values (me, c, i.name, i.mobile, i.city, i.comm_pvc, i.comm_nfc, i.created_by, 'इनवाइट से जुड़े');
    delete from lc_reseller_customers where customer_id = me;
  end if;
  update lc_reseller_invites set used_by = me, used_at = now() where id = i.id;
  update lc_reseller_requests set status = 'approved', decided_at = now() where user_id = me and status = 'new';
  return jsonb_build_object('ok',true,'code',(select code from lc_resellers where user_id = me));
end $$;

do $$ declare f text; begin
  foreach f in array array['lc_rs_admin_invite_create(text,text,text,text,int,int)','lc_rs_admin_invites()','lc_rs_admin_invite_cancel(bigint)','lc_rs_invite_accept(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke all on function public.lc_rs_invite_info(text) from public;
  grant execute on function public.lc_rs_invite_info(text) to anon, authenticated;
end $$;
