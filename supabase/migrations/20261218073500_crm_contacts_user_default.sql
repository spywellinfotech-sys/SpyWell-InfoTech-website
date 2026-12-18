-- CRM "New lead" insert sent no user_id, so RLS (user_id = auth.uid()) refused it.
-- Default user_id to the logged-in user; RLS still allows only own rows.
alter table public.studio_contacts alter column user_id set default auth.uid();
