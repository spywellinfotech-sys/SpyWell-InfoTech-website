-- "Claim Your Card": customers take admin-made cards into their own account.
create table if not exists public.studio_claim_requests(
  design_id uuid not null references public.studio_designs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(design_id,user_id));
alter table public.studio_claim_requests enable row level security;
revoke all on public.studio_claim_requests from anon, authenticated;

create or replace function public.studio_claim_mask(p_email text) returns text
language sql immutable set search_path to 'public' as $$
  select case when coalesce(p_email,'')='' or position('@' in p_email)<2 then null
    else left(split_part(p_email,'@',1), case when length(split_part(p_email,'@',1))<=3 then 1 else 2 end)||'•••@'||split_part(p_email,'@',2) end
$$;

-- public: is this published card an admin-made one still waiting for its owner?
create or replace function public.studio_claim_info(p_slug text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare did uuid; uid uuid; em text; found_h boolean;
begin
  select id,user_id into did,uid from studio_designs where slug=lower(coalesce(p_slug,'')) and status='published' and product_type='visiting' limit 1;
  if did is null then return jsonb_build_object('c',false); end if;
  if auth.uid() is not null and uid=auth.uid() then return jsonb_build_object('c',false,'mine',true); end if;
  select true, nullif(email,'') into found_h, em from studio_handover where design_id=did and claimed_at is null;
  if found_h is not true then return jsonb_build_object('c',false); end if;
  return jsonb_build_object('c',true,'hint',studio_claim_mask(em));
end $$;

-- logged in: claim now if the Gmail matches, else send a request to the LiveCard team
create or replace function public.studio_claim_request(p_slug text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); did uuid; uid uuid; hem text; hname text; myem text; ok_h boolean; n int; who text; a record;
begin
  if me is null then return jsonb_build_object('state','login'); end if;
  select id,user_id into did,uid from studio_designs where slug=lower(coalesce(p_slug,'')) and product_type='visiting' limit 1;
  if did is null then return jsonb_build_object('state','none'); end if;
  if uid=me then return jsonb_build_object('state','mine'); end if;
  select true, nullif(email,''), name into ok_h, hem, hname from studio_handover where design_id=did and claimed_at is null;
  if ok_h is not true then return jsonb_build_object('state','taken'); end if;
  select lower(email) into myem from auth.users where id=me and email_confirmed_at is not null;
  if hem is not null and myem is not null and lower(hem)=myem then
    perform set_config('app.corp_fn','1',true);
    update studio_designs set user_id=me where id=did;
    update studio_handover set claimed_by=me, claimed_at=now() where design_id=did;
    perform set_config('app.corp_fn','',true);
    delete from studio_claim_requests where design_id=did;
    return jsonb_build_object('state','claimed');
  end if;
  if exists(select 1 from studio_claim_requests where design_id=did and user_id=me) then
    return jsonb_build_object('state','requested','hint',studio_claim_mask(hem),'again',true);
  end if;
  select count(*) into n from studio_claim_requests where user_id=me and created_at>now()-interval '1 day';
  if n>=5 then return jsonb_build_object('state','limit'); end if;
  insert into studio_claim_requests(design_id,user_id) values (did,me);
  select coalesce(nullif(full_name,''),'एक यूज़र') into who from studio_profiles where id=me;
  for a in select user_id from studio_roles where role='admin' loop
    perform lc_notify(a.user_id,'claim','🙋 कार्ड का दावा',coalesce(who,'एक यूज़र')||' ने '||coalesce(nullif(hname,''),'एडमिन के बनाए')||' का कार्ड अपने खाते में माँगा है।','/studio/admin/?newu=30',did);
  end loop;
  return jsonb_build_object('state','requested','hint',studio_claim_mask(hem));
end $$;

revoke all on function public.studio_claim_info(text) from public;
revoke all on function public.studio_claim_request(text) from public;
revoke all on function public.studio_claim_mask(text) from public, anon, authenticated;
grant execute on function public.studio_claim_info(text) to anon, authenticated;
grant execute on function public.studio_claim_request(text) to authenticated;

-- admin pending list: show who asked for each card (and keep asked-for cards in the list whatever their age)
create or replace function public.studio_admin_pending_cards(p_days integer default 7) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'auth' as $function$
declare t0 timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(x order by jsonb_array_length(x->'req')>0 desc, x->>'at' desc) from (
    select jsonb_build_object('design_id',h.design_id,'name',h.name,'mobile',h.mobile,'email',h.email,'at',h.created_at,
      'slug',d.slug,'status',d.status,'type',d.product_type,
      'req',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'email',u.email,'phone',p.phone,'at',r.created_at) order by r.created_at)
          from studio_claim_requests r join studio_profiles p on p.id=r.user_id left join auth.users u on u.id=r.user_id where r.design_id=h.design_id),'[]'::jsonb),
      'match',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'email',u.email)) from (
          select p2.id from studio_profiles p2 left join auth.users u2 on u2.id=p2.id
          where not exists(select 1 from studio_roles r where r.user_id=p2.id and r.role='admin')
            and ((h.mobile is not null and right(regexp_replace(coalesce(p2.phone,''),'\D','','g'),10)=h.mobile)
             or (h.mobile is not null and lower(u2.email)=h.mobile||'@mobile.livecard.in')
             or (h.email is not null and lower(u2.email)=h.email)
             or (h.mobile is not null and exists(select 1 from studio_designs d2 where d2.user_id=p2.id and d2.id<>h.design_id
                   and right(regexp_replace(coalesce(d2.content_json#>>'{fields,mobile}',''),'\D','','g'),10)=h.mobile)))
          limit 3) m join studio_profiles p on p.id=m.id left join auth.users u on u.id=p.id)) x
    from studio_handover h join studio_designs d on d.id=h.design_id
    where h.claimed_at is null and (p_days is null or p_days<=0 or h.created_at>=t0-make_interval(days=>greatest(least(p_days,365),1)-1)
       or exists(select 1 from studio_claim_requests r where r.design_id=h.design_id))
    order by h.created_at desc limit 200) q), '[]'::jsonb);
end $function$;
