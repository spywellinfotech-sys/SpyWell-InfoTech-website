-- Refer & Earn admin view (28 Dec 2026): who used how much reward balance on which order, with totals.
create or replace function public.lc_pp_admin_redeems()
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object(
    'totals', (select jsonb_build_object(
        'used', coalesce(sum(amount_inr) filter (where status='used'),0), 'used_n', count(*) filter (where status='used'),
        'held', coalesce(sum(amount_inr) filter (where status='held'),0), 'held_n', count(*) filter (where status='held'),
        'returned', coalesce(sum(amount_inr) filter (where status='returned'),0), 'returned_n', count(*) filter (where status='returned'),
        'users', count(distinct user_id) filter (where status='used')) from lc_pp_redeem),
    'balance', (select jsonb_build_object('available', coalesce(sum((b->>'available')::int),0), 'pending', coalesce(sum((b->>'pending')::int),0))
                from (select lc_pp_bal(user_id) b from lc_pp_profiles) q),
    'list', (select coalesce(jsonb_agg(x order by (x->>'at') desc),'[]'::jsonb) from (
      select jsonb_build_object('id',r.id,'user',r.user_id,'uname',coalesce(nullif(sp.full_name,''),'—'),'mobile',lc_pp_phone(r.user_id),
        'amt',r.amount_inr,'st',r.status,'order',coalesce(o.code,r.order_code),'order_id',r.order_id,'total',o.total,'cash',greatest(coalesce(o.total,0)-coalesce(o.credit_inr,0),0),
        'pay',o.pay,'items',(select string_agg((i->>'name') || case when coalesce((i->>'q')::int,1) > 1 then ' × ' || (i->>'q') else '' end, ', ') from jsonb_array_elements(coalesce(o.items,'[]'::jsonb)) i),
        'at',r.created_at,'used_at',r.used_at,'returned_at',r.returned_at,'note',r.note) x
      from lc_pp_redeem r left join studio_store_orders o on o.id = r.order_id left join studio_profiles sp on sp.id = r.user_id
      order by r.created_at desc limit 500) z));
end $function$;
grant execute on function public.lc_pp_admin_redeems() to authenticated;
