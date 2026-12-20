import { expect, it } from "vitest";
import {
  languages,
  languageIndex,
  translate,
  readLanguage,
  languageKey,
} from "../lib/mutabloom-language";
import catalog from "../lib/mutabloom-locales.json";

it("defaults to English and retains a supported choice on the device", () => {
  const previous = localStorage.getItem(languageKey);
  try {
    localStorage.removeItem(languageKey);
    expect(languages[readLanguage()]![0]).toBe("en");
    expect(languageIndex("unknown")).toBe(0);
    localStorage.setItem(languageKey, "ru");
    expect(translate("Ajustes", readLanguage())).toBe("Настройки");
    expect(translate("Fase 2", 0)).toBe("Stage 2");
    expect(translate("Fase 2", languageIndex("pt-BR"))).toBe("Fase 2");
  } finally {
    if (previous === null) localStorage.removeItem(languageKey);
    else localStorage.setItem(languageKey, previous);
  }
});
it("covers all 16 language choices, including Portuguese source strings", () => {
  expect(new Set(languages.map(([id]) => id)).size).toBe(16);
  expect(Object.values(catalog).every((row) => row.length === 15 && row.every(Boolean))).toBe(true);
});
it("translates the exploration modes, composed labels and wallet withdrawal texts", () => {
  const ru = languageIndex("ru");
  for (const text of ["Terras Contaminadas", "Patrulha AFK", "Fundar colônia", "Saque manual", "Evento ativo", "Página não encontrada"])
    for (let i = 0; i < 15; i++) expect(translate(text, i), `${text} ${i}`).not.toBe(text);
  expect(translate("Equipe · 120 de poder", 0)).toBe("Team · 120 power");
  expect(translate("Alcance a fase 12", ru)).not.toContain("Alcance");
  expect(translate("Fusão Genética", languageIndex("uk"))).toBe("Генетичне злиття");
});
it("translates server refusals and each part of the victory summary", () => {
  const de = languageIndex("de");
  for (const text of ["Esta fase ainda está bloqueada", "Recursos insuficientes", "Telegram necessário", "Vitória não creditada:", "Bioenergia e +1 Semente."])
    expect(translate(text, de), text).not.toBe(text);
  expect(translate("Recursos insuficientes: são necessários 300 Biomoedas e 1 Núcleo Alfa", 0)).not.toMatch(/são|Núcleo/);
});
