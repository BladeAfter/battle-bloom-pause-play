import React from "react";
import { Art, Hall } from "./alliance";
import { alphaNames } from "./stages";
import { bossElements, type Rewards } from "./rewards";
export type MissionState = {
  status: "verified" | "unavailable" | "unverified" | "inactive";
  claimed: boolean;
  streak: number;
  reward: number;
  credited: number;
  dna: number;
  seconds: number;
  wins: number;
  todayWins: number;
  lastBoss: number;
};
export type CommunityState = {
  status: "member" | "absent" | "unavailable" | "pending";
  claimed: boolean;
  reward: number;
  credited: number;
  dna: number;
};
type Props = {
  close: () => void;
  community?: (op: "state" | "claim") => Promise<CommunityState>;
  open?: (url: string) => void;
  credit: (dna: number) => void;
  verify?: (op: "verify" | "claim") => Promise<MissionState>;
  update: (s?: MissionState) => void;
  online: boolean;
  species: number;
  growth: number;
  names: string[];
  level: number;
  wins?: number;
  dna: number;
  battle: (stage: number, raid?: number) => void;
  go: (path: string) => void;
  load?: () => Promise<Rewards>;
  gp: number;
};
const tabs = ["Campanha", "Diárias", "Premium", "Conquistas"];
const clock = (n: number) =>
  [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
export function Missions(p: Props) {
  const [tab, show] = React.useState(0),
    [status, set] = React.useState<MissionState>(),
    [rewards, report] = React.useState<Rewards>(),
    [busy, wait] = React.useState(false),
    [award, celebrate] = React.useState(0),
    [elapsed, time] = React.useState(0),
    [club, greet] = React.useState<CommunityState>(),
    [joining, hold] = React.useState(false);
  async function join(op: "state" | "claim") {
    if (!p.community || !p.online || (op === "claim" && joining)) return;
    if (op === "claim") hold(true);
    try {
      const s = await p.community(op);
      greet(s);
      if (s.credited) {
        p.credit(s.dna);
        celebrate(s.credited);
        setTimeout(() => celebrate(0), 2100);
      }
    } catch {
      if (op === "claim") greet((c) => ({ claimed: false, reward: 20, credited: 0, dna: p.dna, ...c, status: "unavailable" }));
    } finally {
      if (op === "claim") hold(false);
    }
  }
  React.useEffect(() => {
    void join("state");
  }, [p.online, p.community]);
  const inFlight = React.useRef(false),
    start = React.useRef(performance.now());
  async function verify(claim = false) {
    if (inFlight.current || !p.verify || !p.online) return;
    inFlight.current = true;
    wait(true);
    try {
      const s = await p.verify(claim ? "claim" : "verify");
      set(s);
      p.update(s);
      start.current = performance.now();
      time(0);
      if (s.credited) {
        celebrate(s.credited);
        setTimeout(() => celebrate(0), 2100);
      }
    } catch {
      set(undefined);
      p.update();
    } finally {
      wait(false);
      inFlight.current = false;
    }
  }
  React.useEffect(() => {
    function check() {
      if (!document.hidden && p.online) {
        void verify();
        void p
          .load?.()
          .then(report)
          .catch(() => report(undefined));
      }
    }
    check();
    const handle = setInterval(check, 120000),
      timer = setInterval(() => time(Math.floor((performance.now() - start.current) / 1000)), 1000);
    return () => {
      clearInterval(handle);
      clearInterval(timer);
    };
  }, [p.online, p.verify, p.load]);
  const verified = status?.status === "verified",
    claimed = status?.claimed && status.seconds > elapsed;
  const achievements = [
    ["Primeiras raízes", "Alcance a fase 2 da campanha.", p.level, 1, "campaign"],
    ["Caçador de Alfa", "Derrote a Aberração da fase 10.", status?.lastBoss ?? 0, 10, "campaign"],
    ["Herbário diversificado", "Descubra 10 espécies diferentes.", p.species, 10, "account"],
    ["Forma ascendente", "Leve uma espécie à Ascensão Genética.", p.growth, 1, "lab"],
  ] as const;
  return (
    <Hall title="Central de missões" close={p.close}>
      <div className="missionGrid">
        <div className="hallTabs">
          {tabs.map((x, i) => (
            <button key={x} onClick={() => show(i)} aria-pressed={tab === i}>
              <Art name={"mission-" + i} />
              {x}
              {[
                p.level < 3,
                !!rewards?.today,
                (verified && !claimed) || (!!club && !club.claimed),
                achievements.some((a) => a[2] >= a[3]),
              ][i] && <i />}
            </button>
          ))}
        </div>
        <div className="hallPage" key={tab}>
          {tab === 0 && (
            <>
              {p.names.map((name, i) => {
                const done = i < p.level,
                  locked = i > p.level;
                return (
                  <div className={"territory " + (done ? "done" : "")} key={name}>
                    <Art name={"territory-" + i} />
                    <div>
                      <small>
                        TERRITÓRIO {i + 1} · {["Fácil", "Normal", "Difícil"][i]}
                      </small>
                      <h3>{name}</h3>
                      <span>
                        {locked ? <span>Conclua o território {i}</span> : done ? "Concluída" : "Disponível"}
                      </span>
                    </div>
                    <div className="territoryPrize">
                      {!p.online && <b>+2 DNA</b>}
                      {p.online && <b>+35 XP</b>}
                      <button disabled={locked} onClick={() => p.battle(i)}>
                        {locked && <Art name="wallet-lock" />}
                        {locked ? "Bloqueado" : "Batalhar"}
                      </button>
                    </div>
                  </div>
                );
              })}
              <button className="ambassadorBanner" onClick={() => show(2)}>
                <Art name="alliance-0" />
                <div>
                  Comunidade Muta Bloom
                  <small>{club?.claimed ? "Membro da comunidade" : "Entre no chat oficial do jogo."}</small>
                </div>
                <b>+{club?.reward ?? 20} DNA</b>
              </button>
              <button className="ambassadorBanner" onClick={() => show(2)}>
                <Art name="wallet-gram" />
                <div>
                  Bloom Ambassador
                  <small>{verified ? "Embaixador verificado" : "Missão diária gratuita"}</small>
                </div>
                <b>+{status?.reward ?? 2} DNA</b>
              </button>
              <small>Vitórias confirmadas na conta · {status?.wins ?? p.wins ?? "—"}</small>
            </>
          )}
          {tab === 1 && (
            <>
              <div className="hallPlate">
                <h3>Desafio diário</h3>
                <div className="hallStats">
                  <div>
                    <b>{rewards?.gp || p.gp}</b>Genetic Power
                  </div>
                  <div>
                    <b>{status?.todayWins ?? "—"}</b>Vitórias hoje
                  </div>
                  <div>
                    <b>{rewards ? rewards.runs + " / " + rewards.limit : "—"}</b>Batalhas elegíveis
                  </div>
                </div>
                <p>Vença sem perder vida na base usando três elementos.</p>
                <button onClick={() => p.battle(p.level)}>Batalhar</button>
              </div>
              {rewards && (
                <div className="hallPlate">
                  <h3>Chefão mundial</h3>
                  <b>
                    {alphaNames[rewards.boss.index]} · {bossElements[rewards.boss.index]}
                  </b>
                  <progress max={rewards.boss.max} value={rewards.boss.hp} />
                  <small>
                    {rewards.boss.hp} / {rewards.boss.max} HP ·{" "}
                    {clock(Math.max(0, rewards.seconds - elapsed))}
                  </small>
                  <div className="hallStats">
                    <div>
                      <b>{rewards.boss.damage}</b>Dano pessoal
                    </div>
                    <div>
                      <b>{rewards.boss.share}%</b>Contribuição
                    </div>
                    <div>
                      <b>{rewards.boss.rank || "—"}</b>Posição
                    </div>
                    <div>
                      <b>{rewards.boss.pool} EP</b>Fundo
                    </div>
                    <div>
                      <b>{rewards.boss.estimate} EP</b>Estimativa
                    </div>
                  </div>
                  <button
                    disabled={!rewards.boss.hp}
                    onClick={() => p.battle(p.level, rewards.boss.index)}
                  >
                    Enfrentar chefão
                  </button>
                </div>
              )}
              <div className="hallPlate">
                <h3>Essência Primordial</h3>
                {rewards && (
                  <>
                    <div className="hallStats">
                      <div>
                        <b>{rewards.balance} EP</b>Disponível
                      </div>
                      <div>
                        <b>{rewards.today} EP</b>Recebidas hoje
                      </div>
                      <div>
                        <b>{rewards.cap} EP</b>Limite diário
                      </div>
                    </div>
                    {rewards.history.map((h, i) => (
                      <p key={i}>
                        {h.day} · {h.pool} · +{h.amount} EP
                      </p>
                    ))}
                  </>
                )}
                <p>
                  {!rewards || rewards.paused
                    ? "Emissão de EP suspensa."
                    : "Apuração diária em UTC. Estimativas sem garantia de pagamento."}
                </p>
                <button onClick={() => p.go("wallet")}>Carteira</button>
              </div>
            </>
          )}
          {tab === 2 && (
            <div className="hallPlate ambassadorCard communityCard">
              <div className="hallRow">
                <Art name="alliance-0" />
                <div>
                  <h3>Comunidade Muta Bloom</h3>
                  <small>Entre no chat oficial do jogo.</small>
                </div>
              </div>
              <div className="dnaPrize">
                <Art name="wallet-tube" />+{club?.reward ?? 20} DNA<small>recompensa única</small>
              </div>
              <div aria-live="polite">
                {club?.claimed && <Art name="wallet-shield" />}
                {joining
                  ? "Verificando…"
                  : club?.claimed
                    ? "Membro da comunidade"
                    : club?.status === "absent"
                      ? "Ainda não encontramos você no chat. Entre e tente de novo."
                      : club?.status === "unavailable"
                        ? "Verificação indisponível. Tente novamente em instantes."
                        : "Entre no chat e toque em verificar."}
              </div>
              <div className="hallActions">
                <button
                  onClick={() =>
                    p.open
                      ? p.open("https://t.me/mutabloomchat")
                      : window.open("https://t.me/mutabloomchat", "_blank", "noopener,noreferrer")
                  }
                >
                  Entrar no chat
                </button>
                <button
                  className="emerald"
                  disabled={joining || !p.online || !p.community || !!club?.claimed}
                  onClick={() => void join("claim")}
                >
                  {club?.claimed ? "Recompensa resgatada" : "Verificar e resgatar"}
                </button>
              </div>
            </div>
          )}
          {tab === 2 && (
            <div className="hallPlate ambassadorCard">
              <div className="hallRow">
                <Art name="wallet-gram" />
                <div>
                  <h3>Bloom Ambassador</h3>
                  <small>Leve a flor. Cultive o legado.</small>
                </div>
                <Art name="alliance-0" />
              </div>
              <p>
                Adicione <b translate="no">#MutaBloom</b> ao seu nome de exibição do Telegram. Não
                use o @usuário.
              </p>
              <div className="dnaPrize">
                <Art name="wallet-tube" />+{status?.reward ?? 2} DNA<small>por dia</small>
              </div>
              <div aria-live="polite">
                {verified && <Art name="wallet-shield" />}
                {busy
                  ? "Verificando…"
                  : verified
                    ? claimed
                      ? "Recompensa resgatada"
                      : "Embaixador verificado"
                    : status?.status === "inactive"
                      ? "Embaixador inativo. Recoloque a hashtag para reativar a recompensa."
                      : status?.status === "unverified"
                        ? "Perfil não verificado"
                        : "Verificação indisponível. Reabra o jogo pelo Telegram ou fale com o bot."}
              </div>
              <small>
                {status?.streak ?? "—"} {"dias consecutivos ·"} {p.dna} DNA
              </small>
              {claimed && <b>Próximo resgate · {clock(status!.seconds - elapsed)}</b>}
              <div className="hallActions">
                <button disabled={busy || !p.online} onClick={() => void verify()}>
                  Verificar perfil
                </button>
                <button
                  className="emerald"
                  disabled={!verified || !!claimed || busy}
                  onClick={() => void verify(true)}
                >
                  Resgatar recompensa
                </button>
              </div>
              {award > 0 && (
                <div className="dnaFlight">
                  <Art name="wallet-tube" />
                  <b>+{award} DNA</b>
                </div>
              )}
            </div>
          )}
          {tab === 3 &&
            achievements.map(([title, desc, n, target, path]) => (
              <div key={title} className="hallPlate">
                <h3>{title}</h3>
                <p>{desc}</p>
                <progress max={target} value={Math.min(n, target)} />
                <b>
                  {Math.min(n, target)} / {target}
                </b>{" "}
                <button onClick={() => p.go(path)}>
                  {n >= target ? "Concluída" : "Continuar"}
                </button>
              </div>
            ))}
        </div>
      </div>
    </Hall>
  );
}
