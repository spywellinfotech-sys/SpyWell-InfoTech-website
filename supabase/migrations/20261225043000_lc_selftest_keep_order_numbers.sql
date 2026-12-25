-- 25 Dec 2026: John "सब मिटा दो" -> all store orders deleted (backup: table lc_backup_orders id 1), numbering restarted at 1.
-- The hourly rolled-back test order used up order numbers (sequences don't roll back). Now it locks new orders for that second
-- and gives the numbers back, so real orders keep counting 1, 2, 3...
do $$ declare d text := pg_get_functiondef('lc_flow_selftest'::regproc); begin
  if position('seq_prev' in d) = 0 then
    d := replace(d, $x$o studio_store_orders; j lc_print_jobs; x jsonb; t0 timestamptz := clock_timestamp();
begin
  begin$x$, $x$o studio_store_orders; j lc_print_jobs; x jsonb; t0 timestamptz := clock_timestamp(); seq_prev bigint; seq_called boolean;
begin
  -- rolled-back test orders still use up order numbers; hold new orders for the second this takes, then give the numbers back
  lock table studio_store_orders in exclusive mode;
  select last_value, is_called into seq_prev, seq_called from studio_store_orders_id_seq;
  begin$x$);
    d := replace(d, $x$  end;
  ok_all := jsonb_array_length(st) >= 18$x$, $x$  end;
  perform setval('studio_store_orders_id_seq', seq_prev, seq_called);
  ok_all := jsonb_array_length(st) >= 18$x$);
    execute d;
  end if; end $$;
create table if not exists lc_backup_orders (id bigserial primary key, taken_at timestamptz default now(), note text, data jsonb);
alter table lc_backup_orders enable row level security;
revoke all on lc_backup_orders from anon, authenticated;
