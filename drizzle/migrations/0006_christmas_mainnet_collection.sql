CREATE OR REPLACE FUNCTION public.christmas_collection(u uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('nano',coalesce(sum(o.nano),0)::text)
 FROM public.ton_orders o
 WHERE o.user_id=u AND o.kind='deposit' AND o.status='confirmed' AND o.nano>0 AND o.hash IS NOT NULL
 AND EXISTS (SELECT 1 FROM public.ton_events e WHERE e.ref=o.id AND e.user_id=o.user_id AND e.kind='deposit' AND e.hash=o.hash AND e.nano=o.nano AND e.created_at>=timestamptz '2026-12-01 00:00:00+00' AND e.created_at<timestamptz '2027-01-01 00:00:00+00')
$$;
REVOKE ALL ON FUNCTION public.christmas_collection(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.christmas_collection(uuid) TO service_role;