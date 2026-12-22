import {drawWeights} from "./flower-mining";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { configSchema, victoryInputSchema } from "./genetic";
import { gameSaveSchema } from "./game-save";
import type { Json } from "@/integrations/supabase/types";

export const getGardenFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readGarden } = await import("./genetic.server");
    const {readVip,syncVipPatrol}=await import("./vip.server");
    const {syncFlowers}=await import("./flower-mining.server");
    const [vip]=await Promise.all([readVip(context.userId).catch(()=>null),syncFlowers(context.userId)]);
    if(vip && context.claims.app_metadata?.["telegram_id"]){
      await syncVipPatrol(context.userId,vip).catch(()=>console.warn("VIP patrol deferred"));
    }
    const garden=await readGarden(context.supabase, context.userId);
    const {guardianState}=await import("./guide.server");
    const guide=await guardianState(context.userId,!!garden.profile.welcomePending).catch(()=>null);
    const {scoring}=await import("./garden-rpc.server");
    const firstDefense = !scoring() && garden.profile.starterJourney && garden.profile.highestStage===0 &&
      garden.profile.selectedDeck.length===2 && [0,5].every(i=>garden.profile.selectedDeck.includes(i));
    return {...garden,vip,guide,firstDefense};
  });

export const getGeneticStateFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readGeneticState } = await import("./genetic.server");
    const {syncFlowers}=await import("./flower-mining.server");
    const mining=await syncFlowers(context.userId);
    return {...await readGeneticState(context.supabase,context.userId),mining};
  });

// The Lovable-generated database types predate the elemental RPC.
type Action = "select"|"lock"|"unlock"|"fuse";
async function elemental(db:import("./genetic.server").Db, request:string, action:Action,ids:string[]){
 const rpc=db.rpc.bind(db) as unknown as (name:"elemental_action",args:{p_request:string;p_action:Action;p_ids:string[];p_amount:number;p_free:boolean})=>Promise<{data:unknown;error:{code:string;message:string}|null}>;
 const {data,error}=await rpc("elemental_action",{p_request:request,p_action:action,p_ids:ids,p_amount:0,p_free:false});
 if(error)throw Error(error.code==="PGRST202"?"O servidor ainda não recebeu a atualização de Ascensão Elemental.":error.message)
 return data;
}
export const ascendFn=createServerFn({method:"POST"})
.inputValidator(z.object({request:z.string().uuid(),action:z.enum(["select","lock","unlock","fuse"]),ids:z.array(z.string().uuid()).min(1).max(3)}))
.middleware([requireSupabaseAuth])
.handler(async({data,context})=>{
 if(data.ids.length!==(data.action==="fuse"?3:1)||new Set(data.ids).size!==data.ids.length)throw Error("Seleção inválida");
 return z.object({id:z.string().uuid()}).parse(await elemental(context.supabase,data.request,data.action,data.ids));
});

export const metamorphoseGeneticFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ collectionId: z.string().uuid() }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("metamorphose_genetic", { p_collection_id: data.collectionId });
    if (error) throw new Error(error.message);
    return result;
  });

export const claimCultivationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: result, error } = await context.supabase.rpc("claim_cultivation");
    if (error) throw new Error(error.message);
    return result;
  });

export const updateIdentityFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ nickname: z.string().trim().min(2).max(24), avatar: z.enum(["brasa", "geada", "raio", "nova"]) }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("update_game_identity", { p_nickname: data.nickname, p_avatar: data.avatar });
    if (error) throw new Error(error.message);
    return result;
  });

export const updateDeckFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ deck: z.array(z.number().int().min(0).max(23)).min(2).max(6) }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    if (new Set(data.deck).size !== data.deck.length) throw new Error("Não repita espécies na equipe");
    const { data: result, error } = await context.supabase.rpc("update_game_deck", { p_deck: data.deck });
    if (error) throw new Error(error.message);
    return result;
  });

