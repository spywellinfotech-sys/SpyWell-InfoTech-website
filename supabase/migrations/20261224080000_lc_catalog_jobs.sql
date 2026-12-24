-- Card designs PDF jobs (John 24 Dec 2026: "Sab ke alag alag Design hone chahiye, inme Quality achhi nahi hai").
-- The PDF (one page per card, own design per card, photos) is too much for one edge call (2 s CPU), so lc-print builds it
-- in parts of a few cards, keeps each part in Storage (lc-print-jobs/catalog/<token>/), joins them, then mails / serves it.
create table if not exists public.lc_catalog_jobs (
  id bigserial primary key,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  slugs jsonb not null default '[]'::jsonb,
  n int not null default 0,
  chunk int not null default 6,
  done int not null default 0,          -- parts finished
  parts int not null default 0,
  status text not null default 'run',   -- run | merge | done | failed
  mail boolean not null default false,
  mail_state text,                      -- sent | link | failed
  mail_err text,
  size int,
  err text,
  tries int not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.lc_catalog_jobs enable row level security;
revoke all on public.lc_catalog_jobs from anon, authenticated;

-- next step of a job, sent by the database (pg_net) so each step runs as its own edge call
create or replace function public.lc_cat_kick(p_job bigint, p_part int)
returns bigint language sql security definer set search_path to 'public' as $$
  select net.http_post(
    url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-print',
    body := jsonb_build_object('action', 'catalog_step', 'job', p_job, 'part', p_part),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-lc-key', (select fn_key from lc_print_cfg where id = 1)),
    timeout_milliseconds := 150000);
$$;
revoke all on function public.lc_cat_kick(bigint, int) from public, anon, authenticated;
grant execute on function public.lc_cat_kick(bigint, int) to service_role;
