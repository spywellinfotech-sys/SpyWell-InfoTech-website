-- LiveCard Refer & Earn: rewards are redeemed on purchases, not withdrawn as cash (28 Dec 2026).
-- John: "Normal user ke liye Refer and earn hona chahiye", "Refer and earn me reward honge vo purchase pe redeem honge".
-- Approved (पक्का) reward = LiveCard balance. At store checkout the buyer can use it: Razorpay charges only the rest;
-- if the balance covers the whole order, the order is marked paid with pay='credit'.
-- Ledger: lc_pp_redeem row per order (held -> used on payment; returned if the order is cancelled/refunded or never paid).
-- The referrer of the buyer earns only on the cash part of an order (no reward on balance spent). Reseller side unchanged.

alter table public.studio_store_orders add column if not exists credit_inr integer not null default 0;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='studio_store_orders_credit_chk') then
    alter table public.studio_store_orders add constraint studio_store_orders_credit_chk check (credit_inr >= 0 and credit_inr <= greatest(coalesce(total,0),0));
  end if;
end $$;

create table if not exists public.lc_pp_redeem (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id bigint not null unique,
  order_code text,
  amount_inr integer not null check (amount_inr > 0),
  status text not null default 'held' check (status in ('held','used','returned')),
  note text,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  returned_at timestamptz
);
create index if not exists lc_pp_redeem_user on public.lc_pp_redeem(user_id);
alter table public.lc_pp_redeem enable row level security;
revoke all on public.lc_pp_redeem from anon, authenticated;

-- balance: approved rewards minus cash withdrawals (old, none so far) minus balance held/used on orders
create or replace function public.lc_pp_bal(p_user uuid)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with rw as (select status, sum(reward_inr) s, count(*) n from lc_pp_rewards where partner_id = p_user group by status),
       wd as (select status, sum(amount_inr) s from lc_pp_withdrawals where partner_id = p_user group by status),
       rd as (select status, sum(amount_inr) s from lc_pp_redeem where user_id = p_user group by status)
  select jsonb_build_object(
    'pending', coalesce((select s from rw where status='pending'),0),
    'approved', coalesce((select s from rw where status='approved'),0),
    'reversed', coalesce((select s from rw where status='reversed'),0),
    'total', coalesce((select sum(s) from rw where status <> 'reversed'),0),
    'sales', coalesce((select sum(n) from rw where status <> 'reversed'),0),
    'withdrawn', coalesce((select s from wd where status='paid'),0),
    'in_process', coalesce((select sum(s) from wd where status in ('requested','approved')),0),
    'redeemed', coalesce((select s from rd where status='used'),0),
    'redeem_held', coalesce((select s from rd where status='held'),0),
    'available', greatest(coalesce((select s from rw where status='approved'),0)
                 - coalesce((select sum(s) from wd where status in ('requested','approved','paid')),0)
                 - coalesce((select sum(s) from rd where status in ('held','used')),0), 0),
    'net', coalesce((select s from rw where status='approved'),0)
           - coalesce((select sum(s) from wd where status in ('requested','approved','paid')),0)
           - coalesce((select sum(s) from rd where status in ('held','used')),0)) $function$;

-- small read for the store checkout
create or replace function public.lc_pp_credit()
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); b jsonb;
begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if not lc_pp_on() or not exists (select 1 from lc_pp_profiles where user_id = me and active) then return jsonb_build_object('enabled',false,'available',0); end if;
  b := lc_pp_bal(me);
  return jsonb_build_object('enabled',true,'available',(b->>'available')::int,'held',(b->>'redeem_held')::int,'pending',(b->>'pending')::int);
end $function$;

