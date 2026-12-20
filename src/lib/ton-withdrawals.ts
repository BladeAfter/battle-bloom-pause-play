import { Address } from "@ton/core";
import { quote } from "./finance";

export const WITHDRAWAL_FEE_BPS = 1000;
export const WITHDRAWAL_ADMIN_CHAT = 8118569391;
export function withdrawalQuote(ep: bigint) {
  if (ep < 0n || ep > 1000000000n) throw Error("Invalid amount");
  return quote(ep, WITHDRAWAL_FEE_BPS, 100000);
}
export function withdrawalAddress(value: string) {
  const address = Address.parse(value);
  if (address.workChain !== 0) throw Error("Invalid wallet");
  if (!Address.isRaw(value) && Address.parseFriendly(value).isTestOnly) throw Error("Mainnet required");
  return address.toString({ bounceable: false, testOnly: false, urlSafe: true });
}
export type ManualWithdrawal = {
  id: string; ep: string; gross_nano: string; fee_nano: string; net_nano: string;
  address: string; status: string; notification_status: string; created_at: string;
};
export function withdrawalNotice(o: ManualWithdrawal) {
  const amount = (n: string) => (BigInt(n) / 1000000000n).toString() + "." + (BigInt(n) % 1000000000n).toString().padStart(9, "0") + " TON";
  return ["MutaBloom — Solicitação de saque manual", "Pedido: " + o.id,
    "EP reservado: " + o.ep, "Bruto: " + amount(o.gross_nano), "Taxa 10%: " + amount(o.fee_nano),
    "Pagar líquido: " + amount(o.net_nano), "Carteira: " + o.address,
    "Pagamento manual. Nenhuma transferência foi executada pelo jogo."].join("\n");
}