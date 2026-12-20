/** @jsxImportSource ../../.lovable/imports/mutant-garden/localized */
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import { useServerFn } from "@tanstack/react-start";
import { exploreFn, type World, type Rank } from "@/lib/exploration.functions";
import { PlantPortrait } from "./genetic/PlantPortrait";
import { seeds } from "../../.lovable/imports/mutant-garden/game";
import {
  elements,
  skill,
  rarities,
  geneticStages,
} from "../../.lovable/imports/mutant-garden/genetics";
import { Organism } from "../../.lovable/imports/mutant-garden/organism";
import "./exploration.css";
import CheckIn from "./CheckIn";
const modes = [
  "Terras Contaminadas",
  "Torre da Evolução Infinita",
  "Incursões Mundiais",
  "Jardim Mutante",
  "Arena Genética",
  "Colônias",
  "Arquivo de Mutações",
  "Patrulha AFK",
];
const divisions = ["Germinação", "Florescência", "Mutação", "Aberração", "Ascensão", "Primordial"];
const biomes = [
  "Santuário Natural",
  "Floresta Bioluminescente",
  "Pântano Venenoso",
  "Território Vulcânico",
  "Jardim Abissal",
];
const titans = [
  "Nexor · O Devorador",
  "Virex · A Colônia Corrompida",
  "Thal’Gor · A Raiz Primordial",
];
const zones = [
  "Floresta Esporulada",
  "Pântano Tóxico",
  "Ruínas Genéticas",
  "Abismo Biológico",
  "Zona Zero",
];
const enemies = ["Esporos errantes", "Enxame tóxico", "Sentinelas", "Parasitas", "Devoradores"];
const tactics = ["Escudo", "Fogo cruzado", "Purificação", "Regeneração"];
const threats = ["Emboscada", "Enxame", "Veneno", "Cerco"];
const picture = (i: number): CSSProperties => ({
  backgroundPosition: ((i % 4) * 100) / 3 + "% " + (Math.floor(i / 4) * 100) / 3 + "%",
});
function Board({ rows }: { rows: Rank[] }) {
  return (
    <ol>
      {rows.map((r, i) => (
        <li key={i}>
          {r.nickname} · {r.score}
        </li>
      ))}
    </ol>
  );
}
export default function Exploration({
  close,
  daily,
  refreshBalances,
}: {
  refreshBalances?: () => void;
  close: () => void;
  daily?: boolean;
}) {
  const [name, setName] = useState(""),
    [description, describe] = useState(""),
    [crest, emblem] = useState(0),
    [local, filter] = useState(false);
  const client = useQueryClient();
  const call = useServerFn(exploreFn);
  const [data, set] = useState<World>();
  const [mode, open] = useState(daily ? 8 : -1),
    [zone, choose] = useState(0),
    [stance, plan] = useState(0),
    [team, select] = useState<string[]>([]);
  const [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const [page, setPage] = useState(0);
  const [founding, found] = useState(false);
  const [defending, defend] = useState(false);
  const [effect, play] = useState("");
  const [inRaid, enterRaid] = useState(false);
  const running = useRef(false),
    top = useRef<HTMLDivElement>(null);
  const pending = useRef<{ key: string; req: string } | undefined>(undefined);
  async function act(
    op = "read",
    n = 0,
    id?: string,
    name?: string,
    description?: string,
    move = stance,
  ) {
    if (running.current) return;
    running.current = true;
    wait(true);
    fail(false);
    const input = { op, n, id, name, description, team, stance: move };
    const key = JSON.stringify(input);
    const req = pending.current?.key === key ? pending.current.req : crypto.randomUUID();
    if (op !== "read") pending.current = { key, req };
    try {
      const next = await call({ data: { ...input, req } });
      set(next);
      if (op !== "read") play(op);
      if (op === "defend") defend(false);
      if (["attack", "raid", "hunt", "plant", "harvest"].includes(op)) {
        top.current?.scrollTo(0, 0);
        await new Promise((resolve) => setTimeout(resolve, 950));
      }
      if (op === "strike" || op === "tower" || op === "send") {
        top.current?.scrollTo(0, 0);
        if (op === "strike") await new Promise((resolve) => setTimeout(resolve, 1050));
      }
      if (op === "create") found(false);
      if (op === "checkin" && next.checkin?.claimed) {
        void client
          .invalidateQueries({ queryKey: ["genetic-state"] })
          .then(() => refreshBalances?.());
      }
      if (op === "return_afk") void client.invalidateQueries({ queryKey: ["genetic-state"] });
      if (op !== "read") pending.current = undefined;
      if (op === "send") select([]);
    } catch {
      fail(true);
    } finally {
      running.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    void act();
    const timer = setInterval(() => {
      if (!document.hidden) void act();
    }, 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    top.current?.scrollTo(0, 0);
    play("");
    select([]);
    found(false);
    setPage(0);
    enterRaid(false);
  }, [mode]);
  const names = [
    "Expedição",
    "Retorno",
    "Mutação",
    "Torre",
    "Início da patrulha",
    "Patrulha AFK",
    "Check-in",
  ];
  const goBack = () => (mode < 0 ? close() : open(-1));
  const fighting = (mode === 1 && !!data?.duel) || (mode === 2 && inRaid);
  const shell = (content: React.ReactNode) => (
    <div
      className={
        fighting ? "explore battleView " + (mode === 1 ? "skyFight" : "raidFight") : "explore"
      }
      ref={top}
      role="dialog"
      aria-modal="true"
    >
      {fighting ? (
        <button
          className="leaveFight"
          aria-label={inRaid ? "Voltar à equipe" : "Sair e manter combate"}
          onClick={() => (inRaid ? enterRaid(false) : goBack())}
        >
          ‹
        </button>
      ) : (
        <header>
          <button onClick={goBack} aria-label="Voltar">
            ‹
          </button>
          <b>{mode === 8 ? "Check-in" : (modes[mode] ?? "Exploração")}</b>
          <button onClick={close} aria-label="Fechar">
            ×
          </button>
        </header>
      )}
      {error && (
        <button className="xAction" onClick={() => act()}>
          Atualizar dados · Tentar novamente
        </button>
      )}
      <main aria-busy={busy}>{content}</main>
    </div>
  );
  if (!data) return shell(busy ? "Sincronizando…" : null);
  const d = data,
    rules = d.rules;
  const away = new Set(d.runs.flatMap((r) => r.team));
  const duel = d.duel;
  const power = d.plants.reduce((s, p) => s + (team.includes(p.id) ? p.power : 0), 0);
  const pages = Math.ceil(d.plants.length / 4);
  const current = Math.max(0, Math.min(page, pages - 1));
  const group = (
    <>
      <div className="mbPager">
        {pages > 1 && (
          <button
            aria-label="Equipe anterior"
            onClick={() => setPage((current + pages - 1) % pages)}
          >
            ‹
          </button>
        )}
        <h3>
          {mode === 3 ? "Escolha uma planta" : "Equipe · " + power + " de poder"}{" "}
          {pages > 1 && (
            <small>
              {current + 1} / {pages}
            </small>
          )}
        </h3>
        {pages > 1 && (
          <button aria-label="Próxima equipe" onClick={() => setPage((current + 1) % pages)}>
            ›
          </button>
        )}
      </div>
      <div className="xTeam mbRoster">
        {d.plants.slice(current * 4, current * 4 + 4).map((p) => (
          <button
            key={p.id}
            disabled={
              away.has(p.id) ||
              busy ||
              !!(mode === 0 && duel?.state === "active" && duel.team.includes(p.id))
            }
            aria-pressed={team.includes(p.id)}
            onClick={() => {
              play("");
              return select(
                team.includes(p.id)
                  ? team.filter((id) => id !== p.id)
                  : mode === 3
                    ? [p.id]
                    : [
                        ...team.filter((id) => d.plants.find((q) => q.id === id)?.s !== p.s),
                        p.id,
                      ].slice(0, 6),
              );
            }}
          >
            <PlantPortrait species={p.s} rarity={p.r} form={p.form} />
            {seeds[p.s]?.[1]}
            <small>
              {away.has(p.id)
                ? "Em viagem"
                : mode === 0 && duel?.state === "active" && duel.team.includes(p.id)
                  ? "Na torre"
                  : p.power}
            </small>
          </button>
        ))}
      </div>
    </>
  );
  const action = (label: string, op: string, n = 0, disabled = false, id?: string) => (
    <button className="xAction" disabled={disabled || busy} onClick={() => act(op, n, id)}>
      {label}
    </button>
  );
  const hero = (index: number, title: string) => (
    <div className="xScene" style={picture(index)}>
      <h2>{title}</h2>
    </div>
  );
  const floor = Math.min(d.peak + 1, rules.floors);
  const latest = d.history[0];
  const reports = d.history.slice(0, 6).map((h) => (
    <p key={h.moment}>
      {names[
        ["send", "collect", "mutate", "tower", "patrol", "return_afk", "checkin"].indexOf(h.action)
      ] ?? h.action}{" "}
      ·{" "}
      {h.detail.floor &&
        "Andar " +
          h.detail.floor +
          " · " +
          h.detail.power +
          " × " +
          h.detail.enemy +
          " · " +
          (h.value ? "Vitória" : "Derrota")}{" "}
      +{h.gain} XP {h.detail.energy && " · +" + h.detail.energy + " bioenergia"}
    </p>
  ));

  const raid = d.raid,
    garden = d.visit ?? d;
  const counter = (raid.index + Math.min(2, Math.floor(((raid.max - raid.hp) * 3) / raid.max))) % 4;
  const art = [0, 5, [4, 1, 0][raid.index]!, 6, 7, 8, 9, 15];
  const clan = d.clans.find((c) => c.clan === d.clan);
  const known = new Set([...d.plants, ...d.finds].map((p) => p.s));
  const patrol = d.patrol;
  const level = duel?.floor ?? floor;
  const monster =
    level % 100 === 0 ? 3 : level % 25 === 0 ? 2 : level % 10 === 0 ? 1 : (level - 1) % 2;
  const run = d.runs.find((r) => r.zone === zone);
  const reason =
    d.stage < rules.stages[zone]!
      ? "Alcance a fase " + (rules.stages[zone]! + 1)
      : d.runs.length >= d.slots
        ? "Todas as equipes estão em viagem"
        : !team.length
          ? "Escolha seus guardiões"
          : team.some((id) => away.has(id) || (duel?.state === "active" && duel.team.includes(id)))
            ? "Troque os guardiões ocupados"
            : power < rules.power[zone]!
              ? "Faltam " + (rules.power[zone]! - power) + " de poder"
              : "";
  function squad(ids: string[]) {
    return (
      <div className="mbSquad">
        {ids.map((id, i) => {
          const p = d.plants.find((q) => q.id === id);
          return (
            p && (
              <div
                key={id}
                style={{
                  left: (i % 3) * 24 + "%",
                  bottom: Math.floor(i / 3) * 40 + "%",
                  zIndex: 8 - i,
                }}
              >
                <PlantPortrait species={p.s} rarity={p.r} form={p.form} />
              </div>
            )
          );
        })}
      </div>
    );
  }
  const glow = (
    <div aria-hidden className="mbGlow">
      {Array.from({ length: 14 }, (_, i) => (
        <i key={i} style={{ left: i * 7 + "%", animationDelay: -(i * 1.37) + "s" }} />
      ))}
    </div>
  );
  const sentinel = (n: number) => (
    <i
      className="mbEnemy"
      style={{ backgroundPosition: (n % 2) * 100 + "% " + Math.floor(n / 2) * 100 + "%" }}
    />
  );
  const hit = effect === "raid" && latest?.action === "raid" ? latest : null;
  const match = effect === "attack" && latest?.action === "attack" && !d.noOpponent ? latest : null;
  const powers = (
    <div className="mbPowers">
      {tactics.map((t, i) => (
        <button key={i} aria-pressed={stance === i} disabled={busy} onClick={() => plan(i)}>
          <i style={picture([2, 13, 9, 15][i]!)} />
          {t}
        </button>
      ))}
    </div>
  );
  const formation = (list: number[]) => (
    <div className="mbSquad">
      {list.map((species, i) => (
        <div key={i} style={{ left: (i % 3) * 24 + "%", bottom: Math.floor(i / 3) * 40 + "%" }}>
          <PlantPortrait species={species} />
        </div>
      ))}
    </div>
  );
  const summaries = [
    d.runs.length + "/" + d.slots + " equipes",
    "Andar " + d.peak,
    titans[raid.index],
    d.production + " XP",
    divisions[d.division],
    clan?.title ?? "Buscar colônia",
    known.size + " espécies",
    patrol?.started ? patrol.cycles + " / " + patrol.limit + " ciclos" : "Campanha",
  ];
  return shell(
    <>
      {mode < 0 ? (
        <>
          <h2>Exploração · {d.xp} XP</h2>
          <button className="dailyLink" onClick={() => open(8)}>
            <img src="/bloom/checkin.webp" alt="" />
            Check-in <span>{d.checkin?.claimed ? "✓" : "›"}</span>
          </button>
          <div className="xMap">
            {modes.map((label, i) => (
              <button key={label} onClick={() => open(i)}>
                <i
                  className="mapBackdrop"
                  style={
                    i === 5
                      ? { background: "url(/bloom/colony.webp) center/cover" }
                      : picture(art[i]!)
                  }
                />
                {i === 1 && sentinel(monster)}
                {i === 2 && (
                  <i
                    className="mbEnemy titan"
                    style={{ backgroundPosition: raid.index * 50 + "% center" }}
                  />
                )}
                <b>{label}</b>
                <small>{summaries[i]}</small>
              </button>
            ))}
          </div>
          <h3>Objetivos · Expedições, combates e colheitas</h3>
          {action(
            "Hoje · " + d.dayCount + "/2 " + (d.daily ? "✓" : ""),
            "daily",
            0,
            d.daily || d.dayCount < 2,
          )}
          {action(
            "Semana · " + d.weekCount + "/10 " + (d.weekly ? "✓" : ""),
            "weekly",
            0,
            d.weekly || d.weekCount < 10,
          )}
          {reports}
        </>
      ) : (
        <>
          {mode === 8 && (
            <CheckIn
              status={d.checkin}
              busy={busy}
              claim={() => act("checkin")}
              celebrate={effect === "checkin"}
              xp={d.xp}
            />
          )}
          {mode === 7 &&
            (patrol ? (
              <>
                {hero(15, patrol.stage ? "Fase " + patrol.stage : "Patrulha AFK")}
                {!patrol.stage ? (
                  <p>Vença a primeira fase da campanha para liberar a patrulha.</p>
                ) : (
                  <>
                    <h3>{patrol.started ? "Guardiões em patrulha" : "Última fase conquistada"}</h3>
                    <p>
                      Seus guardiões revisitam a fase mesmo com o jogo fechado. A patrulha não
                      avança a campanha.
                    </p>
                    <p>
                      A cada {patrol.hours} h · +{patrol.xp} XP e +{patrol.energy} de bioenergia
                    </p>
                    {patrol.started ? (
                      <>
                        <progress value={patrol.cycles} max={patrol.limit} />
                        <p>
                          {patrol.cycles} / {patrol.limit} ciclos ·{" "}
                          {patrol.cycles === patrol.limit
                            ? "Reserva cheia"
                            : "Próximo ciclo em " + patrol.nextMinutes + " min"}
                        </p>
                        {action(
                          "Resgatar " +
                            patrol.cycles * patrol.xp +
                            " XP e " +
                            patrol.cycles * patrol.energy +
                            " de bioenergia",
                          "return_afk",
                          0,
                          !patrol.cycles,
                        )}
                        {latest?.action === "return_afk" && (
                          <p role="status">
                            Recebido · +{latest.gain} XP · +{latest.detail.energy} de bioenergia
                          </p>
                        )}
                      </>
                    ) : (
                      action("Iniciar patrulha", "patrol")
                    )}
                    <p>
                      A reserva pausa após {patrol.limit * patrol.hours} h. Os recursos ficam
                      guardados até o resgate, que inicia outra patrulha na fase mais avançada já
                      vencida.
                    </p>
                    <p>
                      A patrulha não gera EP. As recompensas de combate dependem da participação e
                      do orçamento disponível.
                    </p>
                  </>
                )}
              </>
            ) : (
              <p>Patrulha indisponível neste servidor.</p>
            ))}
          {mode === 0 && (
            <>
              <section className="mbLand">
                <div className="mbStage trail" key={zone + (run?.id ?? "")} style={picture(zone)}>
                  {glow}
                  <small>
                    Território 0{zone + 1} · Fase {rules.stages[zone]! + 1}
                  </small>
                  <h2>{zones[zone]}</h2>
                  <div className={run ? "mbTravel" : ""}>{squad(run?.team ?? team)}</div>
                  <b>{run ? "Em expedição · " + run.chance + "% de sucesso" : enemies[zone]}</b>
                </div>
                <div className="mbRoute">
                  {rules.minutes.map((m, i) => (
                    <button key={m} aria-pressed={zone === i} onClick={() => choose(i)}>
                      <i style={picture(i)} />
                      {m < 60 ? m + " min" : m / 60 + " h"}
                    </button>
                  ))}
                </div>
                {d.runs.map((r) => {
                  const left = Math.max(
                    0,
                    Math.ceil((Date.parse(r.due) - Date.parse(d.now)) / 60000),
                  );
                  const duration = rules.minutes[r.zone]!;
                  return (
                    <div className="mbVoyage" key={r.id}>
                      <button onClick={() => choose(r.zone)}>
                        {zones[r.zone]} · {left ? left + " min" : "Concluída"}
                      </button>
                      <progress max={duration} value={duration - left} />
                      {!left && action("Receber equipe", "collect", 0, false, r.id)}
                    </div>
                  );
                })}
                {latest?.action === "collect" && (
                  <h3 role="status">
                    {latest.value ? "Sucesso" : "Retorno"} · +{latest.gain} XP
                  </h3>
                )}
                <p>
                  {rules.power[zone]} de poder · {elements[rules.bonus[zone]![0]!]} · Até{" "}
                  {rules.xp[zone]} XP
                </p>
                {group}
                {reason && <small>{reason}</small>}
                {action("Partir em expedição", "send", zone, !!reason)}
              </section>
            </>
          )}
          {mode === 2 && (
            <>
              <div className="mbStage raid" style={picture([4, 1, 0][raid.index]!)}>
                {glow}
                <small>{titans[raid.index]}</small>
                <div className="mbBossHp">
                  <progress max={raid.max} value={raid.hp} />
                  {raid.hp.toLocaleString()} / {raid.max.toLocaleString()} HP
                </div>
                <div
                  key={hit?.moment ?? "idle"}
                  className={hit ? "mbRound move" + stance : "mbRound idle"}
                >
                  <i
                    className="mbEnemy titan"
                    style={{ backgroundPosition: raid.index * 50 + "% center" }}
                  />
                  {squad(team)}
                  {hit && (
                    <>
                      <i className="mbBolt" />
                      <strong>−{hit.value}</strong>
                    </>
                  )}
                </div>
                <b>
                  {raid.hp
                    ? [threats[counter]!, " · ", "Use", " ", tactics[counter]!]
                    : "Chefe derrotado"}
                </b>
              </div>
              <p>
                Fraqueza · {["Gelo", "Fogo", "Eletricidade"][raid.index]}　Resiste ·{" "}
                {["Fogo", "Veneno", "Terra"][raid.index]}
              </p>
              {raid.hp > 0 && <>{inRaid ? powers : group}</>}
              <div className="mbDock">
                {raid.hp > 0 && !inRaid && raid.hits < rules.attempts ? (
                  <button
                    className="xAction"
                    disabled={busy || !team.length}
                    onClick={() => {
                      play("");
                      enterRaid(true);
                      top.current?.scrollTo(0, 0);
                    }}
                  >
                    Entrar em combate · {rules.attempts - raid.hits} restantes
                  </button>
                ) : raid.hp > 0 ? (
                  action(
                    raid.hits >= rules.attempts
                      ? "Tentativas esgotadas"
                      : "Atacar · " + (rules.attempts - raid.hits) + " restantes",
                    "raid",
                    raid.index,
                    !team.length || raid.hits >= rules.attempts,
                  )
                ) : (
                  action(
                    raid.claimed
                      ? "Vitória resgatada"
                      : !raid.damage
                        ? "Sem participação"
                        : "Reivindicar vitória · 10 XP",
                    "shared",
                    0,
                    !raid.damage || raid.claimed,
                  )
                )}
              </div>
              <p role="status">
                {hit && "+" + hit.gain + " XP · "}Seu dano {raid.damage} · {raid.participants}{" "}
                participantes · {Math.floor(raid.minutes / 60)}h {raid.minutes % 60}min
              </p>
              {!inRaid && (
                <details>
                  <summary>Ranking da incursão</summary>
                  <Board rows={raid.board} />
                </details>
              )}
            </>
          )}
          {mode === 3 && (
            <>
              <h3>
                {biomes[garden.biome]} · {garden.level}
              </h3>
              <div className="xPlot" style={picture([6, 0, 1, 4, 3][garden.biome]!)}>
                {glow}
                {effect === "harvest" && latest?.action === "harvest" && (
                  <b className="mbCrop" key={latest.moment}>
                    +{latest.gain} XP
                  </b>
                )}
                {Array.from({ length: 4 + garden.level }, (_, i) => (
                  <button
                    key={i + "-" + garden.garden[i]}
                    aria-label={"Terreno " + (i + 1)}
                    disabled={!!d.visit || team.length !== 1 || busy}
                    onClick={() => act("plant", i)}
                  >
                    {garden.garden[i] != null ? <PlantPortrait species={garden.garden[i]!} /> : "+"}
                  </button>
                ))}
              </div>
              {d.visit ? (
                action("Meu jardim", "read")
              ) : (
                <>
                  <p>Toque em um terreno para plantar.</p>
                  {group}
                  {action(
                    "Colher " + d.production + " XP · " + rules.cap + " h",
                    "harvest",
                    0,
                    !d.production,
                  )}
                  {d.level < 5 &&
                    action(
                      "Incubadora +1 · Requer " + (d.level + 1) * 20 + " XP",
                      "build",
                      d.level + 1,
                      d.xp < (d.level + 1) * 20,
                    )}
                  <div className="xTeam">
                    {biomes.map((name, i) => (
                      <button
                        key={name}
                        disabled={i > d.level}
                        aria-pressed={i === d.biome}
                        onClick={() => act("biome", i)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  {d.neighbors.map((row) => (
                    <button key={row.tag} onClick={() => act("visit", 0, row.tag)}>
                      Visitar {row.nickname}
                    </button>
                  ))}
                </>
              )}
            </>
          )}
          {mode === 4 && (
            <>
              <div className="mbStage arena" style={picture(7)}>
                {glow}
                <small>
                  {divisions[d.division]} · {d.rating} ◆ Temporada {d.season + 1}
                </small>
                <div
                  className={match ? "mbRound move" + stance : ""}
                  key={match?.moment ?? "lineup"}
                >
                  {match?.detail.attackers ? formation(match.detail.attackers) : squad(team)}
                  <div className="mbRival">{formation(match?.detail.opponents ?? d.defense)}</div>
                  {match && (
                    <>
                      <i className="mbBolt" />
                      <i className="mbBolt back" />
                    </>
                  )}
                </div>
                <b>
                  {match
                    ? (match.value > 0 ? "Vitória +" : "Derrota ") + match.value
                    : "Ataque ◆ Sua defesa"}
                </b>
              </div>
              <div className="mbTabs">
                <button
                  aria-pressed={!defending}
                  onClick={() => {
                    defend(false);
                    play("");
                  }}
                >
                  Ofensiva
                </button>
                <button
                  aria-pressed={defending}
                  onClick={() => {
                    defend(true);
                    play("");
                  }}
                >
                  Defesa
                </button>
              </div>
              {group}
              {defending ? (
                action("Salvar defesa", "defend", 0, !team.length)
              ) : (
                <>
                  {!!d.defense.length && powers}
                  <div className="mbDock">
                    {!d.defense.length ? (
                      <button className="xAction" onClick={() => defend(true)}>
                        Definir defesa primeiro
                      </button>
                    ) : (
                      action("Buscar oponente", "attack", 0, !team.length)
                    )}
                  </div>
                </>
              )}
              {d.noOpponent && <p>Sem adversários compatíveis agora. Tente outra formação.</p>}
              <details>
                <summary>Histórico e classificação</summary>
                <p>Títulos · {d.titles.map((i) => divisions[i]).join(" · ") || "—"}</p>
                {d.history
                  .filter((h) => ["attack", "defense"].includes(h.action))
                  .map((h) => (
                    <p key={h.moment}>
                      {h.action === "attack" ? "Ataque" : "Defesa"} ·{" "}
                      {h.value > 0 ? "Vitória" : "Derrota"} · {new Date(h.moment).toLocaleString()}
                    </p>
                  ))}
                <button onClick={() => filter(!local)}>
                  Ranking · {local ? "Minha divisão" : "Global"}
                </button>
                <Board rows={d.arena.filter((r) => !local || r.division === d.division)} />
              </details>
            </>
          )}
          {mode === 5 && (
            <>
              <div className="mbStage palace">
                {glow}
                <img src={"/bloom/alliance-" + (clan?.emblem ?? crest) + ".webp"} alt="" />
                <h2>{clan?.title ?? ((founding && name.trim()) || "Fortaleza das Raízes")}</h2>
              </div>
              {!clan && !founding && (
                <>
                  <p>
                    Reúna até {rules.members} guardiões, evolua a fortaleza e enfrente o Zumbi
                    Glacial.
                  </p>
                  <button className="xAction" onClick={() => found(true)}>
                    Fundar colônia
                  </button>
                </>
              )}
              {!clan ? (
                founding && (
                  <div className="mbFound">
                    <h3>Escolha seu brasão</h3>
                    <input
                      placeholder="Nome da colônia"
                      maxLength={24}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <input
                      placeholder="Descrição"
                      maxLength={120}
                      value={description}
                      onChange={(e) => describe(e.target.value)}
                    />
                    <div className="xTeam">
                      {[0, 1, 2, 3].map((i) => (
                        <button key={i} aria-pressed={crest === i} onClick={() => emblem(i)}>
                          <img
                            width="48"
                            src={"/bloom/alliance-" + i + ".webp"}
                            alt={"Emblema " + (i + 1)}
                          />
                        </button>
                      ))}
                    </div>
                    <button
                      disabled={busy || name.trim().length < 3}
                      onClick={() => act("create", crest, undefined, name, description)}
                    >
                      Confirmar fundação
                    </button>
                    <button onClick={() => found(false)}>Cancelar</button>
                  </div>
                )
              ) : (
                <>
                  <p>
                    {clan.description} ·{" "}
                    {d.role === 0
                      ? "Solicitação enviada"
                      : "Base nível " + (1 + Math.floor(clan.research / 1000))}
                  </p>
                  {!!d.role && (
                    <>
                      <div className="mbStage glacier" style={picture(2)}>
                        {glow}
                        <div className={effect === "hunt" ? "mbRound move2" : ""}>
                          {sentinel(2)}
                          {squad(team)}
                          {effect === "hunt" && latest?.action === "hunt" && (
                            <>
                              <i className="mbBolt" />
                              <strong>−{latest.value}</strong>
                            </>
                          )}
                        </div>
                        <b>Zumbi glacial · Missão semanal</b>
                      </div>
                      <progress max={1000} value={d.raidSum % 1000} />
                      <p>
                        {Math.floor(d.raidSum / 1000)} derrotados · Pesquisa {clan.research}
                      </p>
                      {group}
                      {action(
                        d.hunted ? "Missão concluída" : "Atacar · 3 XP",
                        "hunt",
                        0,
                        d.hunted || !team.length,
                      )}
                      <h3>
                        Membros · {d.members.filter((m) => m.role).length}/{rules.members}
                      </h3>
                      {d.members.map((m) => (
                        <div key={m.tag}>
                          {m.nickname} · {["Solicitação", "Membro", "Oficial", "Líder"][m.role]} ·{" "}
                          {m.points}
                          {m.role === 0 && action("Aceitar", "approve", 0, false, m.tag)}
                          {m.role === 1 &&
                            d.role === 3 &&
                            action("Promover", "promote", 0, false, m.tag)}
                        </div>
                      ))}
                    </>
                  )}
                  {d.role !== 3 &&
                    action(d.role ? "Sair da colônia" : "Cancelar solicitação", "leave")}
                </>
              )}
              <h3>◆ Colônias · Pesquisa ◆</h3>
              {!d.clans.length && <p>Nenhuma colônia fundada ainda.</p>}
              {d.clans
                .slice()
                .sort((a, b) => b.research - a.research)
                .map((c) => (
                  <div className="mbClan" key={c.clan}>
                    <img
                      style={{ margin: "auto" }}
                      width="56"
                      src={"/bloom/alliance-" + c.emblem + ".webp"}
                      alt=""
                    />
                    {c.title} · {c.research}
                    <p>{c.description}</p>
                    {!clan && action("Solicitar entrada", "apply", 0, false, c.clan)}
                  </div>
                ))}
            </>
          )}
          {mode === 6 && (
            <>
              {hero(9, known.size + " espécies · " + d.mutants.length + " mutações")}
              {seeds.map((seed, i) => {
                const plants = d.plants.filter((p) => p.s === i);
                const found = d.finds.filter((p) => p.s === i);
                const r = plants[0]?.r ?? found[0]?.r ?? 0;
                return (
                  <details key={i}>
                    <summary style={{ filter: known.has(i) ? "" : "grayscale(1)" }}>
                      <span style={{ filter: known.has(i) ? "" : "brightness(0)" }}>
                        <PlantPortrait species={i} />
                      </span>
                      {known.has(i) ? seed[1] + " · " + elements[i] : "???"}
                    </summary>
                    {known.has(i) && (
                      <>
                        <p>{skill(i, r, seed[8])}</p>
                        {plants.map((p) => (
                          <p key={p.id}>
                            {rarities[p.r]?.name} · {geneticStages[p.g]} · {p.origin} ·{" "}
                            {new Date(p.at).toLocaleDateString()}
                          </p>
                        ))}
                        {found.map((f, j) => (
                          <p key={j}>
                            {rarities[f.r]?.name} · {new Date(f.at).toLocaleDateString()}
                          </p>
                        ))}
                      </>
                    )}
                  </details>
                );
              })}
              {d.recipes.length > 0 && <h3>Combinações descobertas</h3>}
              {d.recipes.map((r, i) => (
                <p key={i}>
                  {seeds[r.a]?.[1]} + {seeds[r.b]?.[1]} · Variante {r.kind}
                </p>
              ))}
              {d.mutants.map((genes, i) => (
                <Organism key={i} genes={genes} />
              ))}
            </>
          )}
          {mode === 1 && (
            <>
              <div className="mbStage tower" style={picture(level % 25 === 0 ? 2 : 5)}>
                {glow}
                <small>
                  Andar {level} ·{" "}
                  {
                    [
                      "Jardineiro infectado",
                      "Bombeiro infectado",
                      "Zumbi glacial",
                      "Rei dos mortos",
                    ][monster]
                  }
                </small>
                {duel && (
                  <div className="mbHp">
                    <span>
                      Equipe · {duel.hp}
                      <progress max={duel.power} value={duel.hp} />
                    </span>
                    <span>
                      Inimigo · {duel.foe}
                      <progress max={duel.enemy} value={duel.foe} />
                    </span>
                  </div>
                )}
                <div
                  key={duel?.turn ?? -1}
                  className={duel?.turn ? "mbRound move" + duel.move : "mbRound idle"}
                >
                  {squad(duel?.team ?? team)}
                  {sentinel(monster)}
                  {!!duel?.turn && (
                    <>
                      <i className="mbBolt" />
                      <strong>−{duel.dealt}</strong>
                      {!!duel.taken && (
                        <>
                          <i className="mbBolt back" />
                          <strong className="back">−{duel.taken}</strong>
                        </>
                      )}
                    </>
                  )}
                </div>
                <b>
                  {duel
                    ? duel.state === "active"
                      ? "Turno " + (duel.turn + 1) + " / 12"
                      : duel.state === "won"
                        ? "Vitória · +" + duel.xp + " XP"
                        : "Derrota"
                    : "Recorde · " + d.peak}
                </b>
              </div>
              {duel ? (
                duel.state === "active" ? (
                  <>
                    <h3>
                      {threats[duel.threat]} ·{" "}
                      {duel.charge === 3 ? "Ataque carregado!" : "Energia " + duel.charge + "/3"}
                    </h3>
                    <div className="mbPowers">
                      {tactics.map((t, i) => (
                        <button
                          key={t}
                          disabled={busy}
                          aria-pressed={duel.threat === i}
                          onClick={() => act("strike", duel.turn, duel.id, undefined, undefined, i)}
                        >
                          <i style={picture([2, 13, 9, 15][i]!)} />
                          {t}
                          <small>
                            {["Reduz dano", "Ataque forte", "Ataque preciso", "Recupera vida"][i]}
                          </small>
                        </button>
                      ))}
                    </div>
                    <p aria-live="polite">
                      {duel.turn > 0
                        ? "Dano " +
                          duel.dealt +
                          " · Recebido " +
                          duel.taken +
                          " · Cura " +
                          duel.heal
                        : "Use a técnica dourada para contra-atacar."}
                    </p>
                    <button disabled={busy} onClick={() => act("retreat", 0, duel.id)}>
                      Recuar
                    </button>
                  </>
                ) : (
                  action("Continuar", "retreat", 0, false, duel.id)
                )
              ) : Math.floor(d.peak / 5) > d.buffs.length ? (
                <>
                  <h3>Escolha uma mutação</h3>
                  {tactics.map((t, i) => action(t, "mutate", i))}
                </>
              ) : (
                <>
                  {group}
                  {action("Entrar em combate", "tower", floor, !team.length)}
                  {d.peak > 0 && (
                    <button disabled={busy || !team.length} onClick={() => act("tower", d.peak)}>
                      Treinar · Andar {d.peak}
                    </button>
                  )}
                </>
              )}
              {!duel && (
                <details>
                  <summary>Ranking semanal</summary>
                  <Board rows={d.tower} />
                </details>
              )}
            </>
          )}
        </>
      )}
    </>,
  );
}
