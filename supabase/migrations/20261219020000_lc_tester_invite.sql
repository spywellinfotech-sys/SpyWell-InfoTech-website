-- LiveCard: one-off invite mail to the Play closed-testing tester list (19 Dec 2026).
-- Sent by edge function lc-remind (action 'tester'), started from SQL with lc_tester_kick(mode, limit).
create table if not exists public.lc_tester_invite (
  email text primary key,
  user_id uuid references auth.users(id) on delete set null,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  unsub boolean not null default false,
  unsub_at timestamptz,
  status text not null default 'pending', -- pending | sent | failed | skipped
  sent_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);
alter table public.lc_tester_invite enable row level security;
revoke all on public.lc_tester_invite from anon, authenticated;

insert into public.lc_tester_invite (email, status) values
('99admissions@gmail.com','pending'),
('aadarshroy1000@gmail.com','pending'),
('abhay0001singh@gmail.com','pending'),
('agf2023@gmail.com','pending'),
('agopal.g@gmail.com','pending'),
('ankur.vimalsteel@gmail.com','pending'),
('arun.dishgallery@gmail.com','pending'),
('basharmirza7562@gmail.com','pending'),
('bhagatsingh1122@gmail.com','pending'),
('bhardwajnikhil3132@gmail.com','pending'),
('bishallunia@gmail.com','pending'),
('chandraprakash9084@gmail.com','pending'),
('darleneanthonye@gmail.com','pending'),
('dhiman.harish007@gmail.com','pending'),
('dhimanmk0024@gmail.com','pending'),
('dhimannirupama@gmail.com','pending'),
('dr.nddhiman@gmail.com','pending'),
('florfusco22975@gmail.com','pending'),
('g9694119303@gmail.com','pending'),
('gpebble@gmail.com','pending'),
('gyan27506gmail.com@gmail.com','skipped'),
('harshdhiman050@gmail.com','pending'),
('hpy307173@gmail.com','pending'),
('info.dbbs@gmail.com','pending'),
('jitendra.spy99@gmail.com','pending'),
('kool21jai@gmail.com','pending'),
('kunjstudio0@gmail.com','pending'),
('milan.sandeep6611@gmail.com','pending'),
('musharrafsalmani1000k@gmail.com','pending'),
('nb495125@gmail.com','pending'),
('nikhilsharmaprof@gmail.com','pending'),
('nitinr75@gmail.com','pending'),
('nkt.dhiman@gmail.com','pending'),
('om.techno.sre@gmail.com','pending'),
('overseasexpressbelgaum@gmail.com','pending'),
('parascloudpractice@gmail.com','pending'),
('parassharmaprof@gmail.com','pending'),
('pd88664422@gmail.com','pending'),
('prabhatrajtiwari@gmail.com','pending'),
('protimdutta547@gmail.com','pending'),
('rajbeersaini9426@gmail.com','pending'),
('ranals.99999@gmail.com','pending'),
('riturajbir60@gmail.com','pending'),
('samadhanyerkl9148@gmail.com','pending'),
('sargunparnami@gmail.com','pending'),
('sehgalcontractors.govt@gmail.com','pending'),
('shakireverything035@gmail.com','pending'),
('shreeganeshpipes@gmail.com','pending'),
('shubhamsrk312@gmail.com','pending'),
('shyla.enterprz@gmail.com','pending'),
('singhabhay12694@gmail.com','pending'),
('singhparth0706@gmail.com','pending'),
('sourabhban@gmail.com','pending'),
('spywellinfotech@gmail.com','pending'),
('ss.shubhamsaini1998@gmail.com','pending'),
('sunny.nurture@gmail.com','pending'),
('tahirrajput544@gmail.com','pending'),
('turbancorpn@gmail.com','pending'),
('vijaybhatnagar58@gmail.com','pending'),
('vikasdhiman1600@gmail.com','pending'),
('vipintalks17@gmail.com','pending'),
('yogeshdhiman10@gmail.com','pending')
on conflict (email) do nothing;
update public.lc_tester_invite t set user_id = u.id from auth.users u where lower(u.email) = t.email and t.user_id is null;
update public.lc_tester_invite set error = 'malformed address' where status = 'skipped' and error is null;

-- unsubscribe (page /studio/unsub/ and one-click header) now also covers tester-invite tokens;
-- a tester who unsubscribes and has a LiveCard account is also unsubscribed from reminder mails.
create or replace function public.lc_mail_unsub(p_token text, p_off boolean default true)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare n int; m int; uid uuid;
begin
  if coalesce(p_token,'') !~ '^[0-9a-f]{32}$' then return jsonb_build_object('ok', false); end if;
  update lc_mail_prefs set unsub = p_off, unsub_at = case when p_off then now() else null end where token = p_token;
  get diagnostics n = row_count;
  update lc_tester_invite set unsub = p_off, unsub_at = case when p_off then now() else null end where token = p_token returning user_id into uid;
  get diagnostics m = row_count;
  if m > 0 and uid is not null then
    insert into lc_mail_prefs (user_id, unsub, unsub_at) values (uid, p_off, case when p_off then now() else null end)
    on conflict (user_id) do update set unsub = excluded.unsub, unsub_at = excluded.unsub_at;
  end if;
  return jsonb_build_object('ok', n + m > 0, 'off', p_off);
end $$;

-- who still gets the invite (service role only)
create or replace function public.lc_tester_due(p_limit int default 15)
returns table(email text, user_id uuid, token text, name text)
language sql stable security definer set search_path to 'public' as $$
  select t.email, t.user_id, t.token,
    coalesce(nullif(btrim(p.full_name),''), nullif(btrim(u.raw_user_meta_data->>'full_name'),''), '')
  from lc_tester_invite t
  left join auth.users u on u.id = t.user_id
  left join studio_profiles p on p.id = t.user_id
  left join lc_mail_prefs mp on mp.user_id = t.user_id
  where t.status = 'pending' and not t.unsub and not coalesce(mp.unsub, false)
    and not exists (select 1 from studio_roles r where r.user_id = t.user_id and r.role = 'admin')
  order by t.email limit greatest(1, least(coalesce(p_limit, 15), 20)) $$;
revoke all on function public.lc_tester_due(int) from public, anon, authenticated;
grant execute on function public.lc_tester_due(int) to service_role;

-- start a run: mode 'test' (only to the admin's own email) or 'send' (next batch of the list)
create or replace function public.lc_tester_kick(p_mode text, p_limit int default 15)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare c lc_mail_cfg;
begin
  if p_mode not in ('test','send') then raise exception 'bad mode'; end if;
  select * into c from lc_mail_cfg where id = 1;
  return net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-lc-key', c.cron_key),
    body := jsonb_build_object('action', 'tester', 'mode', p_mode, 'limit', p_limit), timeout_milliseconds := 150000);
end $$;
revoke all on function public.lc_tester_kick(text, int) from public, anon, authenticated;