export const recordVictoryFn = createServerFn({ method: "POST" })
  .inputValidator(victoryInputSchema)
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { loadBattleRules, replayVictory, firstWinRef } = await import("./genetic.server");
    const {gardenRpc,scoring}=await import("./garden-rpc.server");
    const {matchId,loss,stage,deck,mutantId}=data; const roster={stage,deck,mutantId};
    const secured=scoring();
    if(secured&&!context.claims.app_metadata?.["telegram_id"])throw Error("Telegram necessário");
    const ticket=secured?await gardenRpc<{raid:number;weights:number[];duplicate?:boolean}>("reward_action",{u:context.userId,op:"guard",v:{matchId,roster}}):null;
    if(ticket?.duplicate)return {duplicate:true,reward:0}
    const battle = await loadBattleRules(context.supabase, context.userId, data.deck);
    if(data.mutantId){
      const {mutantCommand}=await import("./genetic.server");
      const active=(await mutantCommand(context.userId,{action:"list",id:data.mutantId,slot:-1})).items.find(m=>m.slot>=0&&m.id===data.mutantId);
      if(!active)throw Error("Formação alterada");
      battle.genetics.mutant=active;
    }
    if (data.stage > battle.highestStage) throw new Error("Esta fase ainda está bloqueada");
    if (data.firstDefense) {
      if (secured || !battle.genetics.starterJourney || data.stage!==0 || data.mutantId || deck.length!==2 ||
          !deck.includes(0) || !deck.includes(5)) throw Error("Invalid first defense");
      if (battle.highestStage>0) return {duplicate:true,reward:0};
      battle.genetics.firstDefense=true;
    }
    const replay=replayVictory(data, battle.genetics, battle.rules, battle.baseLevel,ticket?.raid,ticket?.weights);
    if(ticket)return gardenRpc<import("../../.lovable/imports/mutant-garden/rewards").Receipt>("reward_action",{
      u:context.userId,op:"finish",v:{matchId,roster,loss:!!loss,...replay}
    });
    const { gardenRpc: commit } = await import("./garden-rpc.server");
    const creditRef = data.firstDefense && !loss ? await firstWinRef(context.userId) : data.matchId;
    const result = await commit<{duplicate:boolean;reward:number;bioenergy?:number;seeds?:number}>("record_cloud_match", {
      u:context.userId,ref:creditRef,s:data.stage,actions:data.actions.length,k:replay.kills,won:!data.loss,
    });
    if (!loss && battle.highestStage===0 && battle.genetics.starterJourney)
      await context.supabase.rpc("welcome_guardians").then(({error})=>{if(error)console.warn("Welcome sync deferred")});
    const depositReward = result.duplicate || data.loss ? { ep: "0" } : await commit<{ep:string}>("deposit_victory_receipt", {u:context.userId,ref:creditRef});
    return {...result,ep:depositReward.ep};
  });

export const updateGameConfigFn = createServerFn({ method: "POST" })
  .inputValidator(configSchema)
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !allowed) throw new Error("Acesso administrativo necessário");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("game_config").update({ value: data.value as NonNullable<Json>, updated_by: context.userId, updated_at: new Date().toISOString() }).eq("key", data.key);
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("economy_ledger").insert({ user_id: context.userId, operation: "admin_config", resource: data.key, amount: 0, reference: crypto.randomUUID() });
    return { ok: true };
  });

export const purchaseResourceFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ item: z.enum(["bioenergy_100", "bioimplant"]) }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("purchase_resource", { p_item: data.item });
    if (error) throw new Error(error.message);
    return result;
  });

export const equipBioimplantFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ collectionId: z.string().uuid() }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("equip_bioimplant", { p_collection_id: data.collectionId });
    if (error) throw new Error(error.message);
    return result;
  });

export const upgradeBaseFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: result, error } = await context.supabase.rpc("upgrade_base");
    if (error) throw new Error(error.message);
    return result;
  });

export const getLeaderboardFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { campaignRanking } = await import("./rankings.server");
    return campaignRanking(context.supabase);
  });

export const hybridLabFn=createServerFn({method:"POST"})
.inputValidator(z.object({action:z.enum(["start","list","ack"]),a:z.number().int().min(0).max(21),b:z.number().int().min(0).max(21),base:z.number().int().min(0).max(6)}))
.middleware([requireSupabaseAuth])
.handler(async({context,data})=>{
 const rpc=context.supabase.rpc.bind(context.supabase) as unknown as (name:"hybrid_lab",args:{p_action:string;p_a:number;p_b:number;p_base:number})=>Promise<{data:unknown;error:{code:string;message:string}|null}>;
 const result=await rpc("hybrid_lab",{p_action:data.action,p_a:data.a,p_b:data.b,p_base:data.base});
 if(result.error)throw Error(result.error.code==="PGRST202"?"Laboratório aguardando atualização do servidor.":result.error.message);
 return z.object({pending:z.number(),findings:z.array(z.object({a:z.number(),b:z.number(),base:z.number(),kind:z.number(),rank:z.number(),at:z.number(),id:z.string().uuid()}))}).parse(result.data)
})

