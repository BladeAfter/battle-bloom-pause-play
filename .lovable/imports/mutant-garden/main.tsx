import { Lobby, Art } from "./lobby.tsx";
import { Campaign } from "./campaign.tsx";
import { getStageConfig } from "./stages.ts";
import { geneticStages, rarities, type GeneticSnapshot } from "./genetics.ts";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  start,
  base,
  act,
  tick,
  seeds,
  count,
  lane,
  enemies,
  enemyKind,
  spawn,
  type Game,
} from "./game.ts";
import { garden, colors } from "./garden.ts";
const view = garden(),
  root = createRoot(document.getElementById("root")!);
type CloudAccount = {
  profile: { nickname: string; highestStage: number; selectedDeck: number[]; dnaSamples: number; biomoedas: number; mutationCrystals: number; baseLevel: number };
  plants: { representative?:boolean; species: number; rarity: number; geneticStage: number; bioimplant: number }[];
  difficulty: { healthPerStage: number; baseEnemies: number };
};
type CloudBridge = { getState: () => Promise<CloudAccount | null>; recordVictory: (input: unknown) => Promise<any>; go: (path: string) => void };
let account: CloudAccount | null = null,
  matchId = crypto.randomUUID(),
  recordedActions: { tick: number; seq: number; i: number; x: number; y: number }[] = [],
  victoryState = "",
  defeatUntil = 0;
const cloud = () => (window as any).mutantCloud as CloudBridge | undefined;
function battleGenetics(): GeneticSnapshot {
  const snapshot: GeneticSnapshot = { growth: [], rarity: [], implant: [] };
  for (const plant of account?.plants ?? []) {
    if(plant.representative===false)continue;
    snapshot.growth[plant.species] = plant.geneticStage;
    snapshot.rarity[plant.species] = plant.rarity;
    snapshot.implant[plant.species] = plant.bioimplant;
  }
  return snapshot;
}
const newBattle = () => start(saved.deck, stage, battleGenetics(), account?.difficulty, account?.profile.baseLevel ?? 1);
let syncing=false;
async function syncCloud() {
  if(syncing||mode==="play"||mode==="pause")return;
  syncing=true;
  try {
    account = (await cloud()?.getState()) ?? null;
    if (account) {
      saved.nick = account.profile.nickname;
      saved.level = account.profile.highestStage;
      saved.deck = [...account.profile.selectedDeck];
      saved.dna = account.profile.dnaSamples;
      stage = Math.min(stage, saved.level);
      g = newBattle();
    }
  } catch {
    account = null;
    note("Sincronização indisponível. Modo solo ativo.");
  }finally{syncing=false}
}
window.addEventListener("mutant-cloud-ready", syncCloud);
if (cloud()) queueMicrotask(syncCloud);
let saved = {
  level: 0,
  nick: "Guardião",
  wins: 0,
  stage: -1,
  friends: [] as { name: string; ids: number[] }[],
  dna: 0,
  hybrids: [] as number[],
  deck: base,
  last: Date.now(),
  q: 1,
};
try {
  Object.assign(saved, JSON.parse(localStorage.mg1 || "{}"));
} catch {}
function persist() {
  if(account)return;
  try {
    localStorage.mg1 = JSON.stringify({
      ...saved,
      deck: saved.deck.length === 6 ? saved.deck : base,
    });
  } catch {}
}
let stage = saved.stage >= 0 ? saved.stage : saved.level,
  g = newBattle(),
  mode = "home",
  sel = 0,
  info = 0,
  speed = 1,
  sound = true,
  ctx: AudioContext | undefined,
  ws: WebSocket | undefined,
  msg = "",
  until = 0;
