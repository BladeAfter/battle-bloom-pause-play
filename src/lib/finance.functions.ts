import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Statement } from "./finance";
import { accountWalletState } from "./finance";
const positive = z.number().int().min(1).max(1000000000);
export const financeFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      op: z.enum(["state", "configure", "mission"]),
      id: z.string().uuid(),
      offset: z.number().int().min(0).max(1000000),
      policy: z
        .object({
          min: positive,
          max: positive,
          daily: z.number().int().min(0).max(1000000000),
          fee: z.number().int().min(0).max(5000),
          deposit: z.boolean(),
          withdraw: z.boolean(),
        })
        .optional(),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    if (data.op === "state") {
      const { data: account, error } = await context.supabase
        .from("ton_accounts")
        .select("av, ep, held")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (error) throw Error("Saldos não carregados. Tente novamente.");
      return accountWalletState(account);
    }
    const active = process.env["MUTANT_FINANCE_ENV"] === "isolated-testnet";
    if (!active)
      throw Error("Carteira de testes inativa");
    if (!context.claims.app_metadata?.["telegram_id"]) throw Error("Abra pelo Telegram");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (
      name: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: Statement | null; error: { code?: string } | null }>;
    const reply = await rpc("test_finance", {
      u: context.userId,
      req: data.id,
      op: data.op,
      v: data.op === "configure" ? data.policy : { offset: data.offset },
    });
    const state = reply.data;
    if (!state || reply.error) throw Error("Operação indisponível");
    if (!active) { state.deposit = false; state.withdraw = false; }
    if (state.admin) {
      const { treasuryReference } = await import("./treasury.server");
      state.admin.treasuryReference = treasuryReference();
    }
    return state;
  });

const order = z.object({
  id: z.string().uuid(),
  amount: positive,
  gramUnit:z.number().int().min(0).max(1000000000),
  fee: z.number().int().min(0).max(5000),
});
function enabled() {
  if (process.env["MUTANT_FINANCE_ENV"] !== "isolated-testnet" || !process.env["MUTANT_TON_DOMAIN"])
    throw Error("Testes inativos");
}
export const challengeFn = createServerFn({ method: "POST" })
  .inputValidator(order)
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    enabled();
    if (!context.claims.app_metadata?.["telegram_id"]) throw Error("Telegram necessário");
    return (await import("./proof.server")).challenge(context.userId, data);
  });
export const reserveFn = createServerFn({ method: "POST" })
  .inputValidator(
    order.extend({
      account: z.object({
        chain: z.literal("-3"),
        publicKey: z.string().regex(/^[\da-f]{64}$/i),
        address: z.string().regex(/^0:[\da-f]{64}$/),
      }),
      proof: z.object({
        domain: z.object({ value: z.string().max(255), lengthBytes: positive }),
        signature: z.string().length(88),
        payload: z.string().length(64),
        timestamp: z.number().int().positive(),
      }),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    enabled();
    if (
      !context.claims.app_metadata?.["telegram_id"] ||
      !(await import("./proof.server")).checkProof(context.userId, data, data.account, data.proof)
    )
      throw Error("Prova inválida");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (
      name: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: Statement; error: unknown }>;
    const treasury=(await import("./treasury.server")).nativeTreasury()?.raw;
    const res = await rpc("test_finance", {
      u: context.userId,
      req: data.id,
      op: "withdraw",
      v: { treasury,address: data.account.address, amount: data.amount, fee: data.fee,gramUnit:data.gramUnit },
    });
    if (res.error) throw Error("Reserva recusada");
    return res.data;
  });

export const depositFn=createServerFn({method:"POST"})
 .validator(z.object({chain:z.literal("-3"),address:z.string().regex(/^0:[0-9a-f]{64}$/),
  grams:positive,rate:positive}))
 .middleware([requireSupabaseAuth])
 .handler(async({context,data})=>{
  const {nativeTreasury}=await import("./treasury.server");
  const wallet=nativeTreasury();
  if(!context.claims.app_metadata?.["telegram_id"]||!wallet||data.address===wallet.raw||data.grams*data.rate>100000000)throw Error("Unavailable");
  const {gardenRpc}=await import("./garden-rpc.server");
  const id=crypto.randomUUID();
  const result=await gardenRpc<Statement>("test_finance",{u:context.userId,req:id,op:"deposit",
    v:{amount:data.grams*data.rate,rate:data.rate,treasury:wallet.raw,address:data.address,native:true}});
  if(!result.native||result.openDeposit!==id)throw Error("Asset mismatch");
  return {id,destination:wallet.destination,nano:(BigInt(data.grams)*1000000000n).toString(),validUntil:Math.floor(Date.now()/1000)+300}
 });

export const christmasFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Reading confirmed receipts does not authorize deposits or withdrawals.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (
      name: string, args: {u:string}
    ) => Promise<{data: {nano:string}|null;error:unknown}>;
    const result = await rpc("christmas_collection",{u:context.userId});
    if (result.error || !result.data) throw Error("Collection unavailable");
    const { christmasCollection } = await import("./christmas");
    return christmasCollection(result.data.nano, Date.now());
  });
