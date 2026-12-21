/** @jsxImportSource ./localized */
import {flowerDailyEP} from "../../../src/lib/flower-mining";
import {locale} from "./language";
import * as React from "react";
import { seeds } from "./game.ts";
import { rarities, elements, plantStats, emptyGenetics, skill } from "./genetics.ts";
type Batch = {
  request: string;
  at: string;
  price: number;
  revealed: number[];
  drops: { id: string; species: number; rank: number }[];
};
type Wallet = { mining?:import("../../../src/lib/flower-mining").Mining|undefined; weights?: number[] | undefined; balance: number; pending: string | null; history: Batch[] };
type Command = {
  action: "state" | "draw" | "reveal" | "finish";
  request: string;
  count: 1 | 5;
  slot: number;
};
const previewRates = [49.5, 28, 12, 3.5, 3.5, 2.5, 1];
const fmt = (n: number) => n.toLocaleString(locale(), { maximumFractionDigits: 2 });
function Odds({ rates,mining }: { mining:boolean; rates: number[] }) {
  const [n, set] = React.useState(5);
  return (
    <>
      <h2>Chances por semente</h2>
      {rarities.map((r, i) => (
        <div key={i} style={{ color: r.color,display:"flex",justifyContent:"space-between",gap:5,flexWrap:"wrap" }}>
          {r.name} · {fmt(rates[i]!)}% {mining&&<b>{flowerDailyEP[r.name]} EP/{locale().startsWith("pt")?"dia":"day"}</b>}
        </div>
      ))}
      {mining&&<p>{locale().startsWith("pt")?"Uma produção por espécie invocada com Âmbar. Vale a maior raridade sorteada. Cada repetição dá 1 fragmento. A cada 3, a flor sobe um nível até o nível 5.":"One yield per Amber-summoned species at its highest drawn rarity. Repeats yield one shard. Three shards grant one level up to level 5."}</p>}
      <p>Sorteios independentes.</p>
      <p>Chance de obter ao menos uma em {n}</p>
      {[1, 5, 10, 50, 100].map((v) => (
        <button key={v} aria-pressed={n === v} onClick={() => set(v)}>
          {v}
        </button>
      ))}
      {rates.slice(5).map((p, i) => (
        <div key={p}>
          {rarities[5 + i]!.name} · {fmt(100 * (1 - (1 - p / 100) ** n))}%
        </div>
      ))}
    </>
  );
}
import { flowerArt as portrait } from "./botanical.ts";
export function Sanctuary({
  walletPage,
  invoke,
  exit,
  extras,
  collection,
}: {
  walletPage?:()=>void;
  invoke?: (data: Command) => Promise<Wallet>;
  exit: () => void;
  extras: () => void;
  collection?: () => void;
}) {
  const [wallet, setWallet] = React.useState<Wallet>();
  const [popup, show] = React.useState<"odds" | "history" | 1 | 5 | null>(null);
  const [error, warn] = React.useState(false),
    [busy, wait] = React.useState(false);
  const lock = React.useRef(false);
  const [slot, select] = React.useState(-1);
  const [playing, play] = React.useState(false);
  const batch = wallet?.history.find((b) => b.request === wallet.pending);
  const drop = batch?.drops[slot];
  const i = drop?.species ?? 22,
    r = drop?.rank ?? 6,
    s = seeds[i]!;
  const stats = plantStats(
    { ...emptyGenetics(), rarity: Array<number>(i + 1).fill(r) },
    i,
    s[4],
    s[6],
  );
  async function run(action: Command["action"], index = 0, count: 1 | 5 = 1) {
    if (lock.current || playing) return;
    lock.current = true;
    wait(true);
    warn(false);
    show(null);
    try {
      if (invoke) {
        const next = await invoke({
          action,
          slot: index,
          count,
          request: batch?.request ?? crypto.randomUUID(),
        });
        setWallet(next);
      } else if (action === "draw") {
        setWallet({
          balance: 0,
          pending: "preview",
          history: [
            {
              request: "preview",
              at: "",
              price: 0,
              revealed: [],
              drops: [22, 23, 0, 1, 7].map((species, j) => ({
                id: String(j),
                species,
                rank: [6, 5, 0, 2, 4][j]!,
              })),
            },
          ],
        });
      } else if (action === "reveal" && batch)
        setWallet({
          balance: 0,
          pending: "preview",
          history: [{ ...batch, revealed: [...batch.revealed, index] }],
        });
      else setWallet(undefined);
      select(action === "reveal" ? index : -1);
      if (action === "reveal") play(true);
      if (action === "finish" && invoke) collection?.();
    } catch {
      warn(true);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  React.useEffect(() => {
    if (invoke) void run("state");
  }, []);
  React.useEffect(() => {
    if (!playing) return;
    const t = setTimeout(
      () => play(false),
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 80 : 2400,
    );
    return () => clearTimeout(t);
  }, [playing]);
  return (
    <div className="genesis">
      <div className="altar" data-tier={drop ? r : -1}>
        <div className="gbar">
          <button onClick={exit} aria-label="Voltar">
            ×
          </button>
          <button className="balance" disabled={!walletPage} onClick={walletPage}>
            <i />
            {invoke ? (wallet ? fmt(wallet.balance) : "…") : "—"} Âmbar Vital
          </button>
          <button onClick={() => show("odds")}>Chances</button>
        </div>
        <h2>Santuário da Gênese</h2>
        <div className="ritual-title">Invocação de sementes</div>
        <div className={"ritual " + (playing ? "opening" : "")} key={slot}>
          {Array.from({ length: 16 }, (_, j) => (
            <em key={j} style={{ left: ((j * 37) % 97) + "%", animationDelay: -j * 0.41 + "s" }} />
          ))}
          <i className="being" style={!drop ? { backgroundPosition: "50% 0" } : portrait(i)} />
          {playing && (
            <>
              <i className="kernel" />
              <i className="roots" />
              <i className="bursting" />
            </>
          )}
        </div>
        <div className="gpanel" aria-live="polite">
          {error ? (
            <>
              <p>Não foi possível sincronizar. Confira o saldo e a invocação pendente.</p>
              <button disabled={busy} onClick={() => run("state")}>
                Sincronizar
              </button>
            </>
          ) : batch ? (
            <>
              {!invoke && <small>Prévia · sem prêmios</small>}
              {playing ? (
                <h3>Despertando…</h3>
              ) : drop ? (
                <>
                  <h3>
                    {s[1]} · <span style={{ color: rarities[r]!.color }}>{rarities[r]!.name}</span>
                  </h3>
                  {wallet?.mining?.flowers[i]&&<div>+{wallet.mining.flowers[i]!.daily} EP/{locale().startsWith("pt")?"dia":"day"} · {wallet.mining.flowers[i]!.fragments} {locale().startsWith("pt")?"fragmentos":"shards"}</div>}
                  {elements[i]} · {stats.hp} PV · {s[2]} energia
                  <p>
                    {s[8]} {r > 0 ? skill(i, r, s[8]) : ""}
                  </p>
                </>
              ) : (
                <p>Toque em uma semente para revelar</p>
              )}
              {batch.drops.map((d, j) => (
                <button
                  className="grain"
                  key={d.id}
                  aria-label={"Semente " + (j + 1)}
                  aria-pressed={slot === j}
                  disabled={busy || playing}
                  onClick={() => (batch.revealed.includes(j) ? select(j) : run("reveal", j))}
                >
                  <i
                    style={
                      batch.revealed.includes(j) && !(playing && slot === j)
                        ? portrait(d.species)
                        : { backgroundPosition: "50% 0" }
                    }
                  />
                </button>
              ))}
              {batch.revealed.length === batch.drops.length && !playing && (
                <div>
                  <button disabled={busy} onClick={() => run("finish")}>
                    {invoke ? "Ver na coleção" : "Encerrar prévia"}
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="botanical-pair">
                <i style={portrait(22)} />
                <div>
                  <small>Flores exclusivas</small>Silva &amp; Véspera
                </div>
                <i style={portrait(23)} />
              </div>
              <div className="offers">
                {([1, 5] as const).map((n) => (
                  <button key={n} disabled={busy} onClick={() => show(n)}>
                    {n === 5 && <b>−10%</b>}Invocar ×{n}
                    <small>
                      <i />
                      {n === 1 ? "10.000" : "45.000"}
                    </small>
                  </button>
                ))}
              </div>
            </>
          )}
          {!batch && (
            <>
              <button onClick={extras}>Recursos</button>
              <button onClick={() => show("history")}>Histórico</button>
              <button
                disabled={busy || error}
                onClick={() => (invoke ? run("state") : run("draw"))}
              >
                {invoke ? "Atualizar" : "Prévia"}
              </button>
            </>
          )}
        </div>
        {popup && (
          <div className="gveil">
            <div role="dialog" aria-modal="true">
              {popup === "odds" ? (
                invoke && !wallet?.weights ? (wallet?"Dados indisponíveis":"…") : <Odds mining={!!wallet?.mining} rates={invoke
                  ? wallet!.weights!.map(w => w / 100)
                  : previewRates} />
              ) : popup === "history" ? (
                <>
                  <h2>Últimas invocações</h2>
                  {wallet?.history
                    .filter((b) => b.request !== "preview")
                    .map((b) => (
                      <p key={b.request}>
                        {new Date(b.at).toLocaleString(locale())} · {fmt(b.price)}
                        <br />
                        {b.drops
                          .map((d, j) =>
                            b.revealed.includes(j)
                              ? seeds[d.species]![1] + " " + rarities[d.rank]!.name
                              : "Pendente",
                          )
                          .join(" · ")}
                      </p>
                    ))}
                  {(!invoke || !wallet?.history.length) && "Sem registros disponíveis"}
                </>
              ) : (
                <>
                  <h2>Invocar ×{popup}</h2>
                  <p>{popup === 1 ? "10.000" : "45.000"} Âmbar Vital</p>
                  <p>
                    Âmbar Vital é exclusivo para consumo no jogo.
                  </p>
                  {!invoke ? (
                    "Abra pelo bot do Telegram para invocar."
                  ) : (wallet?.balance ?? 0) < (popup === 1 ? 10000 : 45000) ? (
                    "Saldo insuficiente"
                  ) : (
                    <button disabled={busy} onClick={() => run("draw", 0, popup)}>
                      Confirmar gasto
                    </button>
                  )}
                </>
              )}
              <div>
                <button autoFocus onClick={() => show(null)}>
                  Voltar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
