ALTER TABLE public.plant_collection DROP CONSTRAINT plant_collection_user_id_species_key;
CREATE UNIQUE INDEX plant_collection_one_representative_idx ON public.plant_collection(user_id,species) WHERE representative;
DO $$ DECLARE definition text; BEGIN
SELECT pg_get_functiondef('public.hybrid_lab(text,integer,integer,integer)'::regprocedure) INTO definition;
definition=replace(definition,'INSERT INTO plant_collection(user_id,species,rarity,hybrid_form) VALUES','UPDATE plant_collection SET representative=false WHERE user_id=auth.uid() AND species=kind; INSERT INTO plant_collection(user_id,species,rarity,hybrid_form) VALUES');
EXECUTE definition;
END $$;
ALTER TABLE public.garden_results DROP CONSTRAINT garden_results_owner_fkey, ADD CONSTRAINT garden_results_owner_fkey FOREIGN KEY(owner) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.garden_mutants DROP CONSTRAINT garden_mutants_user_id_fkey, ADD CONSTRAINT garden_mutants_user_id_fkey FOREIGN KEY(user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.hybrid_discoveries DROP CONSTRAINT hybrid_discoveries_user_id_fkey, ADD CONSTRAINT hybrid_discoveries_user_id_fkey FOREIGN KEY(user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.game_operations DROP CONSTRAINT game_operations_user_id_fkey, ADD CONSTRAINT game_operations_user_id_fkey FOREIGN KEY(user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;