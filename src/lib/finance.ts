export type Policy = {
  fee: number;
  min: number;
  max: number;
  daily: number;
  withdraw: boolean;
  deposit: boolean;
};
export type Statement = Policy & {
  mining?: import("./flower-mining").Mining | undefined;
  vip?: import("./vip").Vip | undefined;
  limits?: undefined | { depositedNano: string; usedNano: string };
  manualRequests?: import("./ton-withdrawals").ManualWithdrawal[];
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
// An uninstalled wallet has no credited funds; other query failures are not zero.
export function walletState(data: Statement | null, error: { code?: string } | null): Statement {
  if (!error && data) return data;
  if (error?.code === "PGRST202" || error?.code === "42883") {
    return { av: "0", ep: "0", held: "0", native: false, openDeposit: null,
      gramUnit: 100000, eligible: false, rate: 10000, events: [], admin: null,
      fee: 1000, min: 10000, max: 1000000000, daily: 0, withdraw: false, deposit: false };
  }
  throw Error("Saldos não carregados. Tente novamente.");
}
// The account ledger is shared by the lobby, wallet and Genesis purchases.
// Reading a balance never enables transfers or imports a device balance.
export function accountWalletState(account: { av: number | string; ep: number | string; held: number | string } | null): Statement {
  return {
    ...walletState(null, { code: "PGRST202" }),
    av: String(account?.av ?? 0),
    ep: String(account?.ep ?? 0),
    held: String(account?.held ?? 0),
  };
}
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
