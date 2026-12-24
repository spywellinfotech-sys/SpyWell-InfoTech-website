-- 24 Dec 2026 (John: "Reseller Invitation card or anya card bhi bana sake", "Har tarah ke card")
-- Reseller panel can make every card type: visiting (as before), invitation (any occasion + template),
-- and the photo cards (greeting / offer, home or office address card). Car call QR is the customer's own paid item:
-- the reseller sends the customer a link with the reseller code.

-- 1) lc_rs_card_for: + p_type ('visiting' | 'invitation') and p_tpl (template id). Old 3-argument calls still work.
drop function if exists public.lc_rs_card_for(text, text, text);
create or replace function public.lc_rs_card_for(p_email text, p_mobile text, p_name text, p_type text default 'visiting', p_tpl text default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); em text := nullif(lower(trim(coalesce(p_email,''))),''); mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10);
        nm text := left(trim(coalesce(p_name,'')),80); typ text := case when p_type = 'invitation' then 'invitation' else 'visiting' end;
        tpl text; occ text; did uuid; cj jsonb; ttl text;
begin
  if me is null or not lc_rs_is(me) then return jsonb_build_object('ok',false,'error','notrs'); end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok',false,'error','email'); end if;
  if mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if nm = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if (select count(*) from studio_handover where created_by = me and created_at > now() - interval '1 day') >= 40 then return jsonb_build_object('ok',false,'error','limit'); end if;
  if p_tpl is not null then
    select id, config->>'occasion' into tpl, occ from studio_templates where id = p_tpl and product_type = typ and active;
  end if;
  if tpl is null then
    select id, config->>'occasion' into tpl, occ from studio_templates where product_type = typ and active order by sort nulls last, id limit 1;
  end if;
  if tpl is null then return jsonb_build_object('ok',false,'error','template'); end if;
  occ := coalesce(nullif(occ,''), 'wedding');
  -- same customer twice: visiting = one open card per mobile; invitation = one open card per mobile and design
  if typ = 'visiting' and exists (select 1 from studio_handover h join studio_designs d on d.id = h.design_id
       where h.created_by = me and h.mobile = mob and h.claimed_by is null and d.product_type = 'visiting') then
    return jsonb_build_object('ok',false,'error','dup'); end if;
  if typ = 'invitation' and exists (select 1 from studio_handover h join studio_designs d on d.id = h.design_id
       where h.created_by = me and h.mobile = mob and h.claimed_by is null and d.product_type = 'invitation' and d.template_id = tpl and d.status <> 'published') then
    return jsonb_build_object('ok',false,'error','dup'); end if;
  if typ = 'visiting' then
    cj := jsonb_build_object('fields',jsonb_build_object('name',nm,'mobile',mob,'whatsapp',mob),'images','{}'::jsonb);
    ttl := nm;
  else
    cj := jsonb_build_object('fields',jsonb_build_object('c1_name',nm,'c1_phone',mob),'images','{}'::jsonb,'style',jsonb_build_object('occasion',occ));
    ttl := nm;
  end if;
  insert into studio_designs(user_id, template_id, product_type, title, status, content_json)
    values (me, tpl, typ, ttl, 'draft', cj) returning id into did;
  insert into studio_handover(design_id, email, mobile, name, created_by) values (did, em, mob, nm, me);
  return jsonb_build_object('ok',true,'id',did,'type',typ,'tpl',tpl,'occ',occ,'has_email',em is not null);
end $function$;
revoke all on function public.lc_rs_card_for(text,text,text,text,text) from public, anon;
grant execute on function public.lc_rs_card_for(text,text,text,text,text) to authenticated;

-- 2) photo cards a reseller made for a customer (greeting / offer, address card) and car QR links sent
create table if not exists public.lc_rs_tool_uses (
  id bigserial primary key,
  reseller_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('greeting','address','office','carqr')),
  name text, mobile text,
  at timestamptz not null default now());
create index if not exists lc_rs_tool_uses_rs on public.lc_rs_tool_uses(reseller_id, at desc);
alter table public.lc_rs_tool_uses enable row level security;

create or replace function public.lc_rs_tool_log(p_kind text, p_name text, p_mobile text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10); nm text := left(trim(coalesce(p_name,'')),80); nid bigint;
begin
  if me is null or not lc_rs_is(me) then return jsonb_build_object('ok',false,'error','notrs'); end if;
  if p_kind not in ('greeting','address','office','carqr') then return jsonb_build_object('ok',false,'error','kind'); end if;
  if mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if nm = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if (select count(*) from lc_rs_tool_uses where reseller_id = me and at > now() - interval '1 day') >= 100 then return jsonb_build_object('ok',false,'error','limit'); end if;
  -- the same photo card for the same customer within 30 minutes counts once
  select id into nid from lc_rs_tool_uses where reseller_id = me and kind = p_kind and mobile = mob and at > now() - interval '30 minutes' limit 1;
  if nid is null then insert into lc_rs_tool_uses(reseller_id, kind, name, mobile) values (me, p_kind, nm, mob) returning id into nid; end if;
  return jsonb_build_object('ok',true,'id',nid);
