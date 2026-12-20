import { expect, it } from "vitest";
import { botCanVerify, membership } from "@/lib/community";
const user = { id: 42, is_bot: false };
it("só quem participa do chat da comunidade é aceito para a recompensa", () => {
  for (const status of ["creator", "administrator", "member"])
    expect(membership({ status, user }, "42")).toBe("member");
  expect(membership({ status: "restricted", is_member: true, user }, "42")).toBe("member");
  expect(membership({ status: "restricted", is_member: false, user }, "42")).toBe("absent");
  expect(membership({ status: "left", user }, "42")).toBe("absent");
  expect(membership({ status: "kicked", user }, "42")).toBe("absent");
});
it("resposta de outra conta, de bot ou sem dados nunca vale como participação", () => {
  expect(membership({ status: "member", user: { id: 43 } }, "42")).toBe("unavailable");
  expect(membership({ status: "member", user: { id: 42, is_bot: true } }, "42")).toBe("unavailable");
  expect(membership(null, "42")).toBe("unavailable");
  expect(membership({ status: "unknown", user }, "42")).toBe("unavailable");
});
it("a ausência só é confiável quando o bot administra o chat", () => {
  expect(botCanVerify({ status: "administrator" })).toBe(true);
  expect(botCanVerify({ status: "left" })).toBe(false);
  expect(botCanVerify(null)).toBe(false);
});
