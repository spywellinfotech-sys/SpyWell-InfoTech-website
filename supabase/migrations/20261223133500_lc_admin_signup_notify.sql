-- 23 Dec 2026 (John: "Naya user banne pe notifications"): notify the Admin app at sign-up itself (auth.users),
-- not only when the profile is filled (8 of 56 sign-ups in 30 days never filled a profile and were missed).
create or replace function public.lc_tg_admin_signup() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare nm text; how text;
begin
  nm := nullif(btrim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), '');
  how := case coalesce(new.raw_app_meta_data->>'provider','') when 'google' then 'Google से' when 'email' then 'ईमेल से' when 'phone' then 'मोबाइल से' else '' end;
  perform lc_notify_admin('user', '👤 नया यूज़र जुड़ा', concat_ws(' · ', nm, nullif(new.email,''), nullif(new.phone,''), nullif(how,'')), '/studio/admin/?newu=30', null);
  return null;
exception when others then return null; end $function$;
drop trigger if exists lc_admin_signup on auth.users;
create trigger lc_admin_signup after insert on auth.users for each row execute function public.lc_tg_admin_signup();

-- profile trigger: only for profiles without a recent sign-up notice
create or replace function public.lc_tg_admin_newuser() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if lc_is_admin_uid(new.id) then return null; end if;
  if exists(select 1 from auth.users u where u.id = new.id and u.created_at > now() - interval '1 day') then return null; end if;
  perform lc_notify_admin('user', '👤 नया यूज़र जुड़ा', coalesce(nullif(btrim(new.full_name),''),'नाम अभी नहीं')
    ||coalesce(' · '||nullif(btrim(new.phone),''),'')||coalesce(' · LC'||new.user_no,''), '/studio/admin/?newu=30', null);
  return null;
exception when others then return null; end $function$;
