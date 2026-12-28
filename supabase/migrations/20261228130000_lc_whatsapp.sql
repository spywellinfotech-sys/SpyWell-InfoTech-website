-- LiveCard WhatsApp Business (Cloud API) messages, 28 Dec 2026.
-- John: "WhatsApp api?" -> offered login codes + order updates first (daily post stays an app notification) -> "हाँ, ऐसे बनाओ".
-- * Login codes on WhatsApp (email / Google login stay as they are).
-- * Order updates to the buyer of LiveCard's own PVC/NFC store orders (paid, printing, shipped, delivered, cancelled)
--   and "card active" for kit activations, only when the buyer ticked the WhatsApp box.
-- No daily posts, no promotional messages. Everything is OFF (wa_mode = 'off') until John's Meta setup is in and it has been
-- tested on admin numbers ('test' mode sends only to admin accounts' mobiles). Edge function lc-wa does all Meta calls.
-- The Meta access token lives in vault (lc_wa_token) and is never shown back; tables have RLS on and no policies.

-- ---------- tables ----------
create table if not exists public.lc_wa_otp (
  id bigserial primary key,
  phone text not null,                 -- 91XXXXXXXXXX
  code_h text not null,                -- sha256(pepper|phone|code)
  exp timestamptz not null,
  tries int not null default 0,
  used_at timestamptz,
  ticket_h text, ticket_exp timestamptz, users uuid[],   -- several accounts on one number: pick one after the code
  ip text,
  ok boolean not null default true,    -- false = WhatsApp send failed
  created_at timestamptz not null default now()
);
create index if not exists lc_wa_otp_phone on public.lc_wa_otp(phone, created_at desc);
create index if not exists lc_wa_otp_ip on public.lc_wa_otp(ip, created_at desc);
create index if not exists lc_wa_otp_at on public.lc_wa_otp(created_at);

create table if not exists public.lc_wa_msgs (
  id bigserial primary key,
  at timestamptz not null default now(),
  kind text not null check (kind in ('otp','order','card','test')),
  ref_type text, ref_id bigint, event text,
  phone text not null,
  tpl text not null,
  params jsonb not null default '[]'::jsonb,
  status text not null default 'queued' check (status in ('queued','sent','delivered','read','failed','skipped')),
  tries int not null default 0,
  err text, wamid text, cat text,
  sent_at timestamptz, upd_at timestamptz
);
create unique index if not exists lc_wa_msgs_once on public.lc_wa_msgs(ref_type, ref_id, event) where ref_id is not null;
create index if not exists lc_wa_msgs_q on public.lc_wa_msgs(at) where status = 'queued';
create index if not exists lc_wa_msgs_wamid on public.lc_wa_msgs(wamid) where wamid is not null;
create index if not exists lc_wa_msgs_at on public.lc_wa_msgs(at desc);

create table if not exists public.lc_wa_optout (phone text primary key, at timestamptz not null default now(), why text);

create table if not exists public.lc_wa_inbox (
  id bigserial primary key, at timestamptz not null default now(), phone text, name text, body text, wamid text unique
);

alter table public.lc_wa_otp enable row level security;
alter table public.lc_wa_msgs enable row level security;
alter table public.lc_wa_optout enable row level security;
alter table public.lc_wa_inbox enable row level security;
revoke all on public.lc_wa_otp, public.lc_wa_msgs, public.lc_wa_optout, public.lc_wa_inbox from anon, authenticated;

alter table public.studio_store_orders add column if not exists wa_optin boolean;
alter table public.lc_kit_activations add column if not exists wa_optin boolean;

-- ---------- helpers ----------
create or replace function public.lc_wa_norm(p text) returns text language sql immutable as $$
  select case when right(regexp_replace(coalesce(p,''),'\D','','g'),10) ~ '^[6-9][0-9]{9}$'
              then '91' || right(regexp_replace(coalesce(p,''),'\D','','g'),10) end $$;

create or replace function public.lc_wa_set(p_k text) returns text language sql stable security definer set search_path = public as $$
  select v from studio_settings where k = p_k $$;
revoke all on function public.lc_wa_set(text) from public, anon, authenticated;

-- numbers that get messages in test mode: every admin account's profile mobile + wa_test_numbers
create or replace function public.lc_wa_test_phones() returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x) filter (where x is not null), '{}') from (
    select lc_wa_norm(p.phone) x from studio_profiles p join studio_roles r on r.user_id = p.id and r.role = 'admin'
    union all
    select lc_wa_norm(t) from unnest(string_to_array(coalesce(lc_wa_set('wa_test_numbers'),''), ',')) t) z $$;
