-- Use per-occasion invitation price in pub_info and manual (UTR) payments.
do $$ declare s text; begin
  s := pg_get_functiondef('studio_manual_pay_create'::regproc);
  s := replace(s, 'amt := studio_pub_price(d.product_type);', 'amt := case when d.product_type=''invitation'' then studio_inv_price(p_design) else studio_pub_price(d.product_type) end;');
  execute s;
  s := pg_get_functiondef('studio_pub_info'::regproc);
  s := replace(s, 'pr := studio_pub_price(d.product_type);', 'pr := case when d.product_type=''invitation'' then studio_inv_price(p_id) else studio_pub_price(d.product_type) end;');
  execute s;
end $$;
