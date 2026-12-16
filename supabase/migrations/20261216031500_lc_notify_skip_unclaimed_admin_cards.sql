-- Cards the admin made for a customer stay owned by the admin until the customer claims them.
-- Don't push "card opened"/reminder notifications for those to the admin's phone; after the claim they go to the customer.
create or replace function public.lc_notify(p_user uuid, p_kind text, p_title text, p_body text, p_url text, p_ref uuid default null::uuid)
 returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if p_user is null or not exists(select 1 from lc_push_devices where user_id=p_user) then return; end if;
  if p_ref is not null and p_kind in ('view','lead','remind')
     and exists(select 1 from studio_handover h where h.design_id=p_ref and h.claimed_at is null) then return; end if;
  insert into lc_notifs(user_id,kind,title,body,url,ref) values (p_user,p_kind,left(p_title,120),left(coalesce(p_body,''),240),p_url,p_ref);
  update studio_settings set v='1' where k='push_due';
end $function$;
