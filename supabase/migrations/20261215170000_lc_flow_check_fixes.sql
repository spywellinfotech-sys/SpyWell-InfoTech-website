-- LiveCard flow check (15 Dec 2026)
-- 1) Directory: turning the listing on again during the free period renews an old, expired free listing
--    (before, an old listing that ran out on 20 Nov stayed hidden even after the owner switched it on again).
CREATE OR REPLACE FUNCTION public.studio_dir_set(p_design uuid, p_listed boolean, p_city text DEFAULT ''::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare o uuid; cc text; c text; fu timestamptz;
begin
  if auth.uid() is null then return jsonb_build_object('error','login'); end if;
  select user_id, nullif(btrim(coalesce(content_json#>>'{fields,city}','')),'') into o, cc from studio_designs where id=p_design and product_type='visiting';
  if o is null or o<>auth.uid() then return jsonb_build_object('error','forbidden'); end if;
  if p_listed and not public.studio_dir_open() then return jsonb_build_object('error','closed'); end if;
  c := left(coalesce(cc, nullif(btrim(coalesce(p_city,'')),'')),40);
  if p_listed and c is null then return jsonb_build_object('error','city'); end if;
  begin select v::timestamptz into fu from studio_settings where k='dir_free_until'; exception when others then fu:=null; end;
  insert into studio_dir(design_id,listed,listed_at,city,updated_at,paid_until) values(p_design,p_listed,case when p_listed then now() end,coalesce(c,''),now(),case when p_listed and fu>now() then fu end)
  on conflict (design_id) do update set listed=excluded.listed, listed_at=case when excluded.listed then coalesce(studio_dir.listed_at,now()) else null end,
    city=case when excluded.listed then excluded.city else studio_dir.city end, updated_at=now(),
    paid_until=case when excluded.listed and fu>now() and (studio_dir.paid_until is null or studio_dir.paid_until<fu) then fu else studio_dir.paid_until end;
  return jsonb_build_object('ok',true,'listed',p_listed,'city',c);
end $function$;

-- Listings that are switched on but whose old free date already ran out get the current free date (all listings are free now).
update studio_dir x set paid_until=(select v::timestamptz from studio_settings where k='dir_free_until'), updated_at=now()
 where x.listed and not x.suspended and x.paid_until is not null and x.paid_until<now()
   and (select v::timestamptz from studio_settings where k='dir_free_until')>now();

-- 2) Admin "waiting for customer" cards: also suggest the user whose own card has the same mobile number
--    (Google sign-ups often have no phone in their profile, so before no match showed).
CREATE OR REPLACE FUNCTION public.studio_admin_pending_cards(p_days integer DEFAULT 7)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'auth'
AS $function$
declare t0 timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(x order by x->>'at' desc) from (
    select jsonb_build_object('design_id',h.design_id,'name',h.name,'mobile',h.mobile,'email',h.email,'at',h.created_at,
      'slug',d.slug,'status',d.status,'type',d.product_type,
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
    where h.claimed_at is null and (p_days is null or p_days<=0 or h.created_at>=t0-make_interval(days=>greatest(least(p_days,365),1)-1))
    order by h.created_at desc limit 200) q), '[]'::jsonb);
end $function$;
