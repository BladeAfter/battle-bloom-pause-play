import {VipBadge} from "./vip-badge";
import {Aurora} from "./journey";
import {remaining,timer,type Season} from "./incubation";
import {nextGift} from "../../../src/lib/journey";
import {locale,t} from "./language";
import {Badge,type Player} from "./player.tsx"
import React from "react";
const paths = {
  store: "M4 10v11h16V10M2 10l3-7h14l3 7Q20 14 17 10Q15 14 12 10Q9 14 7 10Q4 14 2 10ZM9 21v-6h6v6",
  scroll: "M6 3h14q3 0 2 5h-4M6 3q-2 0-2 3v12H2q0 3 3 3h11q2 0 2-3V6q0-3 2-3M4 18h10q0 3 2 3M8 8h6M8 12h5",
  gift: "M3 12v9h18v-9M2 7h20v5H2ZM12 7v14M12 7C0 7 8-4 12 7C24 7 16-4 12 7",
  mail: "M2 5h20v14H2ZM2 5l10 9 10-9",
  coin: "M12 2a10 10 0 1 0 .01 0M12 6l4 6-4 6-4-6Z",
  gem: "M2 9l5-6h10l5 6-10 12ZM2 9h20M12 21L8 9l4-6 4 6Z",
  profile: "M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10M3 22v-3Q3 14 12 14T21 19v3Z",
  lab: "M8 2h8M10 2v7L3 20q0 2 2 2h14q2 0 2-2L14 9V2M7 14h10M10 18h1",
  friends: "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-2Q2 14 9 14T16 19v2H2M16 4a4 4 0 0 1 0 8M18 15q5 0 4 6h-3",
  map: "M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15M15 6v15",
  leaf: "M3 22Q4 16 14 10M6 17Q-1 5 21 3Q23 24 6 17Z",
  gear: "M9 2h6l.5 3 2 1L21 5l2 5-3 2v2l2 2-3 5-3-1-2 2H9l-1-3-4 1-2-5 2-2v-2L1 9l3-5 3 1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  dna: "M4 2C4 14 20 10 20 22M20 2C20 14 4 10 4 22M5 5h14M5 19h14M8 8h8M8 16h8",
  play: "M6 3L21 12 6 21Z",
};
export function Icon({ id }: { id: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill={id === "play" ? "currentColor" : "none"}
    >
      <path d={paths[id]} />
    </svg>
  );
}
export function Art({ id }: { id: number }) {
  return (
    <span
      aria-hidden="true"
      className="game-art" data-art={id}
      style={{ backgroundPosition: `${((id % 4) * 100) / 3}% ${Math.floor(id / 4) * 50}%` }}
    >
      <Icon
        id={
          (
            [
              "store",
              "map",
              "scroll",
              "gift",
              "lab",
              "leaf",
              "friends",
              "mail",
              "coin",
              "dna",
              "gem",
              "gear",
            ] as const
          )[id] ?? "leaf"
        }
      />
    </span>
  );
}
export function Lobby({player, vip, trail, beginner,
  go,
  dna,
  income,
  stage,
  title,
  low,
  account,
  amber,
}: {
  trail:Season|null; beginner:boolean;
  vip:import("../../../src/lib/vip").Vip|null;
  player:Player;go: (v: string) => void;
  dna: number;
  income: number;
  stage: number;
  title: string;
  low: boolean;
  account: boolean;
  amber:string|null;
}) {
  const [motion, setMotion] = React.useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [greeting, setGreeting] = React.useState(false);
  React.useEffect(()=>{if(!greeting)return;const timer=window.setTimeout(()=>setGreeting(false),1850);return()=>clearTimeout(timer)},[greeting]);
  const [more, setMore] = React.useState(false);
  const dialog = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    if (more) dialog.current?.showModal();
  }, [more]);
  const ready=trail && (nextGift(trail)>0 || (trail.scout==null && !remaining(trail)));
  const moving = motion && !low;
  const exploreLogin = React.useRef<HTMLDialogElement>(null);
  const navigate = (key: string) => {
    setMore(false);
    if (key === "explore" && !account) return exploreLogin.current?.showModal();
    go(key);
  };
  const shortcuts = [
    ["store", "Loja"],
    ["campaign", "Campanha"],
    ["missions", "Missões"],
    ["events", "Eventos"],
    ["lab", "Laboratório"],
    ["green", "Estufa"],
    ["friends", "Amigos"],
    ["invites", "Convites"],
    ["explore", "Explorar"],
  ] as const;
  function shortcut(i: number) {
    const [target, label] = shortcuts[i]!;
    return (
      <button key={target} onClick={() => navigate(target)}>
        <img src={`./bloom/garden-${target}.webp`} alt="" draggable={false} />
        {label}
        {target === "green" && income > 0 && <sup>{income}</sup>}
      </button>
    );
  }
  return (
    <main className={"haven " + (moving ? "alive" : "")+(trail?.claimed.includes(5)?" has-aurora":"")}>
      {trail?.claimed.includes(7)&&<Aurora/>}
      <div className="vista">
        <img src="./bloom/lite/haven.webp" fetchPriority="high" alt="" />
        <svg preserveAspectRatio="none" viewBox="0 0 1672 941" aria-hidden="true">
          <defs>
            <linearGradient id="lid" x2="0" y2="1">
              <stop stopColor="#ffd16c" />
              <stop offset="1" stopColor="#ed7520" />
            </linearGradient>
          </defs>
          <g className="wink" fill="url(#lid)">
            <path d="M755 391Q766 373 791 383L805 396Q814 429 783 430Q760 430 755 391M839 389Q850 368 867 369Q881 374 877 398Q871 421 845 414Z" />
            <path
              d="M756 400Q780 420 805 400M841 396Q865 405 876 385"
              fill="none"
              stroke="#512414"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>
      {moving && (
        <div className="pollen">
          {Array.from({ length: 16 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 47) % 100) + "%",
                animationDelay: -i * 1.21 + "s",
                animationDuration: 5 + (i % 6) + "s",
              }}
            />
          ))}
        </div>
      )}
      <div className="haven-bar">
        <Badge player={player} open={()=>go("profile")}/>
        <button className="resource-pill dna-pill" onClick={()=>go("green")} aria-label={dna+" DNA"}>
          <Icon id="dna"/>{dna.toLocaleString(locale())}
        </button>
        <button className="resource-pill amber-pill" onClick={()=>go("wallet")} aria-label={"Âmbar Vital "+(amber??"indisponível")}>
          <i/>{amber==null?"…":BigInt(amber).toLocaleString(locale())}
        </button>
        <button aria-label="Ajustes" onClick={() => go("settings")}>
          <Icon id="gear" />
        </button>
      </div>
      {!beginner&&<VipBadge vip={vip} wallet={()=>go("wallet")}/>}
      <img className="haven-title" src="./bloom/lite/mutabloom.webp" alt="MUTA BLOOM" />
      <button className="salute" aria-label="Cumprimentar Brasa" onClick={() => setGreeting(!greeting)}>
        {greeting && <><span>O jardim conta com você!</span>{[0,1,2,3,4,5].map(n=><i key={n} aria-hidden="true" style={{left:(n%2?92:1)+"%",top:(18+Math.floor(n/2)*28)+"%",animationDelay:n*.07+"s"}}/>)}</>}
      </button>
      <div className="exploreBeacon">{shortcut(8)}</div>
      {account && !beginner && <div className="exploreBeacon dailyBeacon"><button onClick={()=>go("checkin")}><img src="./bloom/checkin.webp" alt=""/>Check-in</button></div>}
      {!account && (
        <dialog ref={exploreLogin} className="garden-menu" aria-labelledby="explore-login-title">
          <button onClick={() => exploreLogin.current?.close()} aria-label="Fechar">✕</button>
          <h2 id="explore-login-title">Explorar</h2>
          <img src="./bloom/garden-explore.webp" alt="" />
          <p>Entrar com Telegram</p>
          <a href="https://t.me/mutabloombot?startapp" target="_blank" rel="noopener noreferrer">Abrir no Telegram</a>
        </dialog>
      )}
      <div className="adventure">
        <button onClick={() => go("campaign")}>
          <small>◆ FASE {stage + 1} ◆</small>
          {title}
        </button>
        <button className="embark" onClick={() => go("play")}>
          <Icon id="play" />
          BATALHAR
        </button>
      </div>
      <nav aria-label="Jardim" className={beginner?"trail-nav":""}>
        {beginner?<>
          <button onClick={()=>navigate("account")}><Icon id="leaf"/>{t("Minhas plantas")}</button>
          <button onClick={()=>navigate("journey")}><Icon id="gift"/>{t("Recompensas")}
            {ready && <sup>!</sup>}
          </button>
          <button onClick={()=>navigate("evolve")}><Icon id="dna"/>{t("Evoluir")}</button>
        </>:<>
        {[0, 4, 5].map(shortcut)}
        <button translate="no" onClick={() => navigate("wallet")}>
          <img src="./bloom/lite/wallet-lock.webp" alt="" draggable={false} />
          Wallet
        </button></>}
        <button onClick={() => setMore(true)}>
          <span aria-hidden="true" className="more-glyph">
            •••
          </span>
          Mais{!beginner && ready && <sup>!</sup>}
        </button>
      </nav>
      {more && (
        <dialog ref={dialog} onClose={() => setMore(false)} className="garden-menu" aria-labelledby="garden-title">
          <button onClick={() => setMore(false)} aria-label="Fechar">
            ✕
          </button>
          <h2 id="garden-title">
            <small>◆ Setor {Math.floor(stage / 10) + 1} ◆</small>
            Meu jardim
          </h2>
          {account&&stage>=0&&trail&&<button onClick={()=>navigate("journey")}>{t(trail.available?"Jornada do Guardião":"Incubadora")} · {ready?t("Coletar"):trail.scout?(trail.available?trail.claimed.length+"/7":t("Pronta")):timer(remaining(trail))}</button>}
          <div className="gardenShortcuts">{(beginner?[0,1,2,3,4,5,6,7,8]:[1,2,3,6,7,8]).map(shortcut)}</div>
          {beginner&&<><button onClick={()=>navigate("wallet")}>{t("Carteira")}</button><button onClick={()=>navigate("checkin")}>Check-in</button></>}
          {account && <button onClick={() => navigate("account")}>Laboratório genético</button>}
          <p>
            {account ? "Vitória validada" : "Vitória solo"} <strong>{account ? "+ recursos" : "+2 DNA"}</strong>
          </p>
          <button aria-pressed={motion} disabled={low} onClick={() => setMotion(!motion)}>
            {low ? "Animações reduzidas" : motion ? "Pausar cenário" : "Animar cenário"}
          </button>
        </dialog>
      )}
    </main>
  );
}