revoke all on function public.lc_wa_test_phones() from public, anon, authenticated;

-- Meta setup present (phone number id + token)
create or replace function public.lc_wa_ready() returns boolean language sql stable security definer set search_path = public, vault as $$
  select coalesce(lc_wa_set('wa_phone_id'),'') <> '' and exists(select 1 from vault.secrets where name = 'lc_wa_token') $$;
revoke all on function public.lc_wa_ready() from public, anon, authenticated;

-- may this number get a message of this kind now?
create or replace function public.lc_wa_allowed(p_phone text, p_kind text) returns boolean language sql stable security definer set search_path = public as $$
  select lc_wa_ready()
     and coalesce(lc_wa_set('wa_mode'),'off') in ('test','all')
     and case when p_kind = 'otp' then coalesce(lc_wa_set('wa_otp'),'on') = 'on'
              when p_kind in ('order','card') then coalesce(lc_wa_set('wa_orders'),'on') = 'on' else true end
     and (coalesce(lc_wa_set('wa_mode'),'off') = 'all' or p_phone = any(lc_wa_test_phones()))
     and (p_kind = 'otp' or not exists(select 1 from lc_wa_optout o where o.phone = p_phone)) $$;
revoke all on function public.lc_wa_allowed(text, text) from public, anon, authenticated;
grant execute on function public.lc_wa_allowed(text, text) to service_role;

-- public: what the pages may show (no secrets)
create or replace function public.lc_wa_pub() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'mode', case when lc_wa_ready() then coalesce(lc_wa_set('wa_mode'),'off') else 'off' end,
    'otp', lc_wa_ready() and coalesce(lc_wa_set('wa_otp'),'on') = 'on' and coalesce(lc_wa_set('wa_tpl_login'),'') = 'APPROVED',
    'orders', lc_wa_ready() and coalesce(lc_wa_set('wa_orders'),'on') = 'on') $$;
grant execute on function public.lc_wa_pub() to anon, authenticated;

-- edge function config (service role only)
create or replace function public.lc_wa_cfg() returns jsonb language plpgsql security definer set search_path = public, vault, extensions as $$
declare vt text;
begin
  vt := lc_wa_set('wa_verify');
  if vt is null then
    vt := encode(extensions.gen_random_bytes(16), 'hex');
    insert into studio_settings(k, v) values ('wa_verify', vt) on conflict (k) do nothing;
    vt := lc_wa_set('wa_verify');
  end if;
  return jsonb_build_object(
    'mode', coalesce(lc_wa_set('wa_mode'),'off'), 'otp', coalesce(lc_wa_set('wa_otp'),'on'), 'orders', coalesce(lc_wa_set('wa_orders'),'on'),
    'phone_id', lc_wa_set('wa_phone_id'), 'waba_id', lc_wa_set('wa_waba_id'), 'verify', vt,
    'token', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_wa_token' limit 1),
    'app_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_meta_app_secret' limit 1),
    'fn_key', (select fn_key from lc_print_cfg where id = 1),
    'otp_daily', coalesce(nullif(lc_wa_set('wa_otp_daily'),'')::int, 300),
    'test_phones', to_jsonb(lc_wa_test_phones()));
