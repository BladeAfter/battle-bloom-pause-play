import phrases from "./mutabloom-locales.json";

// Columns in the phrase catalog follow this order. Portuguese uses the source text.
export const languages = [
  ["en", "English"],
  ["es", "Español"],
  ["ru", "Русский"],
  ["fr", "Français"],
  ["de", "Deutsch"],
  ["it", "Italiano"],
  ["tr", "Türkçe"],
  ["id", "Bahasa Indonesia"],
  ["vi", "Tiếng Việt"],
  ["pl", "Polski"],
  ["uk", "Українська"],
  ["nl", "Nederlands"],
  ["ja", "日本語"],
  ["ko", "한국어"],
  ["zh-CN", "简体中文"],
  ["pt-BR", "Português (Brasil)"],
] as const;
// Telegram sends short codes, Android/iOS may supply regional BCP-47 variants.
export function deviceLanguage(code?:string) {
  const base = code?.split(/[-_]/)[0]?.toLowerCase();
  return languages.find(([name])=>name.split("-")[0]===base)?.[0] ?? "en";
}
export const languageKey = "mutabloom.language";
const table: Record<string, string[]> = phrases;
export function languageIndex(code: string | null) {
  return Math.max(
    0,
    languages.findIndex(([value]) => value === code),
  );
}
export function readLanguage() {
  try {
    return languageIndex(localStorage.getItem(languageKey));
  } catch {
    return 0;
  }
}

export function translate(value: string, index: number): string {
  if (index === 15 || !value || !/\p{L}/u.test(value)) return value;
  const key = value.trim().replace(/\s+/g, " ");
  const hit = Object.prototype.hasOwnProperty.call(table, key) ? table[key]?.[index] : undefined;
  if (hit) return value.replace(value.trim(), () => hit);
  // Composite labels retain numeric values and punctuation.
  const parts = value.split(/(\s*[·•]\s*|\d+(?:[.,]\d+)?)/);
  return parts.length === 1
    ? value
    : parts.map((part, i) => (i % 2 ? part : translate(part, index))).join("");
}
