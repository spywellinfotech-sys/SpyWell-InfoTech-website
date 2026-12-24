-- Printer files: a card still titled "नया विज़िटिंग कार्ड" printed that default title. lc_pr_dl now also returns the person's
-- name from the card (content_json.fields.name); lc-print prints it when the title is only the default.
CREATE OR REPLACE FUNCTION public.lc_pr_dl(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare j lc_print_jobs;
begin
  select * into j from lc_print_jobs where dl_token = p_token and length(coalesce(p_token,'')) >= 32;
  if j.id is null or j.status = 'cancelled' or j.assigned_at < now() - interval '60 days' then return null; end if;
  update lc_print_jobs set dl_count = dl_count + 1, dl_at = now(),
    status = case when status = 'assigned' then 'received' else status end,
    received_at = coalesce(received_at, now()), updated_at = now() where id = j.id;
  return (select jsonb_build_object('job', jsonb_build_object('id', j.id, 'pvc', j.pvc, 'nfc', j.nfc), 'lcid', lc_pr_lcid(o.id),
      'order', lc_pr_ship(o.id) || jsonb_build_object('id', o.id),
      'card', (select jsonb_build_object('title', d.title, 'slug', d.slug, 'name', d.content_json->'fields'->>'name') from studio_designs d where d.id = o.print_design_id))
    from studio_store_orders o where o.id = j.order_id);
end $function$;
