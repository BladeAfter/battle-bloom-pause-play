import { createHash } from "node:crypto";
import { WalletContractV4, WalletContractV5R1 } from "@ton/ton";
import { signVerify } from "@ton/crypto";
const hash = (s: Buffer | string) => createHash("sha256").update(s).digest();
type Order = { id: string; amount: number; fee: number; gramUnit?:number };
export function challenge(user: string, o: Order, chain = "-3") {
  return hash(JSON.stringify([chain === "-239" ? "garden-mainnet" : "garden-testnet", user, o.id, o.amount, o.fee,o.gramUnit??0])).toString("hex");
}
type Proof = {
  domain: { lengthBytes: number; value: string };
  timestamp: number;
  payload: string;
  signature: string;
};
export function proofMessage(address: string, proof: Proof) {
  const len = Buffer.alloc(4),
    ts = Buffer.alloc(8);
  len.writeUInt32LE(proof.domain.lengthBytes);
  ts.writeBigUInt64LE(BigInt(proof.timestamp));
  const message = Buffer.concat([
    Buffer.from("ton-proof-item-v2/"),
    Buffer.alloc(4),
    Buffer.from(address.slice(2), "hex"),
    len,
    Buffer.from(proof.domain.value),
    ts,
    Buffer.from(proof.payload),
  ]);
  return hash(Buffer.concat([Buffer.from([255, 255]), Buffer.from("ton-connect"), hash(message)]));
}
export function checkProof(
  user: string,
  order: Order,
  account: { address: string; publicKey: string; chain: string },
  proof: Proof,
  chain = "-3",
  expectedHost?: string,
) {
  const host = expectedHost ?? process.env["MUTANT_TON_DOMAIN"];
  if (
    !host ||
    proof.domain.value !== host ||
    proof.domain.lengthBytes !== Buffer.byteLength(host) ||
    account.chain !== chain ||
    Math.abs(Date.now() / 1000 - proof.timestamp) > 180 ||
    proof.payload !== challenge(user, order, chain)
  )
    return false;
  const publicKey = Buffer.from(account.publicKey, "hex");
  if (publicKey.length !== 32) return false;
  const supported = [
    WalletContractV4.create({ workchain: 0, publicKey }),
    WalletContractV5R1.create({
      publicKey,
      walletId: {
        networkGlobalId: chain === "-239" ? -239 : -3,
        context: { walletVersion: "v5r1", workchain: 0, subwalletNumber: 0 },
      },
    }),
  ];
  return (
    supported.some((w) => w.address.toRawString() === account.address) &&
    signVerify(
      proofMessage(account.address, proof),
      Buffer.from(proof.signature, "base64"),
      publicKey,
    )
  );
}
