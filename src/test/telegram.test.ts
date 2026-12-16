// @vitest-environment node
import { it, expect } from "vitest";
import { verifyLaunch, telegramLogin } from "../lib/telegram.server";
it("valida o lançamento assinado do bot e respeita a janela de tempo", async () => {
  const pair = (await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"])) as CryptoKeyPair;
  const key = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const user = { id: 4321, first_name: "Bia", username: "bia_jardim" };
  const params = new URLSearchParams({
    user: JSON.stringify(user),
    auth_date: String(Math.floor(Date.now() / 1000)),
  });
  const text = "100:WebAppData\nauth_date=" + params.get("auth_date") + "\nuser=" + JSON.stringify(user);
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
