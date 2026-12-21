import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Statement } from "./finance";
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
      const { reconcileDeposits, depositsOpen } = await import("./ton-payments.server");
      const { gardenRpc } = await import("./garden-rpc.server");
      // A network hiccup must not hide the balance; the next refresh tries again.
      await reconcileDeposits(context.userId).catch((e) => console.error("TON deposit check failed", e));
      const {syncFlowers}=await import("./flower-mining.server");
      const mining=await syncFlowers(context.userId);
      const state = await gardenRpc<Statement | null>("ton_finance", {
        u: context.userId, op: "state", req: data.id, v: { offset: data.offset },
      }).catch(() => null);
      if (!state) throw Error("Saldos não carregados. Tente novamente.");
      const { manualWithdrawalsOpen } = await import("./ton-withdrawals.server");
      const requests=await context.supabase.from("ton_withdrawal_requests").select("id,ep,gross_nano,fee_nano,net_nano,address,status,notification_status,created_at").eq("user_id",context.userId).order("created_at",{ascending:false}).order("id").range(data.offset,data.offset+49);
      if(requests.error)throw Error("Histórico indisponível");
      const {readVip}=await import("./vip.server");
      const vip=await readVip(context.userId).catch(()=>undefined);
      const limits = await gardenRpc<{ depositedNano:string; usedNano:string }>("ton_withdrawal_limits", {u:context.userId}).catch(()=>undefined);
      return { ...state, mining, vip, min:10000, limits, deposit: depositsOpen(), withdraw: !!limits && manualWithdrawalsOpen(), fee:1000, gramUnit:0, admin: null,
        manualRequests:requests.data.map(o=>({...o,ep:String(o.ep),gross_nano:String(o.gross_nano),fee_nano:String(o.fee_nano),net_nano:String(o.net_nano)})) };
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

export const depositFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      chain: z.literal("-239"),
      address: z.string().regex(/^0:[0-9a-f]{64}$/),
      ton: z.number().int().min(1).max(10000),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { depositsOpen, treasuryRaw } = await import("./ton-payments.server");
    const { depositQuote, TON_TREASURY } = await import("./ton-payments");
    const treasury = treasuryRaw();
    if (!depositsOpen() || !context.claims.app_metadata?.["telegram_id"] || data.address === treasury)
      throw Error("Operação indisponível");
    const { gardenRpc } = await import("./garden-rpc.server");
    const before = await gardenRpc<Statement>("ton_finance", { u: context.userId, op: "state", req: crypto.randomUUID(), v: {} });
    if (before.openDeposit) throw Error("Já existe um depósito em aberto");
    const id = crypto.randomUUID(), quote = depositQuote(data.ton);
    const result = await gardenRpc<Statement>("ton_finance", {
      u: context.userId, op: "deposit", req: id,
      v: { amount: quote.av, nano: quote.nano, address: data.address, treasury },
    });
    if (result.openDeposit !== id) throw Error("Pedido não confere");
    return { id, destination: TON_TREASURY, nano: quote.nano, validUntil: Math.floor(Date.now() / 1000) + 300 };
  });

export const manualWithdrawalFn = createServerFn({method:"POST"})
  .inputValidator(z.object({id:z.string().uuid(),amount:positive.min(10000),chain:z.literal("-239"),address:z.string().regex(/^0:[0-9a-f]{64}$/)}))
  .middleware([requireSupabaseAuth])
  .handler(async({context,data})=>{
    if(!context.claims.app_metadata?.["telegram_id"])throw Error("Abra pelo Telegram");
    return (await import("./ton-withdrawals.server")).requestManualWithdrawal(context.userId,data.id,data.amount,data.address);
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
    if (result.error || !result.data) throw Error("Coleção indisponível");
    const { christmasCollection } = await import("./christmas");
    return christmasCollection(result.data.nano, Date.now());
  });
