import { languageIndex, translate } from "./mutabloom-language";
export const referralLink = (code: string) => "https://t.me/mutabloombot?startapp=ref_" + code;
export function invitation(code: string, language: string) {
  const lines = [
    "🌱 Junte-se ao Muta Bloom!",
    "Descubra plantas mutantes, crie mutações genéticas poderosas, monte sua equipe e conquiste batalhas épicas.",
    "Entre na minha Bloom Alliance e comece sua aventura!",
    "Evolua. Sofra mutações. Conquiste.",
  ];
  return [...lines.map((s) => translate(s, languageIndex(language))), referralLink(code)].join(
    "\n\n",
  );
}
