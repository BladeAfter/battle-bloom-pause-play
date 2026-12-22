import {ensureUUID} from "../../../src/lib/webview-compat";
import {graphics,applyGraphics,slowLink,economyFPS,preferredQuality} from "../../../src/lib/graphics";
import {path,type GuideEvent,type Guide} from "../../../src/lib/guide";
import {JourneyScreen} from "./journey";
import {remaining,timer,type Season} from "./incubation";
import {nextGift,type JourneyCommand,type Journey} from "../../../src/lib/journey";
import {Coach,Lesson,lyra,say} from "./mentor";
import {Christmas,Meadow,Team,type Collection} from "./season"
import {Guardians} from "./guardians";
import {Alliance,type AllianceResponse} from "./alliance"
import {Missions,type MissionState,type CommunityState} from "./missions"
import {geneticPower,type Rewards} from "./rewards"
import {chooseLanguage,languages,locale,t} from "./language";
import {Profile,progress,type Player,type Identity,type Edit,type PortraitItem} from "./player.tsx"
import {combatSeed} from "./game.ts"
import {Organism} from "./organism.tsx"
import {drawRank,analyze,validate,type Creation,type Library} from "./mutant.ts"
import type {Command} from "./editor.tsx"
import { flowerArt } from "./botanical.ts";
import { Sanctuary } from "./sanctuary.tsx";
import {Bench,specimen} from "./bench.tsx";
import {form,fee,pairing,resolve,title,type Pair,type Finding} from "./fusion.ts";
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
import { garden, colors } from "./board.ts";
ensureUUID();
const view = garden(),
  root = createRoot(document.getElementById("root")!);
type CloudAccount = {
  firstDefense?:boolean;
  recovered?: string[];
  guide?: Guide|null;
  vip?: import("../../../src/lib/vip").Vip | null;
  preferences:{quality:number;sound:boolean;stage:number;language:string};
  friends:{name:string;ids:number[]}[];
  profile: {bioenergia?:number;alphaCores?:number;bioimplants?:number; starterJourney?:boolean;welcomePending?:boolean;nickname: string; highestStage: number; selectedDeck: number[]; dnaSamples: number; biomoedas: number; mutationCrystals: number; baseLevel: number };
  plants: { id:string;hybridForm?:number|null; representative?:boolean; species: number; rarity: number; geneticStage: number; bioimplant: number }[];
  difficulty: { healthPerStage: number; baseEnemies: number };
};
let library:Library|undefined;
let amber:string|null=null;
let identity:Identity|undefined;
let receipt:import("./rewards").Receipt|undefined, xpEarned=0;
let ambassadorUntil=0
type CloudBridge = {
 planted?:()=>void;
 journey?:(action:JourneyCommand)=>Promise<Journey|null>;
 region?:(id:number)=>void;
 guide?:(data:GuideEvent)=>Promise<Guide>; guideWallet?:()=>void;guideMode?:(mode:number)=>void; odds?:()=>Promise<number[]|undefined>;
 launch?:(phase:"restore"|"garden"|"prepare"|"reveal"|"telegram"|"error",percent?:number)=>void;
 explore:(daily?:boolean)=>void;
 eventWallet:()=>void;
 christmas:()=>Promise<Collection|null>;
 saveTeam:(deck:number[])=>Promise<void>;
 save:(input:{preferences:{quality:number;sound:boolean;stage:number;language:string};friends:{name:string;ids:number[]}[]})=>Promise<unknown>;
 welcome:()=>Promise<void>;
 alliance:(tier:number,offset:number)=>Promise<AllianceResponse>;
 shareInvite:(lang:string)=>Promise<boolean>;
 telegramLink:(url:string)=>void;
 ambassador:(op:"verify"|"claim")=>Promise<MissionState>;
 community?:(op:"state"|"claim")=>Promise<CommunityState>;
 rewards?:()=>Promise<Rewards>;
 begin?:(data:unknown)=>Promise<void>;
 previewWallet:()=>void; telegram?:{first_name:string;last_name?:string;username?:string;photo_url?:string};identity:(data:Edit|null)=>Promise<Identity>; mutants:(data:Command)=>Promise<Library>; amber:()=>Promise<string>; experiment:(action:string,a:number,b:number,base:number)=>Promise<Archive>; getState: () => Promise<CloudAccount | null>; recordVictory: (input: unknown) => Promise<any>; go: (path: string) => void };
type Archive={findings:Finding[];pending:number};
let records:Archive={findings:[],pending:-1},busy=false;
function archive(){return account?records:saved}
let account: CloudAccount | null = null,
  matchId = crypto.randomUUID(),
  recordedActions: { tick: number; seq: number; i: number; x: number; y: number }[] = [],
  victoryState: string | string[] = "",
  victoryPending = false,
  nextStage: number | null = null,
  defeatUntil = 0;
