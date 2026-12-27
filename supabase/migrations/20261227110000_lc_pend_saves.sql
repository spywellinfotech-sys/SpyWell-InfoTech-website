-- 27 Dec 2026 (John: "Login hote hi card save ho jana chahiye", "Best possible kaise ho sakta hai"):
-- a visitor taps "सेव करें" on a card, then asks for an email login code. The wish is kept on the server by that email,
-- so the card is saved on that account's first sign-in even if the code/link is opened in another browser or app.
-- One-time, 24 h, max 5 per email per day, published cards only, back link must be a LiveCard card path.
create table if not exists public.lc_pend_saves(
  id bigserial primary key,
  email text not null,
  p_type text not null,
  slug text not null,
  back text,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index if not exists lc_pend_saves_email_idx on public.lc_pend_saves(lower(email), created_at desc);
alter table public.lc_pend_saves enable row level security;
revoke all on public.lc_pend_saves from anon, authenticated;

create or replace function public.lc_pend_save_put(p_email text, p_type text, p_slug text, p_back text)
returns text language plpgsql security definer set search_path to 'public' as $$
declare e text := lower(trim(coalesce(p_email,''))); s text := lower(trim(coalesce(p_slug,''))); b text := coalesce(p_back,''); n int;
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then return 'bad'; end if;
  if p_type not in ('visiting','invitation') or s !~ '^[a-z0-9-]{3,60}$' then return 'bad'; end if;
  if b !~ '^/(studio/view/|v/|web/|inv/)' or b ~ '[\s\\]' or position('//' in b) > 0 or length(b) > 400 then b := null; end if;
  if not exists(select 1 from studio_designs where product_type = p_type and slug = s and status = 'published') then return 'missing'; end if;
  select count(*) into n from lc_pend_saves where lower(email) = e and created_at > now() - interval '24 hours';
  if n >= 5 then return 'limit'; end if;
  delete from lc_pend_saves where lower(email) = e and slug = s and lc_pend_saves.p_type = lc_pend_save_put.p_type and used_at is null;
  insert into lc_pend_saves(email, p_type, slug, back) values (e, p_type, s, b);
  return 'ok';
end $$;

create or replace function public.lc_pend_save_take()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e text; r record; res text; last_back text; last_res text; n int := 0;
begin
  if auth.uid() is null then return null; end if;
  select lower(email) into e from auth.users where id = auth.uid();
  if e is null then return jsonb_build_object('n',0); end if;
  for r in select * from lc_pend_saves where lower(email) = e and used_at is null and created_at > now() - interval '24 hours' order by created_at asc for update skip locked loop
    update lc_pend_saves set used_at = now() where id = r.id;
    res := studio_save_card(r.p_type, r.slug);
    n := n + 1; last_res := res; last_back := r.back;
  end loop;
  delete from lc_pend_saves where created_at < now() - interval '3 days';
  return jsonb_build_object('n', n, 'res', last_res, 'back', last_back);
end $$;

revoke all on function public.lc_pend_save_put(text,text,text,text) from public;
revoke all on function public.lc_pend_save_take() from public;
grant execute on function public.lc_pend_save_put(text,text,text,text) to anon, authenticated;
grant execute on function public.lc_pend_save_take() to authenticated;

-- take also returns the card type and slug (back can be empty)
create or replace function public.lc_pend_save_take()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare e text; r record; res text; last_back text; last_res text; last_t text; last_s text; n int := 0;
begin
  if auth.uid() is null then return null; end if;
  select lower(email) into e from auth.users where id = auth.uid();
  if e is null then return jsonb_build_object('n',0); end if;
  for r in select * from lc_pend_saves where lower(email) = e and used_at is null and created_at > now() - interval '24 hours' order by created_at asc for update skip locked loop
    update lc_pend_saves set used_at = now() where id = r.id;
    res := studio_save_card(r.p_type, r.slug);
    n := n + 1; last_res := res; last_back := r.back; last_t := r.p_type; last_s := r.slug;
  end loop;
  delete from lc_pend_saves where created_at < now() - interval '3 days';
  return jsonb_build_object('n', n, 'res', last_res, 'back', last_back, 't', last_t, 's', last_s);
end $$;
revoke all on function public.lc_pend_save_take() from public;
grant execute on function public.lc_pend_save_take() to authenticated;
