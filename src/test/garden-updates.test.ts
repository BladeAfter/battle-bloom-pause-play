import { expect, it, vi } from "vitest";
import { WalletContractV4 } from "@ton/ton";
import { keyPairFromSeed, sign } from "@ton/crypto";
import { checkProof, challenge, proofMessage } from "../lib/proof.server";
import { quote, ton } from "../lib/finance";
import { analyze, initial, validate } from "../../.lovable/imports/mutant-garden/mutant";
import { start, act, spawn, tick, base } from "../../.lovable/imports/mutant-garden/game";
it("testnet proof binds account, operation, amount, fee and origin", () => {
  vi.stubEnv("MUTANT_TON_DOMAIN", "example.test");
  try {
    const pair = keyPairFromSeed(crypto.getRandomValues(Buffer.alloc(32)));
    const order = { id: crypto.randomUUID(), amount: 100000, fee: 1000 };
    const account = {
      address: WalletContractV4.create({
        publicKey: pair.publicKey,
        workchain: 0,
      }).address.toRawString(),
      chain: "-3",
      publicKey: pair.publicKey.toString("hex"),
    };
    const proof = {
      timestamp: Math.floor(Date.now() / 1000),
      signature: "",
      domain: { value: "example.test", lengthBytes: 12 },
      payload: challenge("user", order),
    };
    proof.signature = sign(proofMessage(account.address, proof), pair.secretKey).toString("base64");
    expect(checkProof("user", order, account, proof)).toBe(true);
    expect(checkProof("other", order, account, proof)).toBe(false);
    expect(checkProof("user", { ...order, amount: 10 }, account, proof)).toBe(false);
    expect(checkProof("user", order, { ...account, chain: "-239" }, proof)).toBe(false);
    expect(ton(quote(100000n, 1000).net)).toBe("9,0000 TON");
  } finally {
    vi.unstubAllEnvs();
  }
});
it("custom genes drive placement and burn", () => {
  const m = {
    ...initial,
    id: "test",
    owner: "owner",
    name: "Teste",
    slot: 0,
    rank: 1,
    at: 1,
    xp: 3,
  };
  const s = analyze(m, m.xp, m.rank);
  expect(s.weights.reduce((a, b) => a + b)).toBe(100000);
  expect(s.cost).toBe(32);
  expect(() => validate({ ...m, parts: [3, ...m.parts.slice(1)] }, [true])).toThrow();
  const g = start(base, 0, { growth: [], implant: [], rarity: [], mutant: m });
  act(g, 24, 1, 0);
  expect(g.p[0]!.h).toBe(s.hp);
  expect(g.power).toBe(220 - s.energy);
  spawn(g, 0);
  Object.assign(g.e[0]!, { x: 3, y: 0, h: 500 });
  for (let j = 0; j < 20; j++) tick(g);
  expect(g.e[0]!.effects.burn).toBeTruthy();
});

import { treasuryReference } from "../lib/treasury.server";
it("normaliza a referência TON e rejeita checksum inválido", () => {
  const address = WalletContractV4.create({workchain: 0, publicKey: Buffer.alloc(32, 1)}).address.toString({bounceable:false});
  expect(treasuryReference(" "+address+" ")).toBe(address);
  expect(treasuryReference(address.slice(0,-1)+(address.endsWith("A")?"B":"A"))).toBeNull();
  expect(treasuryReference("")).toBeNull();
});
