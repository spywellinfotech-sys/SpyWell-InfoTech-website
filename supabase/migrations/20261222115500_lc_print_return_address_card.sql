-- John 22 Dec 2026 ("Ye hai address", his SpyWell card): return address on the sticker = SpyWell InfoTech card address (PIN 247121).
alter table public.lc_print_cfg alter column ret_addr set default '189, Meerpur Gandewer, Behat, Chakerata Road, Saharanpur, Uttar Pradesh 247121';
update public.lc_print_cfg set ret_name = 'SpyWell InfoTech', ret_addr = '189, Meerpur Gandewer, Behat, Chakerata Road, Saharanpur, Uttar Pradesh 247121' where id = 1;
