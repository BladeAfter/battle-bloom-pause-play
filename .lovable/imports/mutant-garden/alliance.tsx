import React from "react";
import { locale, t } from "./language";

type Tier = { bps: number; players: number; volume: string; approved: string };
type Entry = {
  at: string;
  level: number;
  active: boolean;
  eligible: string | null;
  amount: string | null;
  status: "pending" | "review" | "approved" | "rejected" | "credited" | null;
};
export type AllianceState = {
  code: string;
  enabled: boolean;
  active: number;
  tiers: Tier[];
  pending: string;
  approved: string;
  credited: string;
  history: Entry[];
};
const states = {
  pending: "Pendente",
  review: "Em análise",
  approved: "Aprovada",
  rejected: "Rejeitada",
  credited: "Creditada",
};
const tabs = ["Indicar", "Minha rede", "Comissões", "Histórico", "Regras"];
const tiers = ["Guardiões diretos", "Rede Bloom", "Aliança genética"];
import { invitation, referralLink } from "../../../src/lib/invitation";
export function Art({ name }: { name: string }) {
  return <img draggable={false} alt="" src={"./bloom/" + name + ".webp"} />;
}
export function Hall({
  title,
  close,
  children,
  help,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  help?: () => void;
}) {
  return (
    <div
      className="bloomHall"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="bloomBody">
        <div className="bloomHero">
          <Art name="mission-guide" />
          <Art name="wallet-tube" />
          <Art name="mutabloom" />
          <div className="hallTitle">
            {help && <Art name="alliance-0" />}
            {title}
          </div>
          <div className="hallTools">
            {help && (
              <button aria-label="Regras" onClick={help}>
                ?
              </button>
            )}
            <button autoFocus aria-label="Fechar" onClick={close}>
              ×
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
const ep = (s?: string | null) => (s == null ? "—" : BigInt(s).toLocaleString(locale()) + " EP");
function gram(s?: string | null) {
  if (s == null) return "—";
  return (
    (BigInt(s) / 1000000000n).toLocaleString(locale()) +
    ("." + s.padStart(10, "0").slice(-9)).replace(/0+$/, "").replace(/\.$/, "") +
    " GRAM"
  );
}
export function Alliance({
  close,
  friends,
  read,
  open,
  prepare,
  online,
}: {
  close: () => void;
  friends: () => void;
  read?: (tier: number, offset: number) => Promise<AllianceState>;
  prepare?: (lang: string) => Promise<boolean>;
  open?: (url: string) => void;
  online: boolean;
}) {
  const [tab, switchTo] = React.useState(0),
    [tier, filter] = React.useState(0),
    [offset, page] = React.useState(0);
  const [state, set] = React.useState<AllianceState>(),
    [loading, wait] = React.useState(false),
    [copied, copying] = React.useState(false),
    [reload, refresh] = React.useState(0);
  React.useEffect(() => {
    let live = true;
    if (online && read) {
      wait(true);
      read(tier, offset)
        .then((s) => {
          if (live) set(s);
        })
        .catch(() => {
          if (live) set(undefined);
        })
        .finally(() => {
          if (live) wait(false);
        });
    }
    return () => {
      live = false;
    };
  }, [online, tier, offset, reload, read]);
  const link = state ? referralLink(state.code) : "";
  function show(i: number, l = 0) {
    page(0);
    filter(l);
    switchTo(i);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      copying(true);
      setTimeout(() => copying(false), 2200);
    } catch {
      window.prompt(t("Copie o convite"), link);
    }
  }
  const [sharing, mark] = React.useState(false);
  async function share() {
    if (!state || sharing) return;
    mark(true);
    try {
      if (await prepare?.(locale()).catch(() => false)) return;
      const body = invitation(state.code, locale());
      if (open)
        open(
          "https://t.me/share/url?url=" +
            encodeURIComponent(link) +
            "&text=" +
            encodeURIComponent(body.slice(0, -link.length).trimEnd()),
        );
      else if (navigator.share) await navigator.share({ text: body }).catch(() => {});
      else await copy();
    } finally {
      mark(false);
    }
  }
  const total = state?.tiers.reduce((n, r) => n + r.players, 0);
  const counts = [
    ["Total da rede", total],
    ["Ativos em 7 dias", state?.active],
    ["Pendentes", ep(state?.pending)],
    ["Aprovadas", ep(state?.approved)],
    ["Recebidas", ep(state?.credited)],
  ];
  return (
    <Hall title="Bloom Alliance" close={close} help={() => show(4)}>
      <div className="allianceGrid">
        <div className="hallTabs">
          <Art name="alliance-0" />
          {tabs.map((x, i) => (
            <button key={x} aria-pressed={i === tab} onClick={() => show(i)}>
              <Art
                name={
                  [
                    "wallet-gram",
                    "garden-friends",
                    "garden-store",
                    "garden-missions",
                    "garden-campaign",
                  ][i]!
                }
              />
              {x}
            </button>
          ))}
        </div>
        <div key={tab} className="hallPage">
          {tab === 0 && (
            <div className="hallPlate invitePlate">
              <h3>Seu link de indicação</h3>
              {state ? (
                <>
                  <div className="hallLink">
                    <Art name="wallet-gram" />
                    <span translate="no">{link}</span>
                  </div>
                  <div className="inviteCode">
                    {"Código"} <b translate="no">{state.code}</b>
                  </div>
                  <div className="hallActions">
                    <button className="emerald" disabled={sharing} onClick={share}>
                      <Art name="wallet-gram" />
                      Compartilhar no Telegram
                    </button>
                    <button className="violet" onClick={copy} aria-live="polite">
                      {copied ? "Copiado" : "Copiar link"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    {loading
                      ? "Sincronizando o jardim…"
                      : online
                        ? "Não foi possível carregar a aliança."
                        : "Abra o jogo no Telegram para obter seu link pessoal."}
                  </p>
                  {!loading &&
                    (online ? (
                      <button onClick={() => refresh(reload + 1)}>Tentar novamente</button>
                    ) : (
                      <a
                        className="emerald"
                        target="_blank"
                        rel="noreferrer"
                        href="https://t.me/mutabloombot?startapp"
                        onClick={(e) => {
                          if (open) {
                            e.preventDefault();
                            open(e.currentTarget.href);
                          }
                        }}
                      >
                        <Art name="wallet-gram" />
                        Abrir no Telegram
                      </a>
                    ))}
                </>
              )}
            </div>
          )}
          {tab <= 2 && (
            <>
              <h3>{state?.enabled ? "Comissões de teste" : "Comissões propostas"}</h3>
              <div className="tierFlow">
                {tiers.map((name, i) => {
                  const r = state?.tiers[i];
                  return (
                    <button key={name} onClick={() => show(3, i + 1)}>
                      <Art name={"alliance-" + (i + 1)} />
                      <small>Nível {i + 1}</small>
                      <strong>{(r?.bps ?? (3 - i) * 100) / 100}%</strong>
                      <b>{name}</b>
                      {r && (
                        <>
                          <span>
                            {r.players} {r.players === 1 ? "jogador" : "jogadores"}
                          </span>
                          <span>Volume elegível</span>
                          <b>{gram(r.volume)}</b>
                          <span>Aprovadas e recebidas</span>
                          <b>{ep(r.approved)}</b>
                        </>
                      )}
                      <u>Detalhes</u>
                    </button>
                  );
                })}
              </div>
              <div className="hallPlate">
                <h3>Seu desempenho</h3>
                <div className="hallStats">
                  {counts.map(([k, x]) => (
                    <div key={k}>
                      <b>{x ?? "—"}</b>
                      {k}
                    </div>
                  ))}
                </div>
              </div>
              {tab === 2 && <button onClick={() => show(3)}>Histórico</button>}
              <small>
                {state?.enabled ? "Apenas em rede de testes." : "Comissões desativadas."}{" "}
                {"Participar é gratuito. Depósitos não geram recompensas."}
              </small>
            </>
          )}
          {tab === 3 && (
            <div className="hallPlate">
              <h3>Histórico</h3>
              <div className="hallActions">
                {["Todos", "1", "2", "3"].map((k, i) => (
                  <button key={k} aria-pressed={tier === i} onClick={() => show(3, i)}>
                    {k}
                  </button>
                ))}
              </div>
              {loading ? (
                <p>Sincronizando o jardim…</p>
              ) : !state ? (
                <p>Abra o jogo no Telegram para consultar a sua rede.</p>
              ) : !state.history.length ? (
                <p>Nenhum registro encontrado.</p>
              ) : (
                state.history.map((x, i) => (
                  <div className="hallRow" key={i}>
                    <Art name={"alliance-" + x.level} />
                    <div>
                      <b>
                        {new Date(x.at).toLocaleDateString(locale())} · Nível {x.level}
                      </b>
                      <small>
                        {x.active ? "Ativo" : "Inativo"} · {gram(x.eligible)}
                      </small>
                    </div>
                    <div>
                      {ep(x.amount)}
                      <small>{x.status ? states[x.status] : "Sem comissão"}</small>
                    </div>
                  </div>
                ))
              )}
              <div className="hallActions">
                {offset > 0 && <button onClick={() => page(offset - 30)}>Anterior</button>}
                {state?.history.length === 30 && (
                  <button onClick={() => page(offset + 30)}>Próxima</button>
                )}
              </div>
            </div>
          )}
          {tab === 4 && (
            <div className="hallPlate">
              <h3>Regras</h3>
              {[
                "O convite é permanente e vale apenas no primeiro cadastro pelo Telegram.",
                "Participar é gratuito. Depósitos não geram recompensas.",
                "Somente compras consumidas e verificadas podem participar. O limite total é de 6% em três níveis.",
                "Toda comissão exige análise antifraude, aprovação e verba de marketing disponível.",
                "Somente EP creditada entra na carteira. Não há garantia de pagamento.",
              ].map((x) => (
                <p key={x}>{x}</p>
              ))}
              <button onClick={() => show(0)}>Indicar</button>
            </div>
          )}
          <div className="hallActions">
            <button className="violet" onClick={friends}>
              <Art name="garden-friends" />
              Ver agenda e códigos
            </button>
          </div>
        </div>
      </div>
    </Hall>
  );
}
