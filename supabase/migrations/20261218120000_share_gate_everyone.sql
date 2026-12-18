-- Dec 18 2026 (John: "हाँ, सब पर लगाओ"): share-with-5 lock for every free user after the 2-day new-user grace,
-- card published or not. Exempt: paid plan, PVC/NFC card buyers, and users an admin turned Premium on (lc_qr_grants).
do $m$
declare s text;
begin
  s := pg_get_functiondef('public.lc_user_paid(uuid)'::regprocedure);
  if position('lc_qr_grants' in s) = 0 then
    s := replace(s, $a$  return null;
end$a$, $b$  if exists (select 1 from lc_qr_grants g where g.user_id = p_uid) then return 'card'; end if;
  return null;
end$b$);
    if position('lc_qr_grants' in s) = 0 then raise exception 'lc_user_paid pattern not found'; end if;
    execute s;
  end if;
  s := pg_get_functiondef('public.lc_share_status()'::regprocedure);
  s := replace(s, $a$ and not done and sl.slug is not null and (gu is null$a$, $b$ and not done and (gu is null$b$);
  if position('sl.slug is not null' in s) > 0 then raise exception 'lc_share_status pattern not found'; end if;
  execute s;
end $m$;
