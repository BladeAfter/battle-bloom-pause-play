CREATE OR REPLACE FUNCTION public.mutant_collection(u uuid,action text,ref uuid,spec jsonb,price integer,rarity integer,position_id integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p profiles; v_unlocks jsonb;
BEGIN
SELECT * INTO STRICT p FROM profiles WHERE user_id=u FOR UPDATE;
IF action='create' AND NOT EXISTS(SELECT 1 FROM garden_mutants WHERE id=ref AND user_id=u) THEN
IF price<20 OR rarity NOT BETWEEN 0 AND 6 OR p.dna_samples<price OR jsonb_typeof(spec)<>'object' THEN RAISE EXCEPTION 'DNA ou criação inválidos'; END IF;
IF (SELECT count(*) FROM garden_mutants WHERE user_id=u)>=100 THEN RAISE EXCEPTION 'Coleção de criações cheia'; END IF;
INSERT INTO garden_mutants(id,user_id,genes,rarity) VALUES(ref,u,spec,rarity);
UPDATE profiles SET dna_samples=dna_samples-price,updated_at=now() WHERE user_id=u RETURNING * INTO p;
INSERT INTO economy_ledger(user_id,operation,resource,amount,reference) VALUES(u,'mutant_create','dna_samples',-price,ref::text);
ELSIF action='equip' THEN
IF position_id NOT BETWEEN -1 AND 5 OR NOT EXISTS(SELECT 1 FROM garden_mutants WHERE id=ref AND user_id=u) THEN RAISE EXCEPTION 'Criação indisponível'; END IF;
UPDATE garden_mutants SET slot=-1 WHERE user_id=u;
UPDATE garden_mutants SET slot=position_id WHERE user_id=u AND id=ref;
ELSIF action NOT IN ('list','create') THEN RAISE EXCEPTION 'Operação inválida'; END IF;
v_unlocks=jsonb_build_array(true,EXISTS(SELECT 1 FROM garden_mutants m WHERE m.user_id=u AND m.xp>=3),EXISTS(SELECT 1 FROM hybrid_discoveries h WHERE h.user_id=u),p.highest_stage>=10,EXISTS(SELECT 1 FROM hybrid_discoveries h WHERE h.user_id=u AND h.rarity>=5));
RETURN jsonb_build_object('dna',p.dna_samples,'unlocks',v_unlocks,'items',coalesce((SELECT jsonb_agg(m.genes||jsonb_build_object('id',m.id,'owner',m.user_id,'rank',m.rarity,'xp',m.xp,'slot',m.slot,'at',extract(epoch FROM m.created_at)*1000) ORDER BY m.created_at DESC,m.id) FROM garden_mutants m WHERE m.user_id=u),'[]'::jsonb));
END; $$;