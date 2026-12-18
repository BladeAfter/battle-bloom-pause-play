import { useEffect, useRef, useState } from "react";
import { readLanguage, translate } from "@/lib/mutabloom-language";
import { illuminate } from "./helixScene";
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
  close,
  retry,
}: {
  phase: Phase;
  close: () => void;
  retry: () => void;
}) {
  const [language, setLanguage] = useState(0);
  const effects = useRef<HTMLCanvasElement>(null);
  const exiting = phase === "reveal";
  const failed = phase === "error" || phase === "telegram";
  useEffect(() => setLanguage(readLanguage()), [phase]);
  useEffect(() => illuminate(effects.current!, exiting), [exiting]);
  return (
    <div
      className="awakening"
      data-reveal={exiting}
      onAnimationEnd={(event) => {
        if (event.animationName === "bloomReveal" && exiting) close();
      }}
    >
      <div className="bloomStage" aria-hidden="true">
        <div className="bloomPlate" />
        <canvas ref={effects} />
      </div>
      <div className="bloomOpening">
        <div>
          <img alt="Muta Bloom" src="/bloom/mutabloom.webp" fetchPriority="high" />
        </div>
        <span>EVOLUTION HAS NO LIMITS</span>
      </div>
      <div className="bloomSignal">
        <p role="status">{translate(messages[phase], language)}</p>
        {failed ? (
          <button onClick={retry}>{translate("Tentar novamente", language)}</button>
        ) : (
          <i aria-hidden="true">◇</i>
        )}
      </div>
    </div>
  );
}
