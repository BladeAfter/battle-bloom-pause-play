CREATE TABLE public.bloom_referrals (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 code text NOT NULL UNIQUE, telegram_id text NOT NULL UNIQUE,
 inviter_id uuid REFERENCES public.profiles(user_id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bloom_referrals_inviter ON public.bloom_referrals(inviter_id);
GRANT SELECT ON public.bloom_referrals TO authenticated;
GRANT ALL ON public.bloom_referrals TO service_role;
ALTER TABLE public.bloom_referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own referral" ON public.bloom_referrals FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE FUNCTION public.alliance_join(u uuid,tg text,invitation text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE c text; parent uuid;
BEGIN
 IF tg !~ '^[0-9]{1,16}$' THEN RAISE EXCEPTION 'invalid identity'; END IF;
 PERFORM 1 FROM public.profiles WHERE user_id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'profile missing'; END IF;
 SELECT code INTO c FROM public.bloom_referrals WHERE user_id=u;
 IF c IS NOT NULL THEN RETURN jsonb_build_object('code',c); END IF;
 SELECT user_id INTO parent FROM public.bloom_referrals WHERE code=invitation AND user_id<>u;
 LOOP
  c:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  BEGIN
   INSERT INTO public.bloom_referrals(user_id,code,telegram_id,inviter_id) VALUES(u,c,tg,parent);
   EXIT;
  EXCEPTION WHEN unique_violation THEN
   IF EXISTS(SELECT 1 FROM public.bloom_referrals WHERE telegram_id=tg) THEN RAISE EXCEPTION 'identity conflict'; END IF;
  END;
 END LOOP;
 RETURN jsonb_build_object('code',c);
END $$;
REVOKE ALL ON FUNCTION public.alliance_join(uuid,text,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.alliance_join(uuid,text,text) TO service_role;
CREATE FUNCTION public.alliance(u uuid,op text,v jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE c text;
BEGIN
 IF op NOT IN ('code','state') THEN RAISE EXCEPTION 'unknown operation'; END IF;
 SELECT code INTO STRICT c FROM public.bloom_referrals WHERE user_id=u;
 RETURN jsonb_build_object('code',c);
END $$;
REVOKE ALL ON FUNCTION public.alliance(uuid,text,jsonb) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.alliance(uuid,text,jsonb) TO service_role;