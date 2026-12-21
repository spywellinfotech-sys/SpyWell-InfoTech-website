-- 21 Dec 2026 John: "Or Search karne ka system bhi bana do" (reseller panel inside admin panel).
-- Admin-only, read-only search across resellers and what belongs to them:
-- reseller (name / mobile / code / city / email / user no), their orders (order no / customer name / mobile / city),
-- their customers (name / mobile / email) and the cards they made (name / mobile / slug / title).
create or replace function public.lc_rs_admin_search(p_q text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare q text; d text; lim int := 40;
begin
  if not studio_is_admin() then raise exception 'not allowed'; end if;
  q := lower(btrim(coalesce(p_q, '')));
  if length(q) < 2 then return jsonb_build_object('q', q, 'hits', '[]'::jsonb); end if;
  q := left(q, 60);
  d := regexp_replace(q, '\D', '', 'g'); if length(d) < 3 then d := null; end if;
  return jsonb_build_object('q', q, 'hits', coalesce((select jsonb_agg(x) from (
    (select jsonb_build_object('kind', 'reseller', 'rid', r.user_id, 'rcode', r.code,
        'rname', coalesce(nullif(r.name,''), nullif(p.full_name,''), split_part(u.email,'@',1)),
        'title', coalesce(nullif(r.name,''), nullif(p.full_name,''), split_part(u.email,'@',1)),
        'sub', concat_ws(' · ', r.code, r.city, coalesce(nullif(r.mobile,''), p.phone))) x
      from lc_resellers r left join studio_profiles p on p.id = r.user_id left join auth.users u on u.id = r.user_id
      where lower(concat_ws(' ', r.code, r.name, p.full_name, r.city, u.email, r.note)) like '%' || q || '%'
         or (d is not null and (coalesce(r.mobile,'') || ' ' || coalesce(p.phone,'') || ' ' || coalesce(p.user_no::text,'')) like '%' || d || '%')
      limit lim)
    union all
    (select jsonb_build_object('kind', 'order', 'rid', r.user_id, 'rcode', r.code, 'rname', coalesce(nullif(r.name,''), r.code),
        'title', '#' || s.order_id || ' · ' || coalesce(nullif(o.cust_name,''), 'ग्राहक'),
        'sub', concat_ws(' · ', nullif(concat_ws(', ', case when s.pvc > 0 then 'PVC × ' || s.pvc end, case when s.nfc > 0 then 'NFC × ' || s.nfc end), ''),
               '₹' || s.sale_inr, o.cust_city, case s.state when 'earned' then 'कमाया' when 'pending' then 'भुगतान बाकी' else 'रद्द' end),
        'at', o.created_at) x
      from lc_reseller_sales s join studio_store_orders o on o.id = s.order_id join lc_resellers r on r.user_id = s.reseller_id
      where s.order_id::text = ltrim(q, '#') or lower(concat_ws(' ', o.cust_name, o.cust_city, o.cust_email)) like '%' || q || '%'
         or (d is not null and coalesce(o.cust_mobile,'') like '%' || d || '%')
      order by s.order_id desc limit lim)
    union all
    (select jsonb_build_object('kind', 'customer', 'rid', r.user_id, 'rcode', r.code, 'rname', coalesce(nullif(r.name,''), r.code),
        'title', coalesce(nullif(p.full_name,''), split_part(u.email,'@',1), 'ग्राहक'),
        'sub', concat_ws(' · ', p.phone, case c.via when 'link' then 'लिंक से' when 'card' then 'बनाए कार्ड से' else 'एडमिन ने जोड़ा' end), 'at', c.at) x
      from lc_reseller_customers c join lc_resellers r on r.user_id = c.reseller_id
        left join studio_profiles p on p.id = c.customer_id left join auth.users u on u.id = c.customer_id
      where lower(concat_ws(' ', p.full_name, u.email)) like '%' || q || '%' or (d is not null and coalesce(p.phone,'') like '%' || d || '%')
      order by c.at desc limit lim)
    union all
    (select jsonb_build_object('kind', 'card', 'rid', r.user_id, 'rcode', r.code, 'rname', coalesce(nullif(r.name,''), r.code),
        'title', coalesce(nullif(h.name,''), nullif(dz.title,''), 'कार्ड'),
        'sub', concat_ws(' · ', h.mobile, case when dz.status = 'published' then 'लाइव' else 'ड्राफ़्ट' end,
               case when h.claimed_at is not null then 'ग्राहक के पास' else 'रीसेलर के पास' end),
        'slug', dz.slug, 'at', h.created_at) x
      from studio_handover h join lc_resellers r on r.user_id = h.created_by join studio_designs dz on dz.id = h.design_id
      where lower(concat_ws(' ', h.name, h.email, dz.slug, dz.title)) like '%' || q || '%' or (d is not null and coalesce(h.mobile,'') like '%' || d || '%')
      order by h.created_at desc limit lim)
  ) z), '[]'::jsonb));
end $$;
revoke all on function public.lc_rs_admin_search(text) from public, anon;
grant execute on function public.lc_rs_admin_search(text) to authenticated;
