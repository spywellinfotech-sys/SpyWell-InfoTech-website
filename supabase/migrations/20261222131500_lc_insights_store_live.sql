-- Insights (John 22 Dec 2026, screenshot): "कमाई ₹0, 0 ऑर्डर" although store order #6 (NFC) is paid -> count paid PVC/NFC store orders
-- of LiveCard's own store (₹0 test orders left out). Top cards: same name twice = two different cards, so the slug comes along.
-- "Pehle online user ki jo details dikhti thi vo nahi dikhti": the admin's own visit was counted as "online" but hidden from the list -> admins left out of the counts too.
create or replace function public.lc_admin_live(p_min integer default 5) returns jsonb
language plpgsql security definer set search_path to 'public', 'auth' as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object(
    'now',(select count(*) from lc_live l where last_at>=now()-make_interval(mins=>p_min) and not exists(select 1 from studio_roles r where r.user_id=l.uid and r.role='admin')),
    'users',(select count(distinct uid) from lc_live l where uid is not null and last_at>=now()-make_interval(mins=>p_min) and not exists(select 1 from studio_roles r where r.user_id=l.uid and r.role='admin')),
    'h1',(select count(*) from lc_live l where last_at>=now()-interval '1 hour' and not exists(select 1 from studio_roles r where r.user_id=l.uid and r.role='admin')),
    'admins',(select count(*) from lc_live l where last_at>=now()-make_interval(mins=>p_min) and exists(select 1 from studio_roles r where r.user_id=l.uid and r.role='admin')),
    'last_visit',(select max(last_at) from lc_live l where not exists(select 1 from studio_roles r where r.user_id=l.uid and r.role='admin')),
    'list',coalesce((select jsonb_agg(x order by x->>'last' desc) from (
      select jsonb_build_object('vid',right(l.vid,5),'key',l.vid,'uid',l.uid,'name',p.full_name,'email',u.email,'path',l.path,'dev',l.dev,'app',l.app,
        'first',l.first_at,'last',l.last_at,'city',l.city,'region',l.region,'country',l.country,'trail',l.trail,
        'cards',(select jsonb_object_agg(d.slug, d.title) from studio_designs d where d.slug in (
            select coalesce(substring(e->>'p' from '[?&]s=([^&#]+)'), substring(e->>'p' from '^/(?:v|w|inv)/([^/?#]+)'))
            from jsonb_array_elements(coalesce(l.trail,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('p',l.path))) e)),
        'unread',(select count(*) from lc_vchat c where c.vid=l.vid and not c.from_admin and c.id > coalesce((select max(id) from lc_vchat c2 where c2.vid=l.vid and c2.from_admin),0))) x
      from lc_live l left join studio_profiles p on p.id=l.uid left join auth.users u on u.id=l.uid
      where l.last_at>=now()-interval '1 hour' and not exists(select 1 from studio_roles r where r.user_id=l.uid and r.role='admin')
      order by l.last_at desc limit 100) q),'[]'::jsonb));
end $$;

-- insights: store orders in the money block, card id (slug) in the top list
do $do$
declare d text := pg_get_functiondef('public.lc_admin_insights'::regproc);
begin
  if position('''store''' in d) = 0 then
    d := replace(d, $a$'ai', (select coalesce(sum(amount_paise),0)/100 from studio_ai_orders where status='paid' and paid_at > since),$a$,
      $b$'ai', (select coalesce(sum(amount_paise),0)/100 from studio_ai_orders where status='paid' and paid_at > since),
      'store', (select coalesce(sum(o.total),0) from studio_store_orders o where o.paid_at > since and coalesce(o.total,0) > 0 and lower(coalesce(o.status,'')) not in ('cancel','cancelled','canceled','refunded','failed') and studio_owner_is_admin(o.design_id)),
      'store_n', (select count(*) from studio_store_orders o where o.paid_at > since and coalesce(o.total,0) > 0 and lower(coalesce(o.status,'')) not in ('cancel','cancelled','canceled','refunded','failed') and studio_owner_is_admin(o.design_id)),$b$);
    d := replace(d, $a$+ (select count(*) from studio_carqr_orders where status='paid' and paid_at > since)$a$,
      $b$+ (select count(*) from studio_carqr_orders where status='paid' and paid_at > since) + (select count(*) from studio_store_orders o where o.paid_at > since and coalesce(o.total,0) > 0 and lower(coalesce(o.status,'')) not in ('cancel','cancelled','canceled','refunded','failed') and studio_owner_is_admin(o.design_id))$b$);
  end if;
  if position('''store''' in d) = 0 then raise exception 'insights patch did not apply'; end if;
  execute d;
end $do$;
