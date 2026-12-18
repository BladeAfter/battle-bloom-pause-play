import { Editor, type EditorProps } from "./editor.tsx";
import { Reaction } from "./reaction.tsx";
import React from "react";
import {
  fee,
  incubationMs,
  pairing,
  recipes,
  title,
  form,
  type Pair,
  type Finding,
} from "./fusion.ts";
import { rarities, plantStats } from "./genetics.ts";
import { seeds } from "./game.ts";
import { colors } from "./plant-anatomy.ts";
const traits: Record<number, string> = {
  0: "Queimadura",
  1: "Gelo",
  2: "Corrente elétrica",
  6: "Mordida",
  18: "Veneno",
};
function portrait(i: number) {
  return (
    <span
      className="portrait"
      style={{ backgroundPosition: (i % 6) * 20 + "% " + (Math.floor(i / 6) * 100) / 3 + "%" }}
    />
  );
}
export function specimen(f: Finding) {
  const n = form(f);
  return n < 0 ? (
    portrait(f.kind)
  ) : (
    <span
      className="portrait specimen"
      style={{ backgroundPosition: (n % 3) * 50 + "% " + Math.floor(n / 3) * 100 + "%" }}
    />
  );
}
export function Bench({
  editor,
  dna,
  ranks,
  owned,
  findings,
  pending,
  start,
  close,
  collection,
  team,
  busy,
}: {
  editor: EditorProps;
  dna: number;
  ranks: number[];
  owned: number[];
  findings: Finding[];
  pending?: Finding | undefined;
  start: (p: Pair) => Promise<void>;
  close: () => void;
  collection: (i: number) => void;
  team: () => void;
  busy: boolean;
}) {
  const [custom, switchTab] = React.useState(false);
  const [slots, set] = React.useState([-1, -1]);
  const [drawer, open] = React.useState(-1);
  const [error, report] = React.useState("");
  const [inspect, view] = React.useState<Finding>();
  const result = pending ?? inspect;
  const ids = result ? [result.a, result.b] : slots;
  const pair = pairing(ids[0]!, ids[1]!, ranks);
  // Start the presentation after the server response. Reopening uses the saved experiment clock.
  const [origin, setOrigin] = React.useState(() =>
    pending ? Math.min(Date.now(), pending.at) : 0,
  );
  React.useLayoutEffect(() => {
    if (!pending) return;
    setOrigin((previous) => previous || Date.now());
  }, [pending?.at]);
  const elapsed = pending ? (origin ? Date.now() - origin : 0) : inspect ? incubationMs : 0;
  const revealed = result && elapsed >= incubationMs;
  const rising = result && result.rank > result.base;
  const unavailable = (kind: number) =>
    findings.some((f) => f.kind === kind) || (kind !== 6 && owned.includes(kind));
  const options = owned.filter((i) =>
    recipes.some(
      (r) =>
        !unavailable(r.kind) &&
        [r.a, r.b].includes(i) &&
        (slots[1 - drawer] === -1 ||
          ([r.a, r.b].includes(slots[1 - drawer]!) && slots[1 - drawer] !== i)),
    ),
  );
  const stage = result
    ? revealed
      ? "reveal"
      : elapsed < 900
        ? "feed"
        : elapsed < 2850
          ? "mix"
          : "vent"
    : "idle";
  const color = (i: number) => colors[i] ?? "#83ebef";
  const odds = pair?.odds;
  const r = result && rarities[result.rank]!;
  const seed = result && seeds[result.kind]!;
  const stats =
    seed &&
    result &&
    plantStats(
      { growth: [], implant: [], rarity: Array(result.kind + 1).fill(result.rank) },
      result.kind,
      seed[4],
      seed[6],
    );
  return (
    <section className="workshop">
      <div className={custom ? "bench editing" : "bench"}>
        <div className="lab-top">
          <button disabled={busy} aria-label="Fechar laboratório" onClick={close}>
            ×
          </button>
          <strong>Laboratório</strong>
          <b>{dna} DNA</b>
        </div>
        <div className="lab-modes">
          <button aria-pressed={!custom} onClick={() => switchTab(false)}>
            Fusão Genética
          </button>
          <button
            aria-pressed={custom}
            disabled={busy || !!pending}
            onClick={() => switchTab(true)}
          >
            Gênese Mutante
          </button>
        </div>
        {custom ? (
          <Editor {...editor} />
        ) : (
          <>
            <div className="machine">
              <div
                className={
                  "capsule " +
                  stage +
                  (revealed && rising ? " upgrade" : "") +
                  (result?.kind === 6 && result.rank - result.base === 2 ? " unstable" : "")
                }
                style={
                  {
                    "--a": color(ids[0]!),
                    "--b": color(ids[1]!),
                    "--glow": revealed ? r?.color : "#9fffff",
                  } as React.CSSProperties
                }
              >
                {pending && origin > 0 && (
                  <Reaction
                    start={origin}
                    a={color(pending.a)}
                    b={color(pending.b)}
                    upgrade={pending.rank > pending.base}
                  />
                )}
                <div className="glass">
                  {ids.map((id, j) =>
                    id < 0 ? null : <i className={"serum dose" + j} key={j + "-" + id} />,
                  )}
                  {pair && (
                    <div className="embryo" key={stage}>
                      {result && stage !== "feed" ? specimen(result) : portrait(5)}
                    </div>
                  )}
                  <div className="vapour" />
                </div>
                {ids.map((id, j) =>
                  id < 0 ? null : (
                    <i key={j + "-" + id + "-" + stage} className={"line dose" + j} />
                  ),
                )}
              </div>
            </div>
            <div className="console">
              {revealed && r && seed && stats ? (
                <div className="discovery">
                  <strong style={{ color: r.color }}>
                    {rising ? "Novo patamar alcançado · " : ""}
                    {r.name}
                  </strong>
                  <h2>{title(result)}</h2>
                  <div>
                    {ids.map((i) => seeds[i]![1]).join(" + ")} · {stats.hp} PV · {seed[2]} energia
                  </div>
                  <p>
                    {result.kind === 6 ? "Mordida com queimadura por 4 s" : seed[8]} ·{" "}
                    {+(seed[7] * stats.damage).toFixed(1)} de dano
                  </p>
                  <button className="ignite" onClick={() => collection(result.kind)}>
                    Ver na coleção
                  </button>
                </div>
              ) : (
                <>
                  <div className="sockets">
                    {ids.map((id, j) => (
                      <button
                        key={j}
                        disabled={!!result || busy}
                        onClick={() => {
                          report("");
                          open(j);
                        }}
                        style={{ "--liquid": color(id) } as React.CSSProperties}
                      >
                        <i className={"vial " + (id >= 0 ? "loaded" : "")} />
                        <span>
                          {id < 0 ? "Inserir DNA" : seeds[id]![1]}
                          <small>{id < 0 ? "Amostra " + (j + 1) : traits[id]}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                  {pending ? (
                    <div
                      className="sequencer"
                      role="progressbar"
                      aria-label="Fusão"
                      aria-valuenow={Math.round((100 * elapsed) / incubationMs)}
                    >
                      <span style={{ width: (100 * elapsed) / incubationMs + "%" }} />
                    </div>
                  ) : pair && odds ? (
                    <button disabled={!!result} className="odds" onClick={() => open(2)}>
                      {100 - odds[pair.base]!}% de chance de subir de raridade · ⓘ
                    </button>
                  ) : (
                    <p>
                      {slots.some((i) => i >= 0)
                        ? "Insira uma amostra compatível"
                        : "Escolha duas amostras de DNA"}
                    </p>
                  )}
                  {error && <div role="alert">{error}</div>}
                  <button
                    className="ignite"
                    disabled={!!result || busy || !pair || dna < fee || unavailable(pair.kind)}
                    onClick={async () => {
                      if (!pair) return;
                      try {
                        await start(pair);
                      } catch (e) {
                        report(e instanceof Error ? e.message : "Falha ao salvar");
                      }
                    }}
                  >
                    {result
                      ? stage === "feed"
                        ? "Conduzindo DNA…"
                        : stage === "mix"
                          ? "Recombinando hélices…"
                          : "Despressurizando…"
                      : busy
                        ? "Registrando…"
                        : (dna < fee ? "DNA insuficiente" : "Iniciar fusão") + " · " + fee + " DNA"}
                  </button>
                  <div className="tools">
                    <button disabled={!!result || busy} onClick={team}>
                      Formação {editor.deck.length}/6
                    </button>
                    <button disabled={!!result || busy} onClick={() => open(3)}>
                      Descobertas · {findings.length}
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
      {drawer >= 0 && (
        <div className="scrim" onClick={() => open(-1)}>
          <div
            className="sample-tray"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="dismiss" onClick={() => open(-1)} aria-label="Fechar gaveta">
              ×
            </button>
            <h3>
              {drawer === 2
                ? "Chances de raridade"
                : drawer === 3
                  ? "Descobertas"
                  : "Escolha uma amostra"}
            </h3>
            {drawer === 2 ? (
              odds?.map(
                (n, i) =>
                  n > 0 && (
                    <p key={i} style={{ color: rarities[i]!.color }}>
                      {rarities[i]!.name} · {n}%
                    </p>
                  ),
              )
            ) : drawer === 3 ? (
              <>
                {!findings.length && <p>Nenhum experimento concluído.</p>}
                {findings.map((f) => (
                  <button
                    key={f.kind}
                    onClick={() => {
                      view(f);
                      open(-1);
                    }}
                  >
                    {specimen(f)}
                    {title(f)}
                  </button>
                ))}
              </>
            ) : (
              <>
                <p>Uma amostra de cada planta por receita. Suas plantas ficam na coleção.</p>
                {!options.length && <p>Nenhuma nova combinação disponível.</p>}
                {options.map((i) => (
                  <button
                    key={i}
                    onClick={() => {
                      set(slots.map((v, k) => (k === drawer ? i : v)));
                      open(-1);
                    }}
                  >
                    {portrait(i)}
                    {seeds[i]![1]}
                    <small>{rarities[ranks[i] ?? 0]!.name}</small>
                  </button>
                ))}
                {slots[drawer] !== -1 && (
                  <button
                    onClick={() => {
                      set(slots.map((v, k) => (k === drawer ? -1 : v)));
                      open(-1);
                    }}
                  >
                    Retirar
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