export const genesisFn=createServerFn({method:"POST"})
.inputValidator(z.object({action:z.enum(["state","draw","reveal","finish"]),request:z.string().uuid(),count:z.union([z.literal(1),z.literal(5)]),slot:z.number().int().min(0).max(4)}))
.middleware([requireSupabaseAuth])
.handler(async({data,context})=>{
 const rpc=context.supabase.rpc.bind(context.supabase) as unknown as (name:"genesis",args:{p_action:string;p_request:string;p_count:number;p_slot:number})=>Promise<{data:unknown;error:{code:string;message:string}|null}>;
 const result=await rpc("genesis",{p_action:data.action,p_request:data.request,p_count:data.count,p_slot:data.slot});
 if(result.error)throw Error(result.error.code==="PGRST202"?"O Santuário aguarda ativação no servidor.":result.error.message);
 const {syncFlowers}=await import("./flower-mining.server");
 const mining=await syncFlowers(context.userId);
 const wallet=z.object({probabilities:z.array(z.number().min(0).max(100)).length(7).optional(),weights:z.array(z.number().int().nonnegative()).length(7).optional(),balance:z.number(),pending:z.string().nullable(),history:z.array(z.object({request:z.string(),price:z.number(),at:z.string(),revealed:z.array(z.number()),drops:z.array(z.object({id:z.string(),species:z.number(),rank:z.number()}))}))}).parse(result.data)
 return {...wallet,mining,weights:drawWeights(wallet.weights,wallet.probabilities)}
})

export const mutantFn=createServerFn({method:"POST"})
.inputValidator(z.object({action:z.enum(["list","create","equip"]),id:z.string().uuid(),slot:z.number().int().min(-1).max(5),genes:z.object({name:z.string().trim().min(1).max(20),parts:z.array(z.number().int().min(0).max(7)).length(10),primary:z.string().length(7),secondary:z.string().length(7)}).optional()}))
.middleware([requireSupabaseAuth])
.handler(async({context,data})=>(await import("./genetic.server")).mutantCommand(context.userId,data))

export const identityFn=createServerFn({method:"POST"})
.inputValidator(z.object({name:z.string().trim().min(2).max(24),avatar:z.string().max(50)}).nullable())
.middleware([requireSupabaseAuth])
.handler(async({context,data})=>{
 const rpc=context.supabase.rpc.bind(context.supabase) as unknown as (name:string,args:Record<string,unknown>)=>Promise<{data:unknown,error:unknown}>
 const reply=await rpc("garden_identity",{n:data?.name??null,a:data?.avatar??null})
 if(reply.error)throw Error("Perfil indisponível")
 return z.object({tag:z.string(),avatar:z.string(),joined:z.string(),wins:z.number(),losses:z.number(),kills:z.number(),summons:z.number(),milestones:z.number()}).parse(reply.data)
})

export const welcomeGuardiansFn=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const rpc=context.supabase.rpc.bind(context.supabase) as unknown as (key:string)=>Promise<{error:unknown}>;
 if((await rpc("welcome_guardians")).error)throw Error("Não foi possível salvar. Tente novamente.");
 return true
});

export const saveGameFn = createServerFn({method:"POST"})
  .inputValidator(gameSaveSchema)
  .middleware([requireSupabaseAuth])
  .handler(async ({context,data}) => {
    const {data:profile,error:readError}=await context.supabase.from("profiles").select("highest_stage").eq("user_id",context.userId).single();
    if(readError||!profile)throw Error("Conta indisponível");
    const preferences={...data.preferences,stage:Math.min(data.preferences.stage,profile.highest_stage),selectedAtLevel:profile.highest_stage};
    const {error}=await context.supabase.rpc("save_game_preferences",{p_preferences:preferences,p_friends:data.friends});
    if(error)throw Error("Não foi possível salvar as preferências");
    return {ok:true};
  });
