-- John: "Print vendor ko weekly payment hogi. Uska hisab uske dashboard me hoga" / "Admin ke paas bhi".
-- Weekly account (Mon-Sun, India time): cards printed that week and their amount (by printed date), payments recorded that week, running balance.
create or replace function public.lc_pr_weeks(p_id bigint) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with w as (
    select generate_series(date_trunc('week', (now() at time zone 'Asia/Kolkata'))::date - 7 * 11, date_trunc('week', (now() at time zone 'Asia/Kolkata'))::date, interval '7 days')::date ws),
  e as (select date_trunc('week', (printed_at at time zone 'Asia/Kolkata'))::date ws, count(*) n, sum(pvc) pvc, sum(nfc) nfc, sum(rate_inr) amt
          from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered') and printed_at is not null group by 1),
  pd as (select date_trunc('week', (created_at at time zone 'Asia/Kolkata'))::date ws, sum(amount_inr) amt from lc_printer_payouts where printer_id = p_id group by 1),
  rows as (
    select w.ws, coalesce(e.n,0) n, coalesce(e.pvc,0) pvc, coalesce(e.nfc,0) nfc, coalesce(e.amt,0) earned, coalesce(pd.amt,0) paid,
      (select coalesce(sum(rate_inr),0) from lc_print_jobs where printer_id = p_id and status in ('printed','shipped','delivered') and printed_at < ((w.ws + 7)::timestamp at time zone 'Asia/Kolkata'))
      - (select coalesce(sum(amount_inr),0) from lc_printer_payouts where printer_id = p_id and created_at < ((w.ws + 7)::timestamp at time zone 'Asia/Kolkata')) bal
    from w left join e on e.ws = w.ws left join pd on pd.ws = w.ws)
  select coalesce(jsonb_agg(jsonb_build_object('from', ws, 'to', ws + 6, 'orders', n, 'pvc', pvc, 'nfc', nfc, 'earned', earned, 'paid', paid, 'balance', bal) order by ws desc)
           filter (where n > 0 or paid > 0 or ws = date_trunc('week', (now() at time zone 'Asia/Kolkata'))::date), '[]'::jsonb)
  from rows $$;
revoke all on function public.lc_pr_weeks(bigint) from public, anon, authenticated;

-- dashboard (private link) and login panel both carry the weekly account
create or replace function public.lc_pr_dash(p_token text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare p lc_printers := lc_pr_dash_p(p_token); df jsonb;
begin
  if p.id is null then return null; end if;
  df := lc_pr_defaults();
  return jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'city', p.city, 'active', p.active, 'email', p.email,
    'rate_pvc', coalesce(p.rate_pvc, (df->>'pvc')::int), 'rate_nfc', coalesce(p.rate_nfc, (df->>'nfc')::int), 'since', p.created_at,
    'stats', lc_pr_stats(p.id), 'weeks', lc_pr_weeks(p.id),
    'jobs', coalesce((select jsonb_agg(lc_pr_job_json(j) order by j.id desc) from (select * from lc_print_jobs where printer_id = p.id order by id desc limit 300) j), '[]'::jsonb),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc) from lc_printer_payouts where printer_id = p.id), '[]'::jsonb));
end $$;
grant execute on function public.lc_pr_dash(text) to anon, authenticated;

create or replace function public.lc_pr_me() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare p lc_printers; df jsonb;
begin
  select * into p from lc_printers where user_id = auth.uid();
  if p.id is null then return null; end if;
  df := lc_pr_defaults();
  return jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop, 'city', p.city, 'active', p.active, 'email', p.email,
    'rate_pvc', coalesce(p.rate_pvc, (df->>'pvc')::int), 'rate_nfc', coalesce(p.rate_nfc, (df->>'nfc')::int), 'since', p.created_at,
    'stats', lc_pr_stats(p.id), 'weeks', lc_pr_weeks(p.id),
    'jobs', coalesce((select jsonb_agg(lc_pr_job_json(j) order by j.id desc) from (select * from lc_print_jobs where printer_id = p.id order by id desc limit 300) j), '[]'::jsonb),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount_inr, 'note', note, 'at', created_at) order by created_at desc) from lc_printer_payouts where printer_id = p.id), '[]'::jsonb));
end $$;

-- admin: weekly account of every printer
create or replace function public.lc_pr_admin_weeks() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when studio_is_admin() then coalesce((select jsonb_object_agg(p.id::text, lc_pr_weeks(p.id)) from lc_printers p), '{}'::jsonb) end $$;
grant execute on function public.lc_pr_admin_weeks() to authenticated;
