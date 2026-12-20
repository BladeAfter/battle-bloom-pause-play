-- Apply together in one Lovable migration after 0009.
BEGIN;
CREATE OR REPLACE FUNCTION public.ton_withdrawal_limits(u uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object(
 'depositedNano',(SELECT coalesce(sum(nano),0)::text FROM public.ton_orders
   WHERE user_id=u AND kind='deposit' AND status='confirmed'),
 'usedNano',(SELECT coalesce(sum(gross_nano),0)::text FROM public.ton_withdrawal_requests
   WHERE user_id=u AND status NOT IN ('rejected','cancelled','canceled','refunded')))
$$;
REVOKE ALL ON FUNCTION public.ton_withdrawal_limits(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ton_withdrawal_limits(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.manual_ton_withdrawal(u uuid, req uuid, amount bigint, destination text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE a public.ton_accounts; o public.ton_withdrawal_requests; limits jsonb; gross bigint; fee bigint;
BEGIN
 IF amount<1 OR amount>1000000000 OR destination !~ '^UQ[A-Za-z0-9_-]{46}$' THEN RAISE EXCEPTION 'invalid withdrawal'; END IF;
 SELECT * INTO STRICT a FROM public.ton_accounts WHERE user_id=u FOR UPDATE;
 SELECT * INTO o FROM public.ton_withdrawal_requests WHERE id=req;
 IF o.id IS NOT NULL THEN
  IF o.user_id<>u OR o.ep<>amount OR o.address<>destination THEN RAISE EXCEPTION 'reference conflict'; END IF;
  RETURN to_jsonb(o);
 END IF;
 IF amount IS NULL OR amount<10000 THEN RAISE EXCEPTION 'minimum 1 TON'; END IF;
 limits:=public.ton_withdrawal_limits(u);
 IF (limits->>'usedNano')::numeric + amount*100000 > 2*(limits->>'depositedNano')::numeric THEN
   RAISE EXCEPTION 'withdrawal cap reached';
 END IF;
 IF a.ep<amount THEN RAISE EXCEPTION 'insufficient balance'; END IF;
 gross:=amount*100000; fee:=gross/10;
 UPDATE public.ton_accounts SET ep=ep-amount,held=held+amount WHERE user_id=u;
 INSERT INTO public.ton_withdrawal_requests(id,user_id,ep,gross_nano,fee_nano,net_nano,address) VALUES(req,u,amount,gross,fee,gross-fee,destination) RETURNING * INTO o;
 -- ton_events.ref requires a deposit order. Manual requests have their own IDs.
 INSERT INTO public.economy_ledger(user_id,operation,resource,amount,reference)
 VALUES(u,'manual_withdrawal_reserve','ep',-amount,req::text);
 RETURN to_jsonb(o);
END $$;
REVOKE ALL ON FUNCTION public.manual_ton_withdrawal(uuid,uuid,bigint,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manual_ton_withdrawal(uuid,uuid,bigint,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
