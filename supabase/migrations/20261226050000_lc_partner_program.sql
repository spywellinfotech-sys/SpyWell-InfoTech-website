-- LiveCard Partner Program (26 Dec 2026, John: "PROJECT: LiveCard Partner Program – Existing System Implementation").
-- Single level only. Rewards come ONLY from genuine, paid, completed LiveCard sales to a referred customer.
-- No joining fee, no reward for signup / invite. No money moves here: payouts are recorded by the admin after paying by hand.
-- Reuses: studio_ref_codes (partner code), studio_referrals (attribution), lc_notify / lc_notify_admin (push), studio_settings.
-- Reseller sales win: an order that already gives a reseller commission never gives a partner reward too.

-- ---------- backup of touched existing tables ----------
create table if not exists public.lc_backup_pp_referrals_20261226 as select * from public.studio_referrals;
create table if not exists public.lc_backup_pp_refcodes_20261226 as select * from public.studio_ref_codes;
alter table public.lc_backup_pp_referrals_20261226 enable row level security;
alter table public.lc_backup_pp_refcodes_20261226 enable row level security;
revoke all on public.lc_backup_pp_referrals_20261226, public.lc_backup_pp_refcodes_20261226 from anon, authenticated;

-- ---------- settings (admin-editable) ----------
insert into public.studio_settings(k,v) values
  ('pp_enabled','1'),          -- whole program on/off
  ('pp_hold_days','10'),       -- reward waits this many days after payment before it can be withdrawn (refund window)
  ('pp_min_withdraw','250'),   -- smallest withdrawal (₹)
  ('pp_attr_days','365'),      -- a referred customer's purchases count for this many days after they joined through the link
  ('pp_join_days','30'),       -- link / code can be applied only within this many days of the customer's signup
  ('pp_tax_pct','0'),          -- % taken off the sale amount before reward (GST etc.), 0 = full amount
  ('pp_day_limit','25')        -- more new customers than this in one day for one partner = flagged for review
on conflict (k) do nothing;

create or replace function public.lc_pp_set_int(p_k text, p_def int) returns int
language sql stable security definer set search_path to 'public' as $$
  select coalesce(nullif(regexp_replace(coalesce((select v from studio_settings where k=p_k),''),'[^0-9]','','g'),'')::int, p_def) $$;
revoke all on function public.lc_pp_set_int(text,int) from public, anon, authenticated;

create or replace function public.lc_pp_on() returns boolean
language sql stable security definer set search_path to 'public' as $$ select coalesce((select v from studio_settings where k='pp_enabled'),'1') = '1' $$;
revoke all on function public.lc_pp_on() from public, anon, authenticated;

-- ---------- tables ----------
create table if not exists public.lc_pp_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.studio_referrals add column if not exists source text;        -- link | code | admin | (null = before Partner Program)
alter table public.studio_referrals add column if not exists ip_h text;

create table if not exists public.lc_pp_attr_log (
  id bigserial primary key,
  customer_id uuid not null,
  old_partner uuid, new_partner uuid,
  action text not null,           -- set | reassign | remove
  source text, reason text,
  by_user uuid,
  at timestamptz not null default now()
);
create index if not exists lc_pp_attr_log_c on public.lc_pp_attr_log(customer_id, at desc);

