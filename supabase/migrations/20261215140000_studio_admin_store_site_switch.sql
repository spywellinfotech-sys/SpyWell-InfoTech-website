alter table public.studio_blocks add column if not exists store_off boolean not null default false;

drop function if exists public.studio_admin_set_block(uuid, boolean, boolean, text);
create function public.studio_admin_set_block(p_design uuid, p_card boolean default null, p_site boolean default null, p_note text default null, p_store boolean default null)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare o record;
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into o from studio_blocks where design_id=p_design;
  insert into studio_blocks(design_id,card_off,site_off,store_off,note)
    values (p_design, coalesce(p_card,o.card_off,false), coalesce(p_site,o.site_off,false), coalesce(p_store,o.store_off,false), left(coalesce(p_note,o.note,''),200))
  on conflict (design_id) do update set card_off=excluded.card_off, site_off=excluded.site_off, store_off=excluded.store_off, note=excluded.note, updated_at=now();
  insert into studio_audit(admin_id,action,target,detail) values (auth.uid(),'block',p_design::text,
    jsonb_build_object('card_off',coalesce(p_card,o.card_off,false),'site_off',coalesce(p_site,o.site_off,false),'store_off',coalesce(p_store,o.store_off,false)));
end $f$;
revoke all on function public.studio_admin_set_block(uuid,boolean,boolean,text,boolean) from public, anon;
grant execute on function public.studio_admin_set_block(uuid,boolean,boolean,text,boolean) to authenticated;

drop function if exists public.studio_admin_blocks();
create function public.studio_admin_blocks()
returns table(design_id uuid, card_off boolean, site_off boolean, store_off boolean, note text)
language plpgsql security definer set search_path to 'public' as $f$
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return query select b.design_id,b.card_off,b.site_off,b.store_off,b.note from studio_blocks b where b.card_off or b.site_off or b.store_off;
end $f$;
revoke all on function public.studio_admin_blocks() from public, anon;
grant execute on function public.studio_admin_blocks() to authenticated;

create or replace function public.studio_my_block(p_design uuid)
returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select coalesce((select jsonb_build_object('card_off',b.card_off,'site_off',b.site_off,'store_off',b.store_off,'note',b.note) from studio_blocks b join studio_designs d on d.id=b.design_id where b.design_id=p_design and (d.user_id=auth.uid() or studio_is_admin())),'{}'::jsonb) $f$;

-- public flags only (no note): lets card/website pages hide links the admin switched off
create or replace function public.studio_pub_offs(p_slug text)
returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('site_off',coalesce(bool_or(b.site_off),false),'store_off',coalesce(bool_or(b.store_off),false))
  from studio_designs d join studio_blocks b on b.design_id=d.id where d.slug=p_slug and d.status='published' $f$;
grant execute on function public.studio_pub_offs(text) to anon, authenticated;

do $d$
declare src text; nw text;
  procedure_list text[][] := array[
    ['public.studio_store_public(text)', 'or not st.enabled then null', 'or not st.enabled or exists(select 1 from studio_blocks bk where bk.design_id=d.id and bk.store_off) then null'],
    ['public.studio_store_public(text)', $$'site', coalesce(d.content_json->'style'->>'site','')='true',$$, $$'site', coalesce(d.content_json->'style'->>'site','')='true' and not exists(select 1 from studio_blocks bk where bk.design_id=d.id and bk.site_off),$$],
    ['public.studio_store_order(text,jsonb,text,text,text,text,text)', $$where dd.slug=p_slug and dd.status='published';$$, $$where dd.slug=p_slug and dd.status='published' and not exists(select 1 from studio_blocks bk where bk.design_id=dd.id and bk.store_off);$$],
    ['public.studio_dir_list(text,text,text,integer,integer)', $$(coalesce(d.content_json#>>'{style,site}','')='true') has_site,$$, $$(coalesce(d.content_json#>>'{style,site}','')='true' and not exists(select 1 from studio_blocks bk where bk.design_id=d.id and bk.site_off)) has_site,$$],
    ['public.studio_dir_list(text,text,text,integer,integer)', 'exists(select 1 from studio_store st where st.design_id=d.id and st.enabled and', 'not exists(select 1 from studio_blocks bk where bk.design_id=d.id and bk.store_off) and exists(select 1 from studio_store st where st.design_id=d.id and st.enabled and'],
    ['public.studio_dir_sponsored(text)', $$'site',(coalesce(d.content_json#>>'{style,site}','')='true'),$$, $$'site',(coalesce(d.content_json#>>'{style,site}','')='true' and not exists(select 1 from studio_blocks bk where bk.design_id=d.id and bk.site_off)),$$]
  ];
  i int;
begin
  for i in 1..array_length(procedure_list,1) loop
    src := pg_get_functiondef(procedure_list[i][1]::regprocedure);
    if position(procedure_list[i][2] in src)=0 then raise exception 'pattern % not found in %', i, procedure_list[i][1]; end if;
    nw := replace(src, procedure_list[i][2], procedure_list[i][3]);
    execute nw;
  end loop;
end $d$;
