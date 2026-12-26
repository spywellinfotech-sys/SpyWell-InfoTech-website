-- 26 Dec 2026, John: "सभी यूजर्स के नंबरों से एक व्हाट्सएप ग्रुप भी बनाना है" -> he makes the group/Channel in WhatsApp,
-- pastes its invite link on "आपसे चाहिए"; every signed-in user then sees a "WhatsApp ग्रुप से जुड़ें" button (lc-wagroup.js).
-- Link lives in studio_settings (public read, same as other settings). Only chat.whatsapp.com / whatsapp.com/channel links.
create or replace function public.lc_admin_set_wagroup(p_url text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v text := btrim(coalesce(p_url, ''));
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'admin'); end if;
  v := regexp_replace(v, '[?#].*$', '');
  v := regexp_replace(v, '^(https?://)?', 'https://');
  if v = 'https://' then v := ''; end if;
  if v <> '' and v !~ '^https://chat\.whatsapp\.com/(invite/)?[A-Za-z0-9]{10,40}/?$'
             and v !~ '^https://(www\.)?whatsapp\.com/channel/[A-Za-z0-9]{10,40}/?$' then
    return jsonb_build_object('ok', false, 'error', 'url');
  end if;
  if v = '' then
    delete from studio_settings where k = 'wa_group_url';
  else
    insert into studio_settings (k, v) values ('wa_group_url', v) on conflict (k) do update set v = excluded.v;
  end if;
  return jsonb_build_object('ok', true, 'url', nullif(v, ''));
end $$;
revoke all on function public.lc_admin_set_wagroup(text) from public, anon;
grant execute on function public.lc_admin_set_wagroup(text) to authenticated;

-- who pressed the button (one row per user), so the admin sees how many opened the invite
create table if not exists public.lc_wa_group_clicks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  n int not null default 1
);
alter table public.lc_wa_group_clicks enable row level security;

create or replace function public.lc_wa_group_click() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then return; end if;
  insert into lc_wa_group_clicks (user_id) values (auth.uid())
  on conflict (user_id) do update set last_at = now(), n = lc_wa_group_clicks.n + 1;
end $$;
revoke all on function public.lc_wa_group_click() from public, anon;
grant execute on function public.lc_wa_group_click() to authenticated;

create or replace function public.lc_admin_wagroup_stats() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true,
    'url', (select v from studio_settings where k = 'wa_group_url'),
    'clicks', (select count(*) from lc_wa_group_clicks c where not exists (select 1 from studio_roles r where r.user_id = c.user_id and r.role = 'admin')),
    'users', (select count(*) from studio_profiles p where not exists (select 1 from studio_roles r where r.user_id = p.id and r.role = 'admin')));
end $$;
revoke all on function public.lc_admin_wagroup_stats() from public, anon;
grant execute on function public.lc_admin_wagroup_stats() to authenticated;