create table if not exists public.lc_pp_rules (
  cat text primary key,
  label text not null,
  kind text not null default 'pct' check (kind in ('pct','fixed')),
  value numeric(10,2) not null default 0 check (value >= 0 and value <= 100000),
  active boolean not null default true,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.lc_pp_rules(cat,label,kind,value,active,sort) values
  ('digital_upgrade','Digital Card Upgrade','pct',20,true,1),
  ('mini_website','Mini Website','pct',15,true,2),
  ('pvc','PVC Card','pct',15,true,3),
  ('nfc','NFC Card','pct',15,true,4),
  ('qr_stand','QR Stand / Sticker','pct',15,true,5),
  ('business_website','Business Website','pct',10,true,6),
  ('renewal','Eligible Renewal','pct',10,true,7),
  ('invitation','Digital Invitation','pct',10,true,8)
on conflict (cat) do nothing;

-- which store product is which category (LiveCard's own store); others fall back to name match
create table if not exists public.lc_pp_product_map (
  product_id uuid primary key,
  cat text not null references public.lc_pp_rules(cat)
);
insert into public.lc_pp_product_map(product_id,cat)
  select id, case when name ilike '%nfc%' then 'nfc' when name ilike '%stand%' or name ilike '%sticker%' or name ilike '%qr%' then 'qr_stand' else 'pvc' end
  from public.studio_store_products where public.studio_owner_is_admin(design_id)
on conflict (product_id) do nothing;

create table if not exists public.lc_pp_campaigns (
  id bigserial primary key,
  name text not null,
  cat text not null references public.lc_pp_rules(cat),
  kind text not null default 'pct' check (kind in ('pct','fixed')),
  value numeric(10,2) not null check (value >= 0 and value <= 100000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.lc_pp_rewards (
  id bigserial primary key,
  source_key text not null unique,          -- store:<order id> | pub:<rzp order> | manual:<id>  (idempotency: one reward per sale)
  partner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid,
  source text not null check (source in ('store','digital')),
  order_id bigint,
  design_id uuid,
  order_code text,
  product text,
  sale_inr int not null default 0 check (sale_inr >= 0),
  base_inr int not null default 0 check (base_inr >= 0),
  reward_inr int not null check (reward_inr > 0 and reward_inr <= 1000000),
  calc jsonb not null default '[]'::jsonb,  -- per line: cat, amount, kind, value, campaign, reward
  status text not null default 'pending' check (status in ('pending','approved','reversed')),
  hold_until timestamptz,
  flags text[] not null default '{}',
  approved_at timestamptz,
  reversed_at timestamptz,
  reverse_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lc_pp_rewards_p on public.lc_pp_rewards(partner_id, created_at desc);
create index if not exists lc_pp_rewards_s on public.lc_pp_rewards(status, hold_until);
create index if not exists lc_pp_rewards_o on public.lc_pp_rewards(order_id);

create table if not exists public.lc_pp_payout_info (
  user_id uuid primary key references auth.users(id) on delete cascade,
  method text not null check (method in ('upi','bank')),
  name text not null,
  upi text, bank_acct text, ifsc text,
  updated_at timestamptz not null default now()
);

create table if not exists public.lc_pp_withdrawals (
  id bigserial primary key,
  partner_id uuid not null references auth.users(id) on delete cascade,
  amount_inr int not null check (amount_inr > 0 and amount_inr <= 1000000),
  method text not null,
  pay_to jsonb not null,
  status text not null default 'requested' check (status in ('requested','approved','paid','rejected')),
  admin_note text, pay_ref text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz, paid_at timestamptz, decided_by uuid
);
create index if not exists lc_pp_withdrawals_p on public.lc_pp_withdrawals(partner_id, requested_at desc);
create unique index if not exists lc_pp_withdrawals_open on public.lc_pp_withdrawals(partner_id) where status in ('requested','approved');

create table if not exists public.lc_pp_audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb, after jsonb,
  note text
);
create index if not exists lc_pp_audit_at on public.lc_pp_audit(at desc);

alter table public.lc_pp_profiles enable row level security;
alter table public.lc_pp_attr_log enable row level security;
alter table public.lc_pp_rules enable row level security;
alter table public.lc_pp_product_map enable row level security;
alter table public.lc_pp_campaigns enable row level security;
alter table public.lc_pp_rewards enable row level security;
alter table public.lc_pp_payout_info enable row level security;
alter table public.lc_pp_withdrawals enable row level security;
alter table public.lc_pp_audit enable row level security;
revoke all on public.lc_pp_profiles, public.lc_pp_attr_log, public.lc_pp_rules, public.lc_pp_product_map, public.lc_pp_campaigns,
  public.lc_pp_rewards, public.lc_pp_payout_info, public.lc_pp_withdrawals, public.lc_pp_audit from anon, authenticated;
-- read-only own rows (all writes go through the checked functions below)
create policy pp_prof_own on public.lc_pp_profiles for select to authenticated using (user_id = auth.uid() or public.studio_is_admin());
create policy pp_rew_own on public.lc_pp_rewards for select to authenticated using (partner_id = auth.uid() or public.studio_is_admin());
create policy pp_wd_own on public.lc_pp_withdrawals for select to authenticated using (partner_id = auth.uid() or public.studio_is_admin());
create policy pp_pay_own on public.lc_pp_payout_info for select to authenticated using (user_id = auth.uid() or public.studio_is_admin());
create policy pp_rules_read on public.lc_pp_rules for select to authenticated using (true);
grant select on public.lc_pp_profiles, public.lc_pp_rewards, public.lc_pp_withdrawals, public.lc_pp_payout_info, public.lc_pp_rules to authenticated;

-- audit log is append-only; reward amounts can never change after they are written
create or replace function public.lc_pp_audit_guard() returns trigger language plpgsql as $$
begin raise exception 'lc_pp_audit is append-only'; end $$;
drop trigger if exists lc_pp_audit_ro on public.lc_pp_audit;
create trigger lc_pp_audit_ro before update or delete on public.lc_pp_audit for each row execute function public.lc_pp_audit_guard();

create or replace function public.lc_pp_reward_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'rewards are never deleted; reverse them instead'; end if;
  if new.reward_inr <> old.reward_inr or new.base_inr <> old.base_inr or new.sale_inr <> old.sale_inr or new.partner_id <> old.partner_id
     or new.source_key <> old.source_key or new.calc <> old.calc then
    raise exception 'reward amounts and partner cannot be changed';
  end if;
  if old.status = 'reversed' and new.status <> 'reversed' then raise exception 'a reversed reward stays reversed'; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists lc_pp_reward_ro on public.lc_pp_rewards;
create trigger lc_pp_reward_ro before update or delete on public.lc_pp_rewards for each row execute function public.lc_pp_reward_guard();

create or replace function public.lc_pp_wd_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'withdrawals are never deleted'; end if;
  if new.amount_inr <> old.amount_inr or new.partner_id <> old.partner_id then raise exception 'withdrawal amount cannot be changed'; end if;
  if old.status in ('paid','rejected') and new.status <> old.status then raise exception 'closed withdrawal'; end if;
  return new;
end $$;
drop trigger if exists lc_pp_wd_ro on public.lc_pp_withdrawals;
create trigger lc_pp_wd_ro before update or delete on public.lc_pp_withdrawals for each row execute function public.lc_pp_wd_guard();

create or replace function public.lc_pp_log(p_action text, p_entity text, p_id text, p_before jsonb, p_after jsonb, p_note text default null) returns void
language sql security definer set search_path to 'public' as $$
  insert into lc_pp_audit(actor,action,entity,entity_id,before,after,note) values (auth.uid(),p_action,p_entity,p_id,p_before,p_after,p_note) $$;
revoke all on function public.lc_pp_log(text,text,text,jsonb,jsonb,text) from public, anon, authenticated;

-- ---------- codes + profiles ----------
create or replace function public.lc_pp_newcode() returns text
language plpgsql volatile security definer set search_path to 'public' as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; b bytea;
begin
  loop
    b := extensions.gen_random_bytes(8); c := '';
    for i in 0..7 loop c := c || substr(a, (get_byte(b,i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from studio_ref_codes where code = c);
  end loop;
  return c;
end $$;
revoke all on function public.lc_pp_newcode() from public, anon, authenticated;

create or replace function public.lc_pp_ensure(p_user uuid) returns text
language plpgsql security definer set search_path to 'public' as $$
declare c text; i int := 0;
begin
  if p_user is null then return null; end if;
  insert into lc_pp_profiles(user_id) values (p_user) on conflict do nothing;
  select code into c from studio_ref_codes where user_id = p_user;
  while c is null and i < 5 loop
    i := i + 1;
    begin insert into studio_ref_codes(user_id, code) values (p_user, lc_pp_newcode()) returning code into c;
    exception when unique_violation then select code into c from studio_ref_codes where user_id = p_user; end;
  end loop;
  return c;
end $$;
revoke all on function public.lc_pp_ensure(uuid) from public, anon, authenticated;

create or replace function public.lc_pp_signup_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  begin
    perform lc_pp_ensure(new.id);
    if lc_pp_on() then
      perform lc_notify(new.id, 'partner', 'आपका Partner खाता चालू है', 'अपना शेयर लिंक भेजें। आपके लिंक से कोई ख़रीदे तो बिक्री पर इनाम मिलेगा।', '/studio/partner/', null);
    end if;
  exception when others then raise warning 'lc_pp_signup failed: %', sqlerrm; end;   -- never block a signup
  return null;
end $$;
drop trigger if exists lc_pp_signup on auth.users;
create trigger lc_pp_signup after insert on auth.users for each row execute function public.lc_pp_signup_trg();

-- existing users: profile + code (old 6-character codes are kept so links already shared keep working)
do $$ declare u uuid; begin for u in select id from auth.users loop perform public.lc_pp_ensure(u); end loop; end $$;
update public.studio_referrals set source = 'legacy' where source is null;

-- ---------- helpers ----------
create or replace function public.lc_pp_mask(p_user uuid) returns text
language sql stable security definer set search_path to 'public' as $$
  select coalesce(nullif(
    btrim(split_part(btrim(coalesce(p.full_name,'')),' ',1) ||
      case when split_part(btrim(coalesce(p.full_name,'')),' ',2) <> '' then ' ' || left(split_part(btrim(p.full_name),' ',2),1) || '.' else '' end), ''), 'ग्राहक')
  from (select 1) x left join studio_profiles p on p.id = p_user $$;
revoke all on function public.lc_pp_mask(uuid) from public, anon, authenticated;

create or replace function public.lc_pp_phone(p_user uuid) returns text
language sql stable security definer set search_path to 'public' as $$
  select nullif(right(regexp_replace(coalesce((select phone from studio_profiles where id = p_user), (select phone from auth.users where id = p_user), ''),'\D','','g'),10),'') $$;
revoke all on function public.lc_pp_phone(uuid) from public, anon, authenticated;

-- reward for one line: campaign running now beats the base rule
create or replace function public.lc_pp_line(p_cat text, p_amount int, p_qty int, p_at timestamptz) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare r lc_pp_rules; c lc_pp_campaigns; k text; v numeric; base int; rw int; tax int := least(greatest(lc_pp_set_int('pp_tax_pct',0),0),50);
begin
  select * into r from lc_pp_rules where cat = p_cat;
  if not found then return jsonb_build_object('cat',p_cat,'amount',p_amount,'reward',0,'why','no_rule'); end if;
  select * into c from lc_pp_campaigns where cat = p_cat and active and p_at >= starts_at and p_at < ends_at order by value desc, id desc limit 1;
  if found then k := c.kind; v := c.value;
  elsif r.active then k := r.kind; v := r.value;
  else return jsonb_build_object('cat',p_cat,'amount',p_amount,'reward',0,'why','off'); end if;
  base := floor(greatest(coalesce(p_amount,0),0) * (100 - tax) / 100.0)::int;
  rw := case when k = 'pct' then floor(base * least(v,100) / 100.0)::int else floor(v * greatest(coalesce(p_qty,1),1))::int end;
  rw := least(rw, base);   -- never more than the sale itself
  return jsonb_build_object('cat',p_cat,'label',r.label,'amount',p_amount,'base',base,'qty',p_qty,'kind',k,'value',v,
                            'campaign',case when c.id is not null then c.name end,'reward',greatest(rw,0));
end $$;
revoke all on function public.lc_pp_line(text,int,int,timestamptz) from public, anon, authenticated;

-- who referred this customer, if the attribution is still valid at p_at
create or replace function public.lc_pp_partner_of(p_customer uuid, p_at timestamptz) returns uuid
language sql stable security definer set search_path to 'public' as $$
  select r.referrer_id from studio_referrals r join lc_pp_profiles p on p.user_id = r.referrer_id and p.active
   where r.referred_id = p_customer and r.referrer_id <> p_customer
     and p_at <= r.created_at + make_interval(days => lc_pp_set_int('pp_attr_days',365)) $$;
revoke all on function public.lc_pp_partner_of(uuid,timestamptz) from public, anon, authenticated;

create or replace function public.lc_pp_flags(p_partner uuid, p_customer uuid, p_mobile text) returns text[]
language plpgsql stable security definer set search_path to 'public' as $$
declare f text[] := '{}'; pp text := lc_pp_phone(p_partner); cp text := lc_pp_phone(p_customer); m text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10);
begin
  if pp is not null and (pp = cp or pp = m) then f := f || 'same_mobile'; end if;
  if exists (select 1 from studio_referrals r where r.referred_id = p_customer and r.ip_h is not null
             and exists (select 1 from studio_referrals r2 where r2.referrer_id = r.referrer_id and r2.ip_h = r.ip_h and r2.referred_id <> r.referred_id)) then f := f || 'same_device'; end if;
  if (select count(*) from studio_referrals where referrer_id = p_partner and created_at > now() - interval '1 day') > lc_pp_set_int('pp_day_limit',25) then f := f || 'many_signups'; end if;
  return f;
end $$;
revoke all on function public.lc_pp_flags(uuid,uuid,text) from public, anon, authenticated;

-- ---------- attribution ----------
create or replace function public.lc_pp_attach(p_customer uuid, p_code text, p_source text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare cd text := upper(btrim(coalesce(p_code,''))); rid uuid; created timestamptz; ip text; iph text;
begin
  if p_customer is null then return jsonb_build_object('error','login'); end if;
  if not lc_pp_on() then return jsonb_build_object('error','off'); end if;
  if cd !~ '^[A-Z0-9]{4,10}$' then return jsonb_build_object('error','bad_code'); end if;
  if exists (select 1 from studio_referrals where referred_id = p_customer) then return jsonb_build_object('error','already'); end if;
  select user_id into rid from studio_ref_codes where code = cd;
  if rid is null then return jsonb_build_object('error','bad_code'); end if;
  if rid = p_customer then return jsonb_build_object('error','self'); end if;
  if not exists (select 1 from lc_pp_profiles where user_id = rid and active) then return jsonb_build_object('error','bad_code'); end if;
  select u.created_at into created from auth.users u where u.id = p_customer;
  if created < now() - make_interval(days => lc_pp_set_int('pp_join_days',30)) then return jsonb_build_object('error','too_late'); end if;
  if exists (select 1 from studio_store_orders where buyer_id = p_customer and (paid_at is not null or status in ('ok','sent','done','paid')))
     or exists (select 1 from studio_pub_orders where user_id = p_customer and (paid_at is not null or status = 'paid')) then
    return jsonb_build_object('error','too_late'); end if;
  if lc_pp_phone(rid) is not null and lc_pp_phone(rid) = lc_pp_phone(p_customer) then return jsonb_build_object('error','self'); end if;
  if exists (select 1 from studio_referrals where referred_id = rid and referrer_id = p_customer) then return jsonb_build_object('error','self'); end if;  -- no A<->B loops
  begin
    ip := btrim(split_part(coalesce(current_setting('request.headers',true)::json->>'cf-connecting-ip', current_setting('request.headers',true)::json->>'x-forwarded-for',''),',',1));
  exception when others then ip := ''; end;
  if coalesce(ip,'') <> '' then iph := left(md5('lcpp:'||ip),16); end if;
  insert into studio_referrals(referred_id, referrer_id, source, ip_h) values (p_customer, rid, coalesce(p_source,'link'), iph) on conflict do nothing;
  if not found then return jsonb_build_object('error','already'); end if;
  insert into lc_pp_attr_log(customer_id, new_partner, action, source, by_user) values (p_customer, rid, 'set', coalesce(p_source,'link'), auth.uid());
  perform lc_notify(rid, 'partner', 'नया ग्राहक जुड़ा', lc_pp_mask(p_customer) || ' आपके लिंक से LiveCard पर जुड़े। उनकी ख़रीद पर आपको इनाम मिलेगा।', '/studio/partner/#customers', null);
  return jsonb_build_object('ok', true, 'partner', lc_pp_mask(rid));
end $$;
revoke all on function public.lc_pp_attach(uuid,text,text) from public, anon, authenticated;

create or replace function public.lc_pp_apply(p_code text, p_source text default 'link') returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  return lc_pp_attach(auth.uid(), p_code, case when p_source = 'code' then 'code' else 'link' end);
end $$;
revoke all on function public.lc_pp_apply(text,text) from public, anon;
grant execute on function public.lc_pp_apply(text,text) to authenticated;

-- old Refer & Earn entry point now goes through the same checks
create or replace function public.studio_ref_apply(p_code text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin return lc_pp_attach(auth.uid(), p_code, 'code'); end $$;
revoke all on function public.studio_ref_apply(text) from public, anon;
grant execute on function public.studio_ref_apply(text) to authenticated;

-- old plan-discount wallet reward stops while the Partner Program runs (no double reward on the same payment)
create or replace function public.studio_ref_reward(p_user uuid, p_paid integer) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare rf studio_referrals; pct int; r int := 0;
begin
  if lc_pp_on() then return 0; end if;
  if coalesce((select v from studio_settings where k='ref_enabled'),'1') <> '1' then return 0; end if;
  select * into rf from studio_referrals where referred_id=p_user and first_paid_at is null for update;
  if not found then return 0; end if;
  begin pct := (select nullif(v,'')::int from studio_settings where k='ref_pct'); exception when others then pct := 20; end;
  r := floor(coalesce(p_paid,0) * least(greatest(coalesce(pct,20),0),100) / 100.0)::int;
  if r >= 1 then insert into studio_wallet(user_id,amount,kind,note) values (rf.referrer_id,r,'referral','दोस्त का पहला भुगतान'); end if;
  update studio_referrals set first_paid_at=now(), reward=r where referred_id=p_user;
  return r;
end $$;
revoke all on function public.studio_ref_reward(uuid,integer) from public, anon, authenticated;
grant execute on function public.studio_ref_reward(uuid,integer) to service_role;

-- public: first name of the partner behind a code (landing page "X ने आपको बुलाया")
create or replace function public.lc_pp_ref_info(p_code text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare rid uuid;
begin
  if not lc_pp_on() then return jsonb_build_object('ok',false); end if;
  select c.user_id into rid from studio_ref_codes c join lc_pp_profiles p on p.user_id = c.user_id and p.active where c.code = upper(btrim(coalesce(p_code,'')));
  if rid is null then return jsonb_build_object('ok',false); end if;
  return jsonb_build_object('ok',true,'name',split_part(lc_pp_mask(rid),' ',1));
end $$;
revoke all on function public.lc_pp_ref_info(text) from public;
grant execute on function public.lc_pp_ref_info(text) to anon, authenticated;

-- ---------- reward engine: store orders ----------
create or replace function public.lc_pp_order_state(o studio_store_orders) returns text
language sql immutable as $$
  select case when lower(coalesce(o.status,'')) in ('cancel','cancelled','canceled','refunded','refund','failed','returned','chargeback') then 'cancelled'
              when o.paid_at is not null or lower(coalesce(o.status,'')) in ('ok','sent','done','paid') or o.ship_status in ('shipped','delivered') then 'earned'
              else 'pending' end $$;

create or replace function public.lc_pp_reverse(p_id bigint, p_reason text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare r lc_pp_rewards;
begin
  select * into r from lc_pp_rewards where id = p_id for update;
  if not found or r.status = 'reversed' then return; end if;
  update lc_pp_rewards set status = 'reversed', reversed_at = now(), reverse_reason = left(coalesce(p_reason,''),200) where id = p_id;
  perform lc_pp_log('reverse','reward',p_id::text,jsonb_build_object('status',r.status),jsonb_build_object('status','reversed'),p_reason);
  perform lc_notify(r.partner_id, 'partner', 'इनाम वापस हुआ', '₹' || r.reward_inr || ' का इनाम वापस हुआ (' || coalesce(r.product,'ऑर्डर') || ': ' || coalesce(p_reason,'ऑर्डर रद्द/रिफ़ंड') || ')।', '/studio/partner/#earnings', null);
end $$;
revoke all on function public.lc_pp_reverse(bigint,text) from public, anon, authenticated;

create or replace function public.lc_pp_sync_order(p_order bigint) returns void
language plpgsql security definer set search_path to 'public' as $$
declare o studio_store_orders; st text; r lc_pp_rewards; pid uuid; it jsonb; cat text; ln jsonb; lines jsonb := '[]'::jsonb; tot int := 0; sale int := 0; q int; amt int; fl text[]; nid bigint; names text := '';
begin
  select * into o from studio_store_orders where id = p_order;
  if not found or o.design_id is null or not studio_owner_is_admin(o.design_id) then return; end if;   -- LiveCard's own store only
  st := lc_pp_order_state(o);
  select * into r from lc_pp_rewards where source_key = 'store:' || p_order;
  if found then
    if st = 'cancelled' and r.status <> 'reversed' then perform lc_pp_reverse(r.id, 'ऑर्डर रद्द / रिफ़ंड'); end if;
    return;
  end if;
  if st <> 'earned' or coalesce(o.is_test,false) or o.buyer_id is null or not lc_pp_on() then return; end if;
  if exists (select 1 from lc_reseller_sales where order_id = p_order) or lc_rs_is(o.buyer_id) then return; end if;   -- reseller commission wins
  pid := lc_pp_partner_of(o.buyer_id, coalesce(o.paid_at, o.created_at));
  if pid is null or pid = o.buyer_id then return; end if;
  for it in select * from jsonb_array_elements(coalesce(o.items,'[]'::jsonb)) loop
    q := greatest(coalesce((it->>'q')::int,1),1);
    amt := greatest(coalesce((it->>'price')::int,0),0) * q;
    select m.cat into cat from lc_pp_product_map m where m.product_id::text = it->>'id';
    if cat is null then cat := case when (it->>'name') ilike '%nfc%' then 'nfc' when (it->>'name') ilike '%pvc%' or (it->>'name') ilike '%card%' then 'pvc'
                                  when (it->>'name') ilike '%stand%' or (it->>'name') ilike '%sticker%' then 'qr_stand' end; end if;
    sale := sale + amt;
    if cat is null then continue; end if;
    ln := lc_pp_line(cat, amt, q, coalesce(o.paid_at, o.created_at)) || jsonb_build_object('name', it->>'name');
    lines := lines || ln; tot := tot + coalesce((ln->>'reward')::int,0);
    names := names || case when names = '' then '' else ', ' end || coalesce(it->>'name','') || case when q > 1 then ' × ' || q else '' end;
  end loop;
  if tot < 1 then return; end if;
  fl := lc_pp_flags(pid, o.buyer_id, o.cust_mobile);
  insert into lc_pp_rewards(source_key, partner_id, customer_id, source, order_id, design_id, order_code, product, sale_inr, base_inr, reward_inr, calc, status, hold_until, flags)
  values ('store:' || p_order, pid, o.buyer_id, 'store', p_order, o.print_design_id, o.code, left(names,120), coalesce(o.total, sale),
          (select coalesce(sum((x->>'base')::int),0) from jsonb_array_elements(lines) x), tot, lines, 'pending',
          coalesce(o.paid_at, now()) + make_interval(days => lc_pp_set_int('pp_hold_days',10)), fl)
  on conflict (source_key) do nothing returning id into nid;
  if nid is null then return; end if;
  perform lc_pp_log('create','reward',nid::text,null,jsonb_build_object('order',o.code,'reward',tot,'partner',pid,'flags',fl),null);
  perform lc_notify(pid, 'partner', 'बिक्री पर इनाम: ₹' || tot, lc_pp_mask(o.buyer_id) || ' ने ' || left(names,60) || ' ख़रीदा। इनाम ' || lc_pp_set_int('pp_hold_days',10) || ' दिन बाद निकाल सकते हैं।', '/studio/partner/#earnings', null);
  perform lc_notify_admin('partner', 'Partner इनाम ₹' || tot || coalesce(' · ' || o.code,''), lc_pp_mask(pid) || ' के ग्राहक की ख़रीद' || case when array_length(fl,1) > 0 then ' · ⚠️ जाँचें' else '' end, '/studio/partners/#rewards', null);
end $$;
revoke all on function public.lc_pp_sync_order(bigint) from public, anon, authenticated;

create or replace function public.lc_pp_order_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  begin perform lc_pp_sync_order(new.id);
  exception when others then raise warning 'lc_pp_sync_order % failed: %', new.id, sqlerrm; end;   -- never block an order
  return null;
end $$;
-- name sorts after lc_rs_order, so the reseller row (if any) is written first
drop trigger if exists lc_zpp_order on public.studio_store_orders;
create trigger lc_zpp_order after insert or update on public.studio_store_orders for each row execute function public.lc_pp_order_trg();

-- ---------- reward engine: digital (paid card plans, invitations) ----------
create or replace function public.lc_pp_sync_digital(p_key text, p_user uuid, p_design uuid, p_amount int, p_plan text, p_at timestamptz, p_cancel boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare r lc_pp_rewards; pid uuid; d record; cat text; ln jsonb; tot int; nid bigint; fl text[]; nm text;
begin
  select * into r from lc_pp_rewards where source_key = p_key;
  if found then
    if p_cancel and r.status <> 'reversed' then perform lc_pp_reverse(r.id, 'भुगतान वापस / रद्द'); end if;
    return;
  end if;
  if p_cancel or not lc_pp_on() or p_user is null or coalesce(p_amount,0) < 1 then return; end if;
  if lc_rs_is(p_user) then return; end if;
  if exists (select 1 from lc_reseller_sales where kind = 'invitation' and design_id = p_design) then return; end if;   -- reseller commission wins
  pid := lc_pp_partner_of(p_user, p_at);
  if pid is null then return; end if;
  select id, product_type, title into d from studio_designs where id = p_design;
  if d.product_type = 'invitation' then cat := 'invitation'; nm := 'डिजिटल इन्विटेशन';
  elsif p_plan is not null and exists (select 1 from lc_pp_rewards where design_id = p_design and source = 'digital' and status <> 'reversed') then cat := 'renewal'; nm := 'प्लान रिन्यूअल';
  else cat := 'digital_upgrade'; nm := 'डिजिटल कार्ड अपग्रेड'; end if;
  ln := lc_pp_line(cat, p_amount, 1, p_at);
  tot := coalesce((ln->>'reward')::int,0);
  if tot < 1 then return; end if;
  fl := lc_pp_flags(pid, p_user, null);
  insert into lc_pp_rewards(source_key, partner_id, customer_id, source, design_id, product, sale_inr, base_inr, reward_inr, calc, status, hold_until, flags)
  values (p_key, pid, p_user, 'digital', p_design, nm, p_amount, coalesce((ln->>'base')::int,0), tot, jsonb_build_array(ln), 'pending',
          coalesce(p_at, now()) + make_interval(days => lc_pp_set_int('pp_hold_days',10)), fl)
  on conflict (source_key) do nothing returning id into nid;
  if nid is null then return; end if;
  perform lc_pp_log('create','reward',nid::text,null,jsonb_build_object('key',p_key,'reward',tot,'partner',pid,'flags',fl),null);
  perform lc_notify(pid, 'partner', 'बिक्री पर इनाम: ₹' || tot, lc_pp_mask(p_user) || ' ने ' || nm || ' लिया।', '/studio/partner/#earnings', null);
  perform lc_notify_admin('partner', 'Partner इनाम ₹' || tot, lc_pp_mask(pid) || ' · ' || nm, '/studio/partners/#rewards', null);
end $$;
revoke all on function public.lc_pp_sync_digital(text,uuid,uuid,int,text,timestamptz,boolean) from public, anon, authenticated;

create or replace function public.lc_pp_pub_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  begin
    if new.paid_at is not null or new.status = 'paid' or lower(coalesce(new.status,'')) in ('refunded','refund','cancelled') then
      perform lc_pp_sync_digital('pub:' || new.rzp_order_id, new.user_id, new.design_id, (coalesce(new.amount_paise,0)/100)::int, new.plan,
                                 coalesce(new.paid_at, now()), lower(coalesce(new.status,'')) in ('refunded','refund','cancelled'));
    end if;
  exception when others then raise warning 'lc_pp_pub_trg failed: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists lc_zpp_pub on public.studio_pub_orders;
create trigger lc_zpp_pub after insert or update of status, paid_at on public.studio_pub_orders for each row execute function public.lc_pp_pub_trg();

create or replace function public.lc_pp_manual_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  begin
    if lower(coalesce(new.status,'')) in ('approved','ok','paid','done','accepted','refunded') then
      perform lc_pp_sync_digital('manual:' || new.id, new.user_id, new.design_id, coalesce(new.amount,0), new.plan,
                                 coalesce(new.decided_at, now()), lower(coalesce(new.status,'')) = 'refunded');
    end if;
  exception when others then raise warning 'lc_pp_manual_trg failed: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists lc_zpp_manual on public.studio_manual_pays;
create trigger lc_zpp_manual after update of status on public.studio_manual_pays for each row execute function public.lc_pp_manual_trg();

-- ---------- pending -> approved after the hold period (cron) ----------
create or replace function public.lc_pp_tick() returns int
language plpgsql security definer set search_path to 'public' as $$
declare r lc_pp_rewards; n int := 0; o studio_store_orders;
begin
  for r in select * from lc_pp_rewards where status = 'pending' and hold_until <= now() and coalesce(array_length(flags,1),0) = 0 order by id limit 200 for update skip locked loop
    if r.order_id is not null then
      select * into o from studio_store_orders where id = r.order_id;
      if not found or lc_pp_order_state(o) = 'cancelled' then perform lc_pp_reverse(r.id, 'ऑर्डर रद्द / रिफ़ंड'); continue; end if;
      if lc_pp_order_state(o) <> 'earned' then continue; end if;
    end if;
    update lc_pp_rewards set status = 'approved', approved_at = now() where id = r.id;
    insert into lc_pp_audit(actor,action,entity,entity_id,before,after,note) values (null,'approve','reward',r.id::text,'{"status":"pending"}','{"status":"approved"}','hold period over');
    perform lc_notify(r.partner_id, 'partner', '₹' || r.reward_inr || ' का इनाम पक्का हुआ', 'अब यह रक़म निकाली जा सकती है।', '/studio/partner/#withdraw', null);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.lc_pp_tick() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'lc-pp-tick';
select cron.schedule('lc-pp-tick', '*/15 * * * *', $$select public.lc_pp_tick()$$);

-- ---------- balances ----------
create or replace function public.lc_pp_bal(p_user uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with rw as (select status, sum(reward_inr) s, count(*) n from lc_pp_rewards where partner_id = p_user group by status),
       wd as (select status, sum(amount_inr) s from lc_pp_withdrawals where partner_id = p_user group by status)
  select jsonb_build_object(
    'pending', coalesce((select s from rw where status='pending'),0),
    'approved', coalesce((select s from rw where status='approved'),0),
    'reversed', coalesce((select s from rw where status='reversed'),0),
    'total', coalesce((select sum(s) from rw where status <> 'reversed'),0),
    'sales', coalesce((select sum(n) from rw where status <> 'reversed'),0),
    'withdrawn', coalesce((select s from wd where status='paid'),0),
    'in_process', coalesce((select sum(s) from wd where status in ('requested','approved')),0),
    'available', greatest(coalesce((select s from rw where status='approved'),0) - coalesce((select sum(s) from wd where status in ('requested','approved','paid')),0), 0),
    'net', coalesce((select s from rw where status='approved'),0) - coalesce((select sum(s) from wd where status in ('requested','approved','paid')),0)) $$;
revoke all on function public.lc_pp_bal(uuid) from public, anon, authenticated;

-- ---------- partner (user) RPCs ----------
create or replace function public.lc_pp_me() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); c text; p lc_pp_profiles; pi lc_pp_payout_info; rf studio_referrals;
begin
  if me is null then return jsonb_build_object('error','login'); end if;
  c := lc_pp_ensure(me);
  select * into p from lc_pp_profiles where user_id = me;
  select * into pi from lc_pp_payout_info where user_id = me;
  select * into rf from studio_referrals where referred_id = me;
  return jsonb_build_object(
    'enabled', lc_pp_on(), 'active', p.active, 'code', c, 'since', p.created_at,
    'name', lc_pp_mask(me),
    'link', 'https://livecard.in/join/?r=' || c,
    'customers', (select count(*) from studio_referrals where referrer_id = me),
    'buyers', (select count(distinct customer_id) from lc_pp_rewards where partner_id = me and status <> 'reversed'),
    'bal', lc_pp_bal(me),
    'hold_days', lc_pp_set_int('pp_hold_days',10), 'min_withdraw', lc_pp_set_int('pp_min_withdraw',250),
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('cat',cat,'label',label,'kind',kind,'value',value) order by sort),'[]') from lc_pp_rules where active),
    'campaigns', (select coalesce(jsonb_agg(jsonb_build_object('name',name,'cat',cat,'kind',kind,'value',value,'ends',ends_at)),'[]') from lc_pp_campaigns where active and now() between starts_at and ends_at),
    'payout', case when pi.user_id is null then null else jsonb_build_object('method',pi.method,'name',pi.name,
               'upi',pi.upi,'acct',case when pi.bank_acct is null then null else 'XXXX' || right(pi.bank_acct,4) end,'ifsc',pi.ifsc) end,
    'referred_by', case when rf.referrer_id is null then null else lc_pp_mask(rf.referrer_id) end,
    'can_apply', rf.referrer_id is null and (select created_at from auth.users where id = me) > now() - make_interval(days => lc_pp_set_int('pp_join_days',30)),
    'open_wd', (select row_to_json(w)::jsonb from (select id, amount_inr, status, requested_at from lc_pp_withdrawals where partner_id = me and status in ('requested','approved') limit 1) w));
end $$;
revoke all on function public.lc_pp_me() from public, anon;
grant execute on function public.lc_pp_me() to authenticated;

create or replace function public.lc_pp_my_customers() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(x order by x->>'at' desc),'[]'::jsonb) from (
    select jsonb_build_object('n', lc_pp_mask(r.referred_id), 'at', r.created_at, 'via', coalesce(r.source,'legacy'),
      'valid', r.created_at + make_interval(days => lc_pp_set_int('pp_attr_days',365)) > now(),
      'until', r.created_at + make_interval(days => lc_pp_set_int('pp_attr_days',365)),
      'buys', (select count(*) from lc_pp_rewards w where w.partner_id = r.referrer_id and w.customer_id = r.referred_id and w.status <> 'reversed'),
      'earned', (select coalesce(sum(reward_inr),0) from lc_pp_rewards w where w.partner_id = r.referrer_id and w.customer_id = r.referred_id and w.status <> 'reversed'),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('p',product,'at',created_at,'s',status) order by created_at desc),'[]') from lc_pp_rewards w where w.partner_id = r.referrer_id and w.customer_id = r.referred_id)) x
    from studio_referrals r where r.referrer_id = auth.uid() order by r.created_at desc limit 500) z $$;
revoke all on function public.lc_pp_my_customers() from public, anon;
grant execute on function public.lc_pp_my_customers() to authenticated;

-- earnings list; "paid" = covered by paid withdrawals, oldest approved first
create or replace function public.lc_pp_my_earnings() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with paid as (select coalesce(sum(amount_inr),0) s from lc_pp_withdrawals where partner_id = auth.uid() and status = 'paid'),
  r as (select w.*, sum(case when w.status='approved' then w.reward_inr else 0 end) over (order by coalesce(w.approved_at,w.created_at), w.id) cum
          from lc_pp_rewards w where w.partner_id = auth.uid())
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'ref',coalesce(r.order_code,'D-'||r.id),'p',r.product,'sale',r.sale_inr,'reward',r.reward_inr,
     'st', case when r.status='approved' and r.cum <= (select s from paid) then 'paid' else r.status end,
     'at',r.created_at,'hold',r.hold_until,'review',coalesce(array_length(r.flags,1),0) > 0 and r.status='pending',
     'why',r.reverse_reason,'calc',r.calc,'c',lc_pp_mask(r.customer_id)) order by r.created_at desc),'[]'::jsonb) from r $$;
