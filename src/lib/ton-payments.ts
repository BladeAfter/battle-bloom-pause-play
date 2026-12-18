export const TON_CHAIN = "-239" as const;
export const AV_PER_TON = 10000;
export const NANO_PER_EP = 100000;
export const TON_TREASURY = "UQC_7CuEw9QFCF-pbLS5OGDd_IhKL7YMr-6_QVfTpdWahXec";
// Connecting a reader or initializing a wallet must not release unfinished payment flows.
export function realTransfersReady(released: string | undefined, walletState: string) {
  return released === "true" && walletState === "active";
}
export function depositQuote(tons: number) {
  if (!Number.isSafeInteger(tons) || tons < 1 || tons > 10000) throw Error("Quantidade inválida");
  return { av: tons * AV_PER_TON, nano: (BigInt(tons) * 1000000000n).toString() };
}
export function withdrawalNano(ep: number) {
  if (!Number.isSafeInteger(ep) || ep < 1 || ep > 1000000000) throw Error("Quantidade inválida");
  return (BigInt(ep) * BigInt(NANO_PER_EP)).toString();
}
export type TonOrder = { id: string; user_id: string; kind: "deposit" | "withdraw"; status: string; address: string; treasury: string; nano: string; created_at: string };
