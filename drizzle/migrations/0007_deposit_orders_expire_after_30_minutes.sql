DO $mig$
DECLARE d text; old text := $o$(select id from ton_orders where user_id=u and kind='deposit' and status='pending')$o$;
  new text := $n$(select id from ton_orders where user_id=u and kind='deposit' and status='pending' and created_at>now()-interval '30 minutes' order by created_at desc limit 1)$n$;
BEGIN
  d := pg_get_functiondef('public.ton_finance(uuid,text,uuid,jsonb)'::regprocedure);
  IF position(old in d) = 0 THEN RAISE EXCEPTION 'ton_finance definition changed'; END IF;
  EXECUTE replace(d, old, new);
END $mig$;