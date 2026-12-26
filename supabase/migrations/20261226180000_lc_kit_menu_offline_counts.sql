-- 26 Dec 2026 (applied as lc_kit_admin_counts, lc_kit_contents_text, lc_kit_offline_orders_paid, lc_kit_admin_counts_old_on):
-- * lc_kit_admin_counts(): red counts + old_on for the admin menu's kit items (see DB for the body).
-- * lc_kit_order_paid(status, pay): offline admin orders ('new' + pay 'offline-*') count as paid in kit mode; the kit functions
--   lc_kit_order_claim, lc_kit_info, lc_kit_admin_orders, lc_kit_admin_ship_order, lc_kit_alerts, lc_kit_admin_counts use it.
-- * Store product text + kit type text: every kit also has a 3x4 table stand and a 4x6 wall sticker.
create or replace function public.lc_kit_order_paid(p_status text, p_pay text) returns boolean language sql immutable as $$
  select p_status in ('ok','sent','done') or (p_status = 'new' and coalesce(p_pay,'') like 'offline%') $$;
