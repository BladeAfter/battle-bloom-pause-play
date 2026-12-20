import { useEffect, useState } from "react";
import { readLanguage, translate } from "@/lib/mutabloom-language";

// English on the server and first paint; the saved language applies after hydration.
export function useT() {
  const [language, setLanguage] = useState(0);
  useEffect(() => setLanguage(readLanguage()), []);
  return (text: string) => translate(text, language);
}