const stageName = (stage: number) => getStageConfig(stage).title;
const names = [0, 1, 2].map(stageName);
function note(s: string) {
  msg = s;
  until = performance.now() + 2200;
}
function tone(freq: number) {
  if (!sound || !ctx) return;
  let a = ctx.createOscillator(),
    b = ctx.createGain();
  a.type = "triangle";
  a.frequency.value = freq;
  a.frequency.exponentialRampToValueAtTime(freq * 0.43, ctx.currentTime + 0.14);
  b.gain.value = 0.068;
  b.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
  a.connect(b).connect(ctx.destination);
  a.start();
  a.stop(ctx.currentTime + 0.2);
}
window.addEventListener(
  "pointerdown",
  () => {
    ctx ??= new AudioContext();
    ctx.resume();
    tone(530);
  },
  { once: true },
);
function home() {
  if (ws) {
    ws.onclose = null;
    ws.onmessage = null;
    ws.onopen = null;
    ws.close();
    ws = undefined;
  }
  mode = "home";
  duoMatch = false;
  invite = "";
  g = newBattle();
  speed = 1;
  defeatUntil = 0;
  sel = saved.deck[0];
}
function play() {
  home();
  acc = 0;
  matchId = crypto.randomUUID();
  recordedActions = [];
  victoryState = "";
  mode = "play";
}
function coop(room = "") {
  home();
  mode = "wait";
  duoMatch = true;
  let s = (ws = new WebSocket(location.origin.replace("http", "ws")));
  s.onopen = () =>
    s.send(
      JSON.stringify({
        room,
        auth: (window as any).Telegram?.WebApp?.initData || "",
      }),
    );
  s.onmessage = (e) => {
    const data = JSON.parse(e.data);
    if (data.invite) {
      invite = data.invite;
      return;
    }
    g = data;
    mode = "play";
    if (!g.deck.includes(sel) && sel >= 0) sel = 0;
  };
  s.onclose = (ev) => {
    ws = undefined;
    if (!g.end) {
      home();
      note(
        ev.code === 4004
          ? "Sala indisponível. Confira o código."
          : "Sala encerrada ou acesso recusado",
      );
    }
  };
}
function place(e: { clientX: number; clientY: number }) {
  if (mode !== "play" || g.end) return;
  let [x, y] = view.pick(e.clientX, e.clientY);
  if (y < 0 || y > 4 || x < 0 || x > 8) return;
  if (sel >= 0 && g.p.some((p) => p.x === x && p.y === y))
    return note("Posição ocupada");
  if (sel >= 0 && g.power < seeds[sel][2]) return note("Energia insuficiente");
  if ((sel === -1 ? g.pulse : g.cd[sel]) > g.t)
    return note("Aguarde a recarga");
  if (ws) ws.send(JSON.stringify([sel, x, y]));
  else {
    if (account) recordedActions.push({ tick: g.step, seq: recordedActions.length, i: sel, x, y });
    act(g, sel, x, y);
  }
  tone(sel === -1 ? 140 : 420);
  if (sel < 0) sel = g.deck[0];
}
document.querySelector("canvas")!.onpointerdown = place;
function dragSeed(e: React.PointerEvent<HTMLButtonElement>, i: number) {
  if (e.button !== 0) return;
  sel = i;
  const el = e.currentTarget;
  el.setPointerCapture(e.pointerId);
  el.onpointermove = (ev) => view.highlight(ev.clientX, ev.clientY);
  el.onpointerup = (ev) => {
    if (ev.clientY < el.getBoundingClientRect().top - 6) place(ev);
    view.highlight(-100, -100);
    el.onpointermove = null;
  };
  el.onpointercancel = () => view.highlight(-100, -100);
}
function Portrait({ i }: { i: number }) {
  return i >= 0 ? (
    <span
      className="portrait"
      style={{
        backgroundPosition:
          (i % 6) * 20 + "% " + (Math.floor(i / 6) * 100) / 3 + "%",
      }}
    />
  ) : null;
}
const online = false;
let invite = "",
  duoMatch = false;
function share(text: string) {
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else if (navigator.clipboard)
    navigator.clipboard
      .writeText(text)
      .then(() => note("Copiado"))
      .catch(() => window.prompt("Copie o convite", text));
  else window.prompt("Copie o convite", text);
}
function go(v: string) {
  tone(480);
  const paths: Record<string, string> = { account: "/incubacao", store: "/loja", lab: "/colecao", green: "/cultivo", missions: "/missoes", profile: "/perfil", base: "/base" };
  if(syncing&&(paths[v]||v==="play"))return note("Sincronizando o jardim…");
  if (paths[v] && account && cloud()) {
    cloud()!.go(paths[v]!);
    return;
  }
  if (v === "play") play();
  else mode = v;
}
const profileCode = () =>
  "MG-" +
  saved.deck
    .map((i) => i.toString(36))
    .join("")
    .toUpperCase();
