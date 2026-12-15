-- Social media sources in insights.
-- lc_src_label: turns a site-hit ref (raw referrer, 'src:<name>' from utm/src/in-app detection, or 'inapp:<name>') into a readable source.
create or replace function public.lc_src_label(ref text) returns text language sql immutable set search_path = public as $$
select case
  when ref is null or ref = '' then 'Direct / ऐप'
  when ref like 'src:%' then case when lower(substr(ref, 5)) in ('', 'direct') then 'Direct / ऐप' else left(substr(ref, 5), 40) end
  when ref like 'inapp:%' then left(substr(ref, 7), 40)
  when ref ~* '^https?://([a-z0-9-]+\.)*(livecard\.in|spywell\.in)(/|:|$)' or ref ~* '^https?://localhost' then 'Direct / ऐप'
  when ref ~* '(facebook|fb\.)' then 'Facebook'
  when ref ~* 'instagram' then 'Instagram'
  when ref ~* 'google\.' then 'Google'
  when ref ~* '(whatsapp|wa\.me)' then 'WhatsApp'
  when ref ~* '(youtube|youtu\.be)' then 'YouTube'
  when ref ~* '(linkedin|lnkd\.in)' then 'LinkedIn'
  when ref ~* '^https?://(t\.co|x\.com|twitter\.com)' then 'X'
  else coalesce(substring(ref from '^https?://([^/]+)'), 'अन्य')
end $$;

-- lc_card_src_label: studio_views.src (card / mini website views) to a readable source.
create or replace function public.lc_card_src_label(src text) returns text language sql immutable set search_path = public as $$
select case
  when src is null or src = '' or lower(src) in ('direct', 'livecard.in', 'spywell.in', 'localhost') then 'सीधा लिंक / WhatsApp'
  when lower(src) = 'nfc' then '📲 NFC टैप'
  when lower(src) = 'qr' then '▣ QR स्कैन'
  when lower(src) ~ '(^|\.)facebook\.com$' then 'Facebook'
  when lower(src) ~ '(^|\.)instagram\.com$' then 'Instagram'
  when lower(src) ~ '(^|\.)google\.' then 'Google'
  else left(src, 40)
end $$;

-- lc_admin_insights: site sources via lc_src_label, plus card view sources.
do $mig$
declare d text; a int; b int; old_case text;
begin
  d := pg_get_functiondef('public.lc_admin_insights(integer)'::regprocedure);
  if position('lc_src_label' in d) = 0 then
    a := position('select case when ref ilike' in d);
    b := position(' end s, count(*) n from v group by 1' in d);
    if a = 0 or b = 0 then raise exception 'lc_admin_insights: sources case not found'; end if;
    old_case := substr(d, a, b + length(' end s') - a);
    d := replace(d, old_case, 'select lc_src_label(ref) s');
  end if;
  if position('''src''' in d) = 0 then
    d := replace(d, '''surface'', (select coalesce(jsonb_object_agg(coalesce(surface,''?''), n),''{}'') from (select surface, count(*) n from studio_views where viewed_at > since group by 1) x),',
      '''surface'', (select coalesce(jsonb_object_agg(coalesce(surface,''?''), n),''{}'') from (select surface, count(*) n from studio_views where viewed_at > since group by 1) x),
      ''src'', (select coalesce(jsonb_agg(jsonb_build_object(''k'',s,''n'',n) order by n desc),''[]'') from (select lc_card_src_label(src) s, count(*) n from studio_views where viewed_at > since group by 1 order by 2 desc limit 12) x),');
    if position('''src''' in d) = 0 then raise exception 'lc_admin_insights: surface line not found'; end if;
  end if;
  execute d;
end $mig$;
