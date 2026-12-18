import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { TON_CHAIN, NANO_PER_EP, depositQuote, withdrawalNano } from "./ton-payments";
const positive = z.number().int().min(1).max(1000000000);
export const financeFn = createServerFn({ method: "POST" })
 .inputValidator(z.object({op:z.enum(["state","configure","mission"]),id:z.string().uuid(),offset:z.number().int().min(0).max(1000000),policy:z.unknown().optional()}))
 .middleware([requireSupabaseAuth])
 .handler(async({context,data})=>{
   if(data.op!=="state") throw Error("Conversões fixas. Recompensas financeiras não estão configuradas.");
   return (await import("./ton-payments.server")).mainnetStatement(context.userId,data.id,data.offset);
 });
const order=z.object({id:z.string().uuid(),amount:positive,fee:z.literal(0),gramUnit:z.literal(NANO_PER_EP)});
export const challengeFn=createServerFn({method:"POST"}).inputValidator(order)
 .middleware([requireSupabaseAuth]).handler(async({context,data})=>{
   await (await import("./ton-payments.server")).requireTreasury();
   return (await import("./proof.server")).challenge(context.userId,data,TON_CHAIN);
 });
export const reserveFn=createServerFn({method:"POST"}).inputValidator(order.extend({
 account:z.object({chain:z.literal(TON_CHAIN),publicKey:z.string().regex(/^[\da-f]{64}$/i),address:z.string().regex(/^0:[\da-f]{64}$/)}),
 proof:z.object({domain:z.object({value:z.string().max(255),lengthBytes:positive}),signature:z.string().length(88),payload:z.string().length(64),timestamp:z.number().int().positive()})
 })).middleware([requireSupabaseAuth]).handler(async({context,data})=>{
   const payment=await import("./ton-payments.server");
   const treasury=await payment.requireTreasury();
   const host=new URL(getRequest().url).host;
   if(!(await import("./proof.server")).checkProof(context.userId,data,data.account,data.proof,TON_CHAIN,host)) throw Error("Prova da carteira inválida");
   const nano=withdrawalNano(data.amount);
   if(BigInt(treasury.balance)<BigInt(nano))throw Error("Reserva TON insuficiente");
   const {gardenRpc}=await import("./garden-rpc.server");
   await gardenRpc("ton_finance",{u:context.userId,op:"withdraw",req:data.id,v:{amount:data.amount,nano,address:data.account.address,treasury:treasury.raw}});
   return payment.mainnetStatement(context.userId,data.id,0);
 });
export const depositFn=createServerFn({method:"POST"})
 .inputValidator(z.object({chain:z.literal(TON_CHAIN),address:z.string().regex(/^0:[0-9a-f]{64}$/),grams:z.number().int().min(1).max(10000),rate:z.literal(10000)}))
 .middleware([requireSupabaseAuth]).handler(async({context,data})=>{
   const treasury=await(await import("./ton-payments.server")).requireTreasury();
   const quote=depositQuote(data.grams),id=crypto.randomUUID();
   const {gardenRpc}=await import("./garden-rpc.server");
   await gardenRpc("ton_finance",{u:context.userId,op:"deposit",req:id,v:{amount:quote.av,nano:quote.nano,address:data.address,treasury:treasury.raw}});
   return {id,destination:treasury.destination,nano:quote.nano,validUntil:Math.floor(Date.now()/1000)+300};
 });
export const tonAdminOrdersFn=createServerFn({method:"POST"})
 .middleware([requireSupabaseAuth]).handler(async({context})=>{
   const role=await context.supabase.rpc("has_role",{_user_id:context.userId,_role:"admin"});
   if(role.error||!role.data)throw Error("Acesso restrito");
   const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
   const {data,error}=await supabaseAdmin.from("ton_orders").select("id,user_id,amount,nano,address,status,created_at")
     .eq("kind","withdraw").in("status",["pending","processing"]).order("created_at").order("id").limit(50);
   if(error)throw Error("Fila não carregada");
   return data??[];
 });
export const tonAdminActionFn=createServerFn({method:"POST"})
 .inputValidator(z.object({id:z.string().uuid(),op:z.enum(["process","reject","verify"])}))
 .middleware([requireSupabaseAuth]).handler(async({context,data})=>{
   const role=await context.supabase.rpc("has_role",{_user_id:context.userId,_role:"admin"});
   if(role.error||!role.data)throw Error("Acesso restrito");
   const {gardenRpc}=await import("./garden-rpc.server");
   if(data.op!=="verify"){
     await gardenRpc("ton_finance",{u:context.userId,op:data.op,req:data.id,v:{}});
   }else{
     const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
     const {data:row,error}=await supabaseAdmin.from("ton_orders").select("id,user_id,kind,status,address,treasury,nano,created_at").eq("id",data.id).eq("kind","withdraw").single();
     if(error||!row)throw Error("Ordem indisponível");
     await(await import("./ton-payments.server")).reconcileTonOrder({...row,kind:"withdraw",nano:String(row.nano)});
   }
   return {ok:true};
 });

export const christmasFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (process.env["MUTANT_FINANCE_ENV"] !== "isolated-testnet" ||
        !context.claims.app_metadata?.["telegram_id"]) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (
      name: string, args: {u:string}
    ) => Promise<{data: {nano:string; phase:string; flowers:number[]|null};error:unknown}>;
    const result = await rpc("christmas_collection",{u:context.userId});
    if (result.error) throw Error("Collection unavailable");
    return result.data;
  });
