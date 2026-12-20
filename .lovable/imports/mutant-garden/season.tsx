import { christmasGoals } from "../../../src/lib/christmas";
import React from "react";
import { flowerArt } from "./botanical";
import { locale } from "./language";
import { seeds } from "./game";

export function Team({ deck }: { deck: number[] }) {
  return (
    <div className="teamLine">
      {deck.map((i) => (
        <i role="img" aria-label={seeds[i][0]} title={seeds[i][0]} key={i} style={flowerArt(i)} />
      ))}
    </div>
  );
}
export function Meadow({
  close,
  winter,
  children,
}: {
  close: () => void;
  winter?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={"meadow " + (winter ? "snow" : "grove")}
      role="dialog"
      aria-modal="true"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="meadowInner">
        <button className="leafExit" aria-label="Fechar" onClick={close} autoFocus>
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}
export type Collection = { nano: string; phase: string; flowers: number[] | null };
const gifts = ["Noelia", "Lumi", "Pepita", "Viola", "Aurelia"];
function Flower({ i }: { i: number }) {
  return (
    <i
      className="holidayArt"
      style={{ backgroundPosition: (i % 3) * 50 + "% " + (i >= 3 ? 100 : 0) + "%" }}
    />
  );
}
export function Christmas({
  close,
  go,
  load,
}: {
  close: () => void;
  go: (v: string) => void;
  load?: () => Promise<Collection | null>;
}) {
  const [selected, select] = React.useState(0);
  const [data, set] = React.useState<Collection | null>();
  const [retry, refresh] = React.useState(0);
  React.useEffect(() => {
    if (!load) return;
    let current = true;
    const read = () =>
      load()
        .then((result) => {
          if (current) set(result);
        })
        .catch(() => {
          if (current) set(null);
        });
    void read();
    window.addEventListener("wallet-closed", read);
    const timer = setInterval(() => {
      if (!document.hidden) void read();
    }, 30000);
    return () => {
      current = false;
      window.removeEventListener("wallet-closed", read);
      clearInterval(timer);
    };
  }, [load, retry]);
  const count = data?.flowers?.length;
  const total = data ? BigInt(data.nano) : null;
  const fraction = total === null ? "" : (total % 1000000000n).toString().padStart(9,"0").replace(/0+$/, "");
  const decimal = new Intl.NumberFormat(locale()).formatToParts(1.1).find(part=>part.type==="decimal")?.value ?? ".";
  const amount = total === null ? "—" : (total / 1000000000n).toLocaleString(locale()) + (fraction ? decimal + fraction : "");
  const date = new Intl.DateTimeFormat(locale(), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(Date.UTC(2026, 11, 1));
  return (
    <Meadow close={close} winter>
      <div className="seasonView">
        <small>Eventos do jardim</small>
        <h2>Natal em Flor</h2>
        <div className="month">1 – 31 {date} · UTC</div>
        <div key={selected} className="showFlower">
          <Flower i={selected} />
        </div>
        <strong className="flowerName">
          {gifts[selected]} · {christmasGoals[selected]!} TON{" "}
          {data?.flowers?.includes(christmasGoals[selected]!) ? "✓" : ""}
        </strong>
      </div>
      <div className="meadowBase">
        <div className="ribbon">Coleção de Natal</div>
        <div className="gifts">
          {gifts.map((name, i) => (
            <button key={name} aria-pressed={i === selected} onClick={() => select(i)}>
              <Flower i={i} />
              <b>{name}</b>
              <span>{christmasGoals[i]!} TON</span>
              {data?.flowers?.includes(christmasGoals[i]!) && <em aria-label="Conquistada">✓</em>}
            </button>
          ))}
        </div>
        <p>Cada meta libera uma flor colecionável. As recargas se somam durante o evento.</p>
        <p>TON · Rede principal</p>
        <div className="iceLine">
          <div>
            <small>Recargas acumuladas</small>
            <b>{amount} TON</b>
          </div>
          <div>
            <small>Flores conquistadas</small>
            <b>{data ? (count ?? 0) : "—"} / 5</b>
          </div>
        </div>
        {!load ? (
          <p>Entre pelo Telegram para consultar sua coleção.</p>
        ) : data === null ? (
          <button
            onClick={() => {
              set(undefined);
              refresh(retry + 1);
            }}
          >
            <b>Tentar novamente</b>
          </button>
        ) : data?.phase === "live" ? (
          <>
            <p>Evento ativo</p>
            <button className="honey" onClick={() => go("wallet")}>
              Abrir carteira
            </button>
          </>
        ) : (
          <p>{!data ? "…" : data.phase === "closed" ? "Evento encerrado" : "Prévia"}</p>
        )}
        <div className="trailLinks">
          <button onClick={() => go("campaign")}>Explorar campanha</button>
          <button onClick={() => go("green")}>Visitar estufa</button>
        </div>
      </div>
    </Meadow>
  );
}
