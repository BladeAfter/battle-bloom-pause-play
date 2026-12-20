import React from "react";
import { vipGoals, type Vip } from "../../../src/lib/vip";
import { locale, t } from "./language";

function Crown() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 40">
      <defs>
        <linearGradient id="royalMetal" x2=".28" y2="1">
          <stop stopColor="#fffada" />
          <stop offset=".33" stopColor="#ffbf26" />
          <stop offset=".61" stopColor="#fff492" />
          <stop offset=".85" stopColor="#c66108" />
          <stop offset="1" stopColor="#ffdc58" />
        </linearGradient>
      </defs>
      <path
        fill="url(#royalMetal)"
        stroke="#813907"
        strokeWidth="1.4"
        d="M3 10 16 18 24 3 32 18 45 10 38 34Q24 40 10 34Z"
      />
      <path fill="#a63505" d="m6 14 10 7-4 8zm36 0-10 7 4 8zM12 31q12 4 24 0v2q-12 4-24 0" />
      <path stroke="#fff396" strokeWidth="2" fill="var(--gem)" d="m24 11 7 10-7 9-7-9z" />
      <path fill="#fff" opacity=".8" d="m24 14-5 7h5z" />
      {[4, 24, 44].map((x) => (
        <circle key={x} cx={x} cy={x === 24 ? 4 : 10} r="3.2" fill="#ffef77" stroke="#994402" />
      ))}
    </svg>
  );
}

export function VipBadge({ vip, wallet }: { vip: Vip | null; wallet: () => void }) {
  const sheet = React.useRef<HTMLDialogElement>(null);
  const level = vip?.level ?? 0;
  const total = vip
    ? new Intl.NumberFormat(locale(), { maximumFractionDigits: 9 }).format(Number(vip.total) / 1e9)
    : "";
  const names = ["AFK", "Jade", "Solar", "Aurora", "Supernova"];
  return (
    <div className="royal" data-level={level}>
      <button
        className="royal-tab"
        aria-haspopup="dialog"
        onClick={() => sheet.current?.showModal()}
      >
        <Crown />
        <b>VIP {vip ? level : ""}</b>
        <i aria-hidden="true">›</i>
      </button>
      <dialog className="royal-sheet" ref={sheet} aria-label="VIP">
        <button
          className="royal-close"
          aria-label={t("Fechar")}
          onClick={() => sheet.current?.close()}
        >
          ×
        </button>
        <h2>VIP {vip ? level : ""}</h2>
        {vip && (
          <>
            <strong>
              {total} {vip.next ? "/ " + vip.next : "· MAX"} {vip.unit}
            </strong>
            <progress aria-label="VIP" max={100} value={vip.percent} />
          </>
        )}
        <p>
          {t(
            "VIP 1 inicia a patrulha após a primeira vitória e coleta os ciclos ao entrar. Os demais níveis liberam temas da carteira.",
          )}
        </p>
        {vip &&
          vipGoals.map((goal, i) => (
            <div className="royal-row" key={goal} data-earned={level > i}>
              <b>VIP {i + 1}</b>
              <span>{names[i]}</span>
              <span>
                {goal} {vip.unit} {level > i ? "✓" : ""}
              </span>
            </div>
          ))}
        <button
          className="royal-go"
          onClick={() => {
            sheet.current?.close();
            wallet();
          }}
        >
          {t("Carteira")}
        </button>
      </dialog>
    </div>
  );
}
