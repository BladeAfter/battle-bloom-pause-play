import {locale} from "./language";
import { Palette, PigmentButton, type Pigments } from "./palette.tsx";
import React from "react";
import {
  analyze,
  initial,
  code,
  options,
  categories,
  describe,
  price,
  sources,
  tier,
  type Creation,
  type Library,
  type Genome,
} from "./mutant.ts";
import { Organism } from "./organism.tsx";
import { rarities } from "./genetics.ts";
import { Reaction } from "./reaction.tsx";
import { seeds } from "./game.ts";
export type Command = {
  action: "list" | "create" | "equip";
  id: string;
  slot: number;
  genes?: Genome;
};
export type EditorProps = {
  library: Library;
  deck: number[];
  submit: (cmd: Command) => Promise<Library>;
};
export function Editor({ library, submit, deck }: EditorProps) {
  const [genes, set] = React.useState(initial),
    [row, change] = React.useState(0),
    [selected, select] = React.useState(""),
    [confirm, ask] = React.useState(false),
    [error, warn] = React.useState(""),
    [start, begin] = React.useState(0),
    [busy, wait] = React.useState(false);
  const lock = React.useRef(false),
    request = React.useRef("");
  const item = library.items.find((m) => m.id === selected);
  const [draft, preview] = React.useState<Pigments | null>(null);
  const consoleRef = React.useRef<HTMLDivElement>(null);
  const g = item ?? (draft ? { ...genes, ...draft } : genes),
    s = analyze(g, item?.xp, item?.rank),
    running = start > 0 && Date.now() - start < 3600;
  const elapsed = Date.now() - start,
    stage = running ? (elapsed < 900 ? "feed" : elapsed < 2850 ? "mix" : "vent") : "reveal";
  async function send(cmd: Command) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      const result = await submit(cmd);
      if (cmd.action === "create" && result.items.some((m) => m.id === cmd.id)) {
        select(cmd.id);
        begin(Date.now());
        request.current = "";
        ask(false);
        set(initial);
      }
    } catch (e) {
      warn(e instanceof Error ? e.message : "Falha ao salvar");
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function edit(part: Partial<Genome>) {
    request.current = "";
    set({ ...genes, ...part });
    warn("");
  }
  const label = item ? rarities[item.rank]! : null;
  return (
    <div className="gene-studio">
      <div className="machine">
        <div
          className={"capsule " + stage + (item && item.rank >= 4 ? " upgrade" : "")}
          style={
            {
              "--glow": label?.color ?? genes.primary,
              "--a": g.primary,
              "--b": g.secondary,
            } as React.CSSProperties
          }
        >
          <div className="glass">
            <i className="dose0 serum" />
            <i className="dose1 serum" />
            <div className="embryo">
              <Organism genes={g} />
            </div>
            <div className="vapour" />
          </div>
          {start > 0 && item && (
            <Reaction
              element={s.element}
              start={start}
              a={g.primary}
              b={g.secondary}
              upgrade={item.rank >= 4}
            />
          )}
        </div>
      </div>
      {draft && (
        <Palette
          draft={draft}
          preview={preview}
          close={(accept) => {
            if (accept) edit(draft);
            preview(null);
            requestAnimationFrame(() =>
              consoleRef.current
                ?.querySelector<HTMLButtonElement>(".pigment-button")
                ?.focus({ preventScroll: true }),
            );
          }}
        />
      )}
      <div
        ref={consoleRef}
        style={draft ? { display: "none" } : undefined}
        className="console genome"
        aria-live="polite"
      >
        {running ? (
          <strong>
            {stage === "feed"
              ? "Selando e injetando DNA…"
              : stage === "mix"
                ? "Formando tecidos…"
                : "Estabilizando…"}
          </strong>
        ) : (
          <>
            <div className="gene-tabs">
              <button
                disabled={busy}
                onClick={() => {
                  select("");
                  begin(0);
                  change(0);
                  ask(false);
                }}
              >
                Criar planta
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  select("");
                  begin(0);
                  change(-1);
                  ask(false);
                }}
              >
                Coleção · {library.items.length}
              </button>
            </div>
            {row === -1 && !item ? (
              <div className="gene-scroll">
                {!library.items.length && "Suas criações aparecerão aqui."}
                {library.items.map((m) => (
                  <button key={m.id} onClick={() => select(m.id)}>
                    <Organism genes={m} />
                    <span translate="no">{m.name}</span> · {rarities[m.rank]!.name}
                    {m.slot >= 0 ? " · Em equipe" : ""}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="gene-scroll" key={selected + String(confirm)}>
                  {item ? (
                    <>
                      <small>
                        Criação Original · Nv. {s.level} · {item.xp} XP
                      </small>
                      <h2 style={{ color: label!.color }}>
                        <span translate="no">{item.name}</span> · {label!.name}
                      </h2>
                      <small>
                        {code(item)} · {new Date(item.at).toLocaleDateString(locale())}
                      </small>
                    </>
                  ) : (
                    <>
                      {!confirm && (
                        <>
                          <div className="gene-strip gene-categories">
                            {categories.map((name, j) => (
                              <button aria-pressed={row === j} key={j} onClick={() => change(j)}>
                                {name}
                              </button>
                            ))}
                          </div>
                          <div className="gene-strip gene-choices" key={row}>
                            {options[row]!.map((name, n) => {
                              const active = library.unlocks[tier(row, n)];
                              return (
                                <button
                                  key={n}
                                  aria-pressed={n === g.parts[row]}
                                  disabled={!active}
                                  onClick={() =>
                                    edit({ parts: g.parts.map((v, j) => (row === j ? n : v)) })
                                  }
                                >
                                  {row < 7 && !(row === 6 && !n) && (
                                    <i
                                      style={
                                        row === 6 || n === 6
                                          ? {
                                              backgroundImage: "url(/bloom/traits.webp)",
                                              backgroundSize: "300% 300%",
                                              backgroundPosition:
                                                ((row === 6 ? n - 1 : 7) % 3) * 50 +
                                                "% " +
                                                Math.floor((row === 6 ? n - 1 : 7) / 3) * 50 +
                                                "%",
                                            }
                                          : { backgroundPosition: n * 20 + "% " + row * 20 + "%" }
                                      }
                                    />
                                  )}
                                  {name}
                                  <small>
                                    {active
                                      ? price(row, n)
                                        ? price(row, n) + " DNA"
                                        : "Livre"
                                      : sources[tier(row, n)]}
                                  </small>
                                </button>
                              );
                            })}
                          </div>
                          <div className="gene-input">
                            <input
                              aria-label="Nome da planta"
                              placeholder="Nome da planta"
                              value={genes.name}
                              maxLength={20}
                              onChange={(e) => edit({ name: e.target.value })}
                            />
                            <PigmentButton
                              colors={genes}
                              open={() =>
                                preview({ primary: genes.primary, secondary: genes.secondary })
                              }
                            />
                          </div>
                        </>
                      )}
                      {confirm && <strong><span translate="no">{genes.name}</span> · Confirmar criação?</strong>}
                    </>
                  )}
                  <b>{describe(g)}</b>
                  <div className="gene-values">
                    {[
                      s.hp + " PV",
                      s.damage + " dano",
                      s.interval + " s/ataque",
                      s.range + " casas",
                      s.armor + "% defesa",
                      s.energy + " energia",
                      s.stability + "% estabilidade",
                    ].map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                  <details open={confirm}>
                    <summary>Genes selecionados</summary>
                    {g.parts.map((n, j) => options[j]![n]).join(" · ")}
                  </details>
                  {!item && (
                    <details open={confirm}>
                      <summary>Probabilidades de raridade</summary>
                      {rarities.map((r, j) => (
                        <div key={j} style={{ color: r.color }}>
                          {r.name} · {(s.weights[j]! / 1000).toLocaleString(locale())}%
                        </div>
                      ))}
                    </details>
                  )}
                  {item && (
                    <>
                      <p>Escolha a vaga na formação. A planta anterior fica na coleção.</p>
                      <div className="gene-strip">
                        {deck.map((id, j) => (
                          <button
                            key={j}
                            aria-pressed={item.slot === j}
                            disabled={busy}
                            onClick={() =>
                              send({ action: "equip", id: item.id, slot: item.slot === j ? -1 : j })
                            }
                          >
                            {j + 1} · {item.slot === j ? "Retirar" : seeds[id]![1]}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                {!item && (
                  <>
                    <div>
                      Custo {s.cost} DNA ·{" "}
                      {library.dna >= s.cost
                        ? "Restam " + (library.dna - s.cost)
                        : "Faltam " + (s.cost - library.dna)}{" "}
                      DNA
                    </div>
                    <button
                      className="ignite"
                      disabled={busy || !genes.name.trim() || library.dna < s.cost}
                      onClick={() => {
                        if (!confirm) {
                          ask(true);
                          return;
                        }
                        request.current ||= crypto.randomUUID();
                        void send({ action: "create", id: request.current, genes, slot: -1 });
                      }}
                    >
                      {busy
                        ? "Validando…"
                        : confirm
                          ? "Confirmar · " + s.cost + " DNA"
                          : "Iniciar Gênese"}
                    </button>
                  </>
                )}
              </>
            )}
            {error && <div role="alert">{error}</div>}
          </>
        )}
      </div>
    </div>
  );
}
