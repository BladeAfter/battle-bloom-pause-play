CREATE OR REPLACE FUNCTION public.community_mission(u uuid, tg text, op text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  prize constant integer := 2;
  got integer := 0;
  total integer;
  done boolean;
BEGIN
  IF u IS NULL OR tg IS NULL OR tg !~ '^[0-9]{1,16}$' THEN RAISE EXCEPTION 'Invalid account'; END IF;
  IF op = 'claim' THEN
    -- One reward per account and per Telegram identity; the insert is the lock.
    INSERT INTO public.community_rewards(user_id, telegram_id, dna) VALUES (u, tg, prize) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      UPDATE public.profiles SET dna_samples = dna_samples + prize, updated_at = now() WHERE user_id = u;
      IF NOT FOUND THEN RAISE EXCEPTION 'Profile missing'; END IF;
      got := prize;
    END IF;
  ELSIF op <> 'state' THEN
    RAISE EXCEPTION 'Invalid operation';
  END IF;
  SELECT EXISTS(SELECT 1 FROM public.community_rewards r WHERE r.user_id = u OR r.telegram_id = tg) INTO done;
  SELECT p.dna_samples INTO total FROM public.profiles p WHERE p.user_id = u;
  RETURN jsonb_build_object('claimed', done, 'reward', prize, 'credited', got, 'dna', coalesce(total, 0));
END $$;
REVOKE ALL ON FUNCTION public.community_mission(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_mission(uuid, text, text) TO service_role;
ALTER POLICY "Players read their own community reward" ON public.community_rewards USING (user_id = (select auth.uid()));