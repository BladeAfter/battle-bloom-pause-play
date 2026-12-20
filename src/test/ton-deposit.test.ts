// @vitest-environment node
import { describe, expect, it } from "vitest";
import { AV_PER_TON, TON_CHAIN, depositQuote, matchesTonDeposit } from "@/lib/ton-payments";

const order = { id: "3f0c9f5e-5a55-4a4e-9d0f-0a6f6f1f2b11", nano: "2000000000", address: "0:" + "a".repeat(64), treasury: "0:" + "b".repeat(64) };
const tx = () => ({
  hash: "x", mc_block_seqno: 10, out_msgs: [],
  in_msg: { source: order.address.toUpperCase().replace("0:", "0:"), destination: order.treasury.toUpperCase(), value: order.nano, bounced: false },
});
const note = "MB:" + order.id;

describe("depósito real em TON", () => {
  it("credita 10.000 AV por 1 TON na rede principal", () => {
    expect(TON_CHAIN).toBe("-239");
    expect(AV_PER_TON).toBe(10000);
    expect(depositQuote(1)).toEqual({ av: 10000, nano: "1000000000" });
    expect(depositQuote(5)).toEqual({ av: 50000, nano: "5000000000" });
    expect(() => depositQuote(0)).toThrow();
    expect(() => depositQuote(1.5)).toThrow();
  });
  it("reconhece o depósito pelo comentário único do pedido", () => {
    expect(matchesTonDeposit(tx(), note, order)).toBe(true);
  });
  it("não credita comentário de outro pedido, valor diferente ou outra carteira", () => {
    expect(matchesTonDeposit(tx(), "MB:" + order.id.replace("3", "4"), order)).toBe(false);
    expect(matchesTonDeposit(tx(), null, order)).toBe(false);
    expect(matchesTonDeposit({ ...tx(), in_msg: { ...tx().in_msg, value: "1999999999" } }, note, order)).toBe(false);
    expect(matchesTonDeposit({ ...tx(), in_msg: { ...tx().in_msg, source: "0:" + "c".repeat(64) } }, note, order)).toBe(false);
    expect(matchesTonDeposit({ ...tx(), in_msg: { ...tx().in_msg, destination: "0:" + "c".repeat(64) } }, note, order)).toBe(false);
  });
  it("não credita transferência ainda não confirmada ou devolvida", () => {
    expect(matchesTonDeposit({ ...tx(), mc_block_seqno: null }, note, order)).toBe(false);
    expect(matchesTonDeposit({ ...tx(), out_msgs: [{}] }, note, order)).toBe(false);
    expect(matchesTonDeposit({ ...tx(), in_msg: { ...tx().in_msg, bounced: true } }, note, order)).toBe(false);
  });
});
