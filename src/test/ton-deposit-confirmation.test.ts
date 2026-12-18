// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Address, beginCell, type Transaction } from "@ton/core";
import { matchesTonPayment } from "@/lib/ton-payments.server";
import type { TonOrder } from "@/lib/ton-payments";

const id = "aabbccdd-1234-4567-8899-aabbccddeeff";
const source = "0:" + "1".repeat(64), destination = "0:" + "2".repeat(64);
const now = Date.parse("2026-12-18T20:00:00Z");
const order: TonOrder = { id, user_id: id, kind: "deposit", status: "pending",
  address: source, treasury: destination, nano: "1000000000", created_at: new Date(now - 60000).toISOString() };
function payment(comment = "MB:" + id): Transaction {
  // Only the fields read by the receipt verifier are needed in this fixture.
  return { lt: 100n, now: now / 1000 - 1, endStatus: "active",
    description: { type: "generic", aborted: false, destroyed: false,
      computePhase: { type: "vm", success: true, exitCode: 0 } },
    inMessage: { info: { type: "internal", bounced: false, src: Address.parse(source),
      dest: Address.parse(destination), value: { coins: 1000000000n } },
      body: beginCell().storeUint(0, 32).storeStringTail(comment).endCell() },
  } as unknown as Transaction;
}
describe("depósitos por comentário, sem espera artificial", () => {
  it("aceita depósito confirmado há um segundo, sem buffer de dois minutos", () => {
    expect(matchesTonPayment(payment(), order, 100n, now)).toBe(true);
  });
  it("não credita transação ainda fora do estado confirmado da masterchain", () => {
    expect(matchesTonPayment(payment(), order, 99n, now)).toBe(false);
  });
  it("exige o comentário exato da ordem, não apenas a carteira correta", () => {
    expect(matchesTonPayment(payment("MB:outra-ordem"), order, 100n, now)).toBe(false);
    expect(matchesTonPayment(payment(""), order, 100n, now)).toBe(false);
  });
  it("recusa valor incorreto mesmo com comentário correto", () => {
    expect(matchesTonPayment(payment(), { ...order, nano: "2000000000" }, 100n, now)).toBe(false);
  });
  it("recusa remetente incorreto mesmo com comentário correto", () => {
    expect(matchesTonPayment(payment(), { ...order, address: "0:" + "3".repeat(64) }, 100n, now)).toBe(false);
  });
  it("recusa transações abortadas", () => {
    const tx = payment();
    if (tx.description.type === "generic") tx.description.aborted = true;
    expect(matchesTonPayment(tx, order, 100n, now)).toBe(false);
  });
});