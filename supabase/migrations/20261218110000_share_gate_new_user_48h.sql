-- Dec 18 2026 (John): "2din ke liye naye user ko Chhoot do" — new users get 48 hours after signup before the share-with-5 lock.
-- Always on (not tied to share_grace). The old 19-Dec extension for earlier users still only applies when share_grace='1'.
do $m$
declare s text;
begin
  s := pg_get_functiondef('public.lc_share_status()'::regprocedure);
  s := replace(s, $a$  gu := coalesce(p.created_at, now()) + interval '24 hours';
  if p.created_at is not null and p.created_at < timestamptz '2026-12-17 08:00:00+00' then
    gu := greatest(gu, timestamptz '2026-12-19 18:29:59+00');
  end if;
  if not gr then gu := null; end if;$a$,
  $b$  -- 18 Dec 2026 John: new users always get 2 days (48 hours) after signup.
  gu := coalesce(p.created_at, now()) + interval '48 hours';
  if gr and p.created_at is not null and p.created_at < timestamptz '2026-12-17 08:00:00+00' then
    gu := greatest(gu, timestamptz '2026-12-19 18:29:59+00');
  end if;
  if gu <= now() then gu := null; end if;$b$);
  if position('48 hours' in s) = 0 then raise exception 'pattern not found'; end if;
  execute s;
end $m$;
