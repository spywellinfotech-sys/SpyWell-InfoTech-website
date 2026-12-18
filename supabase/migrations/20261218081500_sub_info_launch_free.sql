-- Expose the launch-free switch (studio_settings.launch_free_until) in studio_sub_info,
-- so the app can unlock package features (Address cards, saved locations, enquiries) for everyone while it lasts.
-- Additive only: no change to prices, payments or plan state.
CREATE OR REPLACE FUNCTION public.studio_sub_info(p_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare d record; s record; req text; st text; nxt text; q jsonb;
begin
  select user_id into d from studio_designs where id=p_id;
  if not found or (d.user_id <> auth.uid() and not studio_is_admin()) then return null; end if;
  req := studio_sub_required(p_id); st := studio_sub_state(p_id);
  select * into s from studio_subs where design_id=p_id;
  nxt := case when s.plan is null or st in ('expired','unpaid') then req
              when st='upgrade' then req else s.plan end;
  q := case when req is null then null else studio_sub_quote(p_id, coalesce(nxt,req)) end;
  return jsonb_build_object('enabled',studio_sub_enabled(),'launch_free',studio_launch_free(),'is_admin',studio_owner_is_admin(p_id),'required',req,'plan',s.plan,'paid_until',s.paid_until,'state',st,'grace_days',studio_sub_grace(),
    'prices',jsonb_build_object('card',studio_sub_price('card'),'site',studio_sub_price('site'),'domain',studio_sub_price('domain')),
    'next_plan',nxt,'next_amount',q->'amount','next_kind',q->>'kind',
    'domain_amount',case when req is null then null else studio_sub_quote(p_id,'domain')->'amount' end,
    'domain_kind',case when req is null then null else studio_sub_quote(p_id,'domain')->>'kind' end);
end $function$;
