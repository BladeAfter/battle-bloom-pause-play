import { describe, expect, it } from "vitest";
import { accountWalletState, walletState } from "@/lib/finance";

describe("saldo real de AV e EP", () => {
  it("usa os 45.000 AV restantes da conta após as invocações, sem liberar transferências", () => {
    const state = accountWalletState({ av: 45000, ep: 0, held: 0 });
    expect(state.av).toBe("45000");
    expect(state.ep).toBe("0");
    expect(state.deposit).toBe(false);
    expect(state.withdraw).toBe(false);
  });
  it("mostra zero para uma conta sem saldo e preserva EP e reservas oficiais", () => {
    expect(accountWalletState(null).av).toBe("0");
    expect(accountWalletState({ av: 0, ep: "10000", held: "3000" })).toMatchObject({ av: "0", ep: "10000", held: "3000" });
  });
  it("mostra zero quando não existe operação que credite AV ou EP", () => {
    const state = walletState(null, { code: "PGRST202" });
    expect(state.av).toBe("0");
    expect(state.ep).toBe("0");
    expect(state.deposit).toBe(false);
    expect(state.withdraw).toBe(false);
  });
  it("preserva exatamente os saldos creditados, inclusive zero e inteiros grandes", () => {
    const state = { ...walletState(null, { code: "PGRST202" }), av: "9007199254740993", ep: "0" };
    expect(walletState(state, null)).toEqual(state);
  });
  it("não converte falhas de acesso ou rede em saldo zero", () => {
    expect(() => walletState(null, { code: "42501" })).toThrow("Saldos não carregados");
    expect(() => walletState(null, null)).toThrow("Saldos não carregados");
  });
});