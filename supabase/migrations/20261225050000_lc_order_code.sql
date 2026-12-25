-- 25 Dec 2026, John: "User ko Order no. Code: Generate hona chahiye Kisi ko Ye nahi pata chalna Hamare kitne user hai".
-- Every store order gets a random code (LCO-XXXXXX, 6 chars from 32 letters/digits, unique). Customers, shop owners, printers and
-- resellers see only the code; admin pages still show the running number too.
create or replace function public.lc_new_order_code() returns text language plpgsql volatile set search_path to 'public' as $f$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea; c text; i int;
begin
  loop
    b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    c := 'LCO-';
    for i in 0..5 loop c := c || substr(a, 1 + (get_byte(b, i) % 32), 1); end loop;
    exit when not exists (select 1 from studio_store_orders where code = c);
  end loop;
  return c;
end $f$;
alter table studio_store_orders add column if not exists code text;
update studio_store_orders set code = lc_new_order_code() where code is null;
alter table studio_store_orders alter column code set default lc_new_order_code(), alter column code set not null;
create unique index if not exists studio_store_orders_code_uq on studio_store_orders(code);
-- Applied live with replace() patches (same session): studio_store_order + lc_my_store_orders + lc_store_orders_me + lc_store_order_mail
-- + lc_pr_job_json + lc_rs_list return 'code'; lc_pr_job_payload / lc_pr_dl put the code in order.id (printer mail, sticker);
-- lc_tg_store_order pushes "नया ऑर्डर LCO-…" to shop owners (admin push shows code + #number).
