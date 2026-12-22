-- LiveCard printer vendors, follow-ups applied 22 Dec 2026 (Supabase migrations lc_printers_dl_links,
-- lc_printers_token_page_nfc, lc_nfc_permanent_link). Final state below.
-- John: "Ya mail me download link", "Design printer ke click karte hi bane", "Vahin nfc card writing ho",
-- "Agar user nfc card leta h to", "Nfc writing ka option user app me bana do", "Nfc card read only banega".
alter table public.lc_print_jobs add column if not exists dl_token text unique default encode(extensions.gen_random_bytes(18), 'hex');
alter table public.lc_print_jobs add column if not exists dl_count int not null default 0;
alter table public.lc_print_jobs add column if not exists dl_at timestamptz;
alter table public.lc_print_jobs add column if not exists nfc_at timestamptz;
alter table public.lc_print_jobs add column if not exists nfc_uid text;
alter table public.lc_print_jobs add column if not exists nfc_locked boolean not null default false;

create or replace function public.lc_pr_job_json(j public.lc_print_jobs) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', j.id, 'order', j.order_id, 'status', j.status, 'pvc', j.pvc, 'nfc', j.nfc, 'rate', j.rate_inr,
    'courier', j.courier, 'tracking', j.tracking_no, 'dl', j.dl_token, 'dl_count', j.dl_count, 'dl_at', j.dl_at, 'mail', j.mail_state, 'mail_at', j.mail_at,
    'nfc_at', j.nfc_at, 'nfc_uid', j.nfc_uid, 'nfc_locked', j.nfc_locked,
    'at', j.assigned_at, 'printed_at', j.printed_at, 'shipped_at', j.shipped_at, 'delivered_at', j.delivered_at,
    'name', o.cust_name, 'mobile', o.cust_mobile, 'addr', o.cust_addr, 'city', o.cust_city, 'state', o.cust_state, 'pin', o.cust_pin, 'note', o.cust_note,
    'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
  from studio_store_orders o where o.id = j.order_id $$;
revoke all on function public.lc_pr_job_json(public.lc_print_jobs) from public, anon, authenticated;

