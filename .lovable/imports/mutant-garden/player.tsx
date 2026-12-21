import {locale} from "./language";
import React from "react";
import { Organism } from "./organism.tsx";
import { flowerArt } from "./botanical.ts";
import { seeds } from "./game.ts";
import { rarities } from "./genetics.ts";
import type { Creation } from "./mutant.ts";
export type Identity = {
  tag: string;
  avatar: string;
  joined: string;
  wins: number;
  losses: number;
  kills: number;
  summons: number;
  milestones: number;
};
export type Edit = { name: string; avatar: string };
export type PortraitItem = {
  key: string;
  name: string;
  rank: number;
  species?: number;
  form?: number | null;
  photo?: string;
  genes?: Creation;
};
export const xpRules = {
  victory: 35,
  stage: 20,
  mission: 40,
  discovery: 55,
  creation: 70,
  base: 100,
  step: 30,
};
export function progress(identity: Identity, stage: number, discoveries: number, created: number) {
  const r = xpRules,
    total =
      identity.wins * r.victory +
      stage * r.stage +
      identity.milestones * r.mission +
      discoveries * r.discovery +
      created * r.creation;
  let xp = total,
    level = 1,
    need = r.base;
  while (xp >= need) {
    xp -= need;
    level++;
    need += r.step;
  }
  return { xp, level, need, total };
}
export type Player = {
  ambassador?:boolean;
  name: string;
  identity: Identity;
  gallery: PortraitItem[];
  active: PortraitItem;
  stage: number;
  found: number;
  created: number;
  progress: ReturnType<typeof progress>;
};
export function Avatar({ a }: { a: PortraitItem }) {
  const [broken, fail] = React.useState(false);
  const f = a.form ?? -1;
  return (
    <i className="garden-face" style={{ borderColor: rarities[a.rank]!.color }}>
      {a.photo && !broken ? (
        <img
          draggable={false}
          referrerPolicy="no-referrer"
          src={a.photo}
          alt=""
          onError={() => fail(true)}
        />
      ) : a.genes ? (
        <Organism genes={a.genes} />
      ) : (
        <i
          style={
            f >= 0
              ? {
                  backgroundImage: "url(/bloom/lite/hybrids.webp)",
                  backgroundSize: "300% 200%",
                  backgroundPosition: (f % 3) * 50 + "% " + Math.floor(f / 3) * 100 + "%",
                }
              : flowerArt(a.species ?? 0)
          }
        />
      )}
    </i>
  );
}
export function Badge({ player, open }: { player: Player; open: () => void }) {
  const { level, xp, need } = player.progress;
  return (
    <button
      className="garden-badge"
      onClick={open}
      aria-label={"Perfil " + player.name + " nível " + level}
    >
      <Avatar a={player.active} />
      <span translate={player.name ? "no" : "yes"}>
        {player.name || "Meu perfil"}
        <small>
          Nv. {level}
          <progress value={xp} max={need} />
        </small>
      </span>
    </button>
  );
}
export function Profile({
  player: p,
  save,
  share,
  legacy,
}: {
  player: Player;
  save: (d: Edit) => Promise<void>;
  share: () => void;
  legacy?: () => void;
}) {
  const [edit, set] = React.useState(false),
    [name, rename] = React.useState(p.name),
    [key, choose] = React.useState(p.active.key),
    [msg, note] = React.useState("");
  const i = p.identity,
    x = p.progress;
  const owned = new Set(p.gallery.map((a) => a.species).filter((n) => n !== undefined));
  const chosen = p.gallery.find((a) => a.key === key) ?? p.active;
  return (
    <div className="player-sheet">
      <Avatar a={edit ? chosen : p.active} />
      <h2 translate={p.name ? "no" : "yes"}>{p.name || "Meu perfil"}</h2>{p.ambassador&&<b>Bloom Ambassador</b>}
      <strong>
        Nível {x.level} · {x.xp} / {x.need} XP
      </strong>
      <progress value={x.xp} max={x.need} />
      <div>{i.joined ? "Desde " + new Date(i.joined).toLocaleDateString(locale()) : ""}</div>
      <small>{i.tag}</small>
      <div>
        {i.tag && (
          <button
            onClick={() =>
              navigator.clipboard
                .writeText(i.tag)
                .then(() => note("ID copiado"))
                .catch(() => window.prompt("ID público", i.tag))
            }
          >
            Copiar ID
          </button>
        )}
        <button onClick={() => set(!edit)}>{edit ? "Cancelar" : "Editar perfil"}</button>
      </div>
      <div role="status">{msg}</div>
      {edit ? (
        <>
          <input
            aria-label="Nome personalizado"
            placeholder="Seu nome"
            maxLength={24}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
          <h3>Alterar avatar</h3>
          <div className="avatar-grid">
            {[...p.gallery]
              .sort((a, b) => b.rank - a.rank)
              .map((a) => (
                <button key={a.key} aria-pressed={a.key === key} onClick={() => choose(a.key)}>
                  <Avatar a={a} />
                  {a.name}
                  <div style={{ color: rarities[a.rank]!.color }}>
                    {a.photo ? "" : rarities[a.rank]!.name}
                  </div>
                </button>
              ))}
            {seeds.map((s, j) =>
              owned.has(j) ? null : (
                <button key={j} disabled>
                  <Avatar a={{ name: s[1], rank: 0, species: j, key: "" }} />
                  {s[1]} · {j >= 22 ? "Santuário" : j >= 20 ? "Fusão" : "Invocação"}
                </button>
              ),
            )}
          </div>
          <button
            className="go"
            disabled={name.trim().length < 2}
            onClick={async () => {
              try {
                await save({ name: name.trim(), avatar: key });
                set(false);
                note("Perfil salvo");
              } catch {
                note("Não foi possível salvar o perfil");
              }
            }}
          >
            Salvar perfil
          </button>
        </>
      ) : (
        <>
          <div className="player-stats">
            {Object.entries({
              Fase: p.stage + 1,
              Batalhas: i.wins + i.losses,
              Vitórias: i.wins,
              Inimigos: i.kills,
              Plantas: p.gallery.filter((a) => a.species != null).length,
              Descobertas: p.found,
              Criações: p.created,
              Invocações: i.summons,
              Coleção: owned.size + "/" + seeds.length,
            }).map(([k, v]) => (
              <div key={k}>
                {k}
                <b>{v}</b>
              </div>
            ))}
          </div>
          <button onClick={share}>Compartilhar equipe</button>
          {legacy && <button onClick={legacy}>Conta</button>}
        </>
      )}
    </div>
  );
}
