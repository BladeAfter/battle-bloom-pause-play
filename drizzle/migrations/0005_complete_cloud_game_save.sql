ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS game_preferences jsonb NOT NULL DEFAULT '{"quality":1,"sound":true,"stage":0,"language":"pt"}'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS game_friends jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.plant_collection ADD COLUMN IF NOT EXISTS hybrid_form integer;
CREATE TABLE public.garden_results (match uuid PRIMARY KEY, owner uuid NOT NULL REFERENCES public.profiles(user_id), kills integer NOT NULL DEFAULT 0, won boolean NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX garden_results_owner_created_idx ON public.garden_results(owner,created_at DESC);
CREATE TABLE public.garden_mutants (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(user_id), genes jsonb NOT NULL, rarity integer NOT NULL DEFAULT 0, xp integer NOT NULL DEFAULT 0, slot integer NOT NULL DEFAULT -1, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX garden_mutants_user_created_idx ON public.garden_mutants(user_id,created_at DESC);
CREATE TABLE public.hybrid_discoveries (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(user_id), a integer NOT NULL, b integer NOT NULL, species integer NOT NULL, base_rarity integer NOT NULL, rarity integer NOT NULL, pending boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,species));
CREATE INDEX hybrid_discoveries_user_created_idx ON public.hybrid_discoveries(user_id,created_at DESC);
GRANT SELECT ON public.garden_results,public.garden_mutants,public.hybrid_discoveries TO authenticated;
GRANT ALL ON public.garden_results,public.garden_mutants,public.hybrid_discoveries TO service_role;
ALTER TABLE public.garden_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.garden_mutants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hybrid_discoveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own results" ON public.garden_results FOR SELECT TO authenticated USING(owner=(select auth.uid()));
CREATE POLICY "Read own creations" ON public.garden_mutants FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY "Read own hybrids" ON public.hybrid_discoveries FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE OR REPLACE FUNCTION public.save_game_preferences(p_preferences jsonb,p_friends jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre para salvar'; END IF;
IF jsonb_typeof(p_preferences)<>'object' OR jsonb_typeof(p_friends)<>'array' OR jsonb_array_length(p_friends)>50 OR length(p_preferences::text)>1000 OR length(p_friends::text)>15000 THEN RAISE EXCEPTION 'Preferências inválidas'; END IF;
UPDATE profiles SET game_preferences=p_preferences,game_friends=p_friends,updated_at=now() WHERE user_id=auth.uid();
RETURN jsonb_build_object('ok',true);
END; $$;
REVOKE ALL ON FUNCTION public.save_game_preferences(jsonb,jsonb) FROM public,anon; GRANT EXECUTE ON FUNCTION public.save_game_preferences(jsonb,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.garden_identity(n text DEFAULT NULL,a text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p profiles; w integer; l integer; k integer;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre para acessar o perfil'; END IF;
SELECT * INTO STRICT p FROM profiles WHERE user_id=auth.uid() FOR UPDATE;
IF n IS NOT NULL THEN
IF length(trim(n)) NOT BETWEEN 2 AND 24 OR length(coalesce(a,''))>50 THEN RAISE EXCEPTION 'Perfil inválido'; END IF;
IF a LIKE 'p:%' AND NOT EXISTS(SELECT 1 FROM plant_collection WHERE user_id=auth.uid() AND 'p:'||id::text=a) THEN RAISE EXCEPTION 'Avatar indisponível'; END IF;
IF a LIKE 'm:%' AND NOT EXISTS(SELECT 1 FROM garden_mutants WHERE user_id=auth.uid() AND 'm:'||id::text=a) THEN RAISE EXCEPTION 'Avatar indisponível'; END IF;
UPDATE profiles SET nickname=trim(n),avatar=a,updated_at=now() WHERE user_id=auth.uid() RETURNING * INTO p;
END IF;
SELECT count(*) FILTER(WHERE won),count(*) FILTER(WHERE NOT won),coalesce(sum(kills),0) INTO w,l,k FROM garden_results WHERE owner=auth.uid();
RETURN jsonb_build_object('tag','MG-'||upper(replace(p.user_id::text,'-','')),'avatar',p.avatar,'joined',p.created_at,'wins',w,'losses',l,'kills',k,'summons',(SELECT count(*) FROM discovery_history WHERE user_id=auth.uid()),'milestones',(p.highest_stage>=1)::integer+(p.highest_stage>=10)::integer);
END; $$;
REVOKE ALL ON FUNCTION public.garden_identity(text,text) FROM public,anon; GRANT EXECUTE ON FUNCTION public.garden_identity(text,text) TO authenticated;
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
v_unlocks=jsonb_build_array(true,EXISTS(SELECT 1 FROM garden_mutants WHERE user_id=u AND xp>=3),EXISTS(SELECT 1 FROM hybrid_discoveries WHERE user_id=u),p.highest_stage>=10,EXISTS(SELECT 1 FROM hybrid_discoveries WHERE user_id=u AND rarity>=5));
RETURN jsonb_build_object('dna',p.dna_samples,'unlocks',v_unlocks,'items',coalesce((SELECT jsonb_agg(genes||jsonb_build_object('id',id,'owner',user_id,'rank',garden_mutants.rarity,'xp',xp,'slot',slot,'at',extract(epoch FROM created_at)*1000) ORDER BY created_at DESC,id) FROM garden_mutants WHERE user_id=u),'[]'::jsonb));
END; $$;
REVOKE ALL ON FUNCTION public.mutant_collection(uuid,text,uuid,jsonb,integer,integer,integer) FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.mutant_collection(uuid,text,uuid,jsonb,integer,integer,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.hybrid_lab(p_action text,p_a integer,p_b integer,p_base integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p profiles; x integer=least(p_a,p_b); y integer=greatest(p_a,p_b); kind integer; r1 integer; r2 integer; br integer; rr integer; roll float; frm integer; ref uuid; wt float;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre para usar o laboratório'; END IF;
SELECT * INTO STRICT p FROM profiles WHERE user_id=auth.uid() FOR UPDATE;
IF p_action='start' THEN
kind=CASE WHEN x=0 AND y=6 THEN 6 WHEN x=0 AND y=1 THEN 20 WHEN x=2 AND y=18 THEN 21 ELSE NULL END;
IF kind IS NULL THEN RAISE EXCEPTION 'Receita inválida'; END IF;
SELECT max(rarity) INTO r1 FROM plant_collection WHERE user_id=auth.uid() AND species=x;
SELECT max(rarity) INTO r2 FROM plant_collection WHERE user_id=auth.uid() AND species=y;
br=greatest(r1,r2);
IF r1 IS NULL OR r2 IS NULL OR p_base<>br OR p.dna_samples<3 OR EXISTS(SELECT 1 FROM hybrid_discoveries WHERE user_id=auth.uid() AND (pending OR species=kind)) THEN RAISE EXCEPTION 'Confira o DNA e as descobertas'; END IF;
roll=random()*100; wt=CASE kind WHEN 6 THEN 88 WHEN 20 THEN 84 ELSE 90 END;
rr=least(6,br+CASE WHEN roll<wt THEN 0 WHEN roll<98 THEN 1 ELSE 2 END);
IF kind=21 AND roll>=99 THEN rr=least(6,br+2); ELSIF kind=21 AND roll>=90 THEN rr=least(6,br+1); END IF;
frm=CASE kind WHEN 6 THEN rr-br WHEN 20 THEN CASE WHEN rr>br THEN 4 ELSE 3 END ELSE CASE WHEN rr>br THEN 5 ELSE -1 END END;
INSERT INTO hybrid_discoveries(user_id,a,b,species,base_rarity,rarity) VALUES(auth.uid(),x,y,kind,br,rr) RETURNING id INTO ref;
INSERT INTO plant_collection(user_id,species,rarity,hybrid_form) VALUES(auth.uid(),kind,rr,frm);
UPDATE profiles SET dna_samples=dna_samples-3,updated_at=now() WHERE user_id=auth.uid();
INSERT INTO economy_ledger(user_id,operation,resource,amount,reference) VALUES(auth.uid(),'hybrid_create','dna_samples',-3,ref::text);
ELSIF p_action='ack' THEN UPDATE hybrid_discoveries SET pending=false WHERE user_id=auth.uid() AND species=p_a;
ELSIF p_action<>'list' THEN RAISE EXCEPTION 'Opération inválida'; END IF;
RETURN jsonb_build_object('pending',coalesce((SELECT species FROM hybrid_discoveries WHERE user_id=auth.uid() AND pending ORDER BY created_at LIMIT 1),-1),'findings',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'a',a,'b',b,'kind',species,'base',base_rarity,'rank',rarity,'at',extract(epoch FROM created_at)*1000) ORDER BY created_at,id) FROM hybrid_discoveries WHERE user_id=auth.uid()),'[]'::jsonb));
END; $$;
REVOKE ALL ON FUNCTION public.hybrid_lab(text,integer,integer,integer) FROM public,anon; GRANT EXECUTE ON FUNCTION public.hybrid_lab(text,integer,integer,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.record_cloud_match(u uuid,ref uuid,s integer,actions integer,k integer,won boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p profiles; reward integer=100+(s+1)*15; energy integer=CASE WHEN (s+1)%10=0 THEN 50 ELSE 20 END; boss boolean=(s+1)%10=0;
BEGIN
SELECT * INTO STRICT p FROM profiles WHERE user_id=u FOR UPDATE;
IF s<0 OR s>p.highest_stage OR actions<0 OR k<0 THEN RAISE EXCEPTION 'Resultado inválido'; END IF;
IF EXISTS(SELECT 1 FROM garden_results WHERE match=ref) OR EXISTS(SELECT 1 FROM verified_matches WHERE match_id=ref) THEN RETURN jsonb_build_object('duplicate',true,'reward',0); END IF;
INSERT INTO garden_results(match,owner,kills,won) VALUES(ref,u,k,won);
IF NOT won THEN RETURN jsonb_build_object('duplicate',false,'reward',0); END IF;
INSERT INTO verified_matches(match_id,user_id,stage,action_count,boss,reward) VALUES(ref,u,s,actions,boss,reward);
UPDATE profiles SET highest_stage=greatest(highest_stage,s+1),last_boss=CASE WHEN boss THEN greatest(last_boss,s+1) ELSE last_boss END,biomoedas=biomoedas+reward,bioenergia=bioenergia+energy,genetic_seeds=genetic_seeds+1,alpha_cores=alpha_cores+CASE WHEN boss THEN 2 ELSE 0 END,mutation_crystals=mutation_crystals+CASE WHEN boss THEN 1 ELSE 0 END,updated_at=now() WHERE user_id=u;
UPDATE garden_mutants SET xp=xp+1 WHERE user_id=u AND slot>=0;
INSERT INTO economy_ledger(user_id,operation,resource,amount,reference) VALUES(u,'victory','biomoedas',reward,ref::text),(u,'victory','bioenergy',energy,ref::text),(u,'victory','genetic_seeds',1,ref::text);
IF boss THEN INSERT INTO economy_ledger(user_id,operation,resource,amount,reference) VALUES(u,'boss','alpha_cores',2,ref::text),(u,'boss','mutation_crystals',1,ref::text); END IF;
RETURN jsonb_build_object('duplicate',false,'reward',reward,'bioenergy',energy,'seeds',1,'cores',CASE WHEN boss THEN 2 ELSE 0 END,'crystals',CASE WHEN boss THEN 1 ELSE 0 END);
END; $$;
REVOKE ALL ON FUNCTION public.record_cloud_match(uuid,uuid,integer,integer,integer,boolean) FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.record_cloud_match(uuid,uuid,integer,integer,integer,boolean) TO service_role;
REVOKE EXECUTE ON FUNCTION public.record_verified_victory(uuid,integer,integer) FROM public,anon,authenticated;
COMMENT ON FUNCTION public.record_verified_victory(uuid,integer,integer) IS 'DEPRECATED: authenticated server replay uses record_cloud_match instead.';