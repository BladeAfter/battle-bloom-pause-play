/** @jsxImportSource ../../.lovable/imports/mutant-garden/localized */
import { useState, type CSSProperties } from "react";
import { PlantPortrait } from "./genetic/PlantPortrait";
import type { World } from "@/lib/exploration.functions";
import { seeds } from "../../.lovable/imports/mutant-garden/game";
import "./pond.css";

const habitats = [
  "Santuário Natural",
  "Floresta Bioluminescente",
  "Pântano Venenoso",
  "Território Vulcânico",
  "Jardim Abissal",
];
const art = (i: number) => "url(/bloom/pond-" + i + ".webp)";
type Sheet = number | "biomes" | "upgrade" | "friends" | null;
export function LivingGarden({
  world: w,
  busy,
  act,
  back,
  close,
  error,
}: {
  world: World;
  busy: boolean;
  error: boolean;
  back: () => void;
  close: () => void;
  act: (op: string, n?: number, id?: string, party?: string[]) => Promise<World | undefined>;
}) {
  const [sheet, show] = useState<Sheet>(null);
  const [toast, notify] = useState<{ key: string; xp: number } | null>(null);
  const g = w.visit ?? w;
  const count = 4 + g.level;
  const rows = count <= 6 ? 2 : 3;
  const away = new Set(w.runs.flatMap((r) => r.team));
  const rate = (1 + w.level) * Math.min(3, Object.keys(w.garden).length);
  async function send(op: string, n = 0, id?: string, party?: string[]) {
    const next = await act(op, n, id, party);
    if (!next) return;
    show(null);
    if (next.xp > w.xp) notify({ key: next.now, xp: next.xp - w.xp });
  }
  const dismiss = () => (sheet !== null ? show(null) : w.visit ? void send("read") : back());
  return (
    <div
      className="pond"
      role="dialog"
      aria-modal="true"
      aria-label="Jardim Mutante"
      style={{ "--pond": art(g.biome) } as CSSProperties}
    >
      <div className="pondScene">
        <div className="pondNav">
          <button aria-label="Voltar" onClick={dismiss}>
            ‹
          </button>
          <div>
            <b>Jardim Mutante</b>
            <small>{habitats[g.biome]}</small>
          </div>
          <button aria-label="Fechar" onClick={close}>
            ×
          </button>
        </div>
        <div className="waterLight" aria-hidden>
          {Array.from({ length: 22 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 31) % 97) + "%",
                top: 20 + ((i * 23) % 62) + "%",
                animationDelay: -i * 0.37 + "s",
              }}
            />
          ))}
        </div>
        <div className="padZone" data-rows={rows}>
          {Array.from({ length: rows }, (_, r) => {
            const start = Math.round((count * r) / rows),
              end = Math.round((count * (r + 1)) / rows);
            return (
              <div key={r} className="padRow">
                {Array.from({ length: end - start }, (_, k) => {
                  const i = start + k,
                    s = g.garden[i];
                  return (
                    <button
                      key={i}
                      className="lotusPad"
                      aria-label={"Terreno " + (i + 1) + (s == null ? "" : " · " + seeds[s]?.[1])}
                      disabled={busy || !!w.visit}
                      style={{ animationDelay: -i * 0.7 + "s" }}
                      onClick={() => show(i)}
                    >
                      {s == null ? (
                        !w.visit && <b>+</b>
                      ) : (
                        <div key={s} className="sprout">
                          <PlantPortrait species={s} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        {toast && (
          <strong
            key={toast.key}
            className="pondToast"
            role="status"
            onAnimationEnd={() => notify(null)}
          >
            +{toast.xp} XP
          </strong>
        )}
        <div className="pondDock">
          {w.visit ? (
            <button className="pondGold" onClick={() => send("read")}>
              Meu jardim
            </button>
          ) : (
            <>
              <div className="pondRate">
                {rate ? (
                  <>
                    +{rate} XP/h · {w.production}/{rate * w.rules.cap} XP
                  </>
                ) : (
                  "Toque em um terreno para plantar."
                )}
              </div>
              <div className="pondTools">
                <button onClick={() => show("biomes")}>
                  <img src="/bloom/garden-explore.webp" alt="" />
                  Biomas
                </button>
                <button onClick={() => show("upgrade")}>
                  <img src="/bloom/garden-green.webp" alt="" />
                  Incubadora
                </button>
                <button
                  className="pondGold"
                  disabled={!w.production || busy}
                  onClick={() => send("harvest")}
                >
                  Colher <strong>{w.production} XP</strong>
                </button>
                <button onClick={() => show("friends")}>
                  <img src="/bloom/garden-friends.webp" alt="" />
                  Visitar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {sheet !== null && (
        <div className="pondShade" onClick={() => show(null)}>
          <section className="pondSheet" onClick={(e) => e.stopPropagation()}>
            <div className="pondTitle">
              <b>
                {typeof sheet === "number"
                  ? "Escolha uma planta"
                  : sheet === "biomes"
                    ? "Biomas"
                    : sheet === "upgrade"
                      ? "Incubadora"
                      : "Visitar"}
              </b>
              <button aria-label="Fechar" onClick={() => show(null)}>
                ×
              </button>
            </div>
            {typeof sheet === "number" && (
              <div className="plantShelf">
                {w.plants.map((p) => (
                  <button
                    key={p.id}
                    disabled={busy || away.has(p.id) || g.garden[sheet] === p.s}
                    onClick={() => send("plant", sheet, undefined, [p.id])}
                  >
                    <PlantPortrait species={p.s} rarity={p.r} form={p.form} />
                    {seeds[p.s]?.[1]}
                    <small>
                      {away.has(p.id)
                        ? "Em viagem"
                        : Object.values(g.garden).includes(p.s)
                          ? "Terreno " +
                            (Number(Object.keys(g.garden).find((k) => g.garden[+k] === p.s)) + 1)
                          : "＋"}
                    </small>
                  </button>
                ))}
              </div>
            )}
            {sheet === "biomes" &&
              habitats.map((name, i) => (
                <button
                  className="habitat"
                  key={name}
                  style={{
                    backgroundImage: "linear-gradient(90deg,#00151aab,#00151a55)," + art(i),
                  }}
                  disabled={busy || i > w.level}
                  onClick={() => send("biome", i)}
                >
                  {name} {i === g.biome ? "✓" : i > w.level ? " · " + 20 * i + " XP" : ""}
                </button>
              ))}
            {sheet === "upgrade" && (
              <>
                <img width="96" src="/bloom/garden-green.webp" alt="" />
                <h3>Incubadora · {g.level}/5</h3>
                <p>Exploração · {w.xp} XP</p>
                {g.level < 5 && (
                  <button
                    className="pondGold"
                    disabled={busy || w.xp < (w.level + 1) * 20}
                    onClick={() => send("build", w.level + 1)}
                  >
                    Incubadora +1 · Requer {(w.level + 1) * 20} XP
                  </button>
                )}
              </>
            )}
            {sheet === "friends" &&
              (!w.neighbors.length ? (
                <p>Nenhum jardim disponível</p>
              ) : (
                w.neighbors.map((row) => (
                  <button
                    className="habitat"
                    key={row.tag}
                    disabled={busy}
                    onClick={() => send("visit", 0, row.tag)}
                  >
                    Visitar {row.nickname}
                  </button>
                ))
              ))}
          </section>
        </div>
      )}
      {error && (
        <button className="pondError" onClick={() => send("read")}>
          Atualizar dados · Tentar novamente
        </button>
      )}
    </div>
  );
}