function Panels({ income }: { income: number }) {
  const [nick, setNick] = React.useState(saved.nick),
    [pal, setPal] = React.useState(""),
    [code, setCode] = React.useState(""),
    [room, setRoom] = React.useState("");
  function add() {
    const parts = code.trim().toUpperCase().replace(/^MG-/, "");
    const ids = Array.from(parts, (j) => parseInt(j, 36));
    if (
      !pal.trim() ||
      new Set(ids).size !== 6 ||
      ids.length !== 6 ||
      !ids.every((i) => i >= 0 && i < seeds.length)
    )
      return note("Confira o apelido e o código da equipe");
    saved.friends = [
      { name: pal.trim(), ids },
      ...saved.friends.filter((a) => a.name !== pal.trim()),
    ];
    persist();
    setPal("");
    setCode("");
  }
  return (
    <section className={`panel premium-panel ${mode === "campaign" ? "campaign-panel" : ""}`}>
      <article>
        <button className="exit" onClick={home} aria-label="Fechar">
          ×
        </button>
        {mode === "profile" ? (
          <>
            <small>MEU PERFIL</small>
            <h2>{saved.nick}</h2>
            <input
              aria-label="Apelido"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              maxLength={16}
            />
            <button
              disabled={!nick.trim()}
              onClick={() => {
                saved.nick = nick.trim();
                persist();
                home();
              }}
            >
              Salvar
            </button>
            <p>{saved.wins} vitórias solo desde a versão 0.3</p>
            <p>
              {20 + saved.hybrids.length} espécies • {saved.dna} DNA
            </p>
            <button onClick={() => go("friends")}>Compartilhar equipe</button>
          </>
        ) : mode === "campaign" ? (
          <>
            <small>CAMPANHA</small>
            <h2>Escolha o território</h2>
            <Campaign level={saved.level} stage={stage} onChoose={(i) => { stage=i; saved.stage=i; persist(); home(); }}/>
            <p>Vença a fase anterior para abrir o próximo território.</p>
            <button className="go" onClick={play}>
              Batalhar na fase {stage + 1}
            </button>
          </>
        ) : mode === "store" ? (
          <><small>MERCADO DO JARDIM</small><h2>Loja de mutação</h2><p className="feature-notice">Economia em aprovação. Ouro, gemas e novas recompensas ainda não estão ativos. Nenhuma cobrança será realizada.</p><div className="market-feature"><Art id={0}/><div><h3>Baús & recursos</h3><p>Pacotes, ofertas diárias e baús aguardam valores aprovados.</p><button disabled>Compras não ativadas</button></div></div><h3>Conheça sua coleção</h3><p>Estas espécies já fazem parte do jogo. Explore atributos e monte sua equipe no laboratório, sem compra.</p><div className="plant-catalog">{seeds.slice(0,20).map((plant,i)=><button key={plant[0]} onClick={()=>{info=i;mode="lab"}}><span className="plant-token" style={{backgroundColor:colors[i]}}>{plant[1].slice(0,1)}</span><b>{plant[1]}</b><small>{plant[2]} energia</small><span>{plant[8]}</span></button>)}</div><button className="go" onClick={()=>go("lab")}>Montar equipe</button></>
        ) : mode === "missions" ? (
          <><small>DIÁRIO DO GUARDIÃO</small><h2>Missões da campanha</h2><p>Três territórios, uma última colheita. Seu avanço acompanha a campanha solo original.</p>{names.map((name,i)=><div className={`mission-entry ${i<=saved.level?'available':''}`} key={name}><Art id={i===0?1:i===1?4:5}/><div><small>TERRITÓRIO {i+1} · {i>saved.level?'BLOQUEADO':i<saved.level?'SUPERADO':'DISPONÍVEL'}</small><h3>{name}</h3><p>{i===0?'Proteja o núcleo e aprenda a combinar sua equipe.':i===1?'Use a energia da Lua para resistir à noite.':'Sobreviva ao frio e enfrente Paciente Zero.'}</p><span>Vitória solo: +2 DNA</span></div><button disabled={i>saved.level} onClick={()=>{stage=i;play()}}>Batalhar</button></div>)}<p>{saved.wins} vitórias solo registradas neste dispositivo.</p></>
        ) : mode === "events" ? (
          <><small>ESTAÇÃO DA COLHEITA</small><h2>Eventos do jardim</h2><div className="event-illustration"><Art id={3}/></div><p>Nenhum evento com data ou prêmio foi configurado. Não há contagem regressiva nem recompensa fictícia.</p><h3>Enquanto o próximo evento não chega</h3><p>Jogue os territórios disponíveis ou colete a produção real da sua estufa.</p><button className="go" onClick={()=>go("campaign")}>Explorar campanha</button><button onClick={()=>go("green")}>Visitar estufa</button></>
        ) : mode === "invites" ? (
          <><small>CORREIO DO JARDIM</small><h2>Convide um guardião</h2><div className="event-illustration"><Art id={7}/></div><p>Compartilhe o jogo e sua formação. Este link não concede recompensas nem valida indicações.</p><button className="go" onClick={()=>share("Jogue Mutant Garden comigo! https://battle-bloom-pause-play.lovable.app • Minha equipe: "+profileCode())}>Compartilhar o jogo</button><button onClick={()=>go("friends")}>Ver agenda e códigos</button><div className="feature-notice">Identidade Telegram, histórico de indicações, metas e presentes aguardam conexão e regras aprovadas. A agenda atual é local, sem verificação de identidade.</div></>
        ) : mode === "green" ? (
          <>
            <small>ESTUFA</small>
            <h2>{income} / 8 DNA</h2>
            <meter min={0} max={8} value={income} />
            <p>
              A estufa produz 1 DNA por hora. Use o DNA para pesquisar híbridos.
            </p>
            <button
              disabled={!income}
              className="go"
              onClick={() => {
                saved.dna += income;
                saved.last =
                  income === 8 ? Date.now() : saved.last + income * 3600000;
                persist();
                note("DNA coletado");
              }}
            >
              Coletar {income} DNA
            </button>
            <button onClick={() => go("lab")}>Laboratório</button>
          </>
        ) : (
          <>
            <small>AMIGOS</small>
            <h2>Jogar em dupla</h2>
            {online ? (
              <>
                <button className="go" onClick={() => coop("new")}>
                  Criar sala privada
                </button>
                <button onClick={() => coop()}>Dupla aleatória</button>
                <div>
                  <input
                    placeholder="Código da sala"
                    aria-label="Código da sala"
                    maxLength={8}
                    value={room}
                    onChange={(e) =>
                      setRoom(e.target.value.toUpperCase().trim())
                    }
                  />
                  <button
                    disabled={!/^[A-F0-9]{8}$/.test(room)}
                    onClick={() => coop(room)}
                  >
                    Entrar
                  </button>
                </div>
              </>
            ) : (
              <p>
                Duplas online aguardam um servidor compatível. Aqui você pode trocar equipes com amigos; a agenda é local e não verifica identidade Telegram.
              </p>
            )}
            <hr />
            <h3>Minha equipe • {profileCode()}</h3>
            <button
              onClick={() =>
                share(saved.nick + " • Mutant Garden • " + profileCode())
              }
            >
              Compartilhar código
            </button>
            <p>
              Salve um amigo neste dispositivo para experimentar a formação
              dele. O código representa as seis plantas.
            </p>
            <input
              placeholder="Apelido do amigo"
              aria-label="Apelido do amigo"
              maxLength={16}
              value={pal}
              onChange={(e) => setPal(e.target.value)}
            />
            <input
              placeholder="MG-XXXXXX"
              aria-label="Equipe do amigo"
              value={code}
              maxLength={9}
              onChange={(e) => setCode(e.target.value)}
            />
            <button onClick={add}>Salvar amigo</button>
            {saved.friends.map((a, j) => (
              <div className="contact" key={a.name}>
                <strong>{a.name}</strong>
                <p>{a.ids.map((i) => seeds[i][1]).join(" · ")}</p>
                <button
                  onClick={() => {
                    if (
                      a.ids.some((i) => i >= 20 && !saved.hybrids.includes(i))
                    )
                      return note("Pesquise o híbrido no laboratório");
                    saved.deck = [...a.ids];
                    persist();
                    home();
                    note("Equipe selecionada");
                  }}
                >
                  Usar equipe
                </button>
                <button
                  onClick={() => {
                    saved.friends.splice(j, 1);
                    persist();
                  }}
                >
                  Remover
                </button>
              </div>
            ))}
          </>
        )}
      </article>
    </section>
  );
}

