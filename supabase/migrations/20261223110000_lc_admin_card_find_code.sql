-- 23 Dec 2026: admin card search also finds a card by its LC link code (LC9999902) and by its old mobile/name link
create or replace function public.lc_admin_card_find(p_q text)
returns table(id uuid, slug text, title text, kind text, owner text, phone text, user_no bigint)
language plpgsql stable security definer set search_path to 'public' as $function$
declare q text := trim(coalesce(p_q,'')); n bigint; d text;
begin
  if not coalesce(public.studio_is_admin(), false) then return; end if;
  if length(q) < 2 then return; end if;
  q := regexp_replace(q, '^https?://(www\.)?livecard\.in/((v|web|shop|inv)/)?', '', 'i');
  q := regexp_replace(q, '[/?#].*$', '');
  d := regexp_replace(q, '\D', '', 'g');
  if q ~* '^lc\d+$' then n := nullif(regexp_replace(q,'\D','','g'),'')::bigint; end if;
  return query
    select s.id, s.slug, s.title, s.product_type, p.full_name, p.phone, p.user_no
    from studio_designs s left join studio_profiles p on p.id = s.user_id
    where s.status = 'published' and s.slug is not null and (
      s.slug ilike '%'||q||'%' or s.title ilike '%'||q||'%' or p.full_name ilike '%'||q||'%'
      or upper(s.lc_code) = upper(q)
      or exists (select 1 from lc_slug_alias a where a.design_id = s.id and a.old_slug = lower(q))
      or (length(d) >= 5 and (p.phone like '%'||right(d,10)||'%' or s.slug like '%'||right(d,10)||'%'
          or s.content_json->'fields'->>'mobile' like '%'||right(d,10)||'%'
          or exists (select 1 from lc_slug_alias a where a.design_id = s.id and a.old_slug like '%'||right(d,10)||'%')))
      or (n is not null and p.user_no = n))
    order by published_at desc nulls last limit 10;
end $function$;
