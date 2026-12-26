-- 26 Dec 2026, applied as lc_flow_selftest_kit_mode, lc_kit_order_kind_from_items, lc_print_alerts_off_in_kit_mode (bodies in DB):
-- * lc_flow_selftest(): kit mode runs lc_flow_selftest_kit() (order -> paid -> no printer job -> waits for a kit -> kit attached ->
--   shipping -> customer sees tracking -> UPI paid waits -> cancel), named mode runs the old test (renamed lc_flow_selftest_named).
-- * lc_kit_order_kind(): card kind from the order's items (nfc_write defaults to true for every order).
-- * lc_admin_print_alerts() returns n 0 and lc_pr_alerts() skips printer-job warnings while old_cards_on = false.
create or replace function public.lc_kit_order_kind(p_order bigint) returns text language sql stable security definer set search_path to 'public' as $function$
  select case when coalesce((lc_pr_counts(o.items))[2], 0) > 0 then 'nfc' else 'pvc' end from studio_store_orders o where o.id = p_order
$function$;