revoke all on function public.lc_pp_my_earnings() from public, anon;
grant execute on function public.lc_pp_my_earnings() to authenticated;

create or replace function public.lc_pp_my_withdrawals() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'amt',amount_inr,'m',method,'st',status,'at',requested_at,'paid',paid_at,'ref',pay_ref,'note',admin_note) order by requested_at desc),'[]'::jsonb)
  from lc_pp_withdrawals where partner_id = auth.uid() $$;
revoke all on function public.lc_pp_my_withdrawals() from public, anon;
grant execute on function public.lc_pp_my_withdrawals() to authenticated;

create or replace function public.lc_pp_payout_set(p_method text, p_name text, p_upi text default null, p_acct text default null, p_ifsc text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); nm text := left(btrim(coalesce(p_name,'')),80); u text := lower(btrim(coalesce(p_upi,''))); a text := regexp_replace(coalesce(p_acct,''),'\D','','g'); f text := upper(btrim(coalesce(p_ifsc,'')));
begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if char_length(nm) < 3 then return jsonb_build_object('error','name'); end if;
  if p_method = 'upi' then
    if u !~ '^[a-z0-9._-]{2,64}@[a-z][a-z0-9.]{1,40}$' then return jsonb_build_object('error','upi'); end if;
    insert into lc_pp_payout_info(user_id,method,name,upi,bank_acct,ifsc,updated_at) values (me,'upi',nm,u,null,null,now())
      on conflict (user_id) do update set method='upi', name=nm, upi=u, bank_acct=null, ifsc=null, updated_at=now();
  elsif p_method = 'bank' then
    if a !~ '^[0-9]{9,18}$' then return jsonb_build_object('error','acct'); end if;
    if f !~ '^[A-Z]{4}0[A-Z0-9]{6}$' then return jsonb_build_object('error','ifsc'); end if;
    insert into lc_pp_payout_info(user_id,method,name,upi,bank_acct,ifsc,updated_at) values (me,'bank',nm,null,a,f,now())
      on conflict (user_id) do update set method='bank', name=nm, upi=null, bank_acct=a, ifsc=f, updated_at=now();
  else return jsonb_build_object('error','method'); end if;
  insert into lc_pp_audit(actor,action,entity,entity_id,note) values (me,'payout_info','partner',me::text,p_method);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_pp_payout_set(text,text,text,text,text) from public, anon;