-- edge function only: a download link was opened -> data to build the design now (link works 60 days, not for cancelled jobs)
create or replace function public.lc_pr_dl(p_token text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs;
begin
  select * into j from lc_print_jobs where dl_token = p_token and length(coalesce(p_token,'')) >= 32;
  if j.id is null or j.status = 'cancelled' or j.assigned_at < now() - interval '60 days' then return null; end if;
  update lc_print_jobs set dl_count = dl_count + 1, dl_at = now(),
    status = case when status = 'assigned' then 'received' else status end,
    received_at = coalesce(received_at, now()), updated_at = now() where id = j.id;
  return (select jsonb_build_object('job', jsonb_build_object('id', j.id, 'pvc', j.pvc, 'nfc', j.nfc), 'order', jsonb_build_object('id', o.id),
      'card', (select jsonb_build_object('title', d.title, 'slug', d.slug) from studio_designs d where d.id = o.print_design_id))
    from studio_store_orders o where o.id = j.order_id);
end $$;
revoke all on function public.lc_pr_dl(text) from public, anon, authenticated;
grant execute on function public.lc_pr_dl(text) to service_role;

-- order page from the mail link (no login, private token)
create or replace function public.lc_pr_tok(p_token text) returns public.lc_print_jobs
language sql stable security definer set search_path to 'public' as $$
  select * from lc_print_jobs where dl_token = p_token and length(coalesce(p_token,'')) >= 32 and assigned_at > now() - interval '60 days' $$;
revoke all on function public.lc_pr_tok(text) from public, anon, authenticated;

create or replace function public.lc_pr_tok_job(p_token text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare j lc_print_jobs := lc_pr_tok(p_token);
begin
  if j.id is null then return null; end if;
  return lc_pr_job_json(j) || jsonb_build_object('printer', (select coalesce(nullif(shop,''), name) from lc_printers where id = j.printer_id));
end $$;
grant execute on function public.lc_pr_tok_job(text) to anon, authenticated;

create or replace function public.lc_pr_tok_set(p_token text, p_status text, p_courier text, p_tracking text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs := lc_pr_tok(p_token); cu text := nullif(left(btrim(coalesce(p_courier,'')),60),''); tr text := nullif(left(btrim(coalesce(p_tracking,'')),80),'');
begin
  if j.id is null or j.status = 'cancelled' then return jsonb_build_object('ok',false,'error','denied'); end if;
  if p_status not in ('received','printed','shipped','delivered') then return jsonb_build_object('ok',false,'error','status'); end if;
  update lc_print_jobs set status = p_status, courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no),
    received_at = coalesce(received_at, now()),
    printed_at = case when p_status in ('printed','shipped','delivered') then coalesce(printed_at, now()) else null end,
    shipped_at = case when p_status in ('shipped','delivered') then coalesce(shipped_at, now()) else null end,
    delivered_at = case when p_status = 'delivered' then coalesce(delivered_at, now()) else null end,
    updated_at = now() where id = j.id;
  if p_status in ('shipped','delivered') then
    update studio_store_orders set courier = coalesce(cu, courier), tracking_no = coalesce(tr, tracking_no),
      ship_status = p_status, shipped_at = coalesce(shipped_at, now()),
      delivered_at = case when p_status = 'delivered' then coalesce(delivered_at, now()) else delivered_at end,
      status = case when p_status = 'shipped' and status in ('new','ok') then 'sent' when p_status = 'delivered' and status <> 'cancel' then 'done' else status end
     where id = j.order_id;
  elsif p_status = 'printed' then
    update studio_store_orders set ship_status = 'packed' where id = j.order_id and coalesce(ship_status,'new') = 'new';
  end if;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_tok_set(text, text, text, text) to anon, authenticated;

-- locked tags get the card's permanent link livecard.in/n/<token> (nfc_cards), never /v/<slug>
create or replace function public.lc_nfc_link_for(p_design uuid, p_label text) returns text
language plpgsql security definer set search_path to 'public' as $$
declare t text; u uuid;
begin
  if p_design is null then return null; end if;
  select token into t from nfc_cards where design_id = p_design and status = 'active' order by created_at limit 1;
  if t is not null then return t; end if;
  select user_id into u from studio_designs where id = p_design;
  if u is null then return null; end if;
  t := nfc_new_token();
  insert into nfc_cards (token, user_id, design_id, label, status, activated_at) values (t, u, p_design, left(coalesce(p_label,'NFC'),80), 'active', now());
  return t;
end $$;
revoke all on function public.lc_nfc_link_for(uuid, text) from public, anon, authenticated;

create or replace function public.lc_pr_nfc_link(p_token text, p_job bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs; d uuid; t text;
begin
  if p_token is not null and p_token <> '' then j := lc_pr_tok(p_token);
  else
    select * into j from lc_print_jobs where id = p_job;
    if j.id is not null and not studio_is_admin() and not exists (select 1 from lc_printers where id = j.printer_id and user_id = auth.uid() and active) then j := null; end if;
  end if;
  if j.id is null or j.status = 'cancelled' or j.nfc <= 0 then return jsonb_build_object('ok',false,'error','denied'); end if;
  select print_design_id into d from studio_store_orders where id = j.order_id;
  t := lc_nfc_link_for(d, 'Order ' || j.order_id);
  if t is null then return jsonb_build_object('ok',false,'error','nocard'); end if;
  return jsonb_build_object('ok',true,'url','https://livecard.in/n/' || t);
end $$;
grant execute on function public.lc_pr_nfc_link(text, bigint) to anon, authenticated;

create or replace function public.lc_nfc_my_link(p_slug text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare d uuid; t text;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'error','login'); end if;
  select id into d from studio_designs where slug = p_slug and user_id = auth.uid() and status = 'published' limit 1;
  if d is null then return jsonb_build_object('ok',false,'error','card'); end if;
  if (select count(*) from nfc_cards where user_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then return jsonb_build_object('ok',false,'error','limit'); end if;
  t := lc_nfc_link_for(d, 'Self');
  return jsonb_build_object('ok',true,'url','https://livecard.in/n/' || t);
end $$;
grant execute on function public.lc_nfc_my_link(text) to authenticated;

-- NFC written (and maybe locked) for a job. (An older 3-argument version exists too; pages call this 4-argument one.)
create or replace function public.lc_pr_nfc_done(p_token text, p_job bigint, p_uid text, p_locked boolean) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j lc_print_jobs;
begin
  if p_token is not null and p_token <> '' then j := lc_pr_tok(p_token);
  else
    select * into j from lc_print_jobs where id = p_job;
    if j.id is not null and not studio_is_admin() and not exists (select 1 from lc_printers where id = j.printer_id and user_id = auth.uid() and active) then j := null; end if;
  end if;
  if j.id is null or j.status = 'cancelled' then return jsonb_build_object('ok',false,'error','denied'); end if;
  update lc_print_jobs set nfc_at = now(), nfc_uid = coalesce(nullif(left(btrim(coalesce(p_uid,'')),40),''), nfc_uid), nfc_locked = nfc_locked or coalesce(p_locked,false),
    status = case when status = 'assigned' then 'received' else status end, received_at = coalesce(received_at, now()), updated_at = now() where id = j.id;
  return jsonb_build_object('ok',true);
end $$;
grant execute on function public.lc_pr_nfc_done(text, bigint, text, boolean) to anon, authenticated;
