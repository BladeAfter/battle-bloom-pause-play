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
  progress,
  close,
  retry,
}: {
  phase: Phase;
  progress: number;
  close: () => void;
  retry: () => void;
}) {
  const [shown, setShown] = useState(progress);
  const [language, setLanguage] = useState(0);
  const effects = useRef<HTMLCanvasElement>(null);
  const exiting = phase === "reveal";
  const failed = phase === "error" || phase === "telegram";
  useEffect(() => {
    if (progress <= shown || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(progress);
      return;
    }
    // Interpolate only between milestones already reported by the game.
    const from = shown;
    const started = performance.now();
    let frame: number;
    const draw = (now: number) => {
      const fraction = Math.min(1, Math.max(0, now - started) / 240);
      setShown(Math.round(from + (progress - from) * fraction));
      if (fraction < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [progress]);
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
            aria-valuenow={shown}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="bloomChannel">
              <div className="bloomCharge" style={{ width: shown + "%" }} />
            </div>
            <strong>{shown}%</strong>
          </div>
        )}
      </div>
    </div>
  );
}