const cloud = () => (window as any).mutantCloud as CloudBridge | undefined;
function battleGenetics(): GeneticSnapshot {
  const snapshot: GeneticSnapshot = { starterJourney:account?.profile.starterJourney,firstDefense:account?.firstDefense,growth: [], rarity: [], implant: [] };
  for (const plant of account?.plants ?? []) {
    if(plant.representative===false)continue;
    snapshot.growth[plant.species] = plant.geneticStage;
    snapshot.rarity[plant.species] = plant.rarity;
    if(plant.hybridForm!=null)(snapshot.forms??=[])[plant.species]=plant.hybridForm;
    snapshot.implant[plant.species] = plant.bioimplant;
  }
  if(!account)for(const f of saved.findings){
    snapshot.rarity[f.kind]=f.rank;
    (snapshot.forms??=[])[f.kind]=form(f)
  }
  const active=getLibrary().items.find(m=>m.slot>=0)
  if(active)snapshot.mutant=active
  return snapshot;
}
const newBattle = () => start(saved.deck, stage, battleGenetics(), account?.difficulty, account?.profile.baseLevel ?? 1);
let trail:Season|null=null;
let trailSequence=0;
let previewTrail=false;
async function journeyCommand(action:JourneyCommand) {
  const owner=account;
  const seq=++trailSequence;
  const state=await cloud()?.journey?.(action);
  if(!state)throw Error("No journey");
  if(owner!==account||seq!==trailSequence)throw Error("Refresh journey");
  trail={...state,received:performance.now()};
  if(action.op==="claim"){
    if(action.day===1 && state.trained!=null && state.trained>=0){
      const trained=account?.plants.find(p=>p.species===state.trained && p.representative!==false);
      if(trained && trained.geneticStage===0)trained.geneticStage=1;
    }
    void syncCloud();
  }
}
function refreshTrail() {
  if(account?.profile.starterJourney && account.profile.highestStage>0)
    void journeyCommand({op:"read"}).catch(()=>{});
  else trail=null;
}
window.addEventListener("journey-refresh",refreshTrail);
let syncing=false;
let opening=true;
let deferredHome=false;
let guiding=false;
let autoStart=false;
let revealOnPaint=false;
let syncFailure="";
let retries=0;
let retryTimer:number|undefined;
function retrySync(){
  if(syncFailure && !syncing && mode!=="play" && mode!=="pause") void syncCloud();
}
window.addEventListener("online",retrySync);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)retrySync()});
async function syncCloud() {
  if(syncing||mode==="play"&&!g.end||mode==="pause")return;
  syncing=true;
  window.clearTimeout(retryTimer);
  try {
    const current = (await cloud()?.getState()) ?? null;
    if(!current&&account)throw Error("garden-load");

    account=current;
    refreshTrail();
    // Upgrade an open preview only if the player is still in the shop.
    if (account && mode === "store") cloud()?.go("/loja");
    if (account) {
      cloud()?.launch?.("restore",45);
      let restored=0;
      const advance=()=>cloud()?.launch?.("restore",45+6*++restored);
      const bridge = cloud()!;
      const direct = opening && mode==="home" && account.firstDefense && account.profile.welcomePending &&
        !account.guide?.at && !account.guide?.paused && !account.guide?.skipped && !account.guide?.finished;
      if (!direct) {
      const owner=account;
      void bridge.amber().then(value=>{if(account===owner)amber=value}).catch(()=>{});
      [records,library,identity] = await Promise.all([

        bridge.experiment("list",0,0,0).catch(()=>records).finally(advance),
        bridge.mutants({action:"list",id:crypto.randomUUID(),slot:-1}).catch(()=>undefined).finally(advance),
        bridge.identity(null).catch(()=>undefined).finally(advance)
      ]);
      }
      saved.q=graphics(account.preferences.quality);applyGraphics(saved.q); sound=account.preferences.sound;
      saved.friends=account.friends;
      chooseLanguage(account.preferences.language);
      stage=account.preferences.stage;
      saved.nick = account.profile.nickname;
      saved.level = account.profile.highestStage;
      saved.deck = [...account.profile.selectedDeck];
      saved.dna = account.profile.dnaSamples;
      stage = account.profile.welcomePending && !saved.level?0:Math.min(stage, saved.level);
      if(account.recovered?.includes(matchId) && g.end==="Jardim protegido"){
        victoryState="Vitória já registrada.";
        if(g.raid<0 && saved.level>g.stage) nextStage=g.stage+1;
      }
      if(direct){
        dismissed=true;
        deferredHome=true;
        play();
      }else if(mode!=="play")g = newBattle();
      if(!direct)deferredHome=false;
    }
    if(opening && cloud()?.launch){
      cloud()?.launch?.("garden",70);

      cloud()?.launch?.("prepare",98);
      revealOnPaint=true;
    }
    retries=0;
    syncFailure="";
  } catch (error) {
    if(opening)cloud()?.launch?.(error instanceof Error && error.message==="telegram-login"?"telegram":"error");
    syncFailure=error instanceof Error && error.message==="telegram-login"
      ?"Verificação indisponível. Reabra o jogo pelo Telegram ou fale com o bot."
      :"Não foi possível atualizar a conta";
    if(retries<2) retryTimer=window.setTimeout(retrySync,[1200,3500][retries++]);
  }finally{syncing=false}
}
window.addEventListener("mutant-cloud-ready", syncCloud);
if (cloud()) queueMicrotask(syncCloud);
let saved = {
  mutants:[] as Creation[],publicId:crypto.randomUUID(),joined:Date.now(),losses:0,kills:0,avatar:"",
  level: 0,
  nick: "",
  wins: 0,
  stage: -1,
  friends: [] as { name: string; ids: number[] }[],
  dna: 0,
  hybrids: [] as number[],
  findings: [] as Finding[],pending:-1,
  deck: base,
  last: Date.now(),
  q: graphics(),
};
applyGraphics(saved.q);
(navigator as Navigator & {connection?: EventTarget}).connection?.addEventListener?.("change",()=>{
  saved.q=graphics(account?.preferences.quality);
  applyGraphics(saved.q);
  if(!saved.q)view.drop();
});
// The previous mg1 save stays untouched for a reviewed legacy import.
// A guest can try combat, but cannot earn or spend account resources.
function player():Player{
 const tg=cloud()?.telegram
 const items=getLibrary().items
 const gallery:PortraitItem[]=account?account.plants.map(p=>({key:"p:"+p.id,name:seeds[p.species]![1],species:p.species,rank:p.rarity,form:p.hybridForm??null})):samples().map(i=>{
 const f=saved.findings.find(a=>a.kind===i)
 return {key:"p:"+i,name:seeds[i]![1],species:i,rank:f?.rank??0,form:f?form(f):-1}
 })
 for(const m of items)gallery.push({key:"m:"+m.id,name:m.name,rank:m.rank,genes:m})
 const pic=tg?.photo_url
 if(pic?.startsWith("https://"))gallery.unshift({key:"telegram",name:"Telegram",photo:pic,rank:0})
 const data:Identity=account?identity??{tag:"",avatar:"",joined:"",kills:0,wins:0,losses:0,summons:0,milestones:0}:{tag:"MG-"+saved.publicId.replaceAll("-","").toUpperCase(),avatar:saved.avatar,joined:new Date(saved.joined).toISOString(),kills:saved.kills,wins:saved.wins,losses:saved.losses,summons:0,milestones:Number(saved.level>=1)+Number(saved.level>=10)}
 const found=archive().findings.length
 return {ambassador:performance.now()<ambassadorUntil,identity:data,gallery,active:gallery.find(a=>a.key===data.avatar)??gallery[0]!,stage:saved.level,name:(saved.nick!=="Guardião"&&saved.nick)||[tg?.first_name,tg?.last_name].filter(Boolean).join(" ")||tg?.username||"",found,created:items.length,progress:progress(data,saved.level,found,items.length)}
}
async function savePlayer(edit:Edit){
 if(!account)throw Error("Entre na conta para salvar o perfil");
 if(!player().gallery.some(a=>a.key===edit.avatar))throw Error()
 if(account)identity=await cloud()!.identity(edit)
 saved.nick=edit.name;saved.avatar=edit.avatar;persist()
}
function getLibrary():Library{
 return {items:account?library?.items??[]:saved.mutants,dna:saved.dna,unlocks:account?library?.unlocks??[true]:[true,saved.mutants.some(m=>m.xp>=3),saved.findings.length>0,saved.level>=10,saved.findings.some(f=>f.rank>=5)]}
}
async function submit(cmd:Command){
 if(account){
 const next=await cloud()!.mutants(cmd);library=next;saved.dna=next.dna;return next
 }
 throw Error("Entre na conta para criar e equipar plantas");
}

function samples(){
 return account?account.plants.filter(p=>p.representative!==false).map(p=>p.species):[...seeds.keys()].filter(i=>i<20||saved.hybrids.includes(i))
}
async function research(pair:Pair){
 if(busy||syncing)return
 busy=true
 try{
 const {a,b,kind,base}=pair;
 if(account){
 records=await cloud()!.experiment("start",a,b,base)
 await syncCloud()
 return
 }
 throw Error("Entre na conta para usar o laboratório");
 }finally{busy=false}
}
function formation(i:number){
 info=i
 if(account){cloud()!.go("/colecao");return}
 if(saved.pending===i){saved.pending=-1;persist()}mode="formation"
}
let saveQueue=Promise.resolve();
function persist() {
  if(!account||!cloud())return;
  const input={preferences:{quality:preferredQuality(account?.preferences.quality),sound,stage:Math.max(0,stage),language:locale()},friends:saved.friends.map(f=>({...f,ids:[...f.ids]}))};
  saveQueue=saveQueue.then(()=>cloud()!.save(input)).then(()=>{}).catch(()=>note("Preferências não salvas. Confira sua conexão."));
}