grant execute on function public.lc_pp_payout_set(text,text,text,text,text) to authenticated;

create or replace function public.lc_pp_withdraw(p_amount int) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); b jsonb; pi lc_pp_payout_info; mn int := lc_pp_set_int('pp_min_withdraw',250); nid bigint;
begin
  if me is null then return jsonb_build_object('error','login'); end if;
  if not lc_pp_on() then return jsonb_build_object('error','off'); end if;
  if not exists (select 1 from lc_pp_profiles where user_id = me and active) then return jsonb_build_object('error','inactive'); end if;
  perform pg_advisory_xact_lock(hashtext('lcppwd:' || me::text));
  if exists (select 1 from lc_pp_withdrawals where partner_id = me and status in ('requested','approved')) then return jsonb_build_object('error','open'); end if;
  select * into pi from lc_pp_payout_info where user_id = me;
  if not found then return jsonb_build_object('error','payout_info'); end if;
  b := lc_pp_bal(me);
  if coalesce(p_amount,0) < mn then return jsonb_build_object('error','min','min',mn); end if;
  if p_amount > (b->>'available')::int then return jsonb_build_object('error','balance','available',(b->>'available')::int); end if;
  insert into lc_pp_withdrawals(partner_id, amount_inr, method, pay_to)
  values (me, p_amount, pi.method, jsonb_build_object('name',pi.name,'upi',pi.upi,'acct',pi.bank_acct,'ifsc',pi.ifsc)) returning id into nid;
  perform lc_pp_log('request','withdrawal',nid::text,null,jsonb_build_object('amount',p_amount),null);
  perform lc_notify(me, 'partner', 'निकासी का अनुरोध मिला: ₹' || p_amount, 'जाँच के बाद रक़म आपके ' || case when pi.method='upi' then 'UPI' else 'बैंक खाते' end || ' में भेजी जाएगी।', '/studio/partner/#withdraw', null);
  perform lc_notify_admin('partner', 'Partner निकासी अनुरोध ₹' || p_amount, lc_pp_mask(me) || ' · ' || upper(pi.method), '/studio/partners/#withdrawals', null);
  return jsonb_build_object('ok',true,'id',nid);
