import React from "react";
const paths = {
  profile: "M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10M3 22v-3Q3 14 12 14T21 19v3Z",
  lab: "M8 2h8M10 2v7L3 20q0 2 2 2h14q2 0 2-2L14 9V2M7 14h10M10 18h1",
  friends:
    "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-2Q2 14 9 14T16 19v2H2M16 4a4 4 0 0 1 0 8M18 15q5 0 4 6h-3",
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
export function Lobby({
  go,
  name,
  dna,
  income,
  stage,
  title,
  low,
}: {
  go: (v: string) => void;
  name: string;
  dna: number;
  income: number;
  stage: number;
  title: string;
  low: boolean;
}) {
  return (
    <main className="lobby">
      {!low && (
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
      <div className="status">
        <button className="user" onClick={() => go("profile")}>
          <span className="face" />
          <div>
            {name}
            <small>Meu perfil</small>
          </div>
        </button>
        <div className="brand">
          MUTANT <em>GARDEN</em>
        </div>
        <button className="wallet" onClick={() => go("green")}>
          <Icon id="dna" />
          {dna} DNA
        </button>
        <button aria-label="Ajustes" onClick={() => go("settings")}>
          <Icon id="gear" />
        </button>
      </div>
      <div className="launch">
        <button onClick={() => go("campaign")} className="current">
          0{stage + 1}　{title}　›
        </button>
        <button className="fight" onClick={() => go("play")}>
          <Icon id="play" /> BATALHAR
        </button>
      </div>
      <nav>
        {(
          [
            ["map", "Campanha", "campaign"],
            ["lab", "Laboratório", "lab"],
            ["leaf", "Estufa", "green"],
            ["friends", "Amigos", "friends"],
          ] as const
        ).map(([icon, label, target]) => (
          <button key={target} onClick={() => go(target)}>
            <Icon id={icon} />
            {label}
            {icon === "leaf" && income > 0 && <sup>{income}</sup>}
          </button>
        ))}
      </nav>
    </main>
  );
}