-- use (or stop using) the balance on one unpaid LiveCard store order of the signed-in buyer
create or replace function public.lc_pp_redeem_apply(p_order bigint, p_use boolean default true)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); o studio_store_orders; rd lc_pp_redeem; av int; amt int;
begin
  if me is null then return jsonb_build_object('error','login'); end if;
  perform pg_advisory_xact_lock(hashtext('lcppwd:' || me::text));
  select * into o from studio_store_orders where id = p_order for update;
  if not found or o.buyer_id is distinct from me or o.design_id is null or not studio_owner_is_admin(o.design_id) then return jsonb_build_object('error','order'); end if;
  select * into rd from lc_pp_redeem where order_id = p_order;
  if o.paid_at is not null then
    return jsonb_build_object('ok',true,'paid',true,'credit',o.credit_inr,'pay',greatest(o.total - o.credit_inr,0),'code',o.code);
  end if;
  if lc_pp_order_state(o) = 'cancelled' then return jsonb_build_object('error','cancelled'); end if;
  if rd.id is not null and rd.status = 'held' then
    if p_use then return jsonb_build_object('ok',true,'paid',false,'credit',rd.amount_inr,'pay',greatest(o.total - rd.amount_inr,0),'code',o.code); end if;
    if o.rzp_order_id is not null then return jsonb_build_object('error','locked','credit',rd.amount_inr,'pay',greatest(o.total - rd.amount_inr,0)); end if;
    update lc_pp_redeem set status='returned', returned_at=now(), note='buyer turned it off' where id = rd.id;
    update studio_store_orders set credit_inr = 0 where id = p_order;
    return jsonb_build_object('ok',true,'paid',false,'credit',0,'pay',o.total,'code',o.code);
  end if;
  if not p_use then return jsonb_build_object('ok',true,'paid',false,'credit',0,'pay',o.total,'code',o.code); end if;
  if not lc_pp_on() or not exists (select 1 from lc_pp_profiles where user_id = me and active) then return jsonb_build_object('error','off'); end if;
  if o.rzp_order_id is not null then return jsonb_build_object('error','locked','credit',0,'pay',o.total); end if;
  if o.created_at < now() - interval '7 days' then return jsonb_build_object('error','too_old'); end if;
  av := (lc_pp_bal(me)->>'available')::int;
  amt := least(av, greatest(coalesce(o.total,0),0));
  if amt < 1 then return jsonb_build_object('error','none','available',av); end if;
  if rd.id is not null then
    update lc_pp_redeem set amount_inr = amt, status = 'held', created_at = now(), used_at = null, returned_at = null, note = null, order_code = o.code where id = rd.id;
  else
    insert into lc_pp_redeem(user_id, order_id, order_code, amount_inr) values (me, p_order, o.code, amt);
  end if;
  update studio_store_orders set credit_inr = amt where id = p_order;
  perform lc_pp_log('redeem','order',p_order::text,null,jsonb_build_object('amount',amt,'total',o.total),null);
  if amt >= o.total then
    -- whole order paid from the balance: mark paid (printer, mails and the rest follow from paid_at as for Razorpay)
    update studio_store_orders set paid_at = now(), pay = 'credit' where id = p_order and paid_at is null;
    return jsonb_build_object('ok',true,'paid',true,'credit',amt,'pay',0,'code',o.code);
  end if;
  return jsonb_build_object('ok',true,'paid',false,'credit',amt,'pay',o.total - amt,'code',o.code);
end $function$;
grant execute on function public.lc_pp_redeem_apply(bigint, boolean) to authenticated;
grant execute on function public.lc_pp_credit() to authenticated;

-- order paid -> balance used; order cancelled/refunded -> balance given back
create or replace function public.lc_pp_redeem_order_trg()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare rd lc_pp_redeem;
begin
  begin
    select * into rd from lc_pp_redeem where order_id = new.id;
    if not found then return null; end if;
    if lc_pp_order_state(new) = 'cancelled' then
      if rd.status in ('held','used') then
        update lc_pp_redeem set status='returned', returned_at=now(), note='order cancelled/refunded' where id = rd.id;
        perform lc_notify(rd.user_id, 'partner', '₹' || rd.amount_inr || ' इनाम वापस आपके बैलेंस में', 'ऑर्डर ' || coalesce(new.code,'') || ' रद्द हुआ, इसलिए इस्तेमाल किया इनाम लौटा दिया गया।', '/studio/partner/#earnings', null);
      end if;
    elsif new.paid_at is not null and rd.status = 'held' then
      update lc_pp_redeem set status='used', used_at=now() where id = rd.id;
    end if;
  exception when others then raise warning 'lc_pp_redeem_order_trg % failed: %', new.id, sqlerrm; end;
  return null;
end $function$;
drop trigger if exists lc_zpq_redeem on public.studio_store_orders;
create trigger lc_zpq_redeem after update on public.studio_store_orders for each row execute function public.lc_pp_redeem_order_trg();

-- user's own list: where the balance was used
create or replace function public.lc_pp_my_redeems()
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'amt',r.amount_inr,'st',r.status,'ref',coalesce(o.code,r.order_code),'at',r.created_at,'used_at',r.used_at,
     'items',(select string_agg((i->>'name') || case when coalesce((i->>'q')::int,1) > 1 then ' × ' || (i->>'q') else '' end, ', ') from jsonb_array_elements(coalesce(o.items,'[]'::jsonb)) i),
     'total',o.total) order by r.created_at desc),'[]'::jsonb)
  from lc_pp_redeem r left join studio_store_orders o on o.id = r.order_id where auth.uid() is not null and r.user_id = auth.uid() $function$;
