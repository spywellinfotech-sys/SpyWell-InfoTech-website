-- Dec 22 2026 (John): "Livecard Id card ke upar honi Chahiye, APP ME BHI OR pvc card me bhi"
-- LiveCard ID (LC + 7-digit user number) of a published visiting card's owner, shown above the card.
-- Admin-made cards still waiting for their owner show none (they would show the admin's ID).
create or replace function public.lc_pub_lcid(p_slug text)
returns text language sql stable security definer set search_path to 'public' as $$
  select 'LC' || lpad(regexp_replace(p.user_no::text, '\D', '', 'g'), 7, '0')
  from studio_designs d join studio_profiles p on p.id = d.user_id
  where d.slug = p_slug and d.status = 'published' and d.product_type = 'visiting'
    and p.user_no is not null and not coalesce(studio_owner_is_admin(d.id), false)
  limit 1
$$;
revoke all on function public.lc_pub_lcid(text) from public;
grant execute on function public.lc_pub_lcid(text) to anon, authenticated;
