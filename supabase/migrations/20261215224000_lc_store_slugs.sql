-- Public list of live mini stores (slug + product count), used at build time to make /shop/<slug> link-preview pages.
create or replace function public.lc_store_slugs() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('s', d.slug, 'n', pc.n) order by d.slug), '[]'::jsonb)
  from studio_designs d
  join studio_store st on st.design_id = d.id and st.enabled
  join lateral (select count(*) n from studio_store_products p where p.design_id = d.id) pc on pc.n > 0
  where d.status = 'published' and d.slug is not null
    and not exists (select 1 from studio_blocks bk where bk.design_id = d.id and bk.store_off)
$$;
revoke all on function public.lc_store_slugs() from public;
grant execute on function public.lc_store_slugs() to anon, authenticated;
