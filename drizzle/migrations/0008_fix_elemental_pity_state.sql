DO $$ DECLARE definition text; BEGIN
SELECT pg_get_functiondef('public.elemental_action(uuid,text,uuid[],integer,boolean)'::regprocedure) INTO definition;
definition=replace(definition,'pity integer;','v_pity integer;');
definition=replace(definition,'pity=p.pity;','v_pity=p.pity;');
definition=replace(definition,'IF pity>=9','IF v_pity>=9');
definition=replace(definition,'pity=CASE WHEN rr>=3 THEN 0 ELSE pity+1 END;','v_pity=CASE WHEN rr>=3 THEN 0 ELSE v_pity+1 END;');
definition=replace(definition,'pity=pity,','pity=v_pity,');
EXECUTE definition;
END $$;