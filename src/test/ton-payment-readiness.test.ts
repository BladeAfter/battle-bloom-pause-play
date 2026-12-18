import { describe, expect, it } from "vitest";
import { depositQuote, realTransfersReady, withdrawalNano } from "@/lib/ton-payments";

describe("liberação de transferências reais", () => {
  it("não libera pagamentos apenas por conectar o serviço ou ativar a carteira", () => {
    expect(realTransfersReady(undefined, "active")).toBe(false);
    expect(realTransfersReady("false", "active")).toBe(false);
  });
  it("exige carteira ativa mesmo quando há liberação explícita", () => {
    expect(realTransfersReady("true", "uninitialized")).toBe(false);
    expect(realTransfersReady("true", "active")).toBe(true);
  });
  it("mantém a conversão aprovada de 1 TON para 10.000 AV", () => {
    expect(depositQuote(1)).toEqual({ av: 10000, nano: "1000000000" });
  });
  it("mantém a conversão aprovada de 10.000 EP para 1 TON", () => {
    expect(withdrawalNano(10000)).toBe("1000000000");
  });
});