-- LiveCard store: pay with Razorpay (18 Dec 2026).
-- Admin pastes Key ID / Key Secret / Webhook secret on /studio/razorpay/. Secrets live in Supabase Vault only.
-- Razorpay is offered only on stores owned by an admin (LiveCard's own stores), so money goes to LiveCard's account.
alter table public.studio_store_orders
  add column if not exists rzp_order_id text,
  add column if not exists rzp_payment_id text,
  add column if not exists paid_at timestamptz;
create unique index if not exists studio_store_orders_rzp on public.studio_store_orders (rzp_order_id) where rzp_order_id is not null;

create table if not exists public.lc_rzp_cfg (
  id int primary key default 1 check (id = 1),
  key_id text,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.lc_rzp_cfg (id) values (1) on conflict do nothing;
alter table public.lc_rzp_cfg enable row level security;

create or replace function public.lc_rzp_ready() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select c.enabled and coalesce(c.key_id,'') <> '' from lc_rzp_cfg c where c.id = 1), false)
     and exists (select 1 from vault.secrets where name = 'lc_rzp_secret') $$;
revoke all on function public.lc_rzp_ready() from public, anon, authenticated;

-- is Razorpay on for this store?
create or replace function public.lc_rzp_store_ok(p_design uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select lc_rzp_ready() and exists (select 1 from studio_designs d join studio_roles r on r.user_id = d.user_id and r.role = 'admin' where d.id = p_design) $$;
revoke all on function public.lc_rzp_store_ok(uuid) from public, anon, authenticated;

create or replace function public.lc_rzp_admin_get() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c lc_rzp_cfg;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  select * into c from lc_rzp_cfg where id = 1;
  return jsonb_build_object('key_id', c.key_id, 'enabled', c.enabled,
    'secret_saved', exists (select 1 from vault.secrets where name = 'lc_rzp_secret'),
    'webhook_saved', exists (select 1 from vault.secrets where name = 'lc_rzp_webhook'),
    'ready', lc_rzp_ready(),
    'webhook_url', 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-store-pay',
    'paid', (select count(*) from studio_store_orders where paid_at is not null),
    'updated_at', c.updated_at);
end $$;
grant execute on function public.lc_rzp_admin_get() to authenticated;

create or replace function public.lc_rzp_admin_set(p_key_id text default null, p_secret text default null, p_webhook text default null, p_enabled boolean default null) returns boolean
language plpgsql security definer set search_path to 'public' as $$
declare sid uuid; k text := btrim(coalesce(p_key_id,'')); s text := btrim(coalesce(p_secret,'')); w text := btrim(coalesce(p_webhook,''));
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  if k <> '' then
    if k !~ '^rzp_(live|test)_[A-Za-z0-9]{8,30}$' then raise exception 'bad_key_id'; end if;
    update lc_rzp_cfg set key_id = k where id = 1;
  end if;
  if s <> '' then
    if length(s) < 12 or length(s) > 100 or s ~ '\s' then raise exception 'bad_secret'; end if;
    select id into sid from vault.secrets where name = 'lc_rzp_secret';
    if sid is null then perform vault.create_secret(s, 'lc_rzp_secret', 'LiveCard store Razorpay key secret');
    else perform vault.update_secret(sid, s); end if;
  end if;
  if w <> '' then
    if length(w) < 6 or length(w) > 100 or w ~ '\s' then raise exception 'bad_webhook'; end if;
    sid := null; select id into sid from vault.secrets where name = 'lc_rzp_webhook';
    if sid is null then perform vault.create_secret(w, 'lc_rzp_webhook', 'LiveCard store Razorpay webhook secret');
    else perform vault.update_secret(sid, w); end if;
  end if;
  if p_enabled is not null then update lc_rzp_cfg set enabled = p_enabled where id = 1; end if;
  update lc_rzp_cfg set updated_at = now(), updated_by = auth.uid() where id = 1;
  return true;
end $$;
grant execute on function public.lc_rzp_admin_set(text, text, text, boolean) to authenticated;

-- edge function only
create or replace function public.lc_rzp_creds() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('key_id', c.key_id, 'enabled', c.enabled,
    'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_rzp_secret' limit 1),
    'webhook', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_rzp_webhook' limit 1))
  from lc_rzp_cfg c where c.id = 1 $$;
revoke all on function public.lc_rzp_creds() from public, anon, authenticated;
grant execute on function public.lc_rzp_creds() to service_role;
grant execute on function public.lc_rzp_store_ok(uuid) to service_role;

-- public store data now tells the page whether Razorpay is on
create or replace function public.studio_store_public(p_slug text)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select case when d.id is null or st.design_id is null or not st.enabled or exists(select 1 from studio_blocks bk where bk.design_id=d.id and bk.store_off) then null else jsonb_build_object(
    'title', coalesce(nullif(d.content_json->'fields'->>'business',''), d.title),
    'name', d.content_json->'fields'->>'name',
    'logo', d.content_json->'images'->'logo'->>'url',
    'photo', d.content_json->'images'->'photo'->>'url',
    'city', d.content_json->'fields'->>'city',
    'site', coalesce(d.content_json->'style'->>'site','')='true' and not exists(select 1 from studio_blocks bk where bk.design_id=d.id and bk.site_off),
    'upi', st.upi, 'cod', st.cod, 'note', st.note,
    'rzp', lc_rzp_store_ok(d.id),
    'wa', coalesce(nullif(st.whatsapp,''), nullif(d.content_json->'fields'->>'whatsapp',''), d.content_json->'fields'->>'mobile'),
    'products', coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'price',p.price,'mrp',p.mrp,'cat',p.cat,'descr',p.descr,'img',p.img,'in',p.in_stock) order by p.sort, p.created_at)
       from studio_store_products p where p.design_id=d.id), '[]'::jsonb)) end
  from studio_designs d left join studio_store st on st.design_id=d.id
  where d.slug=p_slug and d.status='published'
$function$;

-- studio_store_order: accept p_pay='rzp' when Razorpay is on for that store (applied with a DO-block replace on the live function):
--   case when p_pay='upi' then 'upi' when p_pay='rzp' and lc_rzp_store_ok(d.id) then 'rzp' else 'cod' end
-- 18 Dec 2026 prices (John): PVC 499, NFC 999 — store products, nfc_products qr-pvc / nfc-qr-pvc, studio_settings nfc_price_inr (data change, done by SQL).

-- Same day: reuse the Razorpay keys livecard.in already has (edge secrets RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET used by studio-pay).
-- lc-store-pay action "probe" sets lc_rzp_cfg.use_env when those secrets exist; admin-page keys still win if saved.
alter table public.lc_rzp_cfg add column if not exists use_env boolean not null default false;
create or replace function public.lc_rzp_ready() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select c.enabled and ((coalesce(c.key_id,'') <> '' and exists (select 1 from vault.secrets where name = 'lc_rzp_secret')) or c.use_env)
    from lc_rzp_cfg c where c.id = 1), false) $$;
revoke all on function public.lc_rzp_ready() from public, anon, authenticated;
-- lc_rzp_admin_get also returns use_env (see live definition).

-- Same day: store orders remember the logged-in buyer (buyer_id = auth.uid()), and a card bought from an admin (LiveCard) store
-- makes that buyer Premium/Verified once paid online or confirmed by the admin (status ok/sent/done). See live lc_user_premium.
alter table public.studio_store_orders add column if not exists buyer_id uuid references auth.users(id) on delete set null;
