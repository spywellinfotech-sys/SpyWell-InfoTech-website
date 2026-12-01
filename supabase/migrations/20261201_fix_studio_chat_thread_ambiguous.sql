-- Fix: studio_chat_thread failed with "column reference read_at is ambiguous" (OUT column vs table column),
-- so chats opened empty although messages were saved.
CREATE OR REPLACE FUNCTION public.studio_chat_thread(p_peer uuid, p_limit integer DEFAULT 100)
 RETURNS TABLE(id uuid, mine boolean, body text, created_at timestamp with time zone, read_at timestamp with time zone)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare me uuid:=auth.uid();
begin
  if me is null then return; end if;
  update studio_chat c set read_at=now() where c.to_uid=me and c.from_uid=p_peer and c.read_at is null;
  return query select t.id, t.mine, t.body, t.created_at, t.read_at from (
    select c.id, (c.from_uid=me) as mine, c.body, c.created_at, c.read_at from studio_chat c
    where (c.from_uid=me and c.to_uid=p_peer) or (c.from_uid=p_peer and c.to_uid=me)
    order by c.created_at desc limit least(greatest(p_limit,1),200)) t order by t.created_at asc;
end $function$;