let stage = saved.stage >= 0 ? saved.stage : saved.level,
  g = newBattle(),
  mode = location.hash==="#missions"?"missions":"home",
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
  mode = "home";help=false;
  if(g.firstDefense)applyGraphics(saved.q);
  if(deferredHome&&!syncing)queueMicrotask(()=>{if(mode==="home"&&deferredHome)void syncCloud()});
  if(syncFailure&&retries<2) queueMicrotask(retrySync);
  duoMatch = false;
  invite = "";
  g = newBattle();
  speed = 1;
  defeatUntil = 0;
  sel = g.deck[0];
}
function play(raid=-1) {
  if (victoryPending) return note("Verificando vitória no servidor…");
  nextStage = null;
  home();
  acc = 0;
  matchId = crypto.randomUUID();
  if(raid>=0)g=start(saved.deck,stage,battleGenetics(),account?.difficulty,account?.profile.baseLevel??1,raid)
  guiding=g.firstDefense;
  autoStart=g.firstDefense;
  if(guiding){sel=5;applyGraphics(0)}
  if(account)void cloud()?.begin?.({matchId,stage,deck:saved.deck,mutantId:g.mutant?.id,raid}).catch(()=>note("Não foi possível iniciar a validação"))
  recordedActions = [];
  victoryState = "";receipt=undefined;xpEarned=0;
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
let lesson = -1,
  replay = false,
  help = false,
  saving = false,
  dismissed = false;
let lessonError = false,
  impactUntil = 0;
function openLesson(at: number) {
  help = false;
  lessonError = false;
  lesson = at;
  impactUntil = 0;
  if (at >= 3 && at <= 6) {
    home();
    mode = "play";
    acc = 0;
    sel = -2;
    speed = 1;
    g = start([0, 5], 0, { starterJourney: true, growth: [], rarity: [], implant: [] });
    if (at >= 4) act(g, 5, 0, 2);
    if (at >= 5) act(g, 0, 2, 2);
    if (at === 6) {
      speed = 2;
      while (g.step < 248) tick(g);
    }
  } else if (mode === "play") home();
}
function leaveLesson() {
  dismissed = true;
  if (account) account.profile.welcomePending = false;
  lesson = -1;
  help = false;
  replay = false;
  impactUntil = 0;
  lessonError = false;
  home();
}
async function submitGuide(action: GuideEvent) {
  if (saving) return;
  saving = true;
  lessonError = false;
  try {
    if (account && !replay) {
      const bridge = cloud();
      if (!bridge?.guide) throw Error();
      let timer = 0;
      try {
        account.guide = await Promise.race([
          bridge.guide(action),
          new Promise<never>((_, reject) => {
            timer = window.setTimeout(reject, 12000);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    }
    if (!replay && account?.guide?.finished) {
      leaveLesson();
      return;
    }
    if (action.op === "resume") {
      openLesson(account?.guide?.at ?? 0);
      return;
    }
    if (action.op !== "step" || lesson === path.length - 1) {
      leaveLesson();
      return;
    }
    const next = !replay && account?.guide ? account.guide.at : lesson + 1;
    if (replay && [2, 7, 8, 9, 10].includes(next)) {
      leaveLesson();
      help = true;
      return;
    }
    if (next !== lesson + 1) {
      openLesson(next);
      return;
    }
    if (next === 4 || next === 5) {
      lesson = next;
      sel = -2;
      return;
    }
    if (next === 6) {
      lesson = next;
      sel = -2;
      return;
    }
    openLesson(next);
  } catch {
    lessonError = true;
  } finally {
    saving = false;
  }
}
function pass(value?: number) {
  const step = path[lesson];
  if (step) void submitGuide({ op: "step", event: step[1], at: lesson, value });
}
window.addEventListener("guardian-visit", (e) => {
  if (lesson === 10) pass((e as CustomEvent<number>).detail);
});
function trainPlace(x: number, y: number) {
  if (saving || impactUntil || y !== 2) return;
  if (lesson === 3 && sel === 5 && x === 0) {
    tone(400);
    act(g, 5, x, y);
    if (g.p.some((p) => p.i === 5)) pass(0);
  }
  if (lesson === 4 && sel === 0 && x === 2) {
    tone(520);
    act(g, 0, x, y);
    if (g.p.some((p) => p.i === 0)) pass(2);
  }
  if (lesson === 6 && sel === -1 && g.step >= 248 && g.e.some((e) => e.y === 2)) {
    tone(140);
    act(g, -1, x, y);
    impactUntil = performance.now() + 1050;
  }
}
function LessonActions() {
  return (
    <div className="ly-actions">
      <span>
        ✦ {say("Treino", "Practice")} · {lesson + 1}/{path.length}
      </span>
      {!replay && (
        <button disabled={saving} onClick={() => void submitGuide({ op: "pause" })}>
          {t("Pausar")}
        </button>
      )}
      <button disabled={saving} onClick={() => void submitGuide({ op: "skip" })}>
        {replay ? t("Fechar") : say("Pular", "Skip")}
      </button>
    </div>
  );
}
function LocalHint({ topic }: { topic: "missions" | "lab" }) {
  const state = account?.guide;
  const [visible, display] = React.useState(
    help || (!!state && !state.skipped && !state.paused && !state.seen.includes(topic)),
  );
  function finish() {
    display(false);
    help = false;
    void cloud()
      ?.guide?.({ op: "context", topic })
      .then((s) => {
        if (account) account.guide = s;
      })
      .catch(() => {});
  }
  return visible ? (
    <div className="ly-coach ly-local">
      {lyra(1)}
      <div>
        <b>LYRA</b>
        <p>
          {topic === "missions"
            ? say(
                "Abra o desafio diário. Veja as condições de cada missão antes de coletar. Para a missão de embaixador, use #MutaBloom no nome do Telegram. Explore as colônias para missões semanais e a torre para o ranking.",
                "Open daily challenges and check each requirement. The ambassador mission uses #MutaBloom in your Telegram name. Visit colonies for weekly missions and the tower for rankings.",
              )
            : say(
                "Combine partes e observe o custo e as chances de raridade. Ajuste o elemento antes de gastar DNA. Para testar sem consumir, abra Laboratório no Guia.",
                "Mix parts and check rarity odds and cost. Adjust the element before spending DNA. Practice for free in the Guide.",
              )}
        </p>
        <button onClick={finish}>{say("Entendi", "Got it")}</button>
      </div>
    </div>
  ) : (
    <button className="ly-help" onClick={() => display(true)}>
      {lyra()}<span>Tutorial</span>
    </button>
  );
}
function GuideLayer() {
  const state = account?.guide ?? null;
  if (lesson < 0) {
    if ((mode === "missions" || mode === "lab") && account)
      return <LocalHint key={mode} topic={mode === "lab" ? "lab" : "missions"} />;
    if (mode !== "home" || opening || syncing || previewTrail) return null;
    if (!help)
      return (
        <button
          className="ly-help ly-start"
          aria-label={say("Tutorial · Guia do Guardião", "Tutorial · Guardian Guide")}
          onClick={() => (help = true)}
        >
          {lyra(state?.claimed ? 2 : 0)}<span>Tutorial</span>
        </button>
      );
    const chapters: [string, number][] = [
      [say("Primeiros passos", "Getting started"), 0],
      [t("Plantas"), 1],
      [t("Energia"), 2],
      [t("Combate"), 3],
      [t("Evolução"), 7],
      [t("Laboratório"), 8],
      [t("Invocações"), 9],
    ];
    return (
      <div className="ly-stage ly-library">
        <div className="ly-land" />
        <div className="ly-actions">
          <span />
          <button onClick={() => (help = false)}>{t("Fechar")}</button>
        </div>
        <div className="ly-content">
          <div className="ly-talk">
            {lyra()}
            <div>
              <b>LYRA</b>
              <h2>{say("Guia do Guardião", "Guardian Guide")}</h2>
              {state?.claimed && <span>✦ {say("Guardião Iniciante", "Novice Guardian")}</span>}
            </div>
          </div>
          {state && !state.finished && (
            <button
              className="ly-gold"
              disabled={saving}
              onClick={() => {
                replay = false;
                void submitGuide({ op: "resume" });
              }}
            >
              {say("Retomar treinamento", "Resume training")} · {state.at + 1}/{path.length}
            </button>
          )}
          {lessonError && <p>{t("Dados indisponíveis")}</p>}
          <div className="ly-group">
            {chapters.map(([name, at]) => (
              <button
                key={at}
                onClick={() => {
                  replay = true;
                  openLesson(at);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="ly-group">
            {[
              "Exploração",
              "Expedições",
              "Torre",
              "Incursões",
              "Jardim",
              "Arena",
              "Colônias",
              "Arquivo",
              "Missões",
              "Carteira",
            ].map((name, i) => (
              <button
                key={name}
                onClick={() => {
                  help = false;
                  if (i < 8 && account) cloud()?.guideMode?.(i - 1);
                  else if (i === 9 && account) cloud()?.guideWallet?.();
                  else {
                    help = i === 8;
                    go(i === 8 ? "missions" : i === 9 ? "wallet" : "explore");
                  }
                }}
              >
                {t(name)}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  const field = lesson >= 3 && lesson <= 6;
  return (
    <div className={field ? "ly-field" : "ly-stage"}>
      {field ? (
        <Coach step={lesson} selected={sel} game={g} cell={view.cell} />
      ) : (
        <Lesson
          key={lesson}
          step={lesson}
          profile={player()}
          nickname={saved.nick}
          balances={account?.profile}
          amber={amber}
          visit={() => cloud()?.guideMode?.(-1)}
          done={pass}
          odds={async () => cloud()?.odds?.()}
          replay={replay}
        />
      )}
      {!field && <LessonActions />}
      {lessonError && (
        <div className="ly-fail">
          {t("Dados indisponíveis")}{" "}
          <button onClick={() => openLesson(lesson)}>{t("Tentar novamente")}</button>
          <button onClick={leaveLesson}>{t("Início")}</button>
        </div>
      )}
    </div>
  );
}
function place(e: { clientX: number; clientY: number }) {
  if (mode !== "play" || g.end) return;
  let [x, y] = view.pick(e.clientX, e.clientY);
  if (y < 0 || y > 4 || x < 0 || x > 8) return;
  if(lesson>=0)return trainPlace(x,y);
  if(guiding && autoStart){
    const lotus = g.p.some(p=>p.i===5);
    if(y!==2 || x!==(lotus?2:0) || sel!==(lotus?0:5))return;
  }
  if (sel >= 0 && g.p.some((p) => p.x === x && p.y === y))
    return note("Posição ocupada");
  if (sel >= 0 && g.power < combatSeed(g,sel)[2]) return note("Energia insuficiente");
  if ((sel === -1 ? g.pulse : g.cd[sel]) > g.t)
    return note("Aguarde a recarga");
  if (ws) ws.send(JSON.stringify([sel, x, y]));
  else {
    if (account) recordedActions.push({ tick: g.step, seq: recordedActions.length, i: sel, x, y });
    const initial=!g.p.length;
    act(g, sel, x, y);
    if(account && g.stage===0 && g.raid<0 && initial && g.p.length)cloud()?.planted?.();
    if(g.firstDefense){
      if(sel===5 && guiding)sel=0;
      if(g.p.some(p=>p.i===0 && p.y===2))autoStart=false;
    }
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
  if(i===24&&g.mutant)return <span className="portrait"><Organism genes={g.mutant}/></span>
  if(i>=22)return <span className="portrait" style={flowerArt(i)}/>;
  const f=archive().findings.find(f=>f.kind===i);if(f&&(!account||account.plants.some(p=>p.species===i&&p.representative!==false&&p.hybridForm===form(f))))return specimen(f);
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
      .catch(() => window.prompt(t("Copie o convite"), text));
  else window.prompt(t("Copie o convite"), text);
}
function go(v: string) {
  if(v==="journey"){
    if(!account?.profile.highestStage)return go("checkin");
    previewTrail=true;
    if(!trail || performance.now()-trail.received>15000)refreshTrail();
    return;
  }
  if(v==="evolve")return cloud()?.go("/metamorfose");
  if(["lands","raid","arena","clan"].includes(v))return cloud()?.region?.(({lands:0,raid:2,arena:4,clan:5})[v]!);
  if(v==="explore" || v==="checkin")return cloud()?.explore(v==="checkin");
  tone(480);
  if (v === "store") {
    const bridge = cloud();
    if (account && bridge) return bridge.go("/loja");
    mode = "store";
    return;
  }
  const paths: Record<string, string> = { account: "/colecao", wallet:"/loja#carteira", formation: "/colecao", green: "/cultivo", base: "/base" };
  if(syncing&&v!=="wallet"&&(v==="lab"||paths[v]||v==="play"))return note("Sincronizando o jardim…");
  if(!account&&v!=="wallet"&&(v==="lab"||v==="profile"||paths[v])){cloud()?.go("/auth");return}
  if(v==="wallet"&&!account){if(cloud())return cloud()!.previewWallet();v="store"}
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
  const [pal, setPal] = React.useState(""),
    [code, setCode] = React.useState(""),
    [room, setRoom] = React.useState("");
  const [guide,setGuide]=React.useState(false);
  const [catalog,setCatalog]=React.useState(false);
  const bridge=cloud()
  if(mode==="invites")return <Alliance close={home} friends={()=>go("friends")} online={!!account} read={bridge?.alliance} prepare={bridge?.shareInvite} open={bridge?.telegramLink}/>
  if(mode==="missions")return <Missions close={home} online={!!account} names={names} wins={account?identity?.wins:undefined} level={saved.level} dna={saved.dna}
   species={new Set(player().gallery.map(x=>x.species).filter(x=>x!=null)).size} growth={account?.plants.filter(p=>p.geneticStage===4).length??0}
   gp={geneticPower(g)} go={go} battle={(i,raid)=>{stage=i;play(raid)}} load={bridge?.rewards} verify={bridge?.ambassador} community={bridge?.community} open={bridge?.telegramLink}
   credit={dna=>{if(account){account.profile.dnaSamples=dna;saved.dna=dna}}}
   update={s=>{ambassadorUntil=s?.status==="verified"?performance.now()+Math.min(180,s.seconds)*1000:0;
   if(s&&account){account.profile.dnaSamples=s.dna;saved.dna=s.dna}}}/>
  if(mode==="store"&&!catalog)return <Sanctuary walletPage={cloud()?.previewWallet} exit={home} extras={()=>setCatalog(true)}/>;
  if(mode==="events")return <Christmas close={home} go={v=>v==="wallet"&&bridge?bridge.eventWallet():go(v)} load={account?bridge?.christmas:undefined}/>
  function add() {
    if(saved.friends.length>=50&&!saved.friends.some(f=>f.name===pal.trim()))return note("Agenda cheia")
    const parts = code.trim().toUpperCase().replace(/^MG-/, "");
    const ids = Array.from(parts, (j) => parseInt(j, 36));
    if (
      !pal.trim() ||
      new Set(ids).size !== ids.length ||
      ids.length<2 || ids.length>6 ||
      !ids.every((i) => i >= 0 && i < seeds.length)
    )
      return note("Confira o apelido e o código da equipe");
    until=0;
    saved.friends = [
      { name: pal.trim(), ids },
      ...saved.friends.filter((a) => a.name !== pal.trim()),
    ];
    persist();
    setPal("");
    setCode("");
  }
  if(mode==="friends")return <Meadow close={()=>{until=0;home()}}>
    <div className="seasonView">
      <small>MUTA BLOOM</small><h2>Amigos</h2>
      <img className="pals" src="./bloom/garden-friends.webp" alt=""/>
      <strong className="flowerName">Minha equipe</strong>
    </div>
    <div className="meadowBase">
      <Team deck={saved.deck}/>
      <div className="codeLine">
       <button translate="no" aria-label="Copiar código" onClick={async()=>{
        try{await navigator.clipboard.writeText(profileCode());note("Copiado")}
        catch{window.prompt(t("Copie o convite"),profileCode())}
       }}>{profileCode()} <span>⧉</span></button>
       <button className="honey" onClick={()=>share(saved.nick+" • Muta Bloom • "+profileCode())}>Compartilhar código</button>
      </div>
      <p>Troque formações com amigos usando o código da equipe.</p>
      <div className="ribbon"><img alt="" src="./bloom/garden-invites.webp"/>Adicionar amigo</div>
      <div className="palFields">
       <input placeholder="Apelido do amigo" aria-label="Apelido do amigo" maxLength={16} value={pal} onChange={e=>setPal(e.target.value)}/>
       <input placeholder="MG-XXXXXX" aria-label="Código da equipe" autoCapitalize="characters" spellCheck={false} maxLength={9} value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/>
      </div>
      <button className="honey" onClick={add} disabled={!pal.trim()||!code.trim()}>Salvar amigo</button>
      {saved.friends.length>0&&<div className="ribbon">Equipes salvas</div>}
      {saved.friends.map((a,j)=><div className="palRow" key={a.name}>
        <b translate="no">{a.name}</b><Team deck={a.ids}/>
        <div className="trailLinks">
         <button onClick={async()=>{
           if(a.ids.some(i=>!samples().includes(i)))return note("A equipe contém espécies não descobertas")
           if(account){
            if(!bridge)return
            try{await bridge.saveTeam(a.ids)}catch{return note("Não foi possível salvar. Tente novamente.")}
           }
           saved.deck=[...a.ids];home();note("Equipe selecionada")
         }}>Usar equipe</button>
         <button onClick={()=>{saved.friends.splice(j,1);persist()}}>Remover</button>
        </div>
      </div>)}
      <div className="trailLinks"><button onClick={()=>go('invites')}>Bloom Alliance</button></div>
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
            ) : <p>Duplas online indisponíveis</p>}
    </div>
  </Meadow>
  return (
    <section className={`panel premium-panel screen-${mode} ${mode === "campaign" ? "campaign-panel" : ""}`}>
      <article>
        <button className="exit" onClick={home} aria-label="Fechar">
          ×
        </button>
        {mode === "profile" ? (
          <Profile player={player()} save={savePlayer} share={()=>go("friends")} legacy={account?()=>cloud()!.go("/perfil"):undefined}/>
        ) : mode === "campaign" ? (
          <>
            <Campaign level={saved.level} stage={stage} onChoose={(i) => { stage=i; saved.stage=i; persist(); home(); }}/>
            <button className="go" onClick={()=>play()}>
              Batalhar na fase {stage + 1}
            </button>
          </>
        ) : mode === "store" ? (
          <>
            <div className="panorama"><small>LOJA DO JARDIM</small><h2>Mercado de<br/>mutações</h2><span>Compras indisponíveis</span></div>
            <div className="shelves">
              <div className="switches">{["Espécies","Ascensão Elemental"].map((label,i)=><button key={label} aria-pressed={guide===!!i} onClick={()=>setGuide(!!i)}>{label}</button>)}</div>
              {guide ? <div className="rank-list"><h3>Invocação de Sementes</h3><p>Chances base por invocação. Combine três exemplares da mesma espécie e raridade para ascender.</p>
              {rarities.map((rank,i)=><div key={rank.name} style={{borderColor:rank.color}}><b style={{color:rank.color}}>{rank.name}</b><span>{["Estado natural","Energia elemental ativa","Energia intensificada","Poder da natureza antiga","Força original dos elementos","Energia cósmica","Evolução suprema"][i]}</span><strong>{rank.chance.toLocaleString(locale())}%</strong></div>)}</div>
              : <div className="showcase">{seeds.slice(0,20).map((plant,i)=><button key={plant[0]} aria-label={plant[1]+", "+plant[2]+" de energia. "+plant[8]} onClick={()=>{formation(i)}}><Portrait i={i}/><b>{plant[1]}</b><span>{plant[2]} energia</span></button>)}</div>}
              <button className="go" onClick={()=>go("formation")}>Montar equipe</button>
            </div>
          </>
        ) : mode === "green" ? (
          <>
            <div className="panorama"><small>ESTUFA</small><h2>Reserva<br/>de DNA</h2><span>1 DNA por hora</span></div>
            <div className="shelves">
              <div className="yield"><strong>{income} <span>/ 8 DNA</span></strong><b>{income===8?"Reserva cheia":"Próximo DNA em "+new Date(Math.max(0,(income+1)*3600000+saved.last-Date.now())).toISOString().slice(14,19)}</b></div>
              <div className="cells" role="meter" aria-label="DNA disponível" aria-valuemin={0} aria-valuemax={8} aria-valuenow={income}>{Array.from({length:8},(_,i)=><i key={i} className={i<income?"filled":""}/>)}</div>
              <p>Use o DNA para pesquisar híbridos no laboratório.</p>
              <div className="harvest">
            <button
              disabled={!income}
              className="go"
              onClick={() => {
                note("Entre na conta para resgatar recursos"); return; // No local credit.
                saved.last =
                  income === 8 ? Date.now() : saved.last + income * 3600000;
                persist();
                note("DNA coletado");
              }}
            >
              {income ? "Coletar "+income+" DNA" : "Em produção"}
            </button>
            <button onClick={() => go("lab")}>Laboratório</button></div></div>
          </>
        ) : null}
      </article>
    </section>
  );
}

function UI({prepared}: {prepared:boolean}) {
  React.useEffect(()=>{
    if(!prepared || !opening)return;
    opening=false;
    revealOnPaint=false;
    requestAnimationFrame(()=>cloud()?.launch?.("reveal",100));
  },[prepared]);
  if(opening && window.parent!==window && !prepared)return null;
  if(lesson>=0&&(lesson<3||lesson>6))return null;
  if(!dismissed&&!account?.guide&&!saved.level&&account?.profile.welcomePending&&!syncing)return <Guardians begin={async()=>{
    if(!account||!cloud()||syncing)throw Error("Busy")
    await cloud()!.welcome()
    account.profile.welcomePending=false
    stage=0;play()
  }}/>;
  let playing = mode === "play",
    lab = mode === "formation",
    s = seeds[info],
    income = Math.max(
      0,
      Math.min(8, Math.floor((Date.now() - saved.last) / 3600000)),
    );
  const boss = g.e.find((enemy) => enemy.k >= 9);
  const baseRatio = Math.max(0, g.base.hp / g.base.maxHp);
  const baseCondition = baseRatio <= 0 ? "destroyed" : baseRatio <= .25 ? "critical" : baseRatio <= .5 ? "damaged" : baseRatio <= .75 ? "worn" : "intact";
  if (g.end === "Base destruída" && !defeatUntil) defeatUntil = performance.now() + 1400;
  const teach=g.firstDefense && guiding && !g.end;
  const hasLotus=g.p.some(p=>p.i===5);
  const aim=autoStart?(hasLotus?2:0):6;
  const [left,top,size]=view.cell(aim,2);
  const [scoutX,scoutY,scoutSize]=view.cell(8,lane(g.n));
  if(previewTrail)return <JourneyScreen state={trail} command={journeyCommand} go={go} close={()=>{previewTrail=false;home()}}/>;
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
        "formation",
        "wait",
        "store", "missions", "events", "invites",
      ].includes(mode) && (
        <Lobby
          trail={trail}
          beginner={!!account?.profile.starterJourney && !account.vip?.level && saved.level<3}
          vip={account?.vip ?? null}
          player={player()}
          income={income}
          dna={saved.dna}
          stage={stage}
          title={stageName(stage)}
          go={go}
          low={saved.q === 0}
          account={!!account}
          amber={account?amber:"0"}
        />
      )}
      {mode==="lab"?<Bench editor={{library:getLibrary(),submit,deck:saved.deck}} dna={saved.dna} ranks={battleGenetics().rarity} owned={samples()} findings={archive().findings} pending={archive().findings.find(f=>f.kind===archive().pending)} busy={busy} start={research} close={home} team={()=>go("formation")} collection={async i=>{
 if(busy)return
 if(account){busy=true;try{records=await cloud()!.experiment("ack",i,0,0)}catch{note("Não foi possível atualizar a coleção");return}finally{busy=false}}
 formation(i)
 }}/> : mode === "home" ? null : [
          "friends",
          "profile",
          "campaign",
          "green",
          "store", "missions", "events", "invites",
        ].includes(mode) ? (
        <Panels key={mode} income={income} />
      ) : battleVisible ? (
        <>

          <div className={`base-health ${baseCondition} ${g.base.hit > g.t ? "hit" : ""}`} role="progressbar" aria-label="Vida da Muralha Viva" aria-valuemin={0} aria-valuemax={g.base.maxHp} aria-valuenow={Math.ceil(g.base.hp)}>
            <div><span>Muralha Viva <small>Nv. {g.base.level}</small></span><b>{Math.ceil(g.base.hp).toLocaleString(locale())} / {g.base.maxHp.toLocaleString(locale())} HP</b></div>
            <div className="base-track"><i style={{ width: `${baseRatio * 100}%` }} /></div>
          </div>
          {trail?.scout!=null && !ws && lesson<0 && g.raid<0 && g.n<count(g) &&
            <div className="sprout-lane" aria-hidden style={{left:scoutX,top:scoutY,width:scoutSize,height:scoutSize}}>
              <i style={flowerArt(trail.scout)}/>
            </div>}
          {teach ? <>
            <div className="first-coach" role="status">
              {lyra(autoStart?0:2)}
              <span><b>LYRA · {t("Fase")} 1</b>
              {autoStart ? hasLotus ? t("Toque no alvo para plantar Brasa. Ela ataca sozinha!") :
                t("Toque no círculo. Lótus vai gerar energia para nós!") :
                g.pulse>0 ? t("Defenda o jardim até o último zumbi!") :
                g.e.length ? t("Use Pulso na fileira central para atingir os zumbis.") : t("Brasa dispara. Prepare o Pulso!")}</span>
              <button aria-label={t("Pular")} onClick={()=>{guiding=false;autoStart=false}}>×</button>
            </div>
            {(autoStart || (sel===-1 && !g.pulse && g.e.length>0)) &&
              <div className="ly-ring first-aim" style={{left,top,width:size,height:size}}/>}
          </> : <div className="scout">
            <small>{stageName(g.stage)}</small>
            <div>
              {g.n < count(g)
                ? t(enemies[g.firstDefense?0:enemyKind(g.n, count(g), g.stage)]!.name) +
                  t(" • Fileira ") +
                  ((g.firstDefense?2:lane(g.n)) + 1)
                : "Última onda"}
            </div>
          </div>}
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
          <div className="top battle-hud">
            <div className="charge-bank"><i className="relic"/><span>Energia<b>{Math.floor(g.power)}</b></span></div>
            <div className="wave-gauge">
              <span>Onda <b>{Math.min(5,1+Math.floor(g.n*5/count(g)))}</b> / 5</span>
              <div role="progressbar" aria-label="Avanço da invasão" aria-valuemin={0} aria-valuemax={count(g)} aria-valuenow={g.n}>
                {[0,1,2,3,4].map(n=><i key={n}><em style={{width:Math.max(0,Math.min(1,g.n*5/count(g)-n))*100+"%"}}/></i>)}
              </div>
            </div>
            {!ws?<><button data-lesson="speed" className="tempo" aria-label={"Velocidade "+speed+"×"} aria-pressed={speed===2} onClick={()=>{if(lesson<0)speed=3-speed;else if(lesson===5){speed=2;pass(2)}}}>
              <svg viewBox="0 0 28 20" aria-hidden="true"><path fill="currentColor" d="M2 2Q2 0 4 1L14 9Q15 10 14 11L4 19Q2 20 2 18ZM15 2Q15 0 17 1L27 9Q28 10 27 11L17 19Q15 20 15 18Z"/></svg>{speed}×</button>
              {lesson<0&&<button className="pause-dial" aria-label="Pausa" onClick={()=>mode="pause"}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="5" height="18" rx="2"/><rect x="14" y="3" width="5" height="18" rx="2"/></svg></button>}</>:<button onClick={home}>Sair</button>}
          </div>
          <footer ref={view.observeBattle} className="hand">
            {lesson>=0?<LessonActions/>:teach?<div className="tip">{autoStart?
              (hasLotus?t("Brasa"):t("Lótus")):speed===2?"2×":t("Toque em 1× para acelerar a batalha.")}</div>:<div className="tip">
              {sel>=0&&<b style={{color:rarities[g.genetics.rarity[sel]??0]!.color}}>{rarities[g.genetics.rarity[sel]??0]!.name} · Nv. {(g.genetics.growth[sel]??0)+1}</b>}
              {sel===-1?"Toque na fileira para causar 120 de dano":sel===-2?"Retire uma planta e recupere 25%":g.tutorial&&g.t<55?(g.t<10?"Posicione Lótus atrás para gerar energia.":g.t<25?"Proteja cada fileira com Brasa.":g.t<40?"Brasa incendeia o alvo por 4 segundos.":"Use o pulso contra grupos de inimigos."):g.t<12?"Arraste ou toque na planta e no gramado.":g.n===count(g)-1?enemies[enemyKind(g.n,count(g),g.stage)]!.name+" chega na fileira "+(lane(g.n)+1):sel===6&&g.genetics.forms[6]!=null?"Mordida com queimadura por 4 s":combatSeed(g,sel)[8]}
            </div>}
            <div className="row">
              {[...g.deck,...Array.from({length:6-g.deck.length},(_,j)=>-3-j),-1,-2].map(i=>{
                if(i<-2&&teach)return null;
                if(i<-2)return <span className="openSlot" key={i} aria-label="Espaço livre">+</span>;
                const cd=Math.ceil((i===-1?g.pulse:i===-2?0:g.cd[i]??0)-g.t);
                const rank=rarities[g.genetics.rarity[i]??0]!;
                const label=i===-1?"Pulso":i===-2?"Retirar":combatSeed(g,i)[1];
                const cost=i<0?0:combatSeed(g,i)[2];
                return <button disabled={teach&&autoStart&&i!==(hasLotus?0:5)} data-nudge={teach&&!autoStart&&!g.pulse&&!!g.e.length&&i===-1} data-lesson={i} key={i} aria-pressed={sel===i} aria-label={label+(i>=0?", "+rank.name+", "+cost+" de energia":"")+(cd>0?", recarga "+cd+" segundos":"")}
                  style={{"--tier":rank.color} as React.CSSProperties}
                  className={"seed "+(i===-1?"pulse-tool":i===-2?"remove-tool":"flower")+(sel===i?" chosen":"")+(cd>0?" cooling":g.power<cost?" expensive":"")}
                  onPointerDown={e=>dragSeed(e,i)} onClick={e=>{if(e.detail===0)sel=i}}>
                  {i<0?<i className="relic"/>:<Portrait i={i}/>}
                  <span className="seed-title" translate={i===24?"no":"yes"}>{label}</span>
                  {i>=0&&<><span className="card-tier" aria-hidden="true">{(g.genetics.growth[i]??0)+1}</span><strong><i className="relic"/>{cost}</strong></>}
                  {cd>0&&<span className="cooldown">{i===-1&&<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" pathLength="35" strokeDasharray="35" strokeDashoffset={Math.max(0,g.pulse-g.t)}/></svg>}{cd}s</span>}
                </button>
              })}
            </div>
          </footer>
        </>
      ) : (
        <section className={mode==="settings"?"preferences":mode==="pause"?"intermission":g.end === "Base destruída" ? "defeat-screen" : ""}>
          <article>
            {lab ? (
              <>
                <small>FORMAÇÃO • {saved.dna} DNA</small>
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
                        {saved.findings.some(f=>f.kind===i)?title(saved.findings.find(f=>f.kind===i)!):label}
                      </button>
                    ) : null,
                  )}
                </div>
                <p>
                  {saved.findings.some(f=>f.kind===info)?title(saved.findings.find(f=>f.kind===info)!):s[1]} · {rarities[battleGenetics().rarity[info]??0]!.name} · {s[2]} energia · {s[4]} PV
                  <br />
                  {s[8]}
                </p>
                <button
                  disabled={!income}
                  onClick={() => {
                    note("Entre na conta para resgatar recursos"); return; // No local credit.
                    saved.last = Date.now();
                    persist();
                  }}
                >
                  Estufa +{income}/8 DNA
                </button>
                <button disabled={saved.deck.length!==6} onClick={()=>go("lab")}>Laboratório</button>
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
                        share(t("Muta Bloom • Amigos → Entrar • ") + invite)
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
                    {receipt&&<span className="victoryLoot">
                    <img alt="" src="./bloom/mission-3.webp"/>
                    {xpEarned>0&&<b>+{xpEarned} XP </b>}
                    {(!g.firstDefense||Number(receipt.ep)>0)&&<b>+{receipt.ep ?? 0} EP </b>}
                    {!!receipt.cores&&<b> +{receipt.cores} {t("Núcleos Alfa")} · +{receipt.crystals} {t("Cristais")}</b>}
                    {!!receipt.damage&&<b>{t("Dano pessoal")} {receipt.damage}</b>}
                    {!!receipt.points&&<small>{t("Pontos de batalha")} +{receipt.points} {!!receipt.bonus&&<> · {t("Bônus de desempenho")} +{receipt.bonus}</>} · {t("Apuração diária em UTC")}</small>}
                    </span>}
                    {victoryState && <span className="victory-verification">{victoryState}</span>}
                  </p>
                ) : (
                  <>
                    {mode==="pause"&&<div className="pause-stage">Fase {g.stage+1} · {stageName(g.stage)}</div>}<p>Qualidade gráfica</p><div className="graphics">
                    {["Baixo", "Médio", "Alto", "Ultra"].map((v, i) => (
                      <button
                        disabled={i>0 && slowLink()} aria-pressed={saved.q===i}
                        className={saved.q === i ? "chosen" : ""}
                        key={i}
                        onClick={() => {
                          if(slowLink() && i>0)return; saved.q = i;applyGraphics(i,true);if(!i)view.drop();
                          persist();
                        }}
                      >
                        {v}
                      </button>
                    ))}
                    </div>
                    {(saved.q===0||view.failed())&&<small className="lite-info">{view.failed()&&saved.q>0?say("3D indisponível · usando 2D","3D unavailable · using 2D"):say("2D · 20 FPS · economia de dados","2D · 20 FPS · data saver").replace("20",String(economyFPS()))}</small>}
                    <label className="language-select">
                      Idioma
                      <select value={locale()} onChange={e=>{chooseLanguage(e.currentTarget.value);persist()}}>
                        {languages.map(([code,label])=><option key={code} value={code} lang={code}>{label}</option>)}
                      </select>
                    </label>
                    <p>
                      <button aria-pressed={sound} className="audio-switch" onClick={() => {sound = !sound;persist()}}>
                        {sound ? "Som ligado" : "Som desligado"}
                      </button>
                    </p>
                  </>
                )}
                {g.tutorial&&!g.firstDefense&&g.end&&account&&<div className="firstSteps"><p>Colete DNA na estufa para evoluir suas plantas.</p><button onClick={()=>go("green")}>Estufa</button><button onClick={()=>cloud()!.go("/metamorfose")}>Evoluir plantas</button><button className="go" onClick={()=>go("store")}>Loja</button></div>}
                {g.firstDefense && nextStage!==null && <>
                  {trail&&<button className="first-prize" onClick={()=>go("journey")}>
                    <b>{nextGift(trail)===1&&!trail.substitute?t("Primeira evolução grátis"):nextGift(trail)?t("Coletar recompensa"):t("Incubadora")}</b>
                    <span>{t("Semente misteriosa")} · {timer(remaining(trail))}</span>
                  </button>}
                  {(!trail?.available || trail.substitute || trail.claimed.includes(1)) &&
                    <button onClick={()=>go("evolve")}>{t("Evoluir")}</button>}
                </>}
                <button onClick={()=>{if(g.firstDefense&&mode==="pause"&&account?.profile.welcomePending)void cloud()?.welcome().catch(()=>{});home()}}>{mode==="settings"?"Voltar ao jardim":"Início"}</button>
                {mode === "pause" && (
                  <button className="go" onClick={() => (mode = "play")}>
                    Continuar
                  </button>
                )}
                {g.end === "Base destruída" && <button onClick={() => go("lab")}>Melhorar plantas</button>}
                {g.end === "Base destruída" && account && <button onClick={() => go("base")}>Melhorar base</button>}
                {g.end && !duoMatch && nextStage !== null && (
                  <button className="go" onClick={() => {
                    if (nextStage === null || nextStage > saved.level) return;
                    stage = nextStage;
                    persist();
                    play();
                  }}>
                    Próxima fase · {nextStage + 1}
                  </button>
                )}
                {g.end && !duoMatch && (!g.firstDefense || nextStage===null) && (
                  <button disabled={victoryPending} className={nextStage === null ? "go" : ""} onClick={()=>{
                    stage = g.stage;
                    play(g.raid);
                  }}>
                    {g.end === "Base destruída" ? "Tentar novamente" : "Rejogar"}
                  </button>
                )}
              </>
            )}
          </article>
        </section>
      )}
      {celebrateUntil>performance.now()&&<div className="level-up">Nível {previousLevel} alcançado!{Array.from({length:16},(_,i)=><i key={i} style={{rotate:i*22.5+"deg"}}/>)}</div>}
      {until > performance.now() && <aside>{msg}</aside>}
      {mode==="home" && syncFailure && <div className="gardenSync" role="status">
        <span>{syncing||retries<2?"Sincronizando o jardim…":syncFailure}</span>
        {!syncing&&retries>=2&&<button onClick={retrySync}>Tentar novamente</button>}
      </div>}
    </>
  );
}
let last = 0,
  acc = 0,
  render = 0,
  ui = 0;
document.onvisibilitychange = () => {
  last = 0;
  if (lesson<0 && document.hidden && !ws && mode === "play" && !g.end) mode = "pause";
};
let previousLevel=0,celebrateUntil=0,previousOwner=""
function frame(t: number) {
  requestAnimationFrame(frame);
  if (document.hidden || document.documentElement.hasAttribute("data-covered")) {last=t;return;}
  const guide=account?.guide;
  if(guide && (guide.at>0 || (!account?.firstDefense && account?.profile.welcomePending && !saved.level)) && !dismissed&&!syncing&&!opening&&!guide.skipped&&!guide.paused&&!guide.finished&&lesson<0&&mode==="home")openLesson(guide.at);
  if(lesson===6&&!saving&&!lessonError){
    acc+=Math.min(200,t-(last||t))*speed;
    while(acc>=50&&(g.step<248||impactUntil>0)){tick(g);acc-=50}
    if(g.step>=248)acc=0;
    if(impactUntil&&t>=impactUntil){impactUntil=0;pass(2)}
  }
  if (lesson<0&&mode === "play" && !g.end && !ws) {
    if(!autoStart)acc += Math.min(250, t - (last || t)) * speed;
    while (acc >= 50 && !g.end) {
      let k = g.kills,
        b = g.b.length;
      tick(g);
      if (k < g.kills) tone(125);
      else if (b < g.b.length) tone(770);
      acc -= 50;
    }

    if (g.end && g.base.hp <= 0 && !defeatUntil){
      defeatUntil=performance.now()+1400
      if(account)void cloud()!.recordVictory({firstDefense:g.firstDefense||undefined,matchId,loss:true,mutantId:g.mutant?.id,stage:g.stage,deck:saved.deck,actions:recordedActions}).then(syncCloud).catch(()=>note("Estatísticas não sincronizadas"))
    }
    if (g.end && g.base.hp > 0) {
      saved.stage = -1;
      if (account && cloud() && !victoryState) {
        victoryState = "Verificando vitória no servidor…";
        victoryPending = true;
        const before=player().progress.total,ref=matchId,finished=g;
        void cloud()!.recordVictory({ firstDefense:g.firstDefense||undefined,matchId,mutantId:g.mutant?.id, stage: g.stage, deck: saved.deck, actions: recordedActions }).then(async (result) => {
          if(ref!==matchId)return;
          if(!result.duplicate)receipt=result;
          victoryState = result.raid?"Chefão mundial":result.duplicate ? "Vitória já registrada." : ["Vitória confirmada: +", String(result.reward), " ", "Biomoedas, +", String(result.bioenergy), " ", "Bioenergia e +1 Semente."];
          await syncCloud();
          if(ref!==matchId)return;
          xpEarned=Math.max(0,player().progress.total-before);
          // Only select a campaign stage the refreshed account actually unlocked.
          if (!syncFailure && finished.raid < 0 && !result.raid && saved.level > finished.stage) {
            nextStage = finished.stage + 1;
            stage = saved.stage = nextStage;
            if (mode === "home") g = newBattle();
            persist();
          }
        }).catch((error: Error) => {
          if(ref===matchId) {
            victoryState = ["Vitória não creditada:", " ", error.message];
            syncFailure="Não foi possível atualizar a conta";
            retries=0;
            retryTimer=window.setTimeout(retrySync,3500);
          }
        }).finally(() => { victoryPending = false; });
      } else if (!account) {
        victoryState="Partida de demonstração. Entre na conta para salvar progresso e recompensas.";
      }
    }
  }
  last = t;
  if (t - render >= 1000 / (saved.q===0?economyFPS():saved.q===1?30:60) - 1) {
    view.draw(g, g.t + (ws ? 0 : acc / 1000), g.firstDefense ? 0 : saved.q, !["play", "pause"].includes(mode));
    render = t;
  }
  if (t - ui > (mode==="play"?65:saved.q===0?150:95)) {
    if(!syncing&&(mode==="home"||mode==="lab"||g.end)){
     const profile=player(),n=profile.progress.level
     if(profile.identity.tag!==previousOwner){previousOwner=profile.identity.tag;previousLevel=0}
     if(previousLevel&&n>previousLevel)celebrateUntil=t+2600
     previousLevel=n
    }
    root.render(<><UI prepared={revealOnPaint}/><GuideLayer/></>);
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

// Let authentication start before slow image downloads finish.
document.documentElement.dataset["runtime"]="ready";
if(window.parent!==window)try{window.parent.dispatchEvent(new Event("mutant-runtime-ready"))}catch{}
