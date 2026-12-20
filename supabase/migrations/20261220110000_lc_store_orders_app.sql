-- Mini store orders in the owner's LiveCard app (20 Dec 2026):
-- push on every new order, light "new orders" count for the app home, per-store and per-IP order caps.
alter table public.studio_store_orders add column if not exists ip_h text;
create index if not exists studio_store_orders_new on public.studio_store_orders (user_id) where status='new';
create index if not exists studio_store_orders_d on public.studio_store_orders (design_id, created_at desc);
create index if not exists studio_store_orders_ip on public.studio_store_orders (ip_h, created_at desc) where ip_h is not null;

create or replace function public.lc_tg_store_order() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare its text;
begin
  select string_agg((x->>'name')||' × '||(x->>'q'), ', ') into its from (select jsonb_array_elements(coalesce(new.items,'[]'::jsonb)) x limit 3) t;
  perform lc_notify(new.user_id,'order','🛒 नया ऑर्डर #'||new.id||' · ₹'||coalesce(new.total,0)||' · '||coalesce(nullif(btrim(new.cust_name),''),'ग्राहक'),
    coalesce(its,''), '/studio/store/?t=ord&d='||new.design_id, new.design_id);
  return null;
exception when others then return null; end $$;
drop trigger if exists lc_push_store_order on public.studio_store_orders;
create trigger lc_push_store_order after insert on public.studio_store_orders for each row execute function public.lc_tg_store_order();

create or replace function public.lc_store_orders_me() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select case when auth.uid() is null then null else jsonb_build_object(
    'store', exists(select 1 from studio_store st join studio_designs d on d.id=st.design_id where d.user_id=auth.uid()),
    'n', (select count(*) from studio_store_orders where user_id=auth.uid() and status='new'),
    'd', (select design_id from studio_store_orders where user_id=auth.uid() and status='new' order by created_at desc limit 1),
    'last', (select jsonb_build_object('id',id,'name',cust_name,'total',total,'at',created_at) from studio_store_orders where user_id=auth.uid() and status='new' order by created_at desc limit 1)
  ) end $$;
grant execute on function public.lc_store_orders_me() to authenticated;

create or replace function public.studio_store_order(p_slug text, p_items jsonb, p_name text, p_mobile text, p_addr text, p_note text, p_pay text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare d record; tot int:=0; it jsonb; pr record; q int; lines jsonb:='[]'::jsonb; mob text; oid bigint; ip text; iph text;
begin
  select dd.id, dd.user_id into d from studio_designs dd join studio_store st on st.design_id=dd.id and st.enabled where dd.slug=p_slug and dd.status='published' and not exists(select 1 from studio_blocks bk where bk.design_id=dd.id and bk.store_off);
  if d.id is null then return jsonb_build_object('error','closed'); end if;
  mob := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10);
  if mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('error','mobile'); end if;
  if char_length(btrim(coalesce(p_name,''))) < 2 then return jsonb_build_object('error','name'); end if;
  if (select count(*) from studio_store_orders where cust_mobile=mob and created_at>now()-interval '1 hour') >= 5 then return jsonb_build_object('error','slow'); end if;
  begin
    ip := btrim(split_part(coalesce(current_setting('request.headers',true)::json->>'cf-connecting-ip', current_setting('request.headers',true)::json->>'x-forwarded-for',''),',',1));
  exception when others then ip := ''; end;
  if ip <> '' then iph := left(md5('lcso:'||ip),16);
    if (select count(*) from studio_store_orders where ip_h=iph and created_at>now()-interval '1 hour') >= 10 then return jsonb_build_object('error','slow'); end if;
  end if;
  if (select count(*) from studio_store_orders where design_id=d.id and created_at>now()-interval '1 hour') >= 60 then return jsonb_build_object('error','slow'); end if;
  if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>50 then return jsonb_build_object('error','items'); end if;
  for it in select * from jsonb_array_elements(p_items) loop
    q := least(greatest(coalesce((it->>'q')::int,0),0),999);
    if q < 1 then continue; end if;
    select id,name,price into pr from studio_store_products where id::text=it->>'id' and design_id=d.id and in_stock;
    if pr.id is null then continue; end if;
    tot := tot + pr.price*q;
    lines := lines || jsonb_build_object('id',pr.id,'name',pr.name,'price',pr.price,'q',q);
  end loop;
  if jsonb_array_length(lines)=0 then return jsonb_build_object('error','items'); end if;
  insert into studio_store_orders(design_id,user_id,buyer_id,items,total,cust_name,cust_mobile,cust_addr,cust_note,pay,ip_h)
    values (d.id,d.user_id,auth.uid(),lines,tot,left(btrim(p_name),60),mob,left(coalesce(p_addr,''),300),left(coalesce(p_note,''),300),case when p_pay='upi' then 'upi' when p_pay='rzp' and lc_rzp_store_ok(d.id) then 'rzp' else 'cod' end,iph)
    returning id into oid;
  return jsonb_build_object('ok',true,'order',oid,'total',tot,'items',lines);
end $function$;

-- (applied separately as lc_my_handover_ids)
create or replace function public.lc_my_handover_ids() returns uuid[] language sql stable security definer set search_path to 'public' as $$
  select coalesce(array_agg(h.design_id),'{}') from studio_handover h join studio_designs d on d.id=h.design_id
  where d.user_id=auth.uid() and h.claimed_at is null
$$;
revoke execute on function public.lc_my_handover_ids() from public, anon;
grant execute on function public.lc_my_handover_ids() to authenticated;
