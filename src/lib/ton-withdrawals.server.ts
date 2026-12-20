import { withdrawalAddress } from "@/lib/withdrawal-address.server";
import { z } from "zod";
import { gardenRpc } from "./garden-rpc.server";
import { WITHDRAWAL_ADMIN_CHAT, withdrawalNotice } from "./ton-withdrawals";
const requestSchema = z.object({
  id:z.string().uuid(), ep:z.coerce.string(), gross_nano:z.coerce.string(), fee_nano:z.coerce.string(), net_nano:z.coerce.string(),
  address:z.string(),status:z.string(),notification_status:z.string(),created_at:z.string(),
});
export function manualWithdrawalsOpen() {
  return !!process.env["TELEGRAM_API_KEY"] && !!process.env["LOVABLE_API_KEY"];
}
async function bot(method: string, body: object) {
  if (!manualWithdrawalsOpen()) throw Error("Bot unavailable");
  const response = await fetch("https://connector-gateway.lovable.dev/telegram/" + method, {
    method:"POST", headers:{"Content-Type":"application/json",Authorization:"Bearer " + process.env["LOVABLE_API_KEY"],"X-Connection-Api-Key":process.env["TELEGRAM_API_KEY"]!},
    body:JSON.stringify(body),
  });
  const result = await response.json() as {ok?:boolean;result?:{message_id?:number};description?:string};
  if (!response.ok || !result.ok) {
    console.error("Withdrawal bot failed", response.status, result.description);
    throw Error("Administrador indisponível. Abra o bot do jogo e toque Start.");
  }
  return result.result;
}
export async function requestManualWithdrawal(userId: string, id: string, amount: number, address: string) {
  // Require the atomic limits migration even for older clients.
  await gardenRpc("ton_withdrawal_limits",{u:userId});
  const destination=withdrawalAddress(address);
  // Refuse before reserving EP if the approved recipient cannot receive the request.
  await bot("getChat",{chat_id:WITHDRAWAL_ADMIN_CHAT});
  const order=requestSchema.parse(await gardenRpc("manual_ton_withdrawal",{u:userId,req:id,amount,destination}));
  if(order.notification_status!=="pending")return order;
  const token=crypto.randomUUID();
  const claimed=await gardenRpc("claim_withdrawal_notice",{u:userId,req:id,token});
  if(!claimed)return order;
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  try {
    const reply=await bot("sendMessage",{chat_id:WITHDRAWAL_ADMIN_CHAT,text:withdrawalNotice(order)});
    if(!reply?.message_id)throw Error("Notification not confirmed");
    const saved=await supabaseAdmin.from("ton_withdrawal_requests").update({notification_status:"sent",telegram_message_id:reply.message_id}).eq("id",id).eq("user_id",userId).eq("notification_token",token);
    if(saved.error)throw Error("Notice receipt unavailable");
    return {...order,notification_status:"sent"};
  } catch(error) {
    // An uncertain send is never retried automatically: Telegram has no idempotency key.
    await supabaseAdmin.from("ton_withdrawal_requests").update({notification_status:"uncertain"}).eq("id",id).eq("user_id",userId).eq("notification_token",token);
    console.error("Manual withdrawal notification uncertain",error);
    return {...order,notification_status:"uncertain"};
  }
}