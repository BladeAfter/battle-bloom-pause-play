import React from "react";
import { remaining, timer, type Season } from "./incubation";
import { flowerArt } from "./botanical";
import { seeds } from "./game";
import { t, locale } from "./language";
import { growthTime, journeySteps, nextGift, type JourneyCommand } from "../../../src/lib/journey";

export function JourneyScreen({
  state: s,
  command,
  go,
  close,
}: {
  state: Season | null;
  command: (a: JourneyCommand) => Promise<void>;
  go: (key: string) => void;
  close: () => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [failed, fail] = React.useState(false);
  const [reward, show] = React.useState("");
  const left = s ? remaining(s) : 0;
  const day = s?.unlocked ?? 0;
  const free = s?.available && !s.substitute && !s.claimed.includes(1);
  function prize(day: number) {
    return t(day === 1 && s?.substitute ? "2 DNA" : journeySteps[day - 1]![1]);
  }
  async function run(a: JourneyCommand) {
    if (busy) return;
    setBusy(true);
    fail(false);
    show("");
    try {
      await command({ ...a, language: locale() });
      if (a.op === "claim" && a.day) show(prize(a.day));
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  React.useEffect(() => {
    if (!reward && !failed) return;
    const timeout = setTimeout(() => {
      show("");
      fail(false);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [reward, failed]);
  const seen = s?.scout != null;
  const open = s?.claimed.includes(7);
  const due = s ? nextGift(s) : 0;
  React.useEffect(() => {
    if (!s || busy || day === 7 || !s.available) return;
    const delay = s.won + day * 86400000 - s.now - (performance.now() - s.received);
    const token = setTimeout(
      () => void command({ op: "read" }).catch(() => fail(true)),
      Math.max(delay + 500, 1000),
    );
    return () => clearTimeout(token);
  }, [busy, command, day, s]);
  return (
    <section className="sprout-route" role="dialog" aria-modal="true" aria-labelledby="trail-title">
      <header>
        <button onClick={close} aria-label={t("Voltar")}>
          ‹
        </button>
        <h2 id="trail-title">{s?.available ? t("Jornada do Guardião") : t("Incubadora")}</h2>
        <button
          disabled={busy}
          aria-label={t("Atualizar")}
          onClick={() => void run({ op: "read" })}
        >
          ↻
        </button>
      </header>
      <div className="sprout-scroll">
        {s && (
          <>
            <div className="sprout-cradle">
              <div className={"sprout-orb " + (seen ? "bloomed" : "")}>
                {seen ? (
                  <i style={flowerArt(s.scout!)} />
                ) : (
                  <svg width="58" height="67" viewBox="0 0 64 80" aria-hidden="true">
                    <path
                      fill="#7dfcb1"
                      d="M32 54Q25 24 6 22Q7 44 32 54M30 48Q31 13 58 8Q61 39 30 48"
                    />
                    <path fill="#fff6b2" d="M31 39C2 61 20 76 31 76S61 61 31 39" />
                    <path fill="none" stroke="#336c53" strokeWidth="3" d="M31 61Q27 44 50 21" />
                  </svg>
                )}
              </div>
              <div>
                <h3>{seen ? t(seeds[s.scout!]![1]) : t("Semente misteriosa")}</h3>
                {seen ? (
                  <p>{t("Sua companhia aponta a próxima fileira na campanha. Não minera EP.")}</p>
                ) : left > 0 ? (
                  <>
                    <p>{t("Cresce mesmo com o jogo fechado.")}</p>
                    <progress max={growthTime} value={growthTime - left} /> <b>{timer(left)}</b>
                  </>
                ) : (
                  <button disabled={busy} onClick={() => void run({ op: "hatch" })}>
                    {t("Revelar companhia")}
                  </button>
                )}
              </div>
            </div>
            {s.available && (
              <>
                {free && (
                  <div className="sprout-train">
                    <h3>{t("Primeira evolução grátis")}</h3>
                    <p>
                      {t(
                        s?.choices?.length
                          ? "Escolha uma planta para evoluir."
                          : "Aguarde a equipe voltar.",
                      )}
                    </p>
                    <div>
                      {([0, 5] as const)
                        .filter((id) => s.choices?.includes(id))
                        .map((id) => (
                          <button
                            key={id}
                            disabled={busy}
                            onClick={() => void run({ op: "claim", day: 1, species: id })}
                          >
                            <i style={flowerArt(id)} />
                            <span>
                              {t(seeds[id]![1])}
                              <small>1 → 2</small>
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
                <div className="sprout-stat">
                  <strong>{s.claimed.length}/7</strong>
                  <span>{t("Um objetivo por dia. Os anteriores não expiram.")}</span>
                  {open && <Aurora />}
                </div>
                <ol>
                  {journeySteps.map(([name, , target], i) => {
                    const n = i + 1,
                      paid = s.claimed.includes(n),
                      locked = n > day,
                      ready = !paid && !locked && s.done[i];
                    return (
                      <li key={n} data-active={due === n} data-paid={paid}>
                        <b>{paid ? "✓" : n}</b>
                        <span>
                          {t(name)}
                          <small>
                            {prize(n)}
                            {n === 1 && s.trained != null && s.trained >= 0
                              ? " · " + t(seeds[s.trained]![1])
                              : ""}
                          </small>
                        </span>
                        {paid ? (
                          <small>{t("Coletado")}</small>
                        ) : locked ? (
                          <small>
                            {t("Dia")} {n}
                          </small>
                        ) : n === 1 && free ? (
                          <small>↑</small>
                        ) : ready ? (
                          <button disabled={busy} onClick={() => void run({ op: "claim", day: n })}>
                            {t("Coletar")}
                          </button>
                        ) : n === 7 ? (
                          <small>{s.claimed.length}/6</small>
                        ) : (
                          <button
                            disabled={busy}
                            onClick={() => {
                              close();
                              go(target);
                            }}
                          >
                            {t("Ir")}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
            {s.available && (s.canNotify || s.reminders) && (
              <button
                className="sprout-remind"
                disabled={busy}
                aria-pressed={s.reminders}
                onClick={() => void run({ op: s.reminders ? "disable" : "enable" })}
              >
                {s.reminders ? t("Desativar avisos") : t("Receber avisos no Telegram")}
                <small>{t("Semente pronta e expedições. Até um aviso por dia.")}</small>
              </button>
            )}
            <button
              className="sprout-remind"
              onClick={() => {
                close();
                go("checkin");
              }}
            >
              {t("Check-in")}
            </button>
          </>
        )}
        {!s && (
          <button disabled={busy} onClick={() => void run({ op: "read" })}>
            {t("Tentar novamente")}
          </button>
        )}
      </div>
      {(failed || reward || busy) && (
        <output>{busy ? "…" : failed ? t("Dados indisponíveis") : "✓ " + reward}</output>
      )}
    </section>
  );
}
export function Aurora() {
  return (
    <svg className="aurora" viewBox="-32 -32 64 64" aria-label={t("Flor da Aurora")}>
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={"rotate(" + a + ")"}>
          <path fill="#85ffce" stroke="#f9e9b2" d="M0 1Q-15-15 0-29Q15-15 0 1Z" />
          <path fill="#795bee" d="M0 0Q-8-8 0-21Q8-8 0 0Z" />
        </g>
      ))}
      <circle r="7" fill="#ffcd50" stroke="white" />
    </svg>
  );
}
