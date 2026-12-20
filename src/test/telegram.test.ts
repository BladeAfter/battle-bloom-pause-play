// @vitest-environment node
import { it, expect } from "vitest";
import { verifyLaunch, telegramLogin } from "../lib/telegram.server";
it("valida o lançamento assinado do bot e respeita a janela de tempo", async () => {
  const pair = (await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const key = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const user = { id: 4321, first_name: "Bia", username: "bia_jardim" };
  const params = new URLSearchParams({
    user: JSON.stringify(user),
    auth_date: String(Math.floor(Date.now() / 1000)),
  });
  const text =
    "100:WebAppData\nauth_date=" + params.get("auth_date") + "\nuser=" + JSON.stringify(user);
  const sig = await crypto.subtle.sign("Ed25519", pair.privateKey, new TextEncoder().encode(text));
  params.set("signature", Buffer.from(sig).toString("base64url"));
  await expect(verifyLaunch(params.toString(), "100", key)).resolves.toEqual(user);
  await expect(verifyLaunch(params.toString(), "101", key)).rejects.toThrow();
  params.set("auth_date", "0");
  await expect(verifyLaunch(params.toString(), "100", key)).rejects.toThrow();
});
it("sem ID configurado, não inicia uma conta", async () => {
  const bot = process.env["TELEGRAM_BOT_ID"];
  try {
    delete process.env["TELEGRAM_BOT_ID"];
    expect(await telegramLogin("")).toBeNull();
  } finally {
    if (bot !== undefined) process.env["TELEGRAM_BOT_ID"] = bot;
  }
});

import { invitationFromLaunch } from "../lib/telegram.server";
import { hasBloomTag } from "../lib/ambassador.server";

it("binds the invitation to the signed start parameter and rejects substitution", async () => {
  const pair = (await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const key = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    start_param: "ref_PZKZRQWP",
    user: JSON.stringify({ id: 1, first_name: "Test" }),
  });
  const message = "100:WebAppData\n" + Array.from(params, ([k, v]) => k + "=" + v).join("\n");
  params.set(
    "signature",
    Buffer.from(
      await crypto.subtle.sign("Ed25519", pair.privateKey, new TextEncoder().encode(message)),
    ).toString("base64url"),
  );
  expect((await verifyLaunch(params.toString(), "100", key)).id).toBe(1);
  expect(invitationFromLaunch(params.toString())).toBe("PZKZRQWP");
  params.set("start_param", "ref_AABBCCDD");
  await expect(verifyLaunch(params.toString(), "100", key)).rejects.toThrow();
  expect(invitationFromLaunch("startapp=ref_PZKZRQWP")).toBeNull();
  expect(invitationFromLaunch("start_param=ref_PZKZRQWPx")).toBeNull();
});
it("accepts only the complete ambassador tag in display names", () => {
  for (const name of ["#mutabloom Allan", "Allan 🌱 #MutaBloom", "Allan #MUTABLOOM"])
    expect(hasBloomTag(name)).toBe(true);
  expect(hasBloomTag("Allan", "#MutaBloom")).toBe(true);
  for (const name of [
    "#MutaBloomFake",
    "fake#MutaBloom",
    "##MutaBloom",
    "#MutaBloom_",
    "#MutaBloomый",
  ])
    expect(hasBloomTag(name)).toBe(false);
});
import { invitation, referralLink } from "../lib/invitation";
it("places the official deep link last in the English invitation", () => {
  const link = "https://t.me/mutabloombot?startapp=ref_PZKZRQWP";
  expect(referralLink("PZKZRQWP")).toBe(link);
  expect(invitation("PZKZRQWP", "en")).toBe(
    "🌱 Join Muta Bloom!\n\nDiscover mutant plants, create powerful genetic mutations, build your team and conquer epic battles.\n\nJoin my Bloom Alliance and begin your adventure!\n\nEvolve. Mutate. Conquer.\n\n" +
      link,
  );
});

import { createHmac } from "node:crypto";
import { vi } from "vitest";
it("valida lançamentos com hash sem assinatura e recusa alterações de identidade", async () => {
  const token = "100:fixture";
  vi.stubEnv("TELEGRAM_BOT_TOKEN", token);
  try {
    const date = String(Math.floor(Date.now() / 1000));
    const user = JSON.stringify({ id: 10, first_name: "Ana" });
    const secret = createHmac("sha256", "WebAppData").update(token).digest();
    const hash = createHmac("sha256", secret)
      .update("auth_date=" + date + "\nuser=" + user)
      .digest("hex");
    const params = new URLSearchParams({ user, auth_date: date, hash });
    expect((await verifyLaunch(params.toString(), "100")).id).toBe(10);
    await expect(verifyLaunch(params.toString(), "101")).rejects.toThrow();
    params.set("user", JSON.stringify({ id: 99, first_name: "Ana" }));
    await expect(verifyLaunch(params.toString(), "100")).rejects.toThrow();
  } finally {
    vi.unstubAllEnvs();
  }
});

import { rankingStamp } from "../lib/telegram.server";
it("não aceita um bot nem quando a abertura tem assinatura válida", async () => {
  const pair = (await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const key = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  for (const is_bot of [true, false]) {
    const params = new URLSearchParams({
      auth_date: String(Math.floor(Date.now() / 1000)),
      user: JSON.stringify({ id: 4321, first_name: "Jardim", is_bot }),
    });
    const message = "100:WebAppData\n" + Array.from(params, ([k, v]) => k + "=" + v).join("\n");
    const sig = await crypto.subtle.sign(
      "Ed25519",
      pair.privateKey,
      new TextEncoder().encode(message),
    );
    params.set("signature", Buffer.from(sig).toString("base64url"));
    const verified = verifyLaunch(params.toString(), "100", key);
    if (is_bot) await expect(verified).rejects.toThrow();
    else expect((await verified).id).toBe(4321);
  }
});
it("reinicia a classificação apenas na primeira abertura verificada", () => {
  const now = Date.now();
  expect(rankingStamp(undefined, now)).toBe(now);
  expect(rankingStamp(0, now)).toBe(now);
  expect(rankingStamp(now, now + 20000)).toBe(now);
});
