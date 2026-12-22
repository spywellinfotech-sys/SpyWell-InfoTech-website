-- John 22 Dec 2026: "Card deliver hote hi ye apne aap delete ho jane chahiye Database se".
-- When a print job is delivered, the printer-side data goes at once:
--   download/order-page token (livecard.in/p/... and /studio/printer/?d=... stop working), stored PDF path, NFC tag UID, mail error text,
--   and the printer no longer sees the customer's name, mobile or address for that order.
-- Kept for accounts: job row (order #, LC ID via the order, PVC/NFC counts, rate, printer, dates, status, courier/tracking), the store order itself,
-- printer payouts, and the customer's LiveCard / account / Address Card (never touched).
alter table public.lc_print_jobs add column if not exists purged_at timestamptz;

create or replace function public.lc_pr_job_purge_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.status = 'delivered' then
    new.dl_token := null; new.pdf_path := null; new.nfc_uid := null; new.mail_err := null;
    new.purged_at := coalesce(new.purged_at, now());
  end if;
  return new;
end $$;
revoke all on function public.lc_pr_job_purge_trg() from public, anon, authenticated;
create or replace trigger lc_pr_job_purge before insert or update on public.lc_print_jobs for each row execute function public.lc_pr_job_purge_trg();

-- the store admin marking the order delivered also closes (and purges) its print job
create or replace function public.lc_pr_order_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs; pid bigint; jid bigint;
begin
  begin
    select * into j from lc_print_jobs where order_id = new.id;
    if j.id is not null then
      if lower(coalesce(new.status,'')) in ('cancel','cancelled','canceled','refunded','failed') and j.status in ('assigned','received','printed') then
        update lc_print_jobs set status = 'cancelled', updated_at = now() where id = j.id;
      elsif lower(coalesce(new.ship_status,'')) = 'delivered' and j.status not in ('delivered','cancelled') then
        update lc_print_jobs set status = 'delivered', delivered_at = coalesce(new.delivered_at, now()),
          shipped_at = coalesce(shipped_at, new.shipped_at, now()), printed_at = coalesce(printed_at, now()), updated_at = now() where id = j.id;
      end if;
      return null;
    end if;
    if not lc_pr_ready(new) then return null; end if;
    if not coalesce((select auto_assign from lc_print_cfg where id = 1), false) then return null; end if;
    select id into pid from lc_printers where active and is_default and user_id is not null order by id limit 1;
    if pid is null then select id into pid from lc_printers where active and is_default order by id limit 1; end if;
    if pid is null then return null; end if;
    jid := lc_pr_make_job(new.id, pid, true);
    if jid is not null then perform lc_pr_kick(jid); end if;
  exception when others then raise warning 'lc_pr_order_trg % failed: %', new.id, sqlerrm; end;
  return null;
end $$;

-- delivered jobs: no customer details in the printer panel / admin job list (purged flag shown instead)
create or replace function public.lc_pr_job_json(j public.lc_print_jobs) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', j.id, 'order', j.order_id, 'lcid', lc_pr_lcid(j.order_id), 'status', j.status, 'pvc', j.pvc, 'nfc', j.nfc, 'rate', j.rate_inr,
    'courier', j.courier, 'tracking', j.tracking_no, 'dl', j.dl_token, 'dl_count', j.dl_count, 'dl_at', j.dl_at, 'mail', j.mail_state, 'mail_at', j.mail_at,
    'nfc_at', j.nfc_at, 'nfc_uid', j.nfc_uid, 'nfc_locked', j.nfc_locked, 'purged_at', j.purged_at,
    'at', j.assigned_at, 'printed_at', j.printed_at, 'shipped_at', j.shipped_at, 'delivered_at', j.delivered_at)
  || case when j.purged_at is not null then jsonb_build_object('purged', true) else
    (select jsonb_build_object('name', s->>'name', 'mobile', s->>'mobile', 'addr', s->>'addr', 'city', s->>'city', 'state', s->>'state', 'pin', s->>'pin', 'addr_src', s->>'src', 'note', o.cust_note,
       'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
     from studio_store_orders o, lc_pr_ship(o.id) s where o.id = j.order_id) end $$;
revoke all on function public.lc_pr_job_json(public.lc_print_jobs) from public, anon, authenticated;

-- orders already delivered: close their jobs (the trigger purges them)
update public.lc_print_jobs j set status = 'delivered', delivered_at = coalesce(j.delivered_at, o.delivered_at, now()), updated_at = now()
  from public.studio_store_orders o where o.id = j.order_id and lower(coalesce(o.ship_status,'')) = 'delivered' and j.status not in ('delivered','cancelled');
update public.lc_print_jobs set updated_at = now() where status = 'delivered' and purged_at is null;