end $$;
revoke all on function public.lc_pp_withdraw(int) from public, anon;
grant execute on function public.lc_pp_withdraw(int) to authenticated;

-- ---------- admin RPCs ----------
create or replace function public.lc_pp_admin_overview() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  perform lc_pp_tick();
  return jsonb_build_object(
    'settings', (select jsonb_object_agg(k, v) from studio_settings where k like 'pp\_%'),
    'rules', (select coalesce(jsonb_agg(row_to_json(r) order by sort),'[]') from lc_pp_rules r),
    'campaigns', (select coalesce(jsonb_agg(row_to_json(c) order by c.starts_at desc),'[]') from lc_pp_campaigns c),
    'products', (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'price',p.price,'cat',m.cat) order by p.price),'[]') from studio_store_products p left join lc_pp_product_map m on m.product_id = p.id where studio_owner_is_admin(p.design_id)),
    'totals', jsonb_build_object(
      'partners', (select count(*) from lc_pp_profiles where active),
      'with_customers', (select count(distinct referrer_id) from studio_referrals),
      'customers', (select count(*) from studio_referrals),
      'sales', (select count(*) from lc_pp_rewards where status <> 'reversed'),
      'sale_inr', (select coalesce(sum(sale_inr),0) from lc_pp_rewards where status <> 'reversed'),
      'pending', (select coalesce(sum(reward_inr),0) from lc_pp_rewards where status = 'pending'),
      'approved', (select coalesce(sum(reward_inr),0) from lc_pp_rewards where status = 'approved'),
      'reversed', (select coalesce(sum(reward_inr),0) from lc_pp_rewards where status = 'reversed'),
      'paid', (select coalesce(sum(amount_inr),0) from lc_pp_withdrawals where status = 'paid'),
      'wd_open', (select count(*) from lc_pp_withdrawals where status in ('requested','approved')),
      'wd_open_inr', (select coalesce(sum(amount_inr),0) from lc_pp_withdrawals where status in ('requested','approved')),
      'review', (select count(*) from lc_pp_rewards where status = 'pending' and coalesce(array_length(flags,1),0) > 0)));
