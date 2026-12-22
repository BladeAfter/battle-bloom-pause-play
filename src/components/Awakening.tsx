import { useEffect, useState } from "react";
import { miniApp } from "@/lib/telegram";
import { deviceLanguage, languageIndex, languageKey, readLanguage, translate } from "@/lib/mutabloom-language";

import "./awakening.css";

const messages = {
  identify: "Identificando assinatura genética...",
  sync: "Sincronizando organismo...",
  restore: "Recuperando evolução...",
  garden: "Restaurando ecossistema...",
  prepare: "Preparando o despertar...",
  reveal: "Preparando o despertar...",
  error: "Não foi possível atualizar a conta",
  telegram: "Verificação indisponível. Reabra o jogo pelo Telegram ou fale com o bot.",
};
export type Phase = keyof typeof messages;

export function Awakening({
  phase,
  progress,
  close,
  retry,
}: {
  phase: Phase;
  progress: number;
  close: () => void;
  retry: () => void;
}) {
  const [language, setLanguage] = useState(0);
  const failed = phase === "error" || phase === "telegram";
  useEffect(() => {
    try {
      if (localStorage.getItem(languageKey)) return setLanguage(readLanguage());
    } catch { /* WebView storage disabled */ }
    setLanguage(languageIndex(deviceLanguage(miniApp()?.initDataUnsafe?.user?.language_code || navigator.language)));
  }, [phase]);
  useEffect(() => {
    if (phase === "reveal") close();
  }, [phase, close]);
  return (
    <div className="awakening">
      <div className="bloomOpening">
        <div>
          <img alt="Muta Bloom" src="/bloom/lite/mutabloom.webp" fetchPriority="high" />
        </div>
        <span>EVOLUTION HAS NO LIMITS</span>
      </div>
      <div className="bloomSignal">
        <p role="status">{translate(messages[phase], language)}</p>
        {failed ? (
          <button onClick={retry}>{translate("Tentar novamente", language)}</button>
        ) : (
          <div
            className="bloomGauge"
            role="progressbar"
            aria-label={translate(messages[phase], language)}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="bloomChannel">
              <div className="bloomCharge" style={{ width: progress + "%" }} />
            </div>
            <strong>{progress}%</strong>
          </div>
        )}
      </div>
    </div>
  );
}
