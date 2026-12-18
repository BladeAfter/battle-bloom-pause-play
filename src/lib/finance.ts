export type Policy = {
  fee: number;
  min: number;
  max: number;
  daily: number;
  withdraw: boolean;
  deposit: boolean;
};
export type Statement = Policy & {
  native:boolean;
  openDeposit:string|null;
  gramUnit:number;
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
    asset:"GRAM"|"TON";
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
export function quote(ep: bigint, bps: number, unit=100000) {
  const gross = ep * BigInt(unit),
    fee = (gross * BigInt(bps)+9999n)/10000n;
  return { gross, fee, net: gross - fee };
}
export function ton(n: bigint,asset="TON") {
  const v = n < 0n ? -n : n;
  return (
    (n < 0n ? "−" : "") +
    (v / 1000000000n).toLocaleString("pt-BR") +
    "," +
    (v % 1000000000n)
      .toString()
      .padStart(9, "0")
      .replace(/0{1,5}$/, "") +
    " "+asset
  );
}
