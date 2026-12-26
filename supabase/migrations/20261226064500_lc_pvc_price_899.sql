-- 26 Dec 2026 John: PVC card price "₹899" (was ₹699). NFC stays ₹1199.
-- Server-side prices (store checkout total, Razorpay amount = saved order total) come from these rows.
update studio_store_products set price = 899, mrp = 899 where id = '4ac20708-dd49-4076-83b0-04ab352e8f0f';   -- LiveCard PVC (main store)
update studio_store_products set price = 899 where id = 'be578057-3835-4833-8ff4-d2594ff65d71' and price = 699; -- older "LiveCard" PVC item (mrp 1099 kept)
update nfc_products set price_inr = 899 where id = '1e356ead-ce49-447a-9da6-ac568ab40986';                  -- Smart QR PVC Card (qr-pvc)
-- store_price_inr is the mini-store yearly price (studio_store_price), not the PVC card: left unchanged.

-- Admin offline order: take PVC/NFC prices from the store rows instead of fixed numbers.
CREATE OR REPLACE FUNCTION public.lc_admin_offline_order(p_print_design uuid, p_pvc integer, p_nfc integer, p_name text, p_mobile text, p_addr text, p_city text, p_state text, p_pin text, p_pay text, p_total integer, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare store uuid := '06066c96-4ab5-45fe-b1e4-c63b5e8c8dcf'; own uuid; buyer uuid; mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10);
        np int := greatest(coalesce(p_pvc,0),0); nn int := greatest(coalesce(p_nfc,0),0); it jsonb := '[]'::jsonb; tot int; oid bigint;
        pp int := coalesce((select price from studio_store_products where id = '4ac20708-dd49-4076-83b0-04ab352e8f0f'), 899);
        pn int := coalesce((select price from studio_store_products where id = 'e06a7acf-7e8d-431b-a132-386d147711f0'), 1199);
begin
  if not coalesce(public.studio_is_admin(), false) then return jsonb_build_object('ok',false,'error','admin'); end if;
  if np + nn = 0 or np > 50 or nn > 50 then return jsonb_build_object('ok',false,'error','qty'); end if;
  if trim(coalesce(p_name,'')) = '' then return jsonb_build_object('ok',false,'error','name'); end if;
  if mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if trim(coalesce(p_addr,'')) = '' or coalesce(p_pin,'') !~ '^[1-9][0-9]{5}$' then return jsonb_build_object('ok',false,'error','addr'); end if;
  select user_id into buyer from studio_designs where id = p_print_design and status = 'published';
  if not found then return jsonb_build_object('ok',false,'error','card'); end if;
  select user_id into own from studio_designs where id = store;
  if np > 0 then it := it || jsonb_build_array(jsonb_build_object('q',np,'id','4ac20708-dd49-4076-83b0-04ab352e8f0f','name','LiveCard PVC','price',pp)); end if;
  if nn > 0 then it := it || jsonb_build_array(jsonb_build_object('q',nn,'id','e06a7acf-7e8d-431b-a132-386d147711f0','name','LiveCard NFC','price',pn)); end if;
  tot := coalesce(p_total, np*pp + nn*pn);
  if tot < 0 then tot := 0; end if;
  insert into studio_store_orders(design_id, user_id, buyer_id, print_design_id, items, total, cust_name, cust_mobile, cust_addr, cust_city, cust_state, cust_pin, cust_note, pay, status, paid_at)
  values (store, own, buyer, p_print_design, it, tot, left(trim(p_name),80), mob, left(trim(p_addr),300), nullif(left(trim(coalesce(p_city,'')),60),''),
          nullif(left(trim(coalesce(p_state,'')),60),''), p_pin,
          left('ऑफ़लाइन ऑर्डर (एडमिन)'||coalesce(' · '||nullif(trim(p_note),''),''),400),
          case when p_pay in ('cash','upi','phone') then 'offline-'||p_pay else 'offline' end, 'new', now())
  returning id into oid;
  return jsonb_build_object('ok',true,'id',oid,'printer',(select printer_id from lc_print_jobs where order_id = oid));
end $function$;
