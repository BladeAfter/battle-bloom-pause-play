export type Policy = {
  fee: number;
  min: number;
  max: number;
  daily: number;
  withdraw: boolean;
  deposit: boolean;
};
export type Statement = Policy & {
  av: string;
  ep: string;
  held: string;
  eligible: boolean;
  rate: number;
  events: {
    id: string;
    ref: string;
    at: string;
    kind: string;
    hash: string | null;
    av: string;
    ep: string;
    nano: string;
  }[];
  admin: null | {
    treasuryReference?: string | null;
    reserve: string;
    ep: string;
    pending: number;
    fees: string;
    deposits: string;
    withdrawn: string;
  };
};
export function quote(ep: bigint, bps: number) {
  const gross = ep * 100000n,
    fee = ep * 10n * BigInt(bps);
  return { gross, fee, net: gross - fee };
}
export function ton(n: bigint) {
  const v = n < 0n ? -n : n;
  return (
    (n < 0n ? "−" : "") +
    (v / 1000000000n).toLocaleString("pt-BR") +
    "," +
    (v % 1000000000n)
      .toString()
      .padStart(9, "0")
      .replace(/0{1,5}$/, "") +
    " TON"
  );
}