grant execute on function public.lc_pp_my_redeems() to authenticated;

-- partner reward only on the cash part of an order (balance spent earns nobody a reward)
create or replace function public.lc_pp_sync_order(p_order bigint)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare o studio_store_orders; st text; r lc_pp_rewards; pid uuid; it jsonb; cat text; ln jsonb; lines jsonb := '[]'::jsonb; tot int := 0; sale int := 0; q int; amt int; fl text[]; nid bigint; names text := ''; cf numeric := 1;
begin
  select * into o from studio_store_orders where id = p_order;
  if not found or o.design_id is null or not studio_owner_is_admin(o.design_id) then return; end if;
  st := lc_pp_order_state(o);
  select * into r from lc_pp_rewards where source_key = 'store:' || p_order;
  if found then
    if st = 'cancelled' and r.status <> 'reversed' then perform lc_pp_reverse(r.id, 'ऑर्डर रद्द / रिफ़ंड'); end if;
    return;
  end if;
  if st <> 'earned' or coalesce(o.is_test,false) or o.buyer_id is null or not lc_pp_on() then return; end if;
  if exists (select 1 from lc_reseller_sales where order_id = p_order) or lc_rs_is(o.buyer_id) then return; end if;
  pid := lc_pp_partner_of(o.buyer_id, coalesce(o.paid_at, o.created_at));
  if pid is null or pid = o.buyer_id then return; end if;
  if coalesce(o.credit_inr,0) > 0 then cf := case when coalesce(o.total,0) > 0 then greatest(o.total - o.credit_inr, 0)::numeric / o.total else 0 end; end if;
  for it in select * from jsonb_array_elements(coalesce(o.items,'[]'::jsonb)) loop
    q := greatest(coalesce((it->>'q')::int,1),1);
    amt := floor(greatest(coalesce((it->>'price')::int,0),0) * q * cf)::int;
    select m.cat into cat from lc_pp_product_map m where m.product_id::text = it->>'id';
    if cat is null then cat := case when (it->>'name') ilike '%nfc%' then 'nfc' when (it->>'name') ilike '%pvc%' or (it->>'name') ilike '%card%' then 'pvc'
                                  when (it->>'name') ilike '%stand%' or (it->>'name') ilike '%sticker%' then 'qr_stand' end; end if;
    sale := sale + amt;
    if cat is null or amt < 1 then continue; end if;
    ln := lc_pp_line(cat, amt, q, coalesce(o.paid_at, o.created_at)) || jsonb_build_object('name', it->>'name');
    lines := lines || ln; tot := tot + coalesce((ln->>'reward')::int,0);
    names := names || case when names = '' then '' else ', ' end || coalesce(it->>'name','') || case when q > 1 then ' × ' || q else '' end;
  end loop;
  if tot < 1 then return; end if;
  fl := lc_pp_flags(pid, o.buyer_id, o.cust_mobile);
  insert into lc_pp_rewards(source_key, partner_id, customer_id, source, order_id, design_id, order_code, product, sale_inr, base_inr, reward_inr, calc, status, hold_until, flags)
  values ('store:' || p_order, pid, o.buyer_id, 'store', p_order, o.print_design_id, o.code, left(names,120), case when coalesce(o.credit_inr,0) > 0 then greatest(o.total - o.credit_inr,0) else coalesce(o.total, sale) end,
          (select coalesce(sum((x->>'base')::int),0) from jsonb_array_elements(lines) x), tot, lines, 'pending',
          coalesce(o.paid_at, now()) + make_interval(days => lc_pp_set_int('pp_hold_days',10)), fl)
  on conflict (source_key) do nothing returning id into nid;
  if nid is null then return; end if;
  perform lc_pp_log('create','reward',nid::text,null,jsonb_build_object('order',o.code,'reward',tot,'partner',pid,'flags',fl,'credit',o.credit_inr),null);
  perform lc_notify(pid, 'partner', 'दोस्त की ख़रीद पर इनाम: ₹' || tot, lc_pp_mask(o.buyer_id) || ' ने ' || left(names,60) || ' ख़रीदा। ' || lc_pp_set_int('pp_hold_days',10) || ' दिन बाद यह इनाम पक्का होगा, फिर अपनी ख़रीद में इस्तेमाल कर सकते हैं।', '/studio/partner/#earnings', null);
  perform lc_notify_admin('partner', 'रेफ़र इनाम ₹' || tot || coalesce(' · ' || o.code,''), lc_pp_mask(pid) || ' के दोस्त की ख़रीद' || case when array_length(fl,1) > 0 then ' · ⚠️ जाँचें' else '' end, '/studio/partners/#rewards', null);
