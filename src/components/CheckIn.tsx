/** @jsxImportSource ../../.lovable/imports/mutant-garden/localized */
import { PlantPortrait } from "./genetic/PlantPortrait";
import type { World } from "@/lib/exploration.functions";
import "./checkin.css";

const stamps = [0, 1, 2, 4, 6, 9];
export default function CheckIn({
  status,
  busy,
  claim,
  celebrate,
  xp,
}: {
  status: World["checkin"];
  busy: boolean;
  claim: () => void;
  celebrate: boolean;
  xp: number;
}) {
  if (!status?.coins || !status.dna) return <p role="status">Check-in indisponível</p>;
  const { claimed, total } = status;
  const active = (total - Number(claimed)) % 7;
  const earned = Math.floor(total / 7);
  const stamp = Math.floor((total - Number(claimed)) / 7) % stamps.length;
  return (
    <section className="dailyGarden">
      <div className="dailyArt">
        <b>Exploração · {xp} XP</b>
        <div className={celebrate && claimed ? "seal bloomSeal" : "seal"}>
          <PlantPortrait species={stamps[stamp]!} />
        </div>
        <h2>Sete dias em flor</h2>
      </div>
      <p>Se faltar um dia, seu progresso continua.</p>
      <ol>
        {Array.from({ length: 7 }, (_, i) => {
          const done = i < active || (i === active && claimed);
          return (
            <li
              key={i}
              className={done ? "picked" : i === active ? "today" : ""}
              aria-current={i === active ? "step" : undefined}
            >
              <small>Dia {i + 1}</small>
              {i === 6 ? (
                <PlantPortrait species={stamps[stamp]!} />
              ) : (
                <span className="dailyStar" aria-hidden>
                  ✦
                </span>
              )}
              <b>+{i === 6 ? 2 : 1} XP</b>
              <small className="dailyCoins">
                +{status.coins[i]} 🪙{status.dna[i] ? " · +" + status.dna[i] + " DNA" : ""}
              </small>
              {done && <strong>✓</strong>}
            </li>
          );
        })}
      </ol>
      <button className="xAction" disabled={busy || claimed} onClick={claim} aria-live="polite">
        {claimed ? "Resgatado" : "Resgatar"} · +{active === 6 ? 2 : 1} XP
        <small>
          +{status.coins[active]} {"Biomoedas"}
          {status.dna[active] ? " · +" + status.dna[active] + " DNA" : ""}
        </small>
      </button>
      <div>↻ 00:00 UTC</div>
      <h3>Selos florais · {earned}</h3>
      <div className="dailyAlbum">
        {stamps.map((species, i) => {
          const count = Math.floor((earned + stamps.length - 1 - i) / stamps.length);
          return (
            <div key={species} className={count ? "" : "unearned"}>
              <PlantPortrait species={species} />
              <small>{count ? "×" + count : "◇"}</small>
            </div>
          );
        })}
      </div>
      <p>Um selo decorativo a cada 7 resgates.</p>
    </section>
  );
}
