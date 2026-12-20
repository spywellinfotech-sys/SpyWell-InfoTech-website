-- 20 Dec 2026 John: "Price 699 and 1199 laga do sab jagah", "Lifetime free ka Kahi bhi Mention nahi hona chahiye".
-- Data change (applied by SQL on the live DB):
update studio_store_products set price = 699, mrp = 699 where id = '4ac20708-dd49-4076-83b0-04ab352e8f0f';
update studio_store_products set price = 1199, mrp = 1199 where id = 'e06a7acf-7e8d-431b-a132-386d147711f0';
update studio_store_products set descr = regexp_replace(descr, E'\\n?♾️ लाइफ़टाइम मेंबरशिप, कोई सालाना फ़ीस नहीं', '')
 where id in ('4ac20708-dd49-4076-83b0-04ab352e8f0f','e06a7acf-7e8d-431b-a132-386d147711f0');
update nfc_products set price_inr = 699 where id = '1e356ead-ce49-447a-9da6-ac568ab40986';   -- Smart QR PVC Card (qr-pvc)
update nfc_products set price_inr = 1199 where id = 'f928b197-38de-40d2-8866-4fc1fecc76a3';  -- NFC + QR Premium PVC Card (nfc-qr-pvc)
update studio_settings set v = '1199' where k = 'nfc_price_inr';
update studio_settings set v = '699' where k = 'store_price_inr';
