-- LiveCard QR scan count (28 Dec 2026). John: "स्कैन गिनती बनाओ", "Hamare Card me Koi ORIGINAL KA code lag sakta hai, url me", "Trail me",
-- "Kyu ki User sirf URL ka QR banwa sakta hai", "Fake card scan ka flag User pe ban jaye".
-- Every QR / NFC that LiveCard itself makes carries ?o=<letter><8 hex> at the end of the card link. The code is an HMAC of the card id
-- with a server-only secret, so nobody can make one for a card. The card page records a scan with it, then removes it from the address bar.
-- A QR made with another tool carries only the plain link and counts as a normal visit.
-- Letters: a = app / dashboard QR, p = PVC/NFC printer files, s = mobile sticker, n = NFC chip written from LiveCard, k = kit / printed
-- NFC-QR link (/n/, /lck), w = lock-screen wallpaper, b = video-call background, g = home-screen widget, t = Google Wallet pass.

create table if not exists public.lc_qr_key (id int primary key default 1 check (id = 1), k text not null);
alter table public.lc_qr_key enable row level security;
revoke all on public.lc_qr_key from anon, authenticated;
insert into public.lc_qr_key (id, k) values (1, encode(extensions.gen_random_bytes(32), 'hex')) on conflict (id) do nothing;

create table if not exists public.lc_qr_scans (
  id bigserial primary key,
  design_id uuid not null,
  src text not null,
  code text not null,
  visitor text,
  device text,
  city text,
  region text,
  country text,
  scanned_at timestamptz not null default now()
);
create index if not exists lc_qr_scans_design_idx on public.lc_qr_scans (design_id, scanned_at desc);
alter table public.lc_qr_scans enable row level security;
revoke all on public.lc_qr_scans from anon, authenticated;