end $$;
revoke all on function public.lc_wa_cfg() from public, anon, authenticated;
grant execute on function public.lc_wa_cfg() to service_role;

-- accounts that belong to a mobile number (service role only)
create or replace function public.lc_wa_accounts(p10 text) returns table(id uuid, email text, name text, lc text)
language sql stable security definer set search_path = public, auth as $$
  select u.id, u.email::text, coalesce(nullif(btrim(p.full_name),''), ''), case when p.user_no is not null then 'LC' || lpad(p.user_no::text, 7, '0') end
  from auth.users u left join studio_profiles p on p.id = u.id
  where u.deleted_at is null and (u.banned_until is null or u.banned_until < now()) and u.email is not null
    and (lower(u.email) = p10 || '@mobile.livecard.in' or right(regexp_replace(coalesce(p.phone,''),'\D','','g'),10) = p10)
  order by (lower(u.email) = p10 || '@mobile.livecard.in'), u.last_sign_in_at desc nulls last limit 6 $$;
revoke all on function public.lc_wa_accounts(text) from public, anon, authenticated;
grant execute on function public.lc_wa_accounts(text) to service_role;

-- ---------- opt-in from the pages ----------
create or replace function public.lc_wa_order_optin(p_order bigint, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update studio_store_orders set wa_optin = coalesce(p_on, false)
   where id = p_order and buyer_id = auth.uid() and created_at > now() - interval '2 days';
  return found;
end $$;
revoke all on function public.lc_wa_order_optin(bigint, boolean) from public, anon;
grant execute on function public.lc_wa_order_optin(bigint, boolean) to authenticated;

-- the 12-character activation code is the secret (same as lc_kit_act_info)
create or replace function public.lc_wa_act_optin(p_code text, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update lc_kit_activations set wa_optin = coalesce(p_on, false)
   where code = upper(btrim(coalesce(p_code,''))) and created_at > now() - interval '1 day' and status in ('PENDING','ACTIVE');
  return found;
end $$;
grant execute on function public.lc_wa_act_optin(text, boolean) to anon, authenticated;

-- ---------- queue + kick ----------
create or replace function public.lc_wa_kick() returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select fn_key into k from lc_print_cfg where id = 1;
  if k is null then return; end if;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-wa', body := '{"action":"run"}'::jsonb,
    headers := jsonb_build_object('content-type','application/json','x-lc-key',k), timeout_milliseconds := 20000);
exception when others then null; end $$;
revoke all on function public.lc_wa_kick() from public, anon, authenticated;

create or replace function public.lc_wa_tick() returns void language plpgsql security definer set search_path = public as $$
begin
  delete from lc_wa_otp where created_at < now() - interval '30 days';
  update lc_wa_msgs set status = 'skipped', err = coalesce(err, 'old'), upd_at = now() where status = 'queued' and at < now() - interval '2 days';
  if exists(select 1 from lc_wa_msgs where status = 'queued') then perform lc_wa_kick(); end if;
end $$;
revoke all on function public.lc_wa_tick() from public, anon, authenticated;

create or replace function public.lc_wa_queue(p_kind text, p_ref_type text, p_ref bigint, p_event text, p_mobile text, p_tpl text, p_params jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare ph text := lc_wa_norm(p_mobile);
begin
  if ph is null or not lc_wa_allowed(ph, p_kind) then return; end if;
  insert into lc_wa_msgs(kind, ref_type, ref_id, event, phone, tpl, params) values (p_kind, p_ref_type, p_ref, p_event, ph, p_tpl, p_params)
  on conflict (ref_type, ref_id, event) where ref_id is not null do nothing;
  if found then perform lc_wa_kick(); end if;
end $$;
revoke all on function public.lc_wa_queue(text, text, bigint, text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.lc_wa_txt(p text, p_def text) returns text language sql immutable as $$
  select coalesce(nullif(left(regexp_replace(btrim(coalesce(p,'')), '[\n\r\t]+|\s{4,}', ' ', 'g'), 60), ''), p_def) $$;

-- store orders: LiveCard's own store only, only with the buyer's tick
create or replace function public.lc_wa_order_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare nm text; cd text; ev text; tp text; pr jsonb;
begin
  if not coalesce(new.wa_optin, false) or coalesce(new.is_test, false) then return null; end if;
  if not studio_owner_is_admin(new.design_id) then return null; end if;
  nm := lc_wa_txt(split_part(btrim(coalesce(new.cust_name,'')), ' ', 1), 'ग्राहक');
  cd := coalesce(nullif(new.code,''), '#' || new.id);
  if new.paid_at is not null and old.paid_at is null and lower(coalesce(new.status,'')) not in ('cancel','cancelled') then
    perform lc_wa_queue('order','order',new.id,'paid',new.cust_mobile,'lc_order_paid',
      jsonb_build_array(nm, cd, greatest(coalesce(new.total,0) - coalesce(new.credit_inr,0), 0)::text));
  end if;
  if new.ship_status is distinct from old.ship_status then
    if new.ship_status = 'printing' then perform lc_wa_queue('order','order',new.id,'printing',new.cust_mobile,'lc_order_printing', jsonb_build_array(nm, cd));
    elsif new.ship_status = 'shipped' then perform lc_wa_queue('order','order',new.id,'shipped',new.cust_mobile,'lc_order_shipped',
      jsonb_build_array(nm, cd, lc_wa_txt(new.courier, 'कूरियर'), lc_wa_txt(new.tracking_no, 'जल्द मिलेगा')));
    elsif new.ship_status = 'delivered' then perform lc_wa_queue('order','order',new.id,'delivered',new.cust_mobile,'lc_order_delivered', jsonb_build_array(nm, cd));
    end if;
  end if;
  if lower(coalesce(new.status,'')) in ('cancel','cancelled') and lower(coalesce(old.status,'')) not in ('cancel','cancelled') and new.paid_at is not null then
    perform lc_wa_queue('order','order',new.id,'cancelled',new.cust_mobile,'lc_order_cancelled', jsonb_build_array(nm, cd));
  end if;
  return null;
exception when others then raise warning 'lc_wa_order_trg %: %', new.id, sqlerrm; return null; end $$;
drop trigger if exists lc_wa_order on public.studio_store_orders;
create trigger lc_wa_order after update on public.studio_store_orders for each row execute function public.lc_wa_order_trg();

-- kit activations paid by the customer (self / at a shop): "your card is active"
create or replace function public.lc_wa_act_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'ACTIVE' and old.status is distinct from 'ACTIVE' and coalesce(new.wa_optin,false) and not coalesce(new.test,false)
     and new.source in ('SELF','RETAILER_ASSISTED') then
    perform lc_wa_queue('card','kit_act',new.id,'active',new.cust_mobile,'lc_card_active',
      jsonb_build_array(lc_wa_txt(split_part(btrim(coalesce(new.cust_name,'')), ' ', 1), 'ग्राहक')));
  end if;
  return null;
exception when others then raise warning 'lc_wa_act_trg %: %', new.id, sqlerrm; return null; end $$;
drop trigger if exists lc_wa_act on public.lc_kit_activations;
create trigger lc_wa_act after update on public.lc_kit_activations for each row execute function public.lc_wa_act_trg();

-- ---------- admin (setup page) ----------
create or replace function public.lc_wa_admin_info() returns jsonb language plpgsql stable security definer set search_path = public, vault as $$
declare r jsonb; ra numeric := coalesce(nullif(lc_wa_set('wa_rate_auth'),'')::numeric, 0.13); ru numeric := coalesce(nullif(lc_wa_set('wa_rate_util'),'')::numeric, 0.13);
begin
  if not studio_is_admin() then return jsonb_build_object('error','denied'); end if;
  select jsonb_build_object(
    'mode', coalesce(lc_wa_set('wa_mode'),'off'), 'otp', coalesce(lc_wa_set('wa_otp'),'on'), 'orders', coalesce(lc_wa_set('wa_orders'),'on'),
    'phone_id', lc_wa_set('wa_phone_id'), 'waba_id', lc_wa_set('wa_waba_id'),
    'token_set', exists(select 1 from vault.secrets where name = 'lc_wa_token'),
    'app_secret_set', exists(select 1 from vault.secrets where name = 'lc_meta_app_secret'),
    'meta_app_id', lc_wa_set('meta_app_id'),
    'verify', lc_wa_set('wa_verify'),
    'test_numbers', coalesce(lc_wa_set('wa_test_numbers'),''),
    'test_count', coalesce(array_length(lc_wa_test_phones(),1),0),
    'phone_info', coalesce(lc_wa_set('wa_phone_info'),'{}')::jsonb,
    'tpl', coalesce(lc_wa_set('wa_tpl'),'{}')::jsonb,
    'tpl_at', lc_wa_set('wa_tpl_at'),
    'hook_at', lc_wa_set('wa_hook_at'),
    'rate_auth', ra, 'rate_util', ru,
    'd1', (select jsonb_build_object('otp', count(*) filter (where kind='otp' and status not in ('failed','skipped')),
                                     'order', count(*) filter (where kind in ('order','card') and status not in ('failed','skipped')),
                                     'failed', count(*) filter (where status='failed'))
           from lc_wa_msgs where at > now() - interval '1 day'),
    'd30', (select jsonb_build_object('otp', count(*) filter (where kind='otp' and status not in ('failed','skipped','queued')),
                                      'order', count(*) filter (where kind in ('order','card','test') and status not in ('failed','skipped','queued')),
                                      'failed', count(*) filter (where status='failed'),
                                      'read', count(*) filter (where status='read'),
                                      'cost', round(count(*) filter (where kind='otp' and status not in ('failed','skipped','queued')) * ra
                                               + count(*) filter (where kind in ('order','card','test') and status not in ('failed','skipped','queued')) * ru, 2))
            from lc_wa_msgs where at > now() - interval '30 days'),
    'logins30', (select count(*) from lc_wa_otp where used_at is not null and created_at > now() - interval '30 days'),
    'last', coalesce((select jsonb_agg(x) from (select to_char(at at time zone 'Asia/Kolkata','DD Mon HH24:MI') at, kind, event, tpl, status,
                       left(err,120) err, 'xxxxxx' || right(phone,4) phone from lc_wa_msgs order by at desc limit 12) x), '[]'),
    'inbox', coalesce((select jsonb_agg(y) from (select to_char(at at time zone 'Asia/Kolkata','DD Mon HH24:MI') at, phone, left(coalesce(name,''),40) name, left(body,300) body
                       from lc_wa_inbox order by at desc limit 10) y), '[]'),
    'optouts', (select count(*) from lc_wa_optout)) into r;
  return r;
end $$;
revoke all on function public.lc_wa_admin_info() from public, anon;
grant execute on function public.lc_wa_admin_info() to authenticated;

create or replace function public.lc_wa_admin_set(p jsonb) returns jsonb language plpgsql security definer set search_path = public, vault as $$
declare v text; sid uuid; t text;
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  if p ? 'phone_id' then v := regexp_replace(coalesce(p->>'phone_id',''),'\s','','g');
    if v <> '' and v !~ '^\d{8,25}$' then return jsonb_build_object('ok', false, 'error', 'phone_id'); end if;
    insert into studio_settings(k, v) values ('wa_phone_id', v) on conflict (k) do update set v = excluded.v; end if;
  if p ? 'waba_id' then v := regexp_replace(coalesce(p->>'waba_id',''),'\s','','g');
    if v <> '' and v !~ '^\d{8,25}$' then return jsonb_build_object('ok', false, 'error', 'waba_id'); end if;
    insert into studio_settings(k, v) values ('wa_waba_id', v) on conflict (k) do update set v = excluded.v; end if;
  t := btrim(coalesce(p->>'token',''));
  if t <> '' then
    if t !~ '^EA[A-Za-z0-9]{40,}$' then return jsonb_build_object('ok', false, 'error', 'token'); end if;
    select id into sid from vault.secrets where name = 'lc_wa_token';
    if sid is null then perform vault.create_secret(t, 'lc_wa_token', 'LiveCard WhatsApp Cloud API permanent token');
    else perform vault.update_secret(sid, t); end if;
  end if;
  if p ? 'mode' then
    if p->>'mode' not in ('off','test','all') then return jsonb_build_object('ok', false, 'error', 'mode'); end if;
    insert into studio_settings(k, v) values ('wa_mode', p->>'mode') on conflict (k) do update set v = excluded.v; end if;
  if p ? 'otp' then insert into studio_settings(k, v) values ('wa_otp', case when (p->>'otp')::boolean then 'on' else 'off' end) on conflict (k) do update set v = excluded.v; end if;
  if p ? 'orders' then insert into studio_settings(k, v) values ('wa_orders', case when (p->>'orders')::boolean then 'on' else 'off' end) on conflict (k) do update set v = excluded.v; end if;
  if p ? 'test_numbers' then
    select string_agg(distinct n, ',') into v from (select lc_wa_norm(x) n from unnest(string_to_array(regexp_replace(coalesce(p->>'test_numbers',''),'[\s;]+',',','g'), ',')) x) z where n is not null;
    insert into studio_settings(k, v) values ('wa_test_numbers', coalesce(v,'')) on conflict (k) do update set v = excluded.v; end if;
  if p ? 'rate_auth' then insert into studio_settings(k, v) values ('wa_rate_auth', least(greatest(coalesce((p->>'rate_auth')::numeric,0.13),0),20)::text) on conflict (k) do update set v = excluded.v; end if;
  if p ? 'rate_util' then insert into studio_settings(k, v) values ('wa_rate_util', least(greatest(coalesce((p->>'rate_util')::numeric,0.13),0),20)::text) on conflict (k) do update set v = excluded.v; end if;
  perform lc_wa_cfg_touch();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.lc_wa_admin_set(jsonb) from public, anon;
grant execute on function public.lc_wa_admin_set(jsonb) to authenticated;

-- makes sure the webhook verify token exists once anything is saved
create or replace function public.lc_wa_cfg_touch() returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into studio_settings(k, v) values ('wa_verify', encode(extensions.gen_random_bytes(16), 'hex')) on conflict (k) do nothing;
end $$;
revoke all on function public.lc_wa_cfg_touch() from public, anon, authenticated;
select public.lc_wa_cfg_touch();

-- edge function writes cached Meta info (template states, phone info)
create or replace function public.lc_wa_note(p_k text, p_v text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_k not in ('wa_tpl','wa_tpl_at','wa_tpl_login','wa_phone_info','wa_hook_at') then return; end if;
  insert into studio_settings(k, v) values (p_k, p_v) on conflict (k) do update set v = excluded.v;
end $$;
revoke all on function public.lc_wa_note(text, text) from public, anon, authenticated;
grant execute on function public.lc_wa_note(text, text) to service_role;

insert into studio_settings(k, v) values ('wa_mode', 'off') on conflict (k) do nothing;

-- every 5 minutes: retry queued messages, clean old codes
select cron.unschedule('lc-wa-tick') where exists(select 1 from cron.job where jobname = 'lc-wa-tick');
select cron.schedule('lc-wa-tick', '*/5 * * * *', 'select public.lc_wa_tick()');