end $function$;
revoke all on function public.lc_rs_tool_log(text,text,text) from public, anon;
grant execute on function public.lc_rs_tool_log(text,text,text) to authenticated;

-- 3) panel list: + tools
create or replace function public.lc_rs_list(p_rid uuid)
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select jsonb_build_object(
   'customers', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('id', c.customer_id, 'name', coalesce(nullif(p.full_name,''), u.raw_user_meta_data->>'full_name', split_part(u.email,'@',1)),
        'mobile', p.phone, 'via', c.via, 'at', c.at,
        'slug', (select d.slug from studio_designs d where d.user_id = c.customer_id and d.product_type='visiting' and d.status='published' order by d.updated_at desc limit 1),
        'orders', (select count(*) from lc_reseller_sales s where s.buyer_id = c.customer_id and s.reseller_id = p_rid and s.state <> 'cancelled')) x
      from lc_reseller_customers c left join studio_profiles p on p.id = c.customer_id left join auth.users u on u.id = c.customer_id
      where c.reseller_id = p_rid order by c.at desc limit 300) q), '[]'::jsonb),
   'cards', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('design_id', h.design_id, 'name', h.name, 'mobile', h.mobile, 'email', h.email, 'at', h.created_at,
        'claimed_at', h.claimed_at, 'slug', d.slug, 'status', d.status, 'type', d.product_type, 'title', d.title,
        'occ', case when d.product_type = 'invitation' then coalesce((select t.config->>'occasion' from studio_templates t where t.id = d.template_id), 'wedding') end) x
      from studio_handover h join studio_designs d on d.id = h.design_id where h.created_by = p_rid order by h.created_at desc limit 300) q), '[]'::jsonb),
   'tools', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'name', name, 'mobile', mobile, 'at', at) order by at desc)
      from (select * from lc_rs_tool_uses where reseller_id = p_rid order by at desc limit 200) t), '[]'::jsonb),
   'sales', coalesce((select jsonb_agg(x order by (x->>'order')::bigint desc) from (
      select jsonb_build_object('id', s.id, 'order', s.order_id, 'at', o.created_at, 'pvc', s.pvc, 'nfc', s.nfc, 'sale', s.sale_inr,
        'commission', s.commission_inr, 'state', s.state, 'adjusted', s.adjusted, 'self', s.buyer_id = p_rid,
        'cust', coalesce(nullif(o.cust_name,''), 'ग्राहक'), 'city', o.cust_city, 'ship', coalesce(o.ship_status,'new')) x
      from lc_reseller_sales s join studio_store_orders o on o.id = s.order_id where s.reseller_id = p_rid order by s.order_id desc limit 300) q), '[]'::jsonb),
   'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc)
      from lc_reseller_payouts where reseller_id = p_rid), '[]'::jsonb)) $function$;
revoke all on function public.lc_rs_list(uuid) from public, anon, authenticated;

-- 4) stats: + photo cards made
create or replace function public.lc_rs_stats(p_rid uuid)
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select jsonb_build_object(
    'customers', (select count(*) from lc_reseller_customers where reseller_id = p_rid),
    'cards_made', (select count(*) from studio_handover where created_by = p_rid),
    'inv_made', (select count(*) from studio_handover h join studio_designs d on d.id = h.design_id where h.created_by = p_rid and d.product_type = 'invitation'),
    'tools_made', (select count(*) from lc_rs_tool_uses where reseller_id = p_rid),
    'cards_waiting', (select count(*) from studio_handover where created_by = p_rid and claimed_by is null),
    'orders', (select count(*) from lc_reseller_sales where reseller_id = p_rid and state <> 'cancelled'),
    'pvc', (select coalesce(sum(pvc),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned'),
    'nfc', (select coalesce(sum(nfc),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned'),
    'sales_inr', (select coalesce(sum(sale_inr),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned'),
    'earned', (select coalesce(sum(commission_inr),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned'),
    'pending', (select coalesce(sum(commission_inr),0) from lc_reseller_sales where reseller_id = p_rid and state = 'pending'),
    'paid', (select coalesce(sum(amount_inr),0) from lc_reseller_payouts where reseller_id = p_rid),
    'balance', (select coalesce(sum(commission_inr),0) from lc_reseller_sales where reseller_id = p_rid and state = 'earned')
               - (select coalesce(sum(amount_inr),0) from lc_reseller_payouts where reseller_id = p_rid)) $function$;
revoke all on function public.lc_rs_stats(uuid) from public, anon, authenticated;