-- John: "Hamare QR and LCid ka combination check hona chahiye": a code counts only for the LC ID it was made for (HMAC of that card's id).
-- A code from another card (or a made-up one) on this card's link is not counted as a scan; it is noted in lc_qr_bad and shows in the admin list.
create table if not exists public.lc_qr_bad (id bigserial primary key, design_id uuid not null, code text not null, visitor text, at timestamptz not null default now());
create index if not exists lc_qr_bad_design_idx on public.lc_qr_bad (design_id, at desc);
alter table public.lc_qr_bad enable row level security;
revoke all on public.lc_qr_bad from anon, authenticated;

-- the code for one card and one source (server only)
create or replace function public.lc_qr_sig(p_design uuid, p_src text) returns text
language sql stable security definer set search_path = public as $$
  select case when p_design is null or coalesce(p_src, '') !~ '^[apsnkwbgt]$' then null else
    p_src || left(encode(extensions.hmac(p_design::text || ':' || p_src, (select k from lc_qr_key where id = 1), 'sha256'), 'hex'), 8) end
$$;
revoke all on function public.lc_qr_sig(uuid, text) from public, anon, authenticated;
grant execute on function public.lc_qr_sig(uuid, text) to service_role;

-- the code for a QR the app/website draws for the signed-in owner (or an admin). Physical letters only for card buyers / admins.
create or replace function public.lc_qr_code(p_id uuid, p_src text) returns text
language plpgsql stable security definer set search_path = public as $$
declare d record;
begin
  select id, user_id into d from studio_designs where id = p_id and product_type = 'visiting';
  if d.id is null then return null; end if;
  if studio_is_admin() then return lc_qr_sig(d.id, p_src); end if;
  if auth.uid() is null or d.user_id <> auth.uid() then return null; end if;
  if p_src in ('w', 'b', 'g') then return lc_qr_sig(d.id, p_src); end if;
  if p_src in ('a', 'n', 'p', 's') and (lc_user_premium(d.user_id) or studio_owner_is_admin(d.id)
      or coalesce((select v from studio_settings where k = 'own_qr_lock'), '1') <> '1') then return lc_qr_sig(d.id, p_src); end if;
  return null;
end $$;
revoke all on function public.lc_qr_code(uuid, text) from public, anon;
grant execute on function public.lc_qr_code(uuid, text) to authenticated;

-- card page: a scan with a code (anyone may call; a wrong code is ignored)
create or replace function public.lc_qr_scan(p_slug text, p_type text, p_o text, p_visitor text, p_device text, p_city text default null, p_region text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_id uuid; o text := lower(left(coalesce(p_o, ''), 12)); l text; v_vis text := nullif(left(coalesce(p_visitor, ''), 40), ''); cc text;
begin
  if coalesce(p_type, 'visiting') <> 'visiting' or o !~ '^[apsnkwbgt][0-9a-f]{8}$' then return null; end if;
  select id into v_id from studio_designs where slug = p_slug and product_type = 'visiting' and status = 'published';
  if v_id is null then return null; end if;
  l := left(o, 1);
  if lc_qr_sig(v_id, l) is distinct from o then
    -- code not made for this LC ID (John: "QR and LCid ka combination check hona chahiye"): note it once per visitor per 20 min, count nothing
    if not exists (select 1 from lc_qr_bad where design_id = v_id and coalesce(visitor, '') = coalesce(v_vis, '') and at > now() - interval '20 minutes') then
      insert into lc_qr_bad (design_id, code, visitor) values (v_id, o, v_vis);
    end if;
    return null;
  end if;
  -- one scan per person per card in 20 minutes (a page refresh is not a new scan)
  if v_vis is not null and exists (select 1 from lc_qr_scans where design_id = v_id and visitor = v_vis and scanned_at > now() - interval '20 minutes') then return l; end if;
  begin cc := upper(left(current_setting('request.headers', true)::jsonb ->> 'cf-ipcountry', 2)); exception when others then cc := null; end;
  insert into lc_qr_scans (design_id, src, code, visitor, device, city, region, country)
  values (v_id, l, o, v_vis, case when p_device in ('mobile', 'desktop') then p_device end,
    nullif(left(regexp_replace(coalesce(p_city, ''), '[<>"]', '', 'g'), 60), ''), nullif(left(regexp_replace(coalesce(p_region, ''), '[<>"]', '', 'g'), 60), ''), nullif(cc, ''));
  return l;
end $$;
grant execute on function public.lc_qr_scan(text, text, text, text, text, text, text) to anon, authenticated;

-- owner's own QR (lc_qr_own) also hands the app/dashboard code, so every LCQR.draw of the paid QR carries it
create or replace function public.lc_qr_own(p_id uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare d record; ok boolean := false; why text := null; uno bigint;
  st text := coalesce((select v from studio_settings where k='qr_store_url'),'/studio/store/view/?s=livecard');
begin
  select id, user_id, slug, lc_code, product_type into d from studio_designs where id = p_id;
  if not found or (d.user_id <> auth.uid() and not studio_is_admin()) then return null; end if;
  if not exists (select 1 from studio_handover h where h.design_id = p_id and h.claimed_by is null) then
    select user_no into uno from studio_profiles where id = d.user_id;
  end if;
  if coalesce((select v from studio_settings where k='own_qr_lock'),'1') <> '1' then ok := true; why := 'lock_off';
  elsif studio_owner_is_admin(p_id) then ok := true; why := 'admin';
  elsif lc_user_premium(d.user_id) then ok := true; why := 'card';
  end if;
  return jsonb_build_object('ok', ok, 'why', why, 'uno', uno, 'store', st,
    'qk', case when ok and d.product_type = 'visiting' then lc_qr_sig(d.id, 'a') end,
    'qs', case when ok and d.product_type = 'visiting' then upper(coalesce(d.lc_code, d.slug)) end,
    'sl', case when ok and d.product_type = 'visiting' then upper(d.slug) end);
end $function$;

-- NFC / kit links (/n/<token>, /lck...): the card they open carries the kit code. Activation, pending and blocked answers stay as before.
create or replace function public.nfc_resolve(p_token text, p_src text DEFAULT 'link'::text)
 returns text language plpgsql security definer set search_path to 'public' as $function$
declare c record; s text; lc text; k text; did uuid; t text := lower(left(coalesce(p_token,''), 24)); begin
  select id, status, design_id into c from nfc_cards where token = t;
  if c.id is null and t ~ '^lck[a-z0-9]{8}$' then
    select n.id, n.status, n.design_id into c from lc_kit_items i join nfc_cards n on n.id = i.card_id where lower(i.link_id) = t;
  end if;
  if c.id is null then return null; end if;
  insert into nfc_events(card_id, src) values (c.id, case when p_src in ('nfc','qr') then p_src else 'link' end);
  k := lc_kit_route(c.id);
  if k is not null then
    if k ~ '^/v/[A-Za-z0-9-]+$' then
      begin
        select d.id into did from studio_designs d where d.product_type = 'visiting' and d.status = 'published' and (d.lc_code = substr(k, 4) or d.slug = substr(k, 4)) limit 1;
        if did is not null then k := k || '?o=' || lc_qr_sig(did, 'k'); end if;
      exception when others then null; end;
    end if;
    return k;
  end if;
  if c.status <> 'active' then return 'blocked'; end if;
  select id, slug, case when product_type = 'visiting' then lc_code end into did, s, lc from studio_designs where id = c.design_id and status = 'published';
  if s is null then return 'pending'; end if;
  if lc is not null then return '/v/' || lc || '?o=' || lc_qr_sig(did, 'k'); end if;
  return '/v/' || s; end $function$;

-- insights for the owner: add genuine LiveCard QR scans
create or replace function public.lc_qr_stats(p_design uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total', (select count(*) from lc_qr_scans where design_id = p_design),
    'unique', (select count(distinct visitor) from lc_qr_scans where design_id = p_design and visitor is not null),
    'today', (select count(*) from lc_qr_scans where design_id = p_design and (scanned_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date),
    'last7', (select count(*) from lc_qr_scans where design_id = p_design and scanned_at > now() - interval '7 days'),
    'by', coalesce((select jsonb_agg(jsonb_build_object('s', src, 'n', n) order by n desc) from (select src, count(*) n from lc_qr_scans where design_id = p_design group by src) x), '[]'::jsonb),
    'cities', coalesce((select jsonb_agg(jsonb_build_object('c', c, 'n', n) order by n desc) from (select city c, count(*) n from lc_qr_scans where design_id = p_design and city is not null group by city order by 2 desc limit 6) y), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('t', scanned_at, 's', src, 'c', city, 'r', region) order by scanned_at desc) from (select * from lc_qr_scans where design_id = p_design order by scanned_at desc limit 15) z), '[]'::jsonb))
$$;
revoke all on function public.lc_qr_stats(uuid) from public, anon, authenticated;

create or replace function public.studio_my_stats_detail(p_design uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare o uuid;
begin
  select user_id into o from studio_designs where id=p_design;
  if o is null or o<>auth.uid() then return null; end if;
  return jsonb_build_object(
    'days',coalesce((select jsonb_agg(jsonb_build_object('d',to_char(g.d,'DD Mon'),'n',coalesce(c.n,0)) order by g.d)
        from generate_series(((now() at time zone 'Asia/Kolkata')::date-13),(now() at time zone 'Asia/Kolkata')::date,interval '1 day') g(d)
        left join (select (viewed_at at time zone 'Asia/Kolkata')::date d,count(*) n from studio_views where design_id=p_design group by 1) c on c.d=g.d::date),'[]'::jsonb),
    'devices',coalesce((select jsonb_object_agg(coalesce(device,'other'),n) from (select device,count(*) n from studio_views where design_id=p_design group by device) x),'{}'::jsonb),
    'sources',coalesce((select jsonb_agg(jsonb_build_object('src',src,'n',n) order by n desc) from (select coalesce(nullif(src,''),'direct') src,count(*) n from studio_views where design_id=p_design group by 1 order by 2 desc limit 5) y),'[]'::jsonb),
    'visitors',coalesce((select jsonb_agg(jsonb_build_object('name',l.name,'mobile',l.mobile,'views',l.views,
        'clicks',(select count(*) from studio_clicks k where k.design_id=p_design and k.visitor=l.visitor and l.visitor is not null),
        'last',l.last_seen) order by l.last_seen desc nulls last)
        from (select * from studio_card_leads where design_id=p_design order by last_seen desc nulls last limit 50) l),'[]'::jsonb),
    'recent',coalesce((select jsonb_agg(jsonb_build_object('t',t,'kind',kind,'what',what) order by t desc)
        from (select * from (
          select viewed_at t,'view' kind,coalesce(surface,'card') what from studio_views where design_id=p_design
          union all select clicked_at,'click',kind from studio_clicks where design_id=p_design) u order by t desc limit 15) r),'[]'::jsonb),
    'qr', lc_qr_stats(p_design));
end $function$;

-- admin: one card's QR scans (admin user page)
create or replace function public.lc_qr_admin_stats(p_design uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not studio_is_admin() then raise exception 'not_allowed'; end if;
  return lc_qr_stats(p_design);
end $$;
revoke all on function public.lc_qr_admin_stats(uuid) from public, anon;
grant execute on function public.lc_qr_admin_stats(uuid) to authenticated;

-- admin "शक वाले यूज़र": free users (no PVC/NFC card, no kit) whose card is opened again and again "directly" on phones
-- (no WhatsApp/Facebook/other link, no LiveCard code), which is how a QR made with another tool looks. Only a guess, admin only.
-- John: "Usse abhi jo bane hai vo List me nahi ayenge" -> only cards made after go-live (studio_settings qr_suspect_since).
-- "Agar koi user flag hota hai to usko warning milni chahiye", "Or hum usko block kar denge" -> the owner sees a warning in the app;
-- blocking is the admin's own Suspend button (studio_blocks), never automatic.
insert into public.studio_settings (k, v) values ('qr_suspect_since', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) on conflict (k) do nothing;
insert into public.studio_settings (k, v) values ('qr_suspect_min', '5') on conflict (k) do nothing;

create table if not exists public.lc_qr_warns (design_id uuid primary key, first_at timestamptz not null default now(), last_at timestamptz not null default now(), seen int not null default 1);
alter table public.lc_qr_warns enable row level security;
revoke all on public.lc_qr_warns from anon, authenticated;

-- distinct phones that opened this card directly (no source, no code) in the last p_days; 0 when the card can't be flagged
create or replace function public.lc_qr_suspect_n(p_design uuid, p_days int default 30) returns int
language plpgsql stable security definer set search_path = public as $$
declare d record; since timestamptz; n int;
begin
  begin since := (select v from studio_settings where k = 'qr_suspect_since')::timestamptz; exception when others then since := null; end;
  if since is null then return 0; end if;
  select id, user_id, created_at into d from studio_designs where id = p_design and product_type = 'visiting' and status = 'published';
  if d.id is null or d.created_at <= since then return 0; end if;
  if lc_user_premium(d.user_id) or studio_owner_is_admin(d.id) or exists (select 1 from lc_kit_items i where i.owner_user = d.user_id) then return 0; end if;
  select count(distinct v.visitor) into n from studio_views v
   where v.design_id = d.id and v.viewed_at > greatest(since, now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365))))
     and coalesce(v.src, 'direct') = 'direct' and v.device = 'mobile' and v.visitor is not null and coalesce(v.surface, 'card') = 'card';
  return coalesce(n, 0);
end $$;
revoke all on function public.lc_qr_suspect_n(uuid, int) from public, anon, authenticated;

create or replace function public.lc_qr_suspects(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare mn int := coalesce(nullif((select v from studio_settings where k = 'qr_suspect_min'), '')::int, 5);
  mc int := coalesce(nullif((select v from studio_settings where k = 'qr_suspect_code_max'), '')::int, 60);
  since timestamptz;
begin
  if not studio_is_admin() then raise exception 'not_allowed'; end if;
  begin since := (select v from studio_settings where k = 'qr_suspect_since')::timestamptz; exception when others then since := null; end;
  return jsonb_build_object('since', since, 'min', mn, 'rows', coalesce((select jsonb_agg(r order by (r->>'direct')::int desc nulls last) from (
    select jsonb_build_object('uid', d.user_id, 'design', d.id, 'lc', upper(coalesce(d.lc_code, d.slug)), 'title', d.title,
      'name', p.full_name, 'mobile', p.phone, 'direct', x.n,
      'last', (select max(viewed_at) from studio_views v where v.design_id = d.id and coalesce(v.src, 'direct') = 'direct' and v.device = 'mobile'),
      'warned', w.first_at, 'blocked', coalesce(b.card_off, false), 'scans', (select count(*) from lc_qr_scans q where q.design_id = d.id)) r
    from (select id, lc_qr_suspect_n(id, p_days) n from studio_designs where product_type = 'visiting' and status = 'published' and since is not null and created_at > since) x
    join studio_designs d on d.id = x.id
    left join studio_profiles p on p.id = d.user_id
    left join lc_qr_warns w on w.design_id = d.id
    left join studio_blocks b on b.design_id = d.id
    where x.n >= mn
    union all
    select jsonb_build_object('uid', d.user_id, 'design', d.id, 'lc', upper(coalesce(d.lc_code, d.slug)), 'title', d.title,
      'name', p.full_name, 'mobile', p.phone, 'many', y.n, 'code_src', y.src, 'last', y.last,
      'blocked', coalesce(b.card_off, false), 'scans', (select count(*) from lc_qr_scans q where q.design_id = d.id)) r
    from (select design_id, src, count(distinct visitor) n, max(scanned_at) last from lc_qr_scans where scanned_at > now() - interval '7 days'
          group by design_id, src having count(distinct visitor) >= mc) y
    join studio_designs d on d.id = y.design_id
    left join studio_profiles p on p.id = d.user_id
    left join studio_blocks b on b.design_id = d.id
    union all
    select jsonb_build_object('uid', d.user_id, 'design', d.id, 'lc', upper(coalesce(d.lc_code, d.slug)), 'title', d.title,
      'name', p.full_name, 'mobile', p.phone, 'bad', z.n, 'last', z.last,
      'blocked', coalesce(b.card_off, false), 'scans', (select count(*) from lc_qr_scans q where q.design_id = d.id)) r
    from (select design_id, count(distinct coalesce(visitor, code)) n, max(at) last from lc_qr_bad where at > now() - interval '30 days' group by design_id) z
    join studio_designs d on d.id = z.design_id and since is not null and d.created_at > since
    left join studio_profiles p on p.id = d.user_id
    left join studio_blocks b on b.design_id = d.id
  ) s), '[]'::jsonb));
end $$;
revoke all on function public.lc_qr_suspects(int) from public, anon;
grant execute on function public.lc_qr_suspects(int) to authenticated;

-- the signed-in owner: is one of my cards flagged? (shows the warning in the app / dashboard and notes that it was shown)
create or replace function public.lc_qr_warn_me() returns jsonb
language plpgsql security definer set search_path = public as $$
declare mn int := coalesce(nullif((select v from studio_settings where k = 'qr_suspect_min'), '')::int, 5); d record;
begin
  if auth.uid() is null then return jsonb_build_object('warn', false); end if;
  for d in select id, coalesce(lc_code, slug) c from studio_designs where user_id = auth.uid() and product_type = 'visiting' and status = 'published' order by created_at loop
    if lc_qr_suspect_n(d.id, 30) >= mn then
      insert into lc_qr_warns (design_id) values (d.id) on conflict (design_id) do update set last_at = now(), seen = lc_qr_warns.seen + 1;
      return jsonb_build_object('warn', true, 'lc', upper(d.c), 'store', '/store/');
    end if;
  end loop;
  return jsonb_build_object('warn', false);
end $$;
revoke all on function public.lc_qr_warn_me() from public, anon;
grant execute on function public.lc_qr_warn_me() to authenticated;

