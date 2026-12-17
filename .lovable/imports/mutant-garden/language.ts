import {
  languages,
  languageKey,
  languageIndex,
  readLanguage,
  translate,
} from "../../../src/lib/mutabloom-language";
export { languages };
let index = readLanguage();
export const locale = () => languages[index]![0];
export const t = (text: string) => translate(text, index);
function update(next: number) {
  index = next;
  document.documentElement.lang = locale();
}
if (typeof document !== "undefined") update(index);
export function chooseLanguage(code: string) {
  update(languageIndex(code));
  try {
    localStorage.setItem(languageKey, locale());
  } catch {
    /* Session only in restricted webviews. */
  }
}
if (typeof window !== "undefined")
  window.addEventListener("storage", (e) => {
    if (e.key === languageKey) update(languageIndex(e.newValue));
  });