end $function$;

-- tick: also give back balance held on orders that were never paid
create or replace function public.lc_pp_tick()
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare r lc_pp_rewards; n int := 0; o studio_store_orders; rd record;
begin
  for r in select * from lc_pp_rewards where status = 'pending' and hold_until <= now() and coalesce(array_length(flags,1),0) = 0 order by id limit 200 for update skip locked loop
    if r.order_id is not null then
      select * into o from studio_store_orders where id = r.order_id;
      if not found or lc_pp_order_state(o) = 'cancelled' then perform lc_pp_reverse(r.id, 'ऑर्डर रद्द / रिफ़ंड'); continue; end if;
      if lc_pp_order_state(o) <> 'earned' then continue; end if;
    end if;
    update lc_pp_rewards set status = 'approved', approved_at = now() where id = r.id;
    insert into lc_pp_audit(actor,action,entity,entity_id,before,after,note) values (null,'approve','reward',r.id::text,'{"status":"pending"}','{"status":"approved"}','hold period over');
    perform lc_notify(r.partner_id, 'partner', '₹' || r.reward_inr || ' का इनाम पक्का हुआ', 'अब इसे LiveCard कार्ड ख़रीदते समय इस्तेमाल कर सकते हैं।', '/studio/partner/', null);
    n := n + 1;
  end loop;
  for rd in select x.id xid, x.order_id from lc_pp_redeem x join studio_store_orders so on so.id = x.order_id
            where x.status = 'held' and so.paid_at is null
              and ((so.rzp_order_id is null and x.created_at < now() - interval '1 hour') or so.created_at < now() - interval '8 days')
            limit 200 loop
    update lc_pp_redeem set status = 'returned', returned_at = now(), note = 'order not paid' where id = rd.xid and status = 'held';
    update studio_store_orders set credit_inr = 0 where id = rd.order_id and paid_at is null;
  end loop;
  -- an order that got paid while the trigger missed it
  update lc_pp_redeem x set status = 'used', used_at = now() from studio_store_orders so where so.id = x.order_id and x.status = 'held' and so.paid_at is not null and lc_pp_order_state(so) <> 'cancelled';
  return n;
end $function$;

-- no cash withdrawal for users any more (admin side and old rows stay readable)
create or replace function public.lc_pp_withdraw(p_amount integer)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is null then return jsonb_build_object('error','login'); end if;
  return jsonb_build_object('error','redeem_only');
end $function$;

-- me: tell the page that rewards are used on purchases
create or replace function public.lc_pp_me()
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); c text; p lc_pp_profiles; pi lc_pp_payout_info; rf studio_referrals;
begin
  if me is null then return jsonb_build_object('error','login'); end if;
  c := lc_pp_ensure(me);
  select * into p from lc_pp_profiles where user_id = me;
  select * into pi from lc_pp_payout_info where user_id = me;
  select * into rf from studio_referrals where referred_id = me;
  return jsonb_build_object(
    'enabled', lc_pp_on(), 'active', p.active, 'code', c, 'since', p.created_at,
    'name', lc_pp_mask(me),
    'link', 'https://livecard.in/join/?r=' || c,
    'customers', (select count(*) from studio_referrals where referrer_id = me),
    'buyers', (select count(distinct customer_id) from lc_pp_rewards where partner_id = me and status <> 'reversed'),
    'bal', lc_pp_bal(me),
    'redeem_only', true,
    'hold_days', lc_pp_set_int('pp_hold_days',10), 'min_withdraw', lc_pp_set_int('pp_min_withdraw',250),
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('cat',cat,'label',label,'kind',kind,'value',value) order by sort),'[]') from lc_pp_rules where active),
    'campaigns', (select coalesce(jsonb_agg(jsonb_build_object('name',name,'cat',cat,'kind',kind,'value',value,'ends',ends_at)),'[]') from lc_pp_campaigns where active and now() between starts_at and ends_at),
    'prices', (select coalesce(jsonb_object_agg(m.cat, sp.price),'{}'::jsonb) from lc_pp_product_map m join studio_store_products sp on sp.id = m.product_id where sp.in_stock),
    'payout', case when pi.user_id is null then null else jsonb_build_object('method',pi.method,'name',pi.name,
               'upi',pi.upi,'acct',case when pi.bank_acct is null then null else 'XXXX' || right(pi.bank_acct,4) end,'ifsc',pi.ifsc) end,
    'referred_by', case when rf.referrer_id is null then null else lc_pp_mask(rf.referrer_id) end,
    'can_apply', rf.referrer_id is null and (select created_at from auth.users where id = me) > now() - make_interval(days => lc_pp_set_int('pp_join_days',30)),
    'open_wd', (select row_to_json(w)::jsonb from (select id, amount_inr, status, requested_at from lc_pp_withdrawals where partner_id = me and status in ('requested','approved') limit 1) w));
