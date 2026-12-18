CREATE OR REPLACE FUNCTION public.update_game_deck(p_deck integer[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre para salvar a equipe'; END IF;
IF cardinality(p_deck) NOT BETWEEN 2 AND 6 OR p_deck IS NULL THEN RAISE EXCEPTION 'Selecione de duas a seis espécies'; END IF;
IF (SELECT count(DISTINCT ids.species) FROM unnest(p_deck) AS ids(species))<>cardinality(p_deck) THEN RAISE EXCEPTION 'Não repita espécies na equipe'; END IF;
IF EXISTS(SELECT 1 FROM unnest(p_deck) AS ids(species) WHERE NOT EXISTS(SELECT 1 FROM public.plant_collection c WHERE c.user_id=auth.uid() AND c.species=ids.species AND c.representative)) THEN RAISE EXCEPTION 'A equipe contém uma espécie ainda não descoberta'; END IF;
UPDATE public.profiles SET selected_deck=p_deck,updated_at=now() WHERE user_id=auth.uid();
RETURN jsonb_build_object('deck',p_deck);
END $$;