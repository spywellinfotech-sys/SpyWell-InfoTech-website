-- 28 Dec 2026 (John: "Aaj ka post me SuVichar bhi ho"): the good-morning notification names the सुविचार
do $$ declare f text; d text; begin
  foreach f in array array['lc_dp_push(boolean)','lc_dp_admin_test()','lc_dp_autogo()'] loop
    select pg_get_functiondef(('public.'||f)::regprocedure) into d;
    d := replace(d, 'सुप्रभात! आज का पोस्ट तैयार है', 'सुप्रभात! आज का सुविचार और पोस्ट तैयार है');
    d := replace(d, 'आपके नाम और नंबर वाला सुप्रभात पोस्ट बनाकर WhatsApp स्टेटस पर लगाइए।', 'आज के सुविचार वाला पोस्ट आपके नाम और नंबर के साथ तैयार है। WhatsApp स्टेटस पर लगाइए।');
    execute d;
  end loop;
end $$;
