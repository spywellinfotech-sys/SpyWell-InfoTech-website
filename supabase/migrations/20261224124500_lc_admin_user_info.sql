-- 24 Dec 2026 (John: "kisi user ka Data dekhne me Rasta bahut lamba hai ... Isko sahi karo")
-- One admin-only, read-only call that gives everything the new user page in /studio/admin/ shows
-- beyond the card list: profile basics (so the page opens by id from anywhere), orders the user placed,
-- orders received in their own mini store, leads with the same mobile/email, reseller link, app devices.
create or replace function public.lc_admin_user_info(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p record; em text; ph text; r jsonb;
begin
  if not public.studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select sp.*, u.email::text as em, u.last_sign_in_at as last_in into p
    from studio_profiles sp join auth.users u on u.id=sp.id where sp.id=p_user;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  em := lower(coalesce(p.em,'')); ph := right(regexp_replace(coalesce(p.phone,''),'\D','','g'),10);
  r := jsonb_build_object('ok',true,
    'user', jsonb_build_object('id',p.id,'full_name',p.full_name,'phone',p.phone,'email',p.em,'user_no',p.user_no,'created_at',p.created_at,'last_in',p.last_in,
       'designs',(select count(*) from studio_designs d where d.user_id=p.id),
       'published',(select count(*) from studio_designs d where d.user_id=p.id and d.status='published')),
    'orders', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
       select jsonb_build_object('id',o.id,'at',o.created_at,'total',o.total,'pay',o.pay,'status',o.status,'paid_at',o.paid_at,
         'ship',o.ship_status,'courier',o.courier,'track',o.tracking_no,'test',coalesce(o.is_test,false),'name',o.cust_name,'mobile',o.cust_mobile,
         'items',(select string_agg(coalesce(i->>'name',i->>'title','?')||' × '||coalesce(i->>'q',i->>'qty','1'),', ') from jsonb_array_elements(case when jsonb_typeof(o.items)='array' then o.items else '[]'::jsonb end) i),
         'store',(select d.slug from studio_designs d where d.id=o.design_id),'design',o.design_id,
         'print',(select j.status from lc_print_jobs j where j.order_id=o.id limit 1)) x
       from studio_store_orders o
       where o.buyer_id=p.id or (length(ph)=10 and right(regexp_replace(coalesce(o.cust_mobile,''),'\D','','g'),10)=ph)
          or (em<>'' and lower(coalesce(o.cust_email,''))=em)
       order by o.created_at desc limit 30) s),'[]'::jsonb),
    'own_store', jsonb_build_object('n',(select count(*) from studio_store_orders o where o.user_id=p.id),
       'new',(select count(*) from studio_store_orders o where o.user_id=p.id and o.status='new'),
       'design',(select st.design_id from studio_store st join studio_designs d on d.id=st.design_id where d.user_id=p.id order by st.updated_at desc nulls last limit 1)),
    'leads', coalesce((select jsonb_agg(jsonb_build_object('at',c.created_at,'name',c.name,'interest',c.interest,'status',c.status,'source',c.source,'city',c.city,'business',c.business) order by c.created_at desc)
       from studio_card_requests c where (length(ph)=10 and right(regexp_replace(coalesce(c.mobile,''),'\D','','g'),10)=ph) or (em<>'' and lower(coalesce(c.email,''))=em)),'[]'::jsonb),
    'reseller', (select jsonb_build_object('code',x.code,'active',x.active,'name',x.name) from lc_resellers x where x.user_id=p.id),
    'via_reseller', (select jsonb_build_object('code',x.code,'name',x.name,'at',c.at) from lc_reseller_customers c join lc_resellers x on x.user_id=c.reseller_id where c.customer_id=p.id limit 1),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('ver',a.ver,'first',a.first_seen,'last',a.last_seen,'opens',a.opens) order by a.last_seen desc) from lc_app_devices a where a.user_id=p.id),'[]'::jsonb));
  return r;
end $$;
revoke all on function public.lc_admin_user_info(uuid) from public, anon;
grant execute on function public.lc_admin_user_info(uuid) to authenticated;
