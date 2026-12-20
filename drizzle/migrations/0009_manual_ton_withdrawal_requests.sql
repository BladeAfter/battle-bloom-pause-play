CREATE TABLE public.ton_withdrawal_requests (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 ep bigint NOT NULL, gross_nano bigint NOT NULL, fee_nano bigint NOT NULL, net_nano bigint NOT NULL,
 address text NOT NULL, status text NOT NULL DEFAULT 'pending',
 notification_status text NOT NULL DEFAULT 'pending', notification_token uuid, notification_started_at timestamptz, telegram_message_id bigint,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ton_withdrawal_requests TO authenticated;
GRANT ALL ON public.ton_withdrawal_requests TO service_role;
ALTER TABLE public.ton_withdrawal_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read own manual withdrawals" ON public.ton_withdrawal_requests FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE INDEX ton_withdrawal_requests_user_created ON public.ton_withdrawal_requests(user_id,created_at DESC);
CREATE FUNCTION public.manual_ton_withdrawal(u uuid, req uuid, amount bigint, destination text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE a public.ton_accounts; o public.ton_withdrawal_requests; gross bigint; fee bigint;
BEGIN
 IF amount<1 OR amount>1000000000 OR destination !~ '^UQ[A-Za-z0-9_-]{46}$' THEN RAISE EXCEPTION 'invalid withdrawal'; END IF;
 SELECT * INTO STRICT a FROM public.ton_accounts WHERE user_id=u FOR UPDATE;
 SELECT * INTO o FROM public.ton_withdrawal_requests WHERE id=req;
 IF o.id IS NOT NULL THEN
  IF o.user_id<>u OR o.ep<>amount OR o.address<>destination THEN RAISE EXCEPTION 'reference conflict'; END IF;
  RETURN to_jsonb(o);
 END IF;
 IF a.ep<amount THEN RAISE EXCEPTION 'insufficient balance'; END IF;
 gross:=amount*100000; fee:=gross/10;
 UPDATE public.ton_accounts SET ep=ep-amount,held=held+amount WHERE user_id=u;
 INSERT INTO public.ton_withdrawal_requests(id,user_id,ep,gross_nano,fee_nano,net_nano,address) VALUES(req,u,amount,gross,fee,gross-fee,destination) RETURNING * INTO o;
 INSERT INTO public.ton_events(user_id,ref,kind,ep,nano) VALUES(u,req,'reserve',-amount,gross-fee);
 RETURN to_jsonb(o);
END $$;
REVOKE ALL ON FUNCTION public.manual_ton_withdrawal(uuid,uuid,bigint,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manual_ton_withdrawal(uuid,uuid,bigint,text) TO service_role;
CREATE FUNCTION public.claim_withdrawal_notice(u uuid,req uuid,token uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE o public.ton_withdrawal_requests;
BEGIN
 UPDATE public.ton_withdrawal_requests SET notification_status='sending',notification_token=token,notification_started_at=now() WHERE id=req AND user_id=u AND notification_status='pending' RETURNING * INTO o;
 RETURN CASE WHEN o.id IS NULL THEN NULL ELSE to_jsonb(o) END;
END $$;
REVOKE ALL ON FUNCTION public.claim_withdrawal_notice(uuid,uuid,uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_withdrawal_notice(uuid,uuid,uuid) TO service_role;