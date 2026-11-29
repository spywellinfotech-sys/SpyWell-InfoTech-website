-- Car Call QR one-time fee (carqr_price_inr, default 199), paid per account.
create table if not exists public.studio_carqr_paid(user_id uuid primary key references auth.users(id) on delete cascade, amount int not null default 0, paid_at timestamptz not null default now(), ref text);
create table if not exists public.studio_carqr_orders(rzp_order_id text primary key, user_id uuid not null references auth.users(id) on delete cascade, amount_paise int not null, wallet_used int not null default 0, status text not null default 'created', rzp_payment_id text, created_at timestamptz not null default now(), paid_at timestamptz);
alter table public.studio_carqr_paid enable row level security;
alter table public.studio_carqr_orders enable row level security;
drop policy if exists cqp_sel on public.studio_carqr_paid; create policy cqp_sel on public.studio_carqr_paid for select using (user_id = auth.uid() or studio_is_admin());
drop policy if exists cqo_sel on public.studio_carqr_orders; create policy cqo_sel on public.studio_carqr_orders for select using (user_id = auth.uid() or studio_is_admin());
revoke insert, update, delete on public.studio_carqr_paid, public.studio_carqr_orders from anon, authenticated;
insert into studio_settings(k,v) values ('carqr_price_inr','199') on conflict (k) do update set v=excluded.v;
create or replace function public.studio_carqr_state() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'price', coalesce((select v::int from studio_settings where k='carqr_price_inr'),0),
    'free_now', not studio_sub_enabled(),
    'paid', auth.uid() is not null and (studio_is_admin() or exists(select 1 from studio_carqr_paid where user_id=auth.uid()) or not studio_sub_enabled() or coalesce((select v::int from studio_settings where k='carqr_price_inr'),0) <= 0))
$$;
revoke all on function public.studio_carqr_state() from public, anon;
grant execute on function public.studio_carqr_state() to authenticated;
-- studio_admin_set_prices: 'carqr_price_inr' added to the allowed keys (applied in place).
