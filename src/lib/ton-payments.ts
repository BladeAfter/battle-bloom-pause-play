// Approved values for real TON deposits. Changing them changes what players are charged and credited.
export const TON_CHAIN = "-239";
export const AV_PER_TON = 10000;
export const MAX_TON_DEPOSIT = 10000;
export const DEPOSIT_WINDOW_SECONDS = 1800;
export const TON_TREASURY = "UQC_7CuEw9QFCF-pbLS5OGDd_IhKL7YMr-6_QVfTpdWahXec";
export const depositComment = (id: string) => "MB:" + id;
export function depositQuote(ton: number) {
  if (!Number.isInteger(ton) || ton < 1 || ton > MAX_TON_DEPOSIT) throw Error("Valor inválido");
  return { av: ton * AV_PER_TON, nano: (BigInt(ton) * 1000000000n).toString() };
}
export type TonTransfer = {
  hash?: string;
  mc_block_seqno?: number | null;
  out_msgs?: unknown[] | null;
  in_msg?: {
    source?: string | null;
    destination?: string | null;
    value?: string | null;
    bounced?: boolean | null;
  } | null;
};
export type DepositOrder = { id: string; nano: string; address: string; treasury: string };
// A deposit counts only when the network finalized an exact, kept transfer carrying the order's own comment.
export function matchesTonDeposit(tx: TonTransfer, comment: string | null, order: DepositOrder) {
  const m = tx.in_msg;
  return (
    !!m &&
    typeof tx.mc_block_seqno === "number" &&
    tx.mc_block_seqno > 0 &&
    !tx.out_msgs?.length &&
    m.bounced !== true &&
    m.source?.toLowerCase() === order.address &&
    m.destination?.toLowerCase() === order.treasury &&
    m.value === order.nano &&
    comment === depositComment(order.id)
  );
}