function UI() {
  let playing = mode === "play",
    lab = mode === "lab",
    s = seeds[info],
    income = Math.max(
      0,
      Math.min(8, Math.floor((Date.now() - saved.last) / 3600000)),
    );
  const boss = g.e.find((enemy) => enemy.k >= 9);
  const baseRatio = Math.max(0, g.base.hp / g.base.maxHp);
  const baseCondition = baseRatio <= 0 ? "destroyed" : baseRatio <= .25 ? "critical" : baseRatio <= .5 ? "damaged" : baseRatio <= .75 ? "worn" : "intact";
  if (g.end === "Base destruída" && !defeatUntil) defeatUntil = performance.now() + 1400;
  const battleVisible = playing && (!g.end || performance.now() < defeatUntil);
  return (
    <>
      {[
        "home",
        "friends",
        "profile",
        "campaign",
        "green",
        "settings",
        "lab",
        "wait",
        "store", "missions", "events", "invites",
      ].includes(mode) && (
        <Lobby
          level={saved.level}
          wins={saved.wins}
          name={saved.nick}
          income={income}
          dna={saved.dna}
          stage={stage}
          title={stageName(stage)}
          go={go}
          low={saved.q === 0}
          account={!!account}
          coins={account?.profile.biomoedas ?? 0}
          crystals={account?.profile.mutationCrystals ?? 0}
        />
      )}
      {mode === "home" ? null : [
          "friends",
          "profile",
          "campaign",
          "green",
          "store", "missions", "events", "invites",
        ].includes(mode) ? (
        <Panels key={mode} income={income} />
      ) : battleVisible ? (
        <>
          <div className={`base-visual ${baseCondition}`} aria-hidden="true">
            <svg viewBox="0 0 120 330"><path className="base-cracks" d="M31 28l16 24-13 18 22 20M80 110L62 139l15 22-22 34M29 188l19 16-11 30 23 18"/><path className="base-boards" d="M9 166l75 42M82 164L12 213"/><g className="base-ruins"><path d="M0 303L18 229l24 18 19-75 23 59 27-20 9 92z"/><path d="M5 322l24-43 22 22 20-39 39 60z"/></g></svg>
            <div className="base-smoke"><i/><i/><i/></div>
          </div>
          <div className={`base-health ${baseCondition} ${g.base.hit > g.t ? "hit" : ""}`} role="progressbar" aria-label="Vida da base" aria-valuemin={0} aria-valuemax={g.base.maxHp} aria-valuenow={Math.ceil(g.base.hp)}>
            <div><span>Base <small>Nv. {g.base.level}</small></span><b>{Math.ceil(g.base.hp).toLocaleString("pt-BR")} / {g.base.maxHp.toLocaleString("pt-BR")} HP</b></div>
            <div className="base-track"><i style={{ width: `${baseRatio * 100}%` }} /></div>
          </div>
          <div className="scout">
            <small>{stageName(g.stage)}</small>
            <div>
              {g.n < count(g)
                ? enemies[enemyKind(g.n, count(g), g.stage)]!.name +
                  " • Fileira " +
                  (lane(g.n) + 1)
                : "Última onda"}
            </div>
          </div>
          {g.bossIntro > g.t && boss && (
            <div className="alpha-intro"><small>ABERRAÇÃO ALFA</small><strong>{enemies[boss.k]!.name}</strong><span>Fase {g.stage + 1} · prepare sua formação</span></div>
          )}
          {boss && (
            <div className={`alpha-health ${boss.phase ? 'enraged' : ''}`}>
              <div><small>ABERRAÇÃO ALFA · FASE {boss.phase + 1}</small><b>{enemies[boss.k]!.name}</b><span>Ponto fraco: {enemies[boss.k]!.weakness}</span></div>
              <progress max={boss.m} value={Math.max(0, boss.h)} />
            </div>
          )}
          {g.bossCast && <div className="boss-warning">{g.bossCast.skill} na fileira {g.bossCast.row + 1}</div>}
          <div className="top">
            <progress max={count(g)} value={g.n} />
            <b>Energia {Math.floor(g.power)}</b>
            <span>
              Onda {Math.min(5, 1 + Math.floor((g.n * 5) / count(g)))}/5
            </span>
            {!ws && (
              <>
                <button onClick={() => (speed = 3 - speed)}>{speed}×</button>
                <button onClick={() => (mode = "pause")}>Pausa</button>
              </>
            )}{" "}
            {ws && <button onClick={home}>Sair</button>}
          </div>
          <footer>
            <div className="tip">
              {g.t < 12
                ? "Arraste uma planta ou toque na semente e no gramado."
                : g.n === count(g) - 1
                  ? enemies[enemyKind(g.n, count(g), g.stage)]!.name + " chega na fileira " + (lane(g.n) + 1)
                  : sel < 0
                    ? sel === -1
                      ? "Toque na fileira para causar 120 de dano"
                      : "Retire uma planta e recupere 25%"
                    : seeds[sel][8]}
            </div>
            <div className="row">
              {[...g.deck, -1, -2].map((i) => {
                let cd = Math.ceil((i === -1 ? g.pulse : g.cd[i]) - g.t);
                return (
                  <button
                    key={i}
                    style={{ borderColor: i<0?"#fff":rarities[g.genetics.rarity[i]??0]!.color }}
                    className={"seed " + (sel === i ? "chosen" : "")}
                    onPointerDown={(e) => dragSeed(e, i)}
                    onClick={(e) => {
                      if (e.detail === 0) sel = i;
                    }}
                  >
                    <Portrait i={i} />
                    {i>=0&&<span className="card-tier" style={{color:rarities[g.genetics.rarity[i]??0]!.color}}>{rarities[g.genetics.rarity[i]??0]!.name} · {(g.genetics.growth[i]??0)+1}</span>}
                    {i === -1 ? "Pulso" : i === -2 ? "Retirar" : seeds[i][1]}
                    <strong>
                      {cd > 0 ? cd + "s" : i < 0 ? "—" : seeds[i][2]}
                    </strong>
                  </button>
                );
              })}
            </div>
          </footer>
        </>
      ) : (
        <section className={g.end === "Base destruída" ? "defeat-screen" : ""}>
          <article>
            {lab ? (
              <>
                <small>LABORATÓRIO • {saved.dna} DNA</small>
                <h2>Selecione 6 espécies · {saved.deck.length}/6</h2>
                <div className="grid">
                  {seeds.map(([name, label], i) =>
                    i < 20 || saved.hybrids.includes(i) ? (
                      <button
                        key={name}
                        className={saved.deck.includes(i) ? "chosen" : ""}
                        style={{ borderTopColor: colors[i] }}
                        onClick={() => {
                          info = i;
                          if (saved.deck.includes(i))
                            saved.deck = saved.deck.filter((j) => j !== i);
                          else if (saved.deck.length < 6) saved.deck.push(i);
                          else note("Remova uma espécie primeiro");
                        }}
                      >
                        <Portrait i={i} />
                        {label}
                      </button>
                    ) : null,
                  )}
                </div>
                <p>
                  {s[0]} · {s[2]} energia · {s[4]} PV
                  <br />
                  {s[8]}
                </p>
                <button
                  disabled={!income}
                  onClick={() => {
                    saved.dna += income;
                    saved.last = Date.now();
                    persist();
                  }}
                >
                  Estufa +{income}/8 DNA
                </button>
                {[20, 21].map((i) =>
                  saved.hybrids.includes(i) ? null : (
                    <button
                      key={i}
                      disabled={saved.dna < 3}
                      onClick={() => {
                        saved.dna -= 3;
                        saved.hybrids.push(i);
                        persist();
                      }}
                    >
                      {i === 20 ? "Brasa + Geada" : "Raio + Veneno"} · 3 DNA
                    </button>
                  ),
                )}
                <p>Uma vitória solo rende 2 DNA. A estufa produz 1 por hora.</p>
                <button
                  onClick={() => {
                    saved.deck = [...base];
                    info = 0;
                  }}
                >
                  Restaurar equipe
                </button>
                <button
                  className="go"
                  disabled={saved.deck.length !== 6}
                  onClick={() => {
                    persist();
                    home();
                  }}
                >
                  Confirmar
                </button>
              </>
            ) : mode === "wait" ? (
              <>
                {invite ? (
                  <>
                    <small>SALA PRIVADA</small>
                    <h2 style={{ userSelect: "text" }}>{invite}</h2>
                    <button
                      onClick={() =>
                        share("Mutant Garden • Amigos → Entrar • " + invite)
                      }
                    >
                      Compartilhar convite
                    </button>
                    <p>Aguardando seu amigo…</p>
                  </>
                ) : (
                  <h2>Buscando dupla…</h2>
                )}
                <p>Jardim compartilhado com equipe padrão e energia comum.</p>
                <button onClick={home}>Cancelar</button>
              </>
            ) : (
              <>
                <h2>
                  {g.end || (mode === "pause" ? "Partida pausada" : "Ajustes")}
                </h2>
                {g.end ? (
                  <p>
                    {g.end === "Base destruída" ? <>Fase alcançada: <b>{g.stage + 1}</b> · {g.kills} infectados eliminados · {Math.floor(g.t / 60)}:{String(Math.floor(g.t % 60)).padStart(2, "0")} em batalha</> : <>{g.kills} infectados eliminados{" "}</>}
                    {g.base.hp > 0 && !duoMatch && !account ? " • +2 DNA" : ""}
                    {victoryState && <span className="victory-verification">{victoryState}</span>}
                  </p>
                ) : (
                  <>
                    <p>Qualidade gráfica</p>
                    {["Baixo", "Médio", "Alto", "Ultra"].map((v, i) => (
                      <button
                        className={saved.q === i ? "chosen" : ""}
                        key={i}
                        onClick={() => {
                          saved.q = i;
                          persist();
                        }}
                      >
                        {v}
                      </button>
                    ))}
                    <p>
                      <button onClick={() => (sound = !sound)}>
                        Som {sound ? "ligado" : "desligado"}
                      </button>
                    </p>
                  </>
                )}
                <button onClick={home}>Início</button>
                {mode === "pause" && (
                  <button className="go" onClick={() => (mode = "play")}>
                    Continuar
                  </button>
                )}
                {g.end === "Base destruída" && <button onClick={() => go("lab")}>Melhorar plantas</button>}
                {g.end === "Base destruída" && account && <button onClick={() => go("base")}>Melhorar base</button>}
                {g.end && !duoMatch && (
                  <button className="go" onClick={play}>
                    {g.end === "Base destruída" ? "Tentar novamente" : "Rejogar"}
                  </button>
                )}
              </>
            )}
          </article>
        </section>
      )}
      {until > performance.now() && <aside>{msg}</aside>}
    </>
  );
}
let last = 0,
  acc = 0,
  render = 0,
  ui = 0;
