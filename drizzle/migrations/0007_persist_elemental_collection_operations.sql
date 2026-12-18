ALTER TABLE public.plant_collection ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT false;
ALTER TABLE public.plant_collection ADD COLUMN IF NOT EXISTS representative boolean NOT NULL DEFAULT true;
WITH ranked AS (SELECT id,row_number() OVER(PARTITION BY user_id,species ORDER BY rarity DESC,genetic_stage DESC,acquired_at,id) AS rn FROM public.plant_collection) UPDATE public.plant_collection p SET representative=r.rn=1 FROM ranked r WHERE p.id=r.id;
CREATE TABLE public.game_operations(request uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES public.profiles(user_id),response jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX game_operations_user_created_idx ON public.game_operations(user_id,created_at DESC);
GRANT SELECT ON public.game_operations TO authenticated; GRANT ALL ON public.game_operations TO service_role;
ALTER TABLE public.game_operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own operations" ON public.game_operations FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE OR REPLACE FUNCTION public.elemental_action(p_request uuid,p_action text,p_ids uuid[],p_amount integer DEFAULT 0,p_free boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p profiles; result jsonb; probabilities jsonb; total numeric; roll numeric; cumulative numeric; rr integer; sp integer; dna integer; dna_total integer=0; duplicate boolean; pid uuid; pity integer; results jsonb='[]'; target plant_collection; maxlevel integer; implants integer; has_rep boolean;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre para acessar sua coleção'; END IF;
SELECT * INTO STRICT p FROM profiles WHERE user_id=auth.uid() FOR UPDATE;
SELECT response INTO result FROM game_operations WHERE request=p_request AND user_id=auth.uid(); IF FOUND THEN RETURN result; END IF;
IF EXISTS(SELECT 1 FROM game_operations WHERE request=p_request) THEN RAISE EXCEPTION 'Pedido inválido'; END IF;
IF p_action='summon' THEN
IF p_amount NOT IN (1,10) OR (p_free AND p_amount<>1) THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
IF p_free AND p.last_free_incubation=current_date THEN RAISE EXCEPTION 'Invocação gratuita já utilizada'; END IF;
IF NOT p_free AND p.genetic_seeds<p_amount THEN RAISE EXCEPTION 'Sementes Genéticas insuficientes'; END IF;
SELECT value INTO probabilities FROM game_config WHERE key='rarity_probabilities';
SELECT sum(value::numeric) INTO total FROM jsonb_array_elements_text(probabilities);
IF jsonb_array_length(probabilities)<>7 OR abs(total-100)>0.0001 THEN RAISE EXCEPTION 'Probabilidades inválidas'; END IF;
pity=p.pity;
FOR i IN 1..p_amount LOOP
roll=random()*100; cumulative=0; rr=6;
FOR j IN 0..6 LOOP cumulative=cumulative+(probabilities->>j)::numeric; IF roll<cumulative THEN rr=j; EXIT; END IF; END LOOP;
IF pity>=9 AND rr<3 THEN rr=3; END IF;
pity=CASE WHEN rr>=3 THEN 0 ELSE pity+1 END;
sp=floor(random()*22)::integer;
duplicate=EXISTS(SELECT 1 FROM plant_collection WHERE user_id=auth.uid() AND species=sp);
dna=CASE WHEN duplicate THEN (rr+1)*5 ELSE 0 END; dna_total=dna_total+dna;
INSERT INTO plant_collection(user_id,species,rarity,representative) VALUES(auth.uid(),sp,rr,NOT duplicate) RETURNING id INTO pid;
INSERT INTO discovery_history(user_id,species,rarity,duplicate,dna_gain,free) VALUES(auth.uid(),sp,rr,duplicate,dna,p_free);
results=results||jsonb_build_object('id',pid,'species',sp,'rarity',rr,'duplicate',duplicate,'dnaGain',dna);
END LOOP;
UPDATE profiles SET genetic_seeds=genetic_seeds-CASE WHEN p_free THEN 0 ELSE p_amount END,last_free_incubation=CASE WHEN p_free THEN current_date ELSE last_free_incubation END,pity=pity,dna_samples=dna_samples+dna_total,updated_at=now() WHERE user_id=auth.uid();
IF NOT p_free THEN INSERT INTO economy_ledger(user_id,operation,resource,amount,reference) VALUES(auth.uid(),'incubation','genetic_seeds',-p_amount,p_request::text); END IF;
IF dna_total>0 THEN INSERT INTO economy_ledger(user_id,operation,resource,amount,reference) VALUES(auth.uid(),'duplicate','dna_samples',dna_total,p_request::text); END IF;
result=jsonb_build_object('results',results,'dnaGain',dna_total,'reference',p_request);
ELSE
IF cardinality(p_ids) NOT BETWEEN 1 AND 3 OR (SELECT count(DISTINCT id) FROM unnest(p_ids) id)<>cardinality(p_ids) THEN RAISE EXCEPTION 'Seleção inválida'; END IF;
SELECT * INTO STRICT target FROM plant_collection WHERE id=p_ids[1] AND user_id=auth.uid() FOR UPDATE;
IF p_action IN ('lock','unlock','select') THEN
IF cardinality(p_ids)<>1 THEN RAISE EXCEPTION 'Seleção inválida'; END IF;
IF p_action='select' THEN UPDATE plant_collection SET representative=false WHERE user_id=auth.uid() AND species=target.species; UPDATE plant_collection SET representative=true WHERE id=target.id;
ELSE UPDATE plant_collection SET locked=(p_action='lock') WHERE id=target.id; END IF;
pid=target.id;
ELSIF p_action='fuse' THEN
IF cardinality(p_ids)<>3 OR target.rarity>=6 OR (SELECT count(*) FROM plant_collection c WHERE c.user_id=auth.uid() AND c.id=ANY(p_ids) AND c.species=target.species AND c.rarity=target.rarity AND NOT c.locked AND NOT(c.representative AND c.species=ANY(p.selected_deck)))<>3 THEN RAISE EXCEPTION 'Escolha três exemplares elegíveis'; END IF;
SELECT max(c.genetic_stage),max(c.bioimplant),bool_or(c.representative) INTO maxlevel,implants,has_rep FROM plant_collection c WHERE c.user_id=auth.uid() AND c.id=ANY(p_ids);
DELETE FROM plant_collection WHERE user_id=auth.uid() AND id=ANY(p_ids);
INSERT INTO plant_collection(user_id,species,rarity,genetic_stage,bioimplant,representative,hybrid_form) VALUES(auth.uid(),target.species,target.rarity+1,maxlevel,implants,has_rep,target.hybrid_form) RETURNING id INTO pid;
ELSE RAISE EXCEPTION 'Operação inválida'; END IF;
result=jsonb_build_object('id',pid);
END IF;
INSERT INTO game_operations(request,user_id,response) VALUES(p_request,auth.uid(),result);
RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.elemental_action(uuid,text,uuid[],integer,boolean) FROM public,anon; GRANT EXECUTE ON FUNCTION public.elemental_action(uuid,text,uuid[],integer,boolean) TO authenticated;