end $$;
revoke all on function public.lc_pp_admin_overview() from public, anon;
grant execute on function public.lc_pp_admin_overview() to authenticated;

create or replace function public.lc_pp_admin_settings(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare kk text; vv text; old text;
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  for kk, vv in select * from jsonb_each_text(coalesce(p,'{}'::jsonb)) loop
    if kk not in ('pp_enabled','pp_hold_days','pp_min_withdraw','pp_attr_days','pp_join_days','pp_tax_pct','pp_day_limit') then continue; end if;
    vv := regexp_replace(coalesce(vv,''),'[^0-9]','','g');
    if vv = '' then continue; end if;
    if kk = 'pp_enabled' and vv not in ('0','1') then continue; end if;
    if kk = 'pp_tax_pct' and vv::int > 50 then vv := '50'; end if;
    if kk = 'pp_hold_days' and vv::int > 120 then vv := '120'; end if;
    select s.v into old from studio_settings s where s.k = kk;
    if old is distinct from vv then
      insert into studio_settings(k,v) values (kk,vv) on conflict (k) do update set v = excluded.v;
      perform lc_pp_log('setting','settings',kk,jsonb_build_object('v',old),jsonb_build_object('v',vv),null);
    end if;
  end loop;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_pp_admin_settings(jsonb) from public, anon;
grant execute on function public.lc_pp_admin_settings(jsonb) to authenticated;

create or replace function public.lc_pp_admin_rule(p_cat text, p_kind text, p_value numeric, p_active boolean) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r lc_pp_rules;
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from lc_pp_rules where cat = p_cat;
  if not found then return jsonb_build_object('error','cat'); end if;
  if p_kind not in ('pct','fixed') or p_value is null or p_value < 0 or (p_kind = 'pct' and p_value > 100) or p_value > 100000 then return jsonb_build_object('error','value'); end if;
  update lc_pp_rules set kind = p_kind, value = p_value, active = coalesce(p_active, active), updated_at = now() where cat = p_cat;
  perform lc_pp_log('rule','rule',p_cat,jsonb_build_object('kind',r.kind,'value',r.value,'active',r.active),jsonb_build_object('kind',p_kind,'value',p_value,'active',coalesce(p_active,r.active)),null);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_pp_admin_rule(text,text,numeric,boolean) from public, anon;
grant execute on function public.lc_pp_admin_rule(text,text,numeric,boolean) to authenticated;

create or replace function public.lc_pp_admin_product(p_product uuid, p_cat text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if p_cat is null or p_cat = '' then delete from lc_pp_product_map where product_id = p_product;
  else
    if not exists (select 1 from lc_pp_rules where cat = p_cat) then return jsonb_build_object('error','cat'); end if;
    insert into lc_pp_product_map(product_id,cat) values (p_product,p_cat) on conflict (product_id) do update set cat = excluded.cat;
  end if;
  perform lc_pp_log('product','product',p_product::text,null,jsonb_build_object('cat',p_cat),null);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_pp_admin_product(uuid,text) from public, anon;
grant execute on function public.lc_pp_admin_product(uuid,text) to authenticated;

create or replace function public.lc_pp_admin_campaign(p_id bigint, p_name text, p_cat text, p_kind text, p_value numeric, p_starts timestamptz, p_ends timestamptz, p_active boolean) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c lc_pp_campaigns; nid bigint;
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if p_id is not null then
    select * into c from lc_pp_campaigns where id = p_id;
    if not found then return jsonb_build_object('error','id'); end if;
    update lc_pp_campaigns set active = coalesce(p_active, active) where id = p_id;   -- a campaign is only switched on/off later (old rewards keep their record)
    perform lc_pp_log('campaign','campaign',p_id::text,jsonb_build_object('active',c.active),jsonb_build_object('active',coalesce(p_active,c.active)),null);
    return jsonb_build_object('ok',true,'id',p_id);
  end if;
  if char_length(btrim(coalesce(p_name,''))) < 2 or not exists (select 1 from lc_pp_rules where cat = p_cat) then return jsonb_build_object('error','name'); end if;
  if p_kind not in ('pct','fixed') or p_value is null or p_value < 0 or (p_kind='pct' and p_value > 100) then return jsonb_build_object('error','value'); end if;
  if p_starts is null or p_ends is null or p_ends <= p_starts then return jsonb_build_object('error','dates'); end if;
  insert into lc_pp_campaigns(name,cat,kind,value,starts_at,ends_at,active,created_by) values (left(btrim(p_name),80),p_cat,p_kind,p_value,p_starts,p_ends,true,auth.uid()) returning id into nid;
  perform lc_pp_log('campaign','campaign',nid::text,null,jsonb_build_object('name',p_name,'cat',p_cat,'kind',p_kind,'value',p_value,'starts',p_starts,'ends',p_ends),null);
  return jsonb_build_object('ok',true,'id',nid);
end $$;
revoke all on function public.lc_pp_admin_campaign(bigint,text,text,text,numeric,timestamptz,timestamptz,boolean) from public, anon;
grant execute on function public.lc_pp_admin_campaign(bigint,text,text,text,numeric,timestamptz,timestamptz,boolean) to authenticated;

create or replace function public.lc_pp_admin_partners(p_q text default null, p_limit int default 100) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare q text := lower(btrim(coalesce(p_q,'')));
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(x),'[]'::jsonb) from (
    select jsonb_build_object('id',p.user_id,'name',coalesce(nullif(sp.full_name,''),split_part(u.email,'@',1)),'email',u.email,'mobile',lc_pp_phone(p.user_id),
      'lc',case when sp.user_no is not null then 'LC'||lpad(sp.user_no::text,7,'0') end,
      'code',c.code,'active',p.active,'note',p.note,'since',p.created_at,'reseller',lc_rs_is(p.user_id),
      'customers',(select count(*) from studio_referrals r where r.referrer_id = p.user_id),
      'bal',lc_pp_bal(p.user_id),
      'payout',(select jsonb_build_object('method',method,'name',name,'upi',upi,'acct',bank_acct,'ifsc',ifsc) from lc_pp_payout_info where user_id = p.user_id)) x
    from lc_pp_profiles p join auth.users u on u.id = p.user_id left join studio_profiles sp on sp.id = p.user_id left join studio_ref_codes c on c.user_id = p.user_id
    where q = '' or lower(coalesce(sp.full_name,'')) like '%'||q||'%' or lower(coalesce(u.email,'')) like '%'||q||'%' or lower(coalesce(c.code,'')) = q
       or coalesce(lc_pp_phone(p.user_id),'') like '%'||regexp_replace(q,'\D','','g')||'%' and regexp_replace(q,'\D','','g') <> ''
       or ('lc'||lpad(coalesce(sp.user_no,0)::text,7,'0')) = q
    order by (select count(*) from studio_referrals r where r.referrer_id = p.user_id) desc, p.created_at desc
    limit least(greatest(coalesce(p_limit,100),1),500)) z);
