-- Meta "Facebook Login for Business" can need a login Configuration ID instead of a scope list: optional field.
create or replace function public.lc_social_set_config_id(p_id text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v text := regexp_replace(coalesce(p_id,''), '\s', '', 'g');
begin
  if not studio_is_admin() then return jsonb_build_object('ok', false, 'error', 'denied'); end if;
  if v <> '' and v !~ '^\d{8,20}$' then return jsonb_build_object('ok', false, 'error', 'config_id'); end if;
  if v = '' then delete from studio_settings where k = 'meta_config_id';
  else insert into studio_settings(k, v) values ('meta_config_id', v) on conflict (k) do update set v = excluded.v; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.lc_social_set_config_id(text) from public, anon;
grant execute on function public.lc_social_set_config_id(text) to authenticated;

create or replace function public.lc_social_cfg() returns jsonb
language plpgsql security definer set search_path to 'public', 'vault', 'extensions' as $$
declare v_key text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'lc_social_key' limit 1;
  if v_key is null then
    v_key := encode(extensions.gen_random_bytes(32), 'hex');
    perform vault.create_secret(v_key, 'lc_social_key', 'LiveCard social tokens AES key');
  end if;
  return jsonb_build_object(
    'app_id', (select v from studio_settings where k = 'meta_app_id'),
    'config_id', (select v from studio_settings where k = 'meta_config_id'),
    'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_meta_app_secret' limit 1),
    'yt_id', (select v from studio_settings where k = 'yt_client_id'),
    'yt_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lc_yt_client_secret' limit 1),
    'key', v_key,
    'fn_key', (select fn_key from lc_print_cfg where id = 1),
    'mode', coalesce((select v from studio_settings where k = 'social_mode'), 'off'));
end $$;
revoke all on function public.lc_social_cfg() from public, anon, authenticated;
grant execute on function public.lc_social_cfg() to service_role;
