-- Per-occasion invitation prices (inv_price_<occasion>) + templates for new occasions.
insert into studio_settings(k,v) values
 ('inv_price_birthday','199'),('inv_price_kitty','199'),('inv_price_puja','199'),('inv_price_jagran','199'),('inv_price_akhand','199'),
 ('inv_price_roka','249'),('inv_price_tilak','249'),('inv_price_haldi','249'),('inv_price_mehndi','249'),('inv_price_sangeet','249'),
 ('inv_price_anniversary','249'),('inv_price_babyshower','249'),('inv_price_baby','249'),('inv_price_mundan','249'),('inv_price_annaprashan','249'),
 ('inv_price_griha','249'),('inv_price_bhoomi','249'),('inv_price_engagement','299'),('inv_price_opening','299'),('inv_price_reception','399'),
 ('inv_price_school','499'),('inv_price_wedding','999'),('inv_price_corporate','1499'),('inv_price_party','199'),('inv_price_terahvi','199')
on conflict (k) do update set v=excluded.v;
update studio_settings set v='999' where k='pub_price_invitation';

create or replace function public.studio_admin_set_prices(p jsonb) returns void language plpgsql security definer set search_path to 'public' as $function$
declare k text; n int; allowed text[] := array['prem_price_visiting','prem_price_site','prem_price_invitation','pub_price_invitation','pub_price_visiting','sub_price_card','sub_price_card_extra','sub_price_site','sub_price_domain','domain_price_inr','dir_price_inr','ai_price_inr','ai_pack_credits','sub_grace_days','nfc_price_inr','prem_free'];
begin
  if not studio_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  for k in select jsonb_object_keys(p) loop
    if not (k = any(allowed) or k ~ '^inv_price_[a-z]{3,15}$') then raise exception 'bad key'; end if;
    n := (p->>k)::int;
    if n < 0 or n > (case when k='prem_free' then 1 when k in ('ai_pack_credits','sub_grace_days') then 1000 else 100000 end) then raise exception 'bad value'; end if;
    insert into studio_settings(k,v) values (k, n::text) on conflict (k) do update set v=excluded.v;
    if k='sub_price_domain' then insert into studio_settings(k,v) values ('domain_price_inr', n::text) on conflict (k) do update set v=excluded.v; end if;
  end loop;
end $function$;

-- price of one invitation design by its template occasion
create or replace function public.studio_inv_price(p_id uuid) returns int language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select s.v::int from studio_designs d join studio_templates t on t.id=d.template_id
       join studio_settings s on s.k='inv_price_'||coalesce(t.config->>'occasion','wedding') where d.id=p_id),
    (select v::int from studio_settings where k='pub_price_invitation'), 0)
$$;
revoke all on function public.studio_inv_price(uuid) from public, anon;
grant execute on function public.studio_inv_price(uuid) to authenticated, service_role;

do $$
declare r record; base int;
begin
  select coalesce(max(tno),0) into base from studio_templates;
  for r in select * from (values
    ('inv-kitty','Kitty Party','inv-23','kitty',1),('inv-jagran','Jagran Saffron','inv-21','jagran',2),('inv-akhand','Akhand Path','inv-21','akhand',3),
    ('inv-roka','Roka Rose','inv-14','roka',4),('inv-tilak','Tilak Gold','inv-15','tilak',5),('inv-haldi','Haldi Gold','inv-15','haldi',6),
    ('inv-mehndi','Mehndi Rose','inv-14','mehndi',7),('inv-sangeet','Sangeet Night','inv-23','sangeet',8),('inv-babyshower','Godh Bharai','inv-20','babyshower',9),
    ('inv-mundan','Mundan Soft','inv-20','mundan',10),('inv-annaprashan','Annaprashan Soft','inv-20','annaprashan',11),('inv-bhoomi','Bhoomi Pujan','inv-19','bhoomi',12),
    ('inv-reception','Reception Gold','inv-15','reception',13),('inv-school','School Function','inv-22','school',14),('inv-corporate','Corporate Event','inv-22','corporate',15)
  ) v(id,name,src,occ,n) loop
    insert into studio_templates(id,product_type,name,description,preview_url,config,active,sort,tno)
    select r.id,'invitation',r.name,description,preview_url,jsonb_set(coalesce(config,'{}'::jsonb),'{occasion}',to_jsonb(r.occ)),true,sort,base+r.n
    from studio_templates where id=r.src
    on conflict (id) do nothing;
  end loop;
end $$;
