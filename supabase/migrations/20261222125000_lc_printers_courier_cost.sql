-- John: "Jisme courier ka kharch bhi hoga" -> printer enters the courier cost with the shipping details; it is added to what LiveCard owes the printer.
alter table public.lc_print_jobs add column if not exists ship_cost_inr int check (ship_cost_inr is null or ship_cost_inr between 0 and 5000);

create or replace function public.lc_pr_job_json(j public.lc_print_jobs) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', j.id, 'order', j.order_id, 'lcid', lc_pr_lcid(j.order_id), 'status', j.status, 'pvc', j.pvc, 'nfc', j.nfc, 'rate', j.rate_inr,
    'courier', j.courier, 'tracking', j.tracking_no, 'ship_cost', j.ship_cost_inr, 'dl', j.dl_token, 'dl_count', j.dl_count, 'dl_at', j.dl_at, 'mail', j.mail_state, 'mail_at', j.mail_at,
    'nfc_at', j.nfc_at, 'nfc_uid', j.nfc_uid, 'nfc_locked', j.nfc_locked, 'purged_at', j.purged_at,
    'at', j.assigned_at, 'printed_at', j.printed_at, 'shipped_at', j.shipped_at, 'delivered_at', j.delivered_at)
  || case when j.purged_at is not null then jsonb_build_object('purged', true) else
    (select jsonb_build_object('name', s->>'name', 'mobile', s->>'mobile', 'addr', s->>'addr', 'city', s->>'city', 'state', s->>'state', 'pin', s->>'pin', 'addr_src', s->>'src', 'note', o.cust_note,
       'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
     from studio_store_orders o, lc_pr_ship(o.id) s where o.id = j.order_id) end $$;

create or replace function public.lc_pr_stats(p_id bigint) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with d as (select coalesce(sum(rate_inr),0) print_amt, coalesce(sum(ship_cost_inr),0) ship_amt, coalesce(sum(pvc),0) pvc, coalesce(sum(nfc),0) nfc
               from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered')),
       pd as (select coalesce(sum(amount_inr),0) amt from lc_printer_payouts where printer_id = p_id)
  select jsonb_build_object(
    'jobs', (select count(*) from lc_print_jobs where printer_id = p_id and status <> 'cancelled'),
    'open', (select count(*) from lc_print_jobs where printer_id = p_id and status in ('assigned','received','printed')),
    'new', (select count(*) from lc_print_jobs where printer_id = p_id and status = 'assigned'),
    'pvc', d.pvc, 'nfc', d.nfc, 'print', d.print_amt, 'courier', d.ship_amt, 'earned', d.print_amt + d.ship_amt,
    'pending', (select coalesce(sum(rate_inr),0) from lc_print_jobs where printer_id = p_id and status in ('assigned','received')),
    'paid', pd.amt, 'balance', d.print_amt + d.ship_amt - pd.amt)
  from d, pd $$;

create or replace function public.lc_pr_weeks(p_id bigint) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with w as (
    select generate_series(date_trunc('week', (now() at time zone 'Asia/Kolkata'))::date - 7 * 11, date_trunc('week', (now() at time zone 'Asia/Kolkata'))::date, interval '7 days')::date ws),
  e as (select date_trunc('week', (printed_at at time zone 'Asia/Kolkata'))::date ws, count(*) n, sum(pvc) pvc, sum(nfc) nfc, sum(rate_inr) amt
          from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered') and printed_at is not null group by 1),
  c as (select date_trunc('week', (coalesce(shipped_at, printed_at) at time zone 'Asia/Kolkata'))::date ws, sum(ship_cost_inr) amt
          from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered') and ship_cost_inr is not null group by 1),
  pd as (select date_trunc('week', (created_at at time zone 'Asia/Kolkata'))::date ws, sum(amount_inr) amt from lc_printer_payouts where printer_id = p_id group by 1),
  rows as (
    select w.ws, coalesce(e.n,0) n, coalesce(e.pvc,0) pvc, coalesce(e.nfc,0) nfc, coalesce(e.amt,0) print_amt, coalesce(c.amt,0) ship_amt, coalesce(pd.amt,0) paid,
      (select coalesce(sum(rate_inr),0) from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered') and printed_at < ((w.ws + 7)::timestamp at time zone 'Asia/Kolkata'))
      + (select coalesce(sum(ship_cost_inr),0) from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered') and coalesce(shipped_at, printed_at) < ((w.ws + 7)::timestamp at time zone 'Asia/Kolkata'))
      - (select coalesce(sum(amount_inr),0) from lc_printer_payouts where printer_id = p_id and created_at < ((w.ws + 7)::timestamp at time zone 'Asia/Kolkata')) bal
    from w left join e on e.ws = w.ws left join c on c.ws = w.ws left join pd on pd.ws = w.ws)
  select coalesce(jsonb_agg(jsonb_build_object('from', ws, 'to', ws + 6, 'orders', n, 'pvc', pvc, 'nfc', nfc, 'print', print_amt, 'courier', ship_amt,
             'earned', print_amt + ship_amt, 'paid', paid, 'balance', bal) order by ws desc)
           filter (where n > 0 or paid > 0 or ship_amt > 0 or ws = date_trunc('week', (now() at time zone 'Asia/Kolkata'))::date), '[]'::jsonb)
  from rows $$;
revoke all on function public.lc_pr_weeks(bigint) from public, anon, authenticated;

-- shipping details (courier, tracking, courier cost) from the printer's dashboard link
create or replace function public.lc_pr_dash_ship(p_token text, p_job bigint, p_courier text, p_tracking text, p_cost int) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare p lc_printers := lc_pr_dash_p(p_token); j lc_print_jobs;
  cu text := nullif(left(btrim(coalesce(p_courier,'')),60),''); tr text := nullif(left(btrim(coalesce(p_tracking,'')),80),'');
begin
  if p.id is null then return jsonb_build_object('ok',false,'error','denied'); end if;
  select * into j from lc_print_jobs where id = p_job and printer_id = p.id;
  if j.id is null or j.status = 'cancelled' then return jsonb_build_object('ok',false,'error','denied'); end if;
  if p_cost is not null and (p_cost < 0 or p_cost > 5000) then return jsonb_build_object('ok',false,'error','cost'); end if;
  update lc_print_jobs set courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no), ship_cost_inr = coalesce(p_cost, ship_cost_inr), updated_at = now() where id = j.id;
  update studio_store_orders set courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no) where id = j.order_id;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_dash_ship(text, bigint, text, text, int) to anon, authenticated;

-- same for a logged-in printer or the admin
create or replace function public.lc_pr_job_ship(p_job bigint, p_courier text, p_tracking text, p_cost int) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs; cu text := nullif(left(btrim(coalesce(p_courier,'')),60),''); tr text := nullif(left(btrim(coalesce(p_tracking,'')),80),'');
begin
  select * into j from lc_print_jobs where id = p_job;
  if j.id is null then return jsonb_build_object('ok',false,'error','nojob'); end if;
  if not studio_is_admin() and not exists (select 1 from lc_printers where id = j.printer_id and user_id = auth.uid() and active) then return jsonb_build_object('ok',false,'error','denied'); end if;
  if p_cost is not null and (p_cost < 0 or p_cost > 5000) then return jsonb_build_object('ok',false,'error','cost'); end if;
  update lc_print_jobs set courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no), ship_cost_inr = coalesce(p_cost, ship_cost_inr), updated_at = now() where id = j.id;
  update studio_store_orders set courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no) where id = j.order_id;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_job_ship(bigint, text, text, int) to authenticated;
