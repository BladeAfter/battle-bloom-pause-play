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
const modes = [
  "Terras Contaminadas",
  "Torre da Evolução Infinita",
  "Incursões Mundiais",
  "Jardim Mutante",
  "Arena Genética",
  "Colônias",
  "Arquivo de Mutações",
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
export default function Exploration({ close }: { close: () => void }) {
  const [name, setName] = useState(""),
    [description, describe] = useState(""),
    [crest, emblem] = useState(0),
    [local, filter] = useState(false);
  const call = useServerFn(exploreFn);
  const [data, set] = useState<World>();
  const [mode, open] = useState(-1),
    [zone, choose] = useState(0),
    [stance, plan] = useState(0),
    [team, select] = useState<string[]>([]);
  const [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const running = useRef(false),
    top = useRef<HTMLDivElement>(null);
  const pending = useRef<{ key: string; req: string } | undefined>(undefined);
  async function act(op = "read", n = 0, id?: string, name?: string, description?: string) {
    if (running.current) return;
    running.current = true;
    wait(true);
    fail(false);
    const input = { op, n, id, name, description, team, stance };
    const key = JSON.stringify(input);
    const req = pending.current?.key === key ? pending.current.req : crypto.randomUUID();
    if (op !== "read") pending.current = { key, req };
    try {
      const next = await call({ data: { ...input, req } });
      set(next);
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
  }, [mode]);
  const names = ["Expedição", "Retorno", "Mutação", "Torre"];
  const goBack = () => (mode < 0 ? close() : open(-1));
  const shell = (content: React.ReactNode) => (
    <div className="explore" ref={top} role="dialog" aria-modal="true">
      <header>
        <button onClick={goBack} aria-label="Voltar">
          ‹
        </button>
        <b>{modes[mode] ?? "Exploração"}</b>
        <button onClick={close} aria-label="Fechar">
          ×
        </button>
      </header>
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
  const power = d.plants.reduce((s, p) => s + (team.includes(p.id) ? p.power : 0), 0);
  const group = (
    <>
      <h3>Equipe · {power} de poder</h3>
      <div className="xTeam">
        {d.plants.map((p) => (
          <button
            key={p.id}
            disabled={away.has(p.id)}
            aria-pressed={team.includes(p.id)}
            onClick={() =>
              select(
                team.includes(p.id)
                  ? team.filter((id) => id !== p.id)
                  : [
                      ...team.filter((id) => d.plants.find((q) => q.id === id)?.s !== p.s),
                      p.id,
                    ].slice(0, 6),
              )
            }
          >
            <PlantPortrait species={p.s} rarity={p.r} form={p.form} />
            {seeds[p.s]?.[1]}
            <small>{away.has(p.id) ? "Em viagem" : p.power}</small>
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
      {names[["send", "collect", "mutate", "tower"].indexOf(h.action)] ?? h.action} ·{" "}
      {h.detail.floor &&
        "Andar " +
          h.detail.floor +
          " · " +
          h.detail.power +
          " × " +
          h.detail.enemy +
          " · " +
          (h.value ? "Vitória" : "Derrota")}{" "}
      +{h.gain} XP
    </p>
  ));

  const raid = d.raid,
    garden = d.visit ?? d;
  const counter = (raid.index + Math.min(2, Math.floor(((raid.max - raid.hp) * 3) / raid.max))) % 4;
  const art = [0, 5, 10 + raid.index, 6, 7, 8, 9];
  const clan = d.clans.find((c) => c.clan === d.clan);
  const known = new Set([...d.plants, ...d.finds].map((p) => p.s));
  const summaries = [
    d.runs.length + "/" + d.slots + " equipes",
    "Andar " + d.peak,
    titans[raid.index],
    d.production + " XP",
    divisions[d.division],
    clan?.title ?? "Buscar colônia",
    known.size + " espécies",
  ];
  return shell(
    <>
      {mode < 0 ? (
        <>
          <h2>Exploração · {d.xp} XP</h2>
          <div className="xMap">
            {modes.map((label, i) => (
              <button key={label} onClick={() => open(i)}>
                <i style={picture(art[i]!)} />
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
          {mode === 0 && (
            <>
              {d.runs.map((r) => {
                const minutes = Math.ceil((Date.parse(r.due) - Date.parse(d.now)) / 60000);
                return (
                  <div key={r.id}>
                    <h3>
                      {zones[r.zone]} · {r.chance}%
                    </h3>
                    {r.team
                      .map((id) => seeds[d.plants.find((p) => p.id === id)!.s]?.[1])
                      .join(" · ")}
                    {minutes > 0 ? (
                      <p>Retorno em {minutes} min</p>
                    ) : (
                      action("Receber equipe", "collect", 0, false, r.id)
                    )}
                  </div>
                );
              })}
              {latest?.action === "collect" && (
                <strong>
                  {latest.value ? "Sucesso" : "Equipe retornou"} · +{latest.gain} XP
                </strong>
              )}
              {hero(zone, zones[zone]!)}
              <div className="xTeam">
                {rules.minutes.map((m, i) => (
                  <button key={m} aria-pressed={zone === i} onClick={() => choose(i)}>
                    {m < 60 ? m + " min" : m / 60 + " h"}
                  </button>
                ))}
              </div>
              <p>
                {enemies[zone]} · Dificuldade {zone + 1} · Fase {rules.stages[zone]! + 1}
              </p>
              <p>
                {rules.power[zone]} de poder · Afinidade {elements[rules.bonus[zone]![0]!]} · Até{" "}
                {rules.xp[zone]} XP
              </p>
              {group}
              {action(
                "Confirmar expedição",
                "send",
                zone,
                d.stage < rules.stages[zone]! ||
                  power < rules.power[zone]! ||
                  d.runs.length >= d.slots,
              )}
            </>
          )}
          {mode === 2 && (
            <>
              {hero(10 + raid.index, titans[raid.index]!)}
              <progress max={raid.max} value={raid.hp} />
              <p>
                {raid.hp} / {raid.max} HP · {raid.minutes} min
              </p>
              <p>
                {raid.participants} participantes · Seu dano {raid.damage} · {raid.hits}/
                {rules.attempts}
              </p>
              <p>
                Fraqueza {["Gelo", "Fogo", "Eletricidade"][raid.index]} · Resistência{" "}
                {["Fogo", "Veneno", "Terra"][raid.index]}
              </p>
              <h3>
                {threats[counter]} · {tactics[counter]}
              </h3>
              {group}
              <div className="xTeam">
                {tactics.map((t, i) => (
                  <button key={i} aria-pressed={stance === i} onClick={() => plan(i)}>
                    {t}
                  </button>
                ))}
              </div>
              {action(
                "Atacar · 2–5 XP",
                "raid",
                raid.index,
                !team.length || raid.hits >= rules.attempts || !raid.hp,
              )}
              {action(
                "Vitória coletiva · 10 XP",
                "shared",
                0,
                !!raid.hp || !raid.damage || raid.claimed,
              )}
              <Board rows={raid.board} />
            </>
          )}
          {mode === 3 && (
            <>
              <h3>
                {biomes[garden.biome]} · {garden.level}
              </h3>
              <div className="xPlot" style={picture([6, 0, 1, 4, 3][garden.biome]!)}>
                {Array.from({ length: 4 + garden.level }, (_, i) => (
                  <button
                    key={i}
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
                  <p>Escolha uma planta e toque no terreno.</p>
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
              {hero(7, divisions[d.division] + " · " + d.rating)}
              <p>
                Temporada {d.season + 1} · Títulos{" "}
                {d.titles.map((i) => divisions[i]).join(" · ") || "—"}
              </p>
              <p>
                Defesa · {d.defense.map((i) => seeds[i]?.[1]).join(" · ") || "Escolha a equipe"}
              </p>
              {group}
              {action("Salvar defesa", "defend", 0, !team.length)}
              <h3>Ofensiva</h3>
              <div className="xTeam">
                {tactics.map((t, i) => (
                  <button key={t} aria-pressed={stance === i} onClick={() => plan(i)}>
                    {t}
                  </button>
                ))}
              </div>
              {action("Buscar oponente", "attack", 0, !team.length || !d.defense.length)}
              {d.noOpponent && <p>Sem adversários compatíveis agora. Tente outra formação.</p>}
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
            </>
          )}
          {mode === 5 && (
            <>
              {hero(8, clan?.title ?? "Fortaleza biológica")}
              {!clan ? (
                <>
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
                    Fundar colônia
                  </button>
                </>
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
                      {hero(13, "Guardião glacial · Semana")}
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
              <h3>Ranking de pesquisa</h3>
              {d.clans
                .slice()
                .sort((a, b) => b.research - a.research)
                .map((c) => (
                  <div key={c.clan}>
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
              {hero(floor === 100 ? 14 : floor % 25 === 0 ? 13 : 5, "Andar " + floor)}
              <p>
                Recorde {d.peak} ·{" "}
                {floor === 100
                  ? "Entidade Primordial"
                  : floor % 25 === 0
                    ? "Guardião"
                    : floor % 10 === 0
                      ? "Chefe"
                      : "Patrulha"}{" "}
                · {threats[floor % 4]}
              </p>
              {Math.floor(d.peak / 5) > d.buffs.length ? (
                <>
                  <h3>Escolha uma mutação</h3>
                  {tactics.map((t, i) => action(t, "mutate", i))}
                </>
              ) : (
                <>
                  {group}
                  <p>Escolha a resposta à ameaça. {tactics[floor % 4]} concede vantagem.</p>
                  <div className="xTeam">
                    {tactics.map((t, i) => (
                      <button key={i} aria-pressed={stance === i} onClick={() => plan(i)}>
                        {t}
                      </button>
                    ))}
                  </div>
                  {action("Batalhar", "tower", floor, !team.length)}
                  {d.peak > 0 && action("Treinar · Andar " + d.peak, "tower", d.peak, !team.length)}
                </>
              )}
              {reports}
              <h3>Ranking semanal</h3>
              <Board rows={d.tower} />
            </>
          )}
        </>
      )}
    </>,
  );
}
