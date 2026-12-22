-- John 22 Dec 2026: "Fir delete hone ki jarurat nhi" (PDFs are built on click, nothing stored) -> no deletion on delivery.
-- The trigger stays attached but does nothing; links keep their normal 60-day life.
create or replace function public.lc_pr_job_purge_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  return new;
end $$;