end $$;
revoke all on function public.lc_pp_admin_partners(text,int) from public, anon;
grant execute on function public.lc_pp_admin_partners(text,int) to authenticated;

create or replace function public.lc_pp_admin_partner_set(p_user uuid, p_active boolean, p_note text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare p lc_pp_profiles;
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into p from lc_pp_profiles where user_id = p_user for update;
  if not found then return jsonb_build_object('error','id'); end if;
  update lc_pp_profiles set active = coalesce(p_active, active), note = coalesce(p_note, note), updated_at = now() where user_id = p_user;
  perform lc_pp_log('partner','partner',p_user::text,jsonb_build_object('active',p.active,'note',p.note),jsonb_build_object('active',coalesce(p_active,p.active),'note',coalesce(p_note,p.note)),null);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_pp_admin_partner_set(uuid,boolean,text) from public, anon;
grant execute on function public.lc_pp_admin_partner_set(uuid,boolean,text) to authenticated;

create or replace function public.lc_pp_admin_rewards(p_q text default null, p_status text default null, p_limit int default 200) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare q text := lower(btrim(coalesce(p_q,'')));
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(x),'[]'::jsonb) from (
    select jsonb_build_object('id',w.id,'key',w.source_key,'order',w.order_code,'order_id',w.order_id,'p',w.product,'sale',w.sale_inr,'base',w.base_inr,'reward',w.reward_inr,
      'st',w.status,'flags',w.flags,'hold',w.hold_until,'at',w.created_at,'approved',w.approved_at,'reversed',w.reversed_at,'why',w.reverse_reason,'calc',w.calc,
      'partner',w.partner_id,'pname',coalesce(nullif(sp.full_name,''),'—'),'pcode',c.code,
      'customer',w.customer_id,'cname',coalesce(nullif(cp.full_name,''),'—')) x
    from lc_pp_rewards w left join studio_profiles sp on sp.id = w.partner_id left join studio_profiles cp on cp.id = w.customer_id left join studio_ref_codes c on c.user_id = w.partner_id
    where (p_status is null or p_status = '' or (p_status = 'review' and w.status = 'pending' and coalesce(array_length(w.flags,1),0) > 0) or w.status = p_status)
      and (q = '' or lower(coalesce(w.order_code,'')) like '%'||q||'%' or w.order_id::text = q or lower(coalesce(c.code,'')) = q
           or lower(coalesce(sp.full_name,'')) like '%'||q||'%' or lower(coalesce(cp.full_name,'')) like '%'||q||'%')
    order by w.created_at desc limit least(greatest(coalesce(p_limit,200),1),1000)) z);
end $$;
revoke all on function public.lc_pp_admin_rewards(text,text,int) from public, anon;
grant execute on function public.lc_pp_admin_rewards(text,text,int) to authenticated;

-- admin can approve early (after checking), hold, clear a review flag, or reverse. Amounts never change.
create or replace function public.lc_pp_admin_reward_act(p_id bigint, p_act text, p_reason text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r lc_pp_rewards;
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from lc_pp_rewards where id = p_id for update;
  if not found then return jsonb_build_object('error','id'); end if;
  if char_length(btrim(coalesce(p_reason,''))) < 3 then return jsonb_build_object('error','reason'); end if;
  if p_act = 'reverse' then
    if r.status = 'reversed' then return jsonb_build_object('error','state'); end if;
    perform lc_pp_reverse(p_id, p_reason);
  elsif p_act = 'approve' then
    if r.status <> 'pending' then return jsonb_build_object('error','state'); end if;
    update lc_pp_rewards set status = 'approved', approved_at = now(), flags = '{}' where id = p_id;
    perform lc_pp_log('approve','reward',p_id::text,jsonb_build_object('status',r.status,'flags',r.flags),jsonb_build_object('status','approved'),p_reason);
    perform lc_notify(r.partner_id, 'partner', '₹' || r.reward_inr || ' का इनाम पक्का हुआ', 'अब यह रक़म निकाली जा सकती है।', '/studio/partner/#withdraw', null);
  elsif p_act = 'clear' then
    if r.status <> 'pending' then return jsonb_build_object('error','state'); end if;
    update lc_pp_rewards set flags = '{}' where id = p_id;
    perform lc_pp_log('clear_flags','reward',p_id::text,jsonb_build_object('flags',r.flags),jsonb_build_object('flags','{}'::text[]),p_reason);
  elsif p_act = 'hold' then
    if r.status <> 'pending' then return jsonb_build_object('error','state'); end if;
    update lc_pp_rewards set flags = (select array_agg(distinct f) from unnest(r.flags || 'admin_hold'::text) f) where id = p_id;
    perform lc_pp_log('hold','reward',p_id::text,jsonb_build_object('flags',r.flags),null,p_reason);
  else return jsonb_build_object('error','act'); end if;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_pp_admin_reward_act(bigint,text,text) from public, anon;
grant execute on function public.lc_pp_admin_reward_act(bigint,text,text) to authenticated;

create or replace function public.lc_pp_admin_withdrawals(p_status text default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(x),'[]'::jsonb) from (
    select jsonb_build_object('id',w.id,'partner',w.partner_id,'pname',coalesce(nullif(sp.full_name,''),'—'),'mobile',lc_pp_phone(w.partner_id),'amt',w.amount_inr,'m',w.method,'to',w.pay_to,
      'st',w.status,'at',w.requested_at,'decided',w.decided_at,'paid',w.paid_at,'ref',w.pay_ref,'note',w.admin_note,'bal',lc_pp_bal(w.partner_id)) x
    from lc_pp_withdrawals w left join studio_profiles sp on sp.id = w.partner_id
    where p_status is null or p_status = '' or w.status = p_status or (p_status = 'open' and w.status in ('requested','approved'))
    order by case when w.status in ('requested','approved') then 0 else 1 end, w.requested_at desc limit 500) z);
end $$;
revoke all on function public.lc_pp_admin_withdrawals(text) from public, anon;
grant execute on function public.lc_pp_admin_withdrawals(text) to authenticated;