document.onvisibilitychange = () => {
  last = 0;
  if (document.hidden && !ws && mode === "play" && !g.end) mode = "pause";
};
function frame(t: number) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  if (mode === "play" && !g.end && !ws) {
    acc += Math.min(250, t - (last || t)) * speed;
    while (acc >= 50 && !g.end) {
      let k = g.kills,
        b = g.b.length;
      tick(g);
      if (k < g.kills) tone(125);
      else if (b < g.b.length) tone(770);
      acc -= 50;
    }
    if (g.end && g.base.hp <= 0 && !defeatUntil) defeatUntil = performance.now() + 1400;
    if (g.end && g.base.hp > 0) {
      saved.stage = -1;
      if (account && cloud() && !victoryState) {
        victoryState = "Verificando vitória no servidor…";
        void cloud()!.recordVictory({ matchId, stage: g.stage, deck: g.deck, actions: recordedActions }).then(async (result) => {
          victoryState = result.duplicate ? "Vitória já registrada." : `Vitória confirmada: +${result.reward} Biomoedas, +${result.bioenergy} Bioenergia e +1 Semente.`;
          await syncCloud();
        }).catch((error: Error) => {
          victoryState = `Vitória não creditada: ${error.message}`;
        });
      } else if (!account) {
        saved.dna += 2;
        saved.wins++;
        saved.level = Math.max(stage + 1, saved.level);
        persist();
      }
    }
  }
  last = t;
  if (t - render >= 1000 / (saved.q < 2 ? 30 : 60) - 1) {
    view.draw(g, mode === "lab" ? t / 1000 : g.t + (ws ? 0 : acc / 1000), saved.q, !["lab", "play", "pause"].includes(mode));
    render = t;
  }
  if (t - ui > 65) {
    root.render(<UI />);
    ui = t;
  }
}
if (
  ["localhost", "127.0.0.1"].includes(location.hostname) &&
  new URLSearchParams(location.search).has("debug")
) {
  Object.assign(window, {
    __game: {
      get state() {
        return g;
      },
      spawn(kind: number, x: number, y: number) {
        spawn(g, kind);
        Object.assign(g.e[g.e.length - 1]!, { x, y });
      },
      sim(seconds: number) {
        for (let i = 0; i < seconds * 20 && !g.end; i++) tick(g);
      },
    },
  });
}
requestAnimationFrame(frame);
