-- 26 Dec 2026: website orders through kits (see DB migrations lc_kit_mode_orders, lc_kit_go_live applied the same day)
-- * lc_kit_old_guard no longer blocks orders; lc_pr_auto_ok skips printer dispatch while lc_kit_cfg.old_cards_on = false
-- * lc_kit_order_open = 0 for orders already with a printer; lc_kit_admin_orders lists real paid orders waiting for a kit
-- * lc_kit_alerts + lc_pr_alert_push: admin alert "पैसे मिल गए, किट लगाना बाकी" (30 min, again red after 24 h)
-- * go live: lc_kit_cfg live = true, old_cards_on = false; product text no longer promises printing with the buyer's details
-- Switching old_cards_on back to true (admin kit page) restores printer dispatch of named cards.
create or replace function public.lc_kit_old_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin return new; end $$;
create or replace function public.lc_pr_auto_ok(o studio_store_orders) returns boolean language sql stable security definer set search_path to 'public' as $$
  select lc_pr_ready(o) and not coalesce(o.is_test, false)
     and (o.paid_at is not null or lower(coalesce(o.status,'')) = 'ok')
     and coalesce(o.ship_status,'new') in ('new','printing','packed')
     and lower(coalesce(o.status,'')) not in ('sent','done')
     and not exists (select 1 from lc_print_jobs j where j.order_id = o.id)
     and coalesce((select old_cards_on from lc_kit_cfg where id = 1), true) $$;
-- (lc_kit_order_open, lc_kit_admin_orders, lc_kit_alerts, lc_pr_alert_push: see the DB migration lc_kit_mode_orders)
update lc_kit_cfg set live = true, old_cards_on = false, updated_at = now() where id = 1;