end $function$;

-- buyer's orders show the balance used
create or replace function public.lc_my_store_orders()
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'code',o.code,'at',o.created_at,'items',o.items,'total',o.total,'credit',o.credit_inr,'pay',o.pay,
    'paid',o.paid_at is not null,'status',o.status,'ship',o.ship_status,'courier',o.courier,'tracking',o.tracking_no,
    'shipped_at',o.shipped_at,'delivered_at',o.delivered_at,'addr',o.cust_addr,'name',o.cust_name,'mobile',o.cust_mobile,
    'card',(select jsonb_build_object('title',coalesce(d.content_json->'fields'->>'name',d.title),'slug',d.slug) from studio_designs d where d.id=o.print_design_id),
    'store',(select coalesce(s.content_json->'fields'->>'business',s.title) from studio_designs s where s.id=o.design_id)
  ) order by o.created_at desc),'[]'::jsonb)
  from studio_store_orders o where auth.uid() is not null and o.buyer_id=auth.uid();
$function$;

-- friendlier user notification texts (no "Partner", no cash withdrawal)
create or replace function public.lc_pp_signup_trg()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  begin
    perform lc_pp_ensure(new.id);
    if lc_pp_on() then
      perform lc_notify(new.id, 'partner', 'रेफ़र करें और कमाएँ', 'दोस्तों को अपना लिंक भेजें। वे LiveCard कार्ड ख़रीदें तो आपको इनाम मिलेगा, जो आपकी अगली ख़रीद में काम आएगा।', '/studio/partner/', null);
    end if;
  exception when others then raise warning 'lc_pp_signup failed: %', sqlerrm; end;
  return null;
end $function$;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.lc_pp_attach'::regproc);
  d := replace(d, '''नया ग्राहक जुड़ा''', '''आपके लिंक से नया दोस्त जुड़ा''');
  d := replace(d, ' आपके लिंक से LiveCard पर जुड़े। उनकी ख़रीद पर आपको इनाम मिलेगा।', ' आपके लिंक से LiveCard पर जुड़े। वे कार्ड ख़रीदेंगे तो आपको इनाम मिलेगा।');
  execute d;
  d := pg_get_functiondef('public.lc_pp_admin_reward_act'::regproc);
  d := replace(d, '''अब यह रक़म निकाली जा सकती है।'', ''/studio/partner/#withdraw''', '''अब इसे LiveCard कार्ड ख़रीदते समय इस्तेमाल कर सकते हैं।'', ''/studio/partner/''');
  execute d;
  d := pg_get_functiondef('public.lc_pp_sync_digital'::regproc);
  d := replace(d, '''बिक्री पर इनाम: ₹''', '''दोस्त की ख़रीद पर इनाम: ₹''');
  execute d;
end $$;

-- part 2: a new order with the balance first frees balance held on the buyer's other unpaid orders that never opened Razorpay
do $$
declare d text;
begin
  d := pg_get_functiondef('public.lc_pp_redeem_apply(bigint,boolean)'::regprocedure);
  d := replace(d, '  av := (lc_pp_bal(me)->>''available'')::int;',
'  update studio_store_orders so set credit_inr = 0 from lc_pp_redeem x
   where x.order_id = so.id and x.user_id = me and x.status = ''held'' and so.id <> p_order and so.paid_at is null and so.rzp_order_id is null;
  update lc_pp_redeem x set status = ''returned'', returned_at = now(), note = ''new order took the balance''
   from studio_store_orders so where so.id = x.order_id and x.user_id = me and x.status = ''held'' and so.id <> p_order and so.paid_at is null and so.rzp_order_id is null;
  av := (lc_pp_bal(me)->>''available'')::int;');
  if position('new order took the balance' in d) = 0 then raise exception 'patch failed'; end if;
  execute d;
end $$;