create or replace function public.lc_pp_admin_withdraw_act(p_id bigint, p_act text, p_ref text default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare w lc_pp_withdrawals; ref text := left(btrim(coalesce(p_ref,'')),60);
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into w from lc_pp_withdrawals where id = p_id for update;
  if not found then return jsonb_build_object('error','id'); end if;
  if p_act = 'approve' and w.status = 'requested' then
    if (lc_pp_bal(w.partner_id)->>'net')::int < 0 then return jsonb_build_object('error','balance'); end if;
    update lc_pp_withdrawals set status = 'approved', decided_at = now(), decided_by = auth.uid(), admin_note = coalesce(nullif(btrim(p_note),''), admin_note) where id = p_id;
    perform lc_notify(w.partner_id, 'partner', 'निकासी ₹' || w.amount_inr || ' मंज़ूर', 'रक़म जल्द आपके खाते में भेजी जाएगी।', '/studio/partner/#withdraw', null);
  elsif p_act = 'paid' and w.status in ('requested','approved') then
    if char_length(ref) < 4 then return jsonb_build_object('error','ref'); end if;
    update lc_pp_withdrawals set status = 'paid', paid_at = now(), pay_ref = ref, decided_at = coalesce(decided_at, now()), decided_by = auth.uid(),
      admin_note = coalesce(nullif(btrim(p_note),''), admin_note) where id = p_id;
    perform lc_notify(w.partner_id, 'partner', '₹' || w.amount_inr || ' भेज दिए गए', 'भुगतान नंबर: ' || ref, '/studio/partner/#withdraw', null);
  elsif p_act = 'reject' and w.status in ('requested','approved') then
    if char_length(btrim(coalesce(p_note,''))) < 3 then return jsonb_build_object('error','note'); end if;
    update lc_pp_withdrawals set status = 'rejected', decided_at = now(), decided_by = auth.uid(), admin_note = left(btrim(p_note),200) where id = p_id;
    perform lc_notify(w.partner_id, 'partner', 'निकासी ₹' || w.amount_inr || ' नहीं हुई', left(btrim(p_note),150) || ' · रक़म आपके बैलेंस में वापस है।', '/studio/partner/#withdraw', null);
  else return jsonb_build_object('error','state'); end if;
  perform lc_pp_log(p_act,'withdrawal',p_id::text,jsonb_build_object('status',w.status),jsonb_build_object('status',p_act,'ref',nullif(ref,'')),p_note);
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.lc_pp_admin_withdraw_act(bigint,text,text,text) from public, anon;
grant execute on function public.lc_pp_admin_withdraw_act(bigint,text,text,text) to authenticated;

-- attribution history of one customer + reassign / remove (always with a reason, always logged)
create or replace function public.lc_pp_admin_attr(p_who text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare uid uuid; w text := lower(btrim(coalesce(p_who,'')));
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select u.id into uid from auth.users u left join studio_profiles p on p.id = u.id
   where lower(u.email) = w or u.id::text = w or right(regexp_replace(coalesce(p.phone,''),'\D','','g'),10) = right(regexp_replace(w,'\D','','g'),10) and length(regexp_replace(w,'\D','','g')) >= 10
      or ('lc'||lpad(coalesce(p.user_no,0)::text,7,'0')) = w limit 1;
  if uid is null then return jsonb_build_object('error','not_found'); end if;
  return jsonb_build_object('customer',uid,'name',(select full_name from studio_profiles where id = uid),'email',(select email from auth.users where id = uid),
    'now',(select jsonb_build_object('partner',r.referrer_id,'pname',(select full_name from studio_profiles where id = r.referrer_id),'code',(select code from studio_ref_codes where user_id = r.referrer_id),'at',r.created_at,'src',r.source) from studio_referrals r where r.referred_id = uid),
    'log',(select coalesce(jsonb_agg(jsonb_build_object('at',l.at,'act',l.action,'old',(select full_name from studio_profiles where id = l.old_partner),'new',(select full_name from studio_profiles where id = l.new_partner),'src',l.source,'why',l.reason) order by l.at desc),'[]') from lc_pp_attr_log l where l.customer_id = uid));
end $$;
revoke all on function public.lc_pp_admin_attr(text) from public, anon;
grant execute on function public.lc_pp_admin_attr(text) to authenticated;

create or replace function public.lc_pp_admin_reassign(p_customer uuid, p_code text, p_reason text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare old uuid; nid uuid; cd text := upper(btrim(coalesce(p_code,'')));
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if char_length(btrim(coalesce(p_reason,''))) < 5 then return jsonb_build_object('error','reason'); end if;
  select referrer_id into old from studio_referrals where referred_id = p_customer for update;
  if cd <> '' then
    select user_id into nid from studio_ref_codes where code = cd;
    if nid is null then return jsonb_build_object('error','bad_code'); end if;
    if nid = p_customer then return jsonb_build_object('error','self'); end if;
  end if;
  if old is not distinct from nid then return jsonb_build_object('error','same'); end if;
  if nid is null then delete from studio_referrals where referred_id = p_customer;
  elsif old is null then insert into studio_referrals(referred_id, referrer_id, source) values (p_customer, nid, 'admin');
  else update studio_referrals set referrer_id = nid, source = 'admin' where referred_id = p_customer; end if;
  insert into lc_pp_attr_log(customer_id, old_partner, new_partner, action, source, reason, by_user)
  values (p_customer, old, nid, case when nid is null then 'remove' when old is null then 'set' else 'reassign' end, 'admin', left(p_reason,200), auth.uid());
  perform lc_pp_log('reassign','attribution',p_customer::text,jsonb_build_object('partner',old),jsonb_build_object('partner',nid),p_reason);
  return jsonb_build_object('ok',true,'note','पहले से बने इनाम नहीं बदलते; आगे की ख़रीद नए पार्टनर को जाएगी।');
end $$;
revoke all on function public.lc_pp_admin_reassign(uuid,text,text) from public, anon;
grant execute on function public.lc_pp_admin_reassign(uuid,text,text) to authenticated;

create or replace function public.lc_pp_admin_suspicious() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object(
    'flagged', (select coalesce(jsonb_agg(jsonb_build_object('id',w.id,'order',w.order_code,'reward',w.reward_inr,'flags',w.flags,'pname',(select full_name from studio_profiles where id = w.partner_id),'cname',(select full_name from studio_profiles where id = w.customer_id),'at',w.created_at) order by w.created_at desc),'[]')
                from lc_pp_rewards w where w.status = 'pending' and coalesce(array_length(w.flags,1),0) > 0),
    'busy_partners', (select coalesce(jsonb_agg(jsonb_build_object('pname',(select full_name from studio_profiles where id = z.referrer_id),'code',(select code from studio_ref_codes where user_id = z.referrer_id),'n',z.n)),'[]')
                from (select referrer_id, count(*) n from studio_referrals where created_at > now() - interval '1 day' group by referrer_id having count(*) > lc_pp_set_int('pp_day_limit',25)) z),
    'shared_device', (select coalesce(jsonb_agg(jsonb_build_object('pname',(select full_name from studio_profiles where id = z.referrer_id),'n',z.n)),'[]')
                from (select referrer_id, ip_h, count(*) n from studio_referrals where ip_h is not null group by referrer_id, ip_h having count(*) >= 3) z),
    'high_reverse', (select coalesce(jsonb_agg(jsonb_build_object('pname',(select full_name from studio_profiles where id = z.partner_id),'rev',z.rev,'all',z.alln)),'[]')
                from (select partner_id, count(*) filter (where status='reversed') rev, count(*) alln from lc_pp_rewards group by partner_id having count(*) >= 3 and count(*) filter (where status='reversed') * 2 >= count(*)) z));
end $$;
revoke all on function public.lc_pp_admin_suspicious() from public, anon;
grant execute on function public.lc_pp_admin_suspicious() to authenticated;

create or replace function public.lc_pp_admin_audit(p_limit int default 200) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('at',a.at,'who',coalesce((select full_name from studio_profiles where id = a.actor),case when a.actor is null then 'सिस्टम' else '—' end),'act',a.action,'what',a.entity,'id',a.entity_id,'before',a.before,'after',a.after,'note',a.note) order by a.at desc),'[]')
          from (select * from lc_pp_audit order by at desc limit least(greatest(coalesce(p_limit,200),1),2000)) a);
end $$;
revoke all on function public.lc_pp_admin_audit(int) from public, anon;
grant execute on function public.lc_pp_admin_audit(int) to authenticated;

-- notification setting row for the admin app
create or replace function public.lc_admin_notif_kinds() returns jsonb language sql immutable as $function$
  select '[{"k":"order","n":"🛒 नया ऑर्डर"},{"k":"pay","n":"💰 पेमेंट मिला"},{"k":"live","n":"🟢 कोई ऑनलाइन आया"},
           {"k":"lead","n":"📝 नई लीड"},{"k":"user","n":"👤 नया यूज़र जुड़ा"},{"k":"card","n":"🪪 नया कार्ड लाइव"},
           {"k":"print","n":"🖨 प्रिंटर / डिलीवरी"},{"k":"vchat","n":"💬 विज़िटर का मैसेज"},{"k":"claim","n":"🙋 कार्ड का दावा"},
           {"k":"reseller","n":"🤝 रीसेलर अनुरोध"},{"k":"partner","n":"🎁 Partner Program (इनाम, निकासी)"},{"k":"req","n":"🗑️ खाता / 🌐 डोमेन अनुरोध"},{"k":"alert","n":"⚠️ सिस्टम अलर्ट (ऑर्डर अटका आदि)"},
           {"k":"test","n":"🔔 टेस्ट"}]'::jsonb $function$;

-- existing paid orders: run once (rewards only appear where a valid referral exists; reseller orders are skipped)
do $$ declare i bigint; begin for i in select id from public.studio_store_orders loop perform public.lc_pp_sync_order(i); end loop; end $$;

-- public numbers for the Partner Program terms page (livecard.in/partner/)
create or replace function public.lc_pp_public_info() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('enabled', lc_pp_on(),
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('label',label,'kind',kind,'value',value) order by sort),'[]') from lc_pp_rules where active),
    'hold_days', lc_pp_set_int('pp_hold_days',10), 'min_withdraw', lc_pp_set_int('pp_min_withdraw',250),
    'join_days', lc_pp_set_int('pp_join_days',30), 'attr_days', lc_pp_set_int('pp_attr_days',365)) $$;
revoke all on function public.lc_pp_public_info() from public;
grant execute on function public.lc_pp_public_info() to anon, authenticated;

-- admin menu red count: open withdrawal requests + rewards waiting for review
create or replace function public.lc_pp_admin_count() returns int
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then return 0; end if;
  return (select count(*) from lc_pp_withdrawals where status in ('requested','approved'))
       + (select count(*) from lc_pp_rewards where status = 'pending' and coalesce(array_length(flags,1),0) > 0);
end $$;
revoke all on function public.lc_pp_admin_count() from public, anon;
grant execute on function public.lc_pp_admin_count() to authenticated;

-- hardening (security advisor): trigger functions not callable over the API, fixed search_path on guards
revoke all on function public.lc_pp_order_trg(), public.lc_pp_pub_trg(), public.lc_pp_manual_trg(), public.lc_pp_signup_trg() from public, anon, authenticated;
alter function public.lc_pp_audit_guard() set search_path to 'public';
alter function public.lc_pp_reward_guard() set search_path to 'public';
alter function public.lc_pp_wd_guard() set search_path to 'public';
alter function public.lc_pp_order_state(public.studio_store_orders) set search_path to 'public';
revoke all on function public.lc_pp_audit_guard(), public.lc_pp_reward_guard(), public.lc_pp_wd_guard() from public, anon, authenticated;
