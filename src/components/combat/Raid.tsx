/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { LyraHelp } from "@/components/LyraHelp";
import { useEffect, useRef, useState } from "react";
import type { World } from "@/lib/exploration.functions";
import { skillLabel, attacks, autoSlot, encounters, phaseOf, ready } from "../../lib/combat";
import { t } from "../../../.lovable/imports/mutant-garden/language";
import { seeds } from "../../../.lovable/imports/mutant-garden/game";
import { elements } from "../../../.lovable/imports/mutant-garden/genetics";
import { PlantPortrait } from "../genetic/PlantPortrait";
import { renderBattle, type Scene } from "./arena";
import { palette } from "./effects";
import { fullscreen } from "../world/scene";
import "./raid.css";

type Props = {
  forceGuide?: boolean;
  world: World;
  busy: boolean;
  error: boolean;
  back: () => void;
  send: (
    op: string,
    n?: number,
    id?: string,
    team?: string[],
    slot?: number,
  ) => Promise<World | undefined>;
};
function roar(ctx: AudioContext) {
  const gain = ctx.createGain(),
    filter = ctx.createBiquadFilter(),
    now = ctx.currentTime;
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(700, now);
  filter.frequency.exponentialRampToValueAtTime(70, now + 1.15);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.13);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
  filter.connect(gain);
  gain.connect(ctx.destination);
  for (const freq of [55, 78, 115, 164]) {
    const src = ctx.createOscillator();
    src.type = "sawtooth";
    src.frequency.setValueAtTime(freq, now);
    src.frequency.exponentialRampToValueAtTime(freq * 0.44, now + 1.15);
    src.connect(filter);
    src.start();
    src.stop(now + 1.2);
  }
}
export function Raid({ forceGuide, world: w, busy, error, back, send }: Props) {
  const raid = w.raid,
    b = raid.battle ?? null,
    cfg = encounters[raid.index]!;
  const preview = useRef(false);
  const [stage, go] = useState<Scene["stage"]>("prepare"),
    [team, select] = useState<string[]>([]);
  const [ranking, show] = useState(false),
    [speed, pace] = useState(1),
    [auto, toggle] = useState(true),
    [sound, volume] = useState(true);
  const [reduced, reduce] = useState(() => matchMedia("(prefers-reduced-motion:reduce)").matches);
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const change = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  const [playing, play] = useState(false);
  const [page, flip] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    audio = useRef<AudioContext | null>(null),
    leave = useRef<(() => void) | undefined>(undefined);
  const alive = useRef(true);
  const phase = phaseOf(raid.hp, raid.max),
    left = w.rules.attempts - raid.hits;
  const active = b?.state === "active";
  const away = new Set(w.runs.flatMap((r) => r.team));
  const party = w.plants.filter((p) => team.includes(p.id) && !away.has(p.id));
  const count = Math.max(1, Math.ceil(w.plants.length / 4)),
    p = Math.min(page, count - 1);
  const scene = useRef<Scene>({
    boss: raid.index,
    phase,
    stage,
    battle: b,
    speed,
    reduced,
    playing,
  });
  scene.current = { boss: raid.index, phase, stage, battle: b, speed, reduced, playing };
  useEffect(() => renderBattle(canvas.current!, () => scene.current), [reduced]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      leave.current?.();
      void audio.current?.close();
    };
  }, []);
  useEffect(() => {
    if (stage !== "intro") return;
    const wake = window.setTimeout(() => {
      if (sound && audio.current) roar(audio.current);
    }, 1450);
    const done = window.setTimeout(() => go(preview.current ? "prepare" : "fight"), 4000);
    return () => {
      clearTimeout(wake);
      clearTimeout(done);
    };
  }, [stage]);
  useEffect(() => {
    if (stage !== "fight") return;
    if (!b && !busy) {
      go("prepare");
      return;
    }
    if (!playing && !busy && b?.state === "done") {
      go("results");
      return;
    }
    if (!playing) return;
    const timer = window.setTimeout(
      () => {
        play(false);
        if (b?.state === "done") go("results");
      },
      (b?.kill ? 2800 : 2180) / speed,
    );
    return () => clearTimeout(timer);
  }, [playing, stage, b?.state, busy]);
  async function step(slot: number) {
    if (!b || busy || playing || !active) return;
    const next = await send("raid_turn", b.round, b.id, [], slot);
    if (!alive.current) return;
    if (next?.raid.battle?.round === b.round + 1) play(true);
  }
  useEffect(() => {
    if (stage !== "fight" || !auto || !visible || busy || error || playing || !active || !b) return;
    const timer = window.setTimeout(() => {
      if (!document.hidden) void step(autoSlot(b));
    }, 500 / speed);
    return () => clearTimeout(timer);
  }, [stage, auto, busy, error, playing, b, speed, visible]);
  async function start() {
    preview.current = false;
    if (!leave.current) leave.current = fullscreen();
    if (sound && window.AudioContext) {
      try {
        audio.current ??= new AudioContext();
        void audio.current.resume();
      } catch {
        /* Muted on unsupported WebViews. */
      }
    }
    if (active) {
      go("fight");
      return;
    }
    go(reduced ? "fight" : "intro");
    const next = await send(
      "raid_begin",
      raid.index,
      undefined,
      party.map((x) => x.id),
    );
    if (next?.raid.battle?.state !== "active" && alive.current) {
      leave.current?.();
      leave.current = undefined;
      go("prepare");
    }
  }
  function exit() {
    if (ranking) {
      show(false);
      return;
    }
    if (stage === "prepare") {
      back();
      return;
    }
    leave.current?.();
    leave.current = undefined;
    play(false);
    go("prepare");
  }
  const during = stage === "fight" || stage === "intro";
  const weak = elements[cfg.weak],
    resist = elements[cfg.resist];
  const actionName = attacks[((b?.round ?? 0) + phase - 1) % 3];
  return (
    <div
      className={"raidUI " + stage + (reduced ? " quiet" : "")}
      role="dialog"
      aria-modal="true"
      aria-label="Incursões Mundiais"
    >
      <div className="raidFrame">
        {stage === "prepare" && !ranking && (
          <LyraHelp
            topic="raid"
            force={!!forceGuide && !preview.current}
            preview={() => {
              preview.current = true;
              go("intro");
            }}
          />
        )}
        <canvas ref={canvas} aria-hidden />
        {stage !== "intro" && (
          <div className="raidTop">
            <button
              className="raidExit"
              onClick={exit}
              disabled={busy || playing}
              aria-label="Voltar"
            >
              ‹
            </button>
            <div className="raidName">
              <small>
                {during ? (
                  <>
                    {t("Fase")} {phase} · {Math.min(6, (b?.round ?? 0) + Number(!playing))}/6
                  </>
                ) : (
                  <>
                    {t("Incursões Mundiais")} · {Math.floor(raid.minutes / 60)}h {raid.minutes % 60}
                    m
                  </>
                )}
              </small>
              <h2>{cfg.name}</h2>
            </div>
            <button
              className="raidEffects"
              title="Reduzir efeitos"
              aria-label="Reduzir efeitos"
              aria-pressed={reduced}
              onClick={() => reduce(!reduced)}
            >
              ✧
            </button>
            <div
              className="hpTrack"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={raid.max}
              aria-valuenow={raid.hp}
              aria-label={cfg.name}
            >
              <div style={{ width: (100 * raid.hp) / raid.max + "%" }} />
              <b>
                {raid.hp.toLocaleString()} / {raid.max.toLocaleString()} HP
              </b>
            </div>
            {stage === "prepare" && (
              <div className="affinity">
                <span>Fraqueza · {weak}</span>
                <span>Resiste · {resist}</span>
              </div>
            )}
            {stage === "fight" && b && (
              <div className="incoming" aria-live="polite">
                <b>{playing ? attacks[b.attack ?? 0] : actionName}</b>
                <div>
                  {!!b.flame && <span>Queimadura</span>}
                  {!!b.venom && <span>Veneno</span>}
                  {!!b.frost && <span>Gelo</span>}
                  {playing && b.fighters.some((f) => f.s === cfg.weak && f.hit > 0) && (
                    <span>Fraqueza · {weak}</span>
                  )}
                  {playing && b.fighters.some((f) => f.s === cfg.resist && f.hit > 0) && (
                    <span>Resiste · {resist}</span>
                  )}
                  {b.blocked && <span>Escudo</span>}
                  {b.clean && <span>Purificação</span>}
                  {phase === 3 && <span>Fúria Primordial</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {stage === "prepare" && (
          <div className="raidBottom">
            <div className="raidFacts">
              <button onClick={() => show(true)}>
                ♛ {raid.rank ? "#" + raid.rank : "—"} ·{" "}
                {w.rankingUnavailable ? "—" : raid.participants} <small>Ranking</small>
              </button>
              <span>
                {raid.damage}
                <small>Seu dano</small>
              </span>
              <span>
                2–5 XP
                <small>
                  Tentativas · {left}/{w.rules.attempts}
                </small>
              </span>
              <button onClick={() => volume(!sound)} aria-pressed={sound} aria-label="Som">
                {sound ? "♫" : "×♫"}
              </button>
            </div>
            {!active && raid.hp > 0 && left > 0 && (
              <>
                <div className="raidLine">
                  <button
                    disabled={count === 1}
                    onClick={() => flip((p + count - 1) % count)}
                    aria-label="Equipe anterior"
                  >
                    ‹
                  </button>
                  <b>
                    Equipe · {party.length}/6 · {party.reduce((sum, p) => sum + p.power, 0)} ◆
                  </b>
                  <button
                    disabled={count === 1}
                    onClick={() => flip((p + 1) % count)}
                    aria-label="Próxima equipe"
                  >
                    ›
                  </button>
                </div>
                <div className="raidParty">
                  {w.plants.slice(4 * p, 4 * p + 4).map((f) => (
                    <button
                      key={f.id}
                      aria-pressed={team.includes(f.id)}
                      disabled={busy || away.has(f.id)}
                      onClick={() => {
                        const other = party.filter((q) => q.s !== f.s).map((q) => q.id);
                        select(
                          team.includes(f.id) || other.length === 6 ? other : [...other, f.id],
                        );
                      }}
                    >
                      <PlantPortrait species={f.s} rarity={f.r} form={f.form} />
                      <small style={{ color: palette[f.s] }}>
                        {away.has(f.id) ? "Em viagem" : elements[f.s]}
                      </small>
                      <b>
                        {seeds[f.s]?.[1]} {f.power}
                      </b>
                    </button>
                  ))}
                </div>
              </>
            )}
            {!("battle" in raid) ? (
              <p>Incursão indisponível</p>
            ) : raid.hp > 0 ? (
              <button
                className="raidGo"
                disabled={busy || (!active && (!left || !party.length))}
                onClick={start}
              >
                {active ? "Retomar incursão" : left ? "Iniciar incursão" : "Tentativas esgotadas"}
              </button>
            ) : (
              <button
                className="raidGo"
                disabled={busy || raid.claimed || !raid.damage}
                onClick={() => send("shared")}
              >
                {raid.claimed
                  ? "Vitória resgatada"
                  : raid.damage
                    ? "Reivindicar vitória · 10 XP"
                    : "Chefe derrotado"}
              </button>
            )}
            {b?.state === "done" && (
              <button className="previousRaid" onClick={() => go("results")}>
                Resultado · {b.damage} ◆
              </button>
            )}
          </div>
        )}
        {stage === "intro" && (
          <div className="raidIntro">
            <h1>{cfg.name}</h1>
            <button onClick={() => go(preview.current ? "prepare" : "fight")}>
              {t("Pular")} ›
            </button>
          </div>
        )}
        {stage === "fight" && b && (
          <div className="raidBottom">
            <div className="raidControls">
              <button onClick={() => toggle(!auto)} aria-pressed={auto}>
                Auto {auto ? "✓" : "○"}
              </button>
              <button disabled={playing} onClick={() => pace(speed === 1 ? 2 : 1)}>
                {speed}×
              </button>
              <button
                disabled={busy || playing || !active}
                onClick={() => {
                  toggle(false);
                  void step(0);
                }}
              >
                Ataque básico
              </button>
            </div>
            <div className="skillRow">
              {b.fighters.map((f, i) => (
                <button
                  key={f.id}
                  disabled={busy || playing || !active || !ready(f)}
                  onClick={() => {
                    toggle(false);
                    void step(i + 1);
                  }}
                  title={skillLabel(f.s)}
                  aria-label={t(seeds[f.s]![1]) + " · " + t(skillLabel(f.s))}
                >
                  <div
                    className={"skillPic" + (f.toxin ? " poisoned" : "")}
                    style={{ borderColor: palette[f.s] }}
                  >
                    <PlantPortrait species={f.s} rarity={f.r} form={f.form} />
                    {(!f.hp || f.cool > 0) && <b>{f.hp ? f.cool : "×"}</b>}
                  </div>
                  <meter min="0" max={f.max} value={f.hp} />
                  <small>{f.hp}</small>
                  {!auto && <small className="skillLabel">{skillLabel(f.s)}</small>}
                </button>
              ))}
            </div>
          </div>
        )}
        {stage === "results" && b && (
          <section className="raidResults">
            <h2>{b.kill ? "Vitória" : "Incursão concluída"}</h2>
            <strong>{b.damage}</strong>
            <small>Dano total</small>
            <p>
              +{b.xp} XP · {left} restantes · {raid.rank ? "#" + raid.rank : "—"}
            </p>
            <p>
              Seu dano · {raid.damage} / {raid.max} HP
            </p>
            <table>
              <thead>
                <tr>
                  <th>Equipe</th>
                  <th>Dano</th>
                  <th>Crítico</th>
                  <th>Especiais</th>
                </tr>
              </thead>
              <tbody>
                {b.fighters.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <PlantPortrait species={f.s} rarity={f.r} form={f.form} />
                      {seeds[f.s]?.[1]}
                    </td>
                    <td>{f.total}</td>
                    <td>{f.crits}</td>
                    <td>{f.skills}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="raidGo" onClick={exit}>
              Continuar
            </button>
            <button onClick={() => show(true)}>Ranking da incursão</button>
          </section>
        )}
        {ranking && (
          <section className="raidResults">
            <button onClick={() => show(false)} aria-label="Fechar">
              ×
            </button>
            <h2>Ranking da incursão</h2>
            {w.rankingUnavailable ? (
              <p>Dados indisponíveis</p>
            ) : (
              <p>{raid.participants} participantes</p>
            )}
            {!w.rankingUnavailable && !raid.board.length && <p>Ainda não há pontuações.</p>}
            {raid.board.map((row, i) => (
              <p key={i}>
                {raid.board.findIndex((entry) => entry.score === row.score) + 1} · {row.nickname} ·{" "}
                {row.score}
              </p>
            ))}
          </section>
        )}
        {error && (
          <button className="raidRetry" onClick={() => send("read")}>
            Atualizar dados · Tentar novamente
          </button>
        )}
      </div>
    </div>
  );
}
