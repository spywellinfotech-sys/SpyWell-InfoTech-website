-- Customer card handover: Gmail optional; a private one-time claim link gives the card to whichever account logs in first.
alter table public.studio_handover alter column email drop not null;
alter table public.studio_handover add column if not exists claim_token text not null default replace(gen_random_uuid()::text,'-','');
create unique index if not exists studio_handover_claim on public.studio_handover (claim_token);

create or replace function public.studio_admin_card_for(p_email text, p_mobile text, p_name text, p_type text default 'visiting')
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare em text := nullif(lower(trim(coalesce(p_email,''))),''); mob text := right(regexp_replace(coalesce(p_mobile,''),'\D','','g'),10);
        nm text := left(trim(coalesce(p_name,'')),80); typ text := case when p_type='invitation' then 'invitation' else 'visiting' end;
        uid uuid; tpl text; did uuid; cj jsonb; tok text;
begin
  if not public.studio_is_admin() then raise exception 'admin only'; end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok',false,'error','email'); end if;
  if typ='visiting' and mob !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok',false,'error','mobile'); end if;
  if nm='' then return jsonb_build_object('ok',false,'error','name'); end if;
  if em is not null then select id into uid from auth.users where lower(email)=em limit 1; end if;
  select id into tpl from public.studio_templates where product_type=typ and active order by sort nulls last, id limit 1;
  if tpl is null then return jsonb_build_object('ok',false,'error','template'); end if;
  cj := case when typ='visiting' then jsonb_build_object('fields',jsonb_build_object('name',nm,'mobile',mob,'whatsapp',mob),'images','{}'::jsonb)
             else jsonb_build_object('fields',jsonb_build_object('bride',nm),'images','{}'::jsonb) end;
  insert into public.studio_designs(user_id, template_id, product_type, title, status, content_json)
    values (coalesce(uid, auth.uid()), tpl, typ, nm, 'draft', cj) returning id into did;
  insert into public.studio_handover(design_id, email, mobile, name, created_by, claimed_by, claimed_at)
    values (did, em, nullif(mob,''), nm, auth.uid(), uid, case when uid is not null then now() end)
    returning claim_token into tok;
  return jsonb_build_object('ok',true,'id',did,'has_account',uid is not null,'claim',tok);
end $function$;

create or replace function public.studio_claim_link(p_token text)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare h public.studio_handover%rowtype;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'error','login'); end if;
  select * into h from public.studio_handover where claim_token = p_token for update;
  if not found then return jsonb_build_object('ok',false,'error','invalid'); end if;
  if h.claimed_at is not null then
    return jsonb_build_object('ok',false,'error',case when h.claimed_by=auth.uid() then 'mine' else 'used' end);
  end if;
  -- the maker (or another admin) opening the link must not use it up
  if h.created_by = auth.uid() or public.studio_is_admin() then return jsonb_build_object('ok',false,'error','admin'); end if;
  perform set_config('app.corp_fn','1',true);
  update public.studio_designs set user_id = auth.uid() where id = h.design_id;
  update public.studio_handover set claimed_by = auth.uid(), claimed_at = now() where design_id = h.design_id;
  perform set_config('app.corp_fn','',true);
  return jsonb_build_object('ok',true);
end $function$;
revoke all on function public.studio_claim_link(text) from public, anon;
grant execute on function public.studio_claim_link(text) to authenticated;

create or replace function public.studio_admin_handovers()
returns setof jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('design_id',h.design_id,'email',h.email,'mobile',h.mobile,'name',h.name,'created_at',h.created_at,'claimed_at',h.claimed_at,
         'slug',d.slug,'status',d.status,'type',d.product_type,'title',d.title,
         'claim',case when h.claimed_at is null then h.claim_token end,'claimed_email',u.email)
  from public.studio_handover h join public.studio_designs d on d.id=h.design_id
  left join auth.users u on u.id=h.claimed_by
  where public.studio_is_admin() order by h.created_at desc limit 200 $function$;
