create or replace function public.studio_coll_rename(p_old text, p_new text) returns int language plpgsql security definer set search_path to 'public' as $$
declare n int := 0; m int := 0; nv text := nullif(left(trim(coalesce(p_new,'')),30),'');
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if coalesce(trim(p_old),'') = '' then return 0; end if;
  update studio_contacts set coll = nv where user_id = auth.uid() and coll = p_old; get diagnostics n = row_count;
  update studio_saved_cards set coll = nv where user_id = auth.uid() and coll = p_old; get diagnostics m = row_count;
  return n + m;
end $$;
revoke all on function public.studio_coll_rename(text,text) from public, anon;
grant execute on function public.studio_coll_rename(text,text) to authenticated;
