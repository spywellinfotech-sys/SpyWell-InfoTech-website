-- lc_tt_kick: a variable named k clashed with studio_settings.k (the kick failed quietly). Same function, renamed variable.
create or replace function lc_tt_kick(p_force boolean default false) returns void language plpgsql security definer set search_path to 'public' as $$
declare v_key text;
begin
  if (select v from studio_settings where k = 'tt_on') <> '1' then return; end if;
  if not p_force and exists(select 1 from lc_tt_days where d = lc_tt_today()) then return; end if;
  select fn_key into v_key from lc_print_cfg where id = 1;
  perform net.http_post(url := 'https://rxhanrtoaplwphmwpgqg.supabase.co/functions/v1/lc-trends', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type','application/json','x-lc-key',v_key), timeout_milliseconds := 120000);
exception when others then raise warning 'lc_tt_kick failed: %', sqlerrm;
end $$;
revoke all on function lc_tt_kick(boolean) from public, anon, authenticated;
