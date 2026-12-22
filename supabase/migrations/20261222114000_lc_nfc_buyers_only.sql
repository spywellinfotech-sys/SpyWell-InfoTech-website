-- John 22 Dec 2026: "Ye option sirf un user ko milna chahiye jo hamare paas se nfc card kharidte hai".
-- "NFC कार्ड पर लिखें" in the user app: only for users with a paid / confirmed NFC order in LiveCard's own store,
-- and only for that order's card (the card chosen for printing; if none was chosen, the buyer's own published cards).
create or replace function public.lc_nfc_my_cards() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with o as (
    select o.* from studio_store_orders o
     where o.buyer_id = auth.uid() and auth.uid() is not null
       and o.design_id is not null and studio_owner_is_admin(o.design_id)
       and lower(coalesce(o.status,'')) not in ('cancel','cancelled','canceled','refunded','failed')
       and (o.paid_at is not null or lower(coalesce(o.status,'')) in ('ok','sent','done','paid'))
       and (lc_pr_counts(o.items))[2] > 0),
  c as (
    select d.id, d.slug, d.title, d.content_json, d.updated_at from studio_designs d join o on o.print_design_id = d.id where d.status = 'published' and d.slug is not null
    union
    select d.id, d.slug, d.title, d.content_json, d.updated_at from studio_designs d
     where exists (select 1 from o where o.print_design_id is null) and d.user_id = auth.uid()
       and d.product_type = 'visiting' and d.status = 'published' and d.slug is not null)
  select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'title', title,
      'photo', coalesce(content_json->'images'->'photo'->>'url', content_json->'images'->'logo'->>'url')) order by updated_at desc), '[]'::jsonb) from c $$;
revoke all on function public.lc_nfc_my_cards() from public, anon;
grant execute on function public.lc_nfc_my_cards() to authenticated;

create or replace function public.lc_nfc_my_link(p_slug text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare d uuid; t text;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'error','login'); end if;
  if not exists (select 1 from jsonb_array_elements(lc_nfc_my_cards()) x where x->>'slug' = p_slug) then return jsonb_build_object('ok',false,'error','card'); end if;
  select id into d from studio_designs where slug = p_slug and status = 'published' limit 1;
  if d is null then return jsonb_build_object('ok',false,'error','card'); end if;
  if (select count(*) from nfc_cards where user_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then return jsonb_build_object('ok',false,'error','limit'); end if;
  t := lc_nfc_link_for(d, 'Self');
  return jsonb_build_object('ok',true,'url','https://livecard.in/n/' || t);
end $$;
