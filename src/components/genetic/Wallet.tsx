import {nativePayload} from "@/lib/native-gram";
import {manifestUrl} from "@/lib/ton-manifest";
import { AV_PER_TON, NANO_PER_EP, TON_CHAIN } from "@/lib/ton-payments";
import {
  ArrowLeft,
  Download,
  Upload,
  FileClock,
  Power,
  Wallet as WalletIcon,
} from "lucide-react";
import { useRef } from "react";
import { miniApp } from "@/lib/telegram";
import { languages, readLanguage, translate } from "@/lib/mutabloom-language";
import "./wallet.css";
import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { depositFn,challengeFn, reserveFn, financeFn } from "@/lib/finance.functions";
import { quote, ton, type Statement, type Policy } from "@/lib/finance";
import type { TonConnectUI } from "@tonconnect/ui";
function Currency({kind}:{kind:"av"|"ep"|"gram"}) {
  return <i aria-hidden="true" className={"currency-art "+kind}/>;
}
let connector: TonConnectUI | undefined;
const labels: Record<string, string> = {
  deposit: "Depósito confirmado",
  canceled: "Cancelado",
  cancelled: "Cancelado",
  failed: "Falhou",
  conversion: "Conversão",
  reserve: "Reserva",
  refund: "Estorno",
  withdraw: "Saque concluído",
  fee: "Taxa",
  commission:"Comissão",
  processing: "Em processamento",
  pending: "Aguardando pagamento",
  expire: "Expirado",
  fail: "Falhou",
  reward: "Recompensa",
  purchase: "Invocação",
  policy: "Configuração",
};
function Controls({ s, save }: { s: Statement; save: (p: Policy) => void }) {
  const [p, set] = useState<Policy>({
    fee: s.fee,
    min: s.min,
    max: s.max,
    daily: s.daily,
    withdraw: s.withdraw,
    deposit: s.deposit,
  });
  const a = s.admin!;
  const asset=s.gramUnit?"GRAM":"TON";
  const liability = BigInt(a.ep) * BigInt(s.gramUnit||100000);
  return (
    <>
      <h2>Controle financeiro · testes</h2>
      <p>Hot wallet · referência inativa</p>
      <code style={{ overflowWrap: "anywhere" }}>
        {a.treasuryReference ?? "Endereço ausente ou inválido"}
      </code>
      <p>Propriedade e rede pendentes de confirmação. Sem movimentações.</p>
      <p>Depósitos convertidos · {a.deposits} AV</p>
      <p>
        Saques líquidos · {ton(BigInt(a.withdrawn),asset)} · {a.pending} pendentes
      </p>
      <p>Taxas · {ton(BigInt(a.fees),asset)}</p>
      <p>Reserva · {ton(BigInt(a.reserve),asset)}</p>
      <p>
        Circulação · {a.ep} EP · {ton(liability,asset)}
      </p>
      {BigInt(a.reserve) <= liability && <strong>Sem margem para novas recompensas</strong>}
      {(["min", "max", "daily", "fee"] as const).map((k, j) => (
        <label key={k}>
          {["Mínimo EP", "Máximo EP", "Orçamento diário EP", "Taxa em pontos-base"][j]}
          <input
            type="number"
            value={p[k]}
            onChange={(e) => set({ ...p, [k]: Number(e.target.value) })}
          />
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={p.withdraw}
          onChange={() => set({ ...p, withdraw: !p.withdraw })}
        />
        Permitir testes de saque
      </label>
      <label>
        <input
          type="checkbox"
          checked={p.deposit}
          onChange={() => set({ ...p, deposit: !p.deposit })}
        />
        Permitir testes de depósito
      </label>
      <button onClick={() => save(p)}>Salvar limites</button>
      <button onClick={() => save({ ...p, deposit: false, withdraw: false })}>
        Suspender ambos
      </button>
    </>
  );
}
export function Wallet({
  close,
  admin = false,
  guest = false,
}: {
  close?: () => void;
  admin?: boolean;
  guest?: boolean;
}) {
  const requestDeposit=useServerFn(depositFn);
  const run = useServerFn(financeFn);
  const challenge = useServerFn(challengeFn),
    reserve = useServerFn(reserveFn);
  const [pending, mark] = useState(false);
  async function deposit(){
    const wallet=connector,account=wallet?.account;
    if(!wallet||!account||account.chain!==TON_CHAIN||!s?.native||!s.deposit||s.openDeposit||pending)return;
    mark(true);note("");
    let created=false;
    try{
      const order=await requestDeposit({data:{chain:TON_CHAIN,address:account.address,grams:Number(input),rate:AV_PER_TON}});
      created=true;
      if(wallet.account?.address!==account.address||wallet.account?.chain!==TON_CHAIN)throw Error("Changed wallet");
      await wallet.sendTransaction({network:account.chain,from:account.address,validUntil:order.validUntil,
        messages:[{address:order.destination,amount:order.nano,payload:nativePayload(order.id)}]});
      note("Em processamento");
    }catch{note(created?"Aguardando pagamento":"Operação recusada. Confira os limites e a reserva.")}
    finally{mark(false);if(created)void load()}
  }
  async function requestTest() {
    if (!s || pending || !connector) return;
    mark(true);
    let stop: (() => void) | undefined, timer: number | undefined;
    function clear() {
      cleanup.current = undefined;
      stop?.();
      window.clearTimeout(timer);
      mark(false);
      connector?.setConnectRequestParameters(null);
    }
    try {
      const order = { id: crypto.randomUUID(), fee: 0,gramUnit:NANO_PER_EP, amount: Number(input) } as const;
      const tonProof = await challenge({ data: order });
      if (connector.connected) await connector.disconnect();
      connector.setConnectRequestParameters({ state: "ready", value: { tonProof } });
      stop = connector.onStatusChange(async (w) => {
        if (!w) return;
        clear();
        const item = w.connectItems?.tonProof;
        if (!item || !("proof" in item) || w.account.chain !== TON_CHAIN || !w.account.publicKey)
          return note("Use uma carteira de teste v4 ou v5 com TON Proof.");
        try {
          update(
            await reserve({
              data: {
                ...order,
                account: {
                  chain: TON_CHAIN,
                  address: w.account.address,
                  publicKey: w.account.publicKey,
                },
                proof: item.proof,
              },
            }),
          );
          note("EP de teste reservada. Sem envio real. Expira em 15 minutos se não processada.");
        } catch {
          note("Prova inválida ou reserva recusada. Atualize o histórico.");
        }
      });
      cleanup.current = clear;
      timer = window.setTimeout(() => {
        clear();
        note("Conexão expirada");
      }, 120000);
      await connector.openModal();
    } catch {
      clear();
      note("Não foi possível iniciar o teste.");
    }
  }
  const [s, update] = useState<Statement>(),
    [msg, note] = useState(""),
    [tab, show] = useState(0),
    [input, enter] = useState(""),
    [offset, page] = useState(0);
  const [link, setLink] = useState<"off" | "busy" | "on">("off");
  const [wrongNetwork, wrong] = useState(false);
  const [confirmExit, askExit] = useState(false);
  const [language, setLanguage] = useState(0);
  const t = (value: string) => translate(value, language);
  const lang = languages[language]![0];
  const fmt = (n: bigint | number) => n.toLocaleString(lang);
  const screen = useRef<HTMLDivElement>(null);
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const manifest = typeof window==="undefined"?"":manifestUrl(window.location.origin,import.meta.env["VITE_TON_MANIFEST_URL"]);
  useEffect(() => {
    const sync = () => setLanguage(readLanguage());
    sync();
    window.addEventListener("storage", sync);
    const app = miniApp();
    const fit = () => {
      const el = screen.current;
      if (!el) return;
      el.style.height = app?.viewportStableHeight ? app.viewportStableHeight + "px" : "100dvh";
      for (const side of ["top", "bottom", "left", "right"] as const) {
        const inset = (app?.safeAreaInset?.[side] ?? 0) + (app?.contentSafeAreaInset?.[side] ?? 0);
        el.style.setProperty(
          "padding-" + side,
          "max(env(safe-area-inset-" + side + ",0px), " + inset + "px)",
        );
      }
    };
    fit();
    const events = ["viewportChanged", "safeAreaChanged", "contentSafeAreaChanged"];
    events.forEach((e) => app?.onEvent?.(e, fit));
    return () => {
      window.removeEventListener("storage", sync);
      events.forEach((e) => app?.offEvent?.(e, fit));
    };
  }, []);

  async function load(op: "state" | "configure" | "mission" = "state", policy?: Policy, skip = 0) {
    try {
      const result = await run({ data: { op, id: crypto.randomUUID(), offset: skip, policy } });
      update(result);
      page(skip);
      note("");
    } catch {
      note(
        op === "state"
          ? "Serviço de testes indisponível. Saldos não carregados."
          : "Operação recusada. Confira os limites e a reserva.",
      );
    }
  }
  useEffect(() => {
    if (!guest) void load();
  }, []);
  useEffect(() => {
    if(!s?.openDeposit||admin||guest)return;
    const timer=setInterval(()=>{if(!document.hidden&&!pending)void load()},20000);
    return ()=>clearInterval(timer)
  },[s?.openDeposit,admin,guest,pending]);
  useEffect(() => {
    if (admin || !manifest) return;
    let alive = true;
    const stops: Array<() => void> = [];
    function sync() {
      if (!alive) return;
      setLink(connector?.connected ? "on" : "off");
      wrong(!!connector?.account && connector.account.chain !== TON_CHAIN);
      askExit(false);
    }
    async function start() {
      setLink("busy");
      const { TonConnectUI } = await import("@tonconnect/ui");
      if (!alive) return;
      connector ??= new TonConnectUI({ manifestUrl: manifest, restoreConnection: true });
      stops.push(
        connector.onStatusChange(sync, () => {
          sync();
          note("Falha ao conectar carteira");
          cleanup.current?.();
        }),
        connector.onModalStateChange((state) => {
          if (state.status === "closed" && state.closeReason === "action-cancelled") {
            cleanup.current?.();
            sync();
            note("Conexão cancelada");
          }
        }),
      );
      await connector.connectionRestored;
      sync();
    }
    void start().catch(() => {
      if (alive) {
        setLink("off");
        note("Conexão indisponível");
      }
    });
    return () => {
      alive = false;
      stops.forEach((stop) => stop());
      cleanup.current?.();
    };
  }, [admin, manifest]);
  useEffect(() => {
    if (link !== "busy") return;
    const id = setTimeout(() => {
      setLink(connector?.connected ? "on" : "off");
      if (!connector?.connected) note("Conexão expirada");
    }, 120000);
    return () => clearTimeout(id);
  }, [link]);
  async function connect() {
    if (!connector || pending || link === "busy") return;
    note("");
    try {
      if (connector.connected) {
        if (!confirmExit) {
          askExit(true);
          return;
        }
        askExit(false);
        setLink("busy");
        await connector.disconnect();
        setLink(connector.connected ? "on" : "off");
      } else {
        setLink("busy");
        await connector.openModal();
      }
    } catch {
      setLink(connector.connected ? "on" : "off");
      note(connector.connected ? "Falha ao desconectar" : "Falha ao conectar carteira");
    }
  }
  if (admin)
    return (
      <div className="money embedded">
        <div>
          {msg && <p role="status">{t(msg)}</p>}
          {s?.admin && <Controls s={s} save={(p) => load("configure", p)} />}
        </div>
      </div>
    );
  const online = link === "on",
    busy = link === "busy";
  const n = BigInt(input || 0);
  const fee = s?.fee ?? 1000,
    rate = s?.rate ?? 10000;
  const q = quote(n, fee,s?.gramUnit||100000);
  const gram = (v: bigint) => {
    const fraction = (v % 1000000000n)
      .toString()
      .padStart(9, "0")
      .replace(/0{1,5}$/, "");
    const sep =
      new Intl.NumberFormat(lang).formatToParts(1.1).find((part) => part.type === "decimal")
        ?.value ?? ".";
    return fmt(v / 1000000000n) + sep + fraction + " GRAM";
  };
  const art = busy ? "tube" : online ? "shield" : "lock";
  return (
    <div className="bloom-wallet" lang={lang} ref={screen}>
      <div className="vault">
        <div className="vault-scene">
          {close && (
            <button className="vault-back" aria-label={t("Voltar")} onClick={close}>
              <ArrowLeft />
            </button>
          )}
          <img className="vault-logo" src="/bloom/mutabloom.webp" alt="Muta Bloom" />
          <h1>
            <WalletIcon /> WALLET
          </h1>
          <img
            key={art}
            className={"vault-emblem " + art}
            alt=""
            src={"/bloom/wallet-" + art + ".webp"}
          />
          <div className="vault-status" aria-live="polite">
            <strong>
              {t(
                confirmExit
                  ? "Desconectar carteira?"
                  : online
                    ? "Carteira conectada"
                    : busy
                      ? "Conectando carteira…"
                      : "Conecte sua carteira",
              )}
            </strong>
            {online && !confirmExit && (
              <small>
                {t(
                  wrongNetwork && s ? "Rede incompatível. Use uma carteira de teste." : "Conexão ativa",
                )}
              </small>
            )}
            {busy ? (
              <span className="vault-spinner" />
            ) : (
              <div>
                {confirmExit && <button onClick={() => askExit(false)}>{t("Cancelar")}</button>}
                <button
                  className={online ? "exit" : ""}
                  disabled={!manifest || pending}
                  onClick={connect}
                >
                  {online ? (
                    <>
                      <Power />
                      {t(confirmExit ? "Desconectar" : "Sair")}
                    </>
                  ) : (
                    <>
                      <WalletIcon />
                      TON Connect
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="vault-content">
          <div className="vault-coins">
            {(["av", "ep"] as const).map((coin, i) => (
              <div key={coin}>
                <Currency kind={coin} />
                <div>
                  {t(i ? "Essência Primordial" : "Âmbar Vital")}
                  <b>
                    {s ? fmt(BigInt(s[coin])) : guest ? "0" : msg ? t("Saldos não carregados.") : "…"} {coin.toUpperCase()}
                  </b>
                  <small>{t(i ? "Disponível para saque" : "Uso no jogo")}</small>
                </div>
              </div>
            ))}
          </div>
          {!guest && !s && msg && <button onClick={() => void load()}>{t("Tentar novamente")}</button>}
          <div className="vault-tabs">
            {["Depositar", "Sacar", "Histórico"].map((name, i) => {
              const Icon = [Download, Upload, FileClock][i]!;
              return (
                <button
                  key={name}
                  aria-pressed={tab === i}
                  disabled={pending}
                  onClick={() => {
                    show(i);
                    enter("");
                    if (i === 2 && !guest) void load();
                  }}
                >
                  <Icon />
                  {t(name)}
                </button>
              );
            })}
          </div>
          <div key={tab} className="vault-pane">
            {tab !== 2 && (
              <label className="vault-amount">
                <Currency kind={tab?"ep":"gram"}/>
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label={tab ? "EP" : "GRAM"}
                  placeholder={t(tab ? "Quantidade de EP" : "Quantidade de GRAM")}
                  value={input}
                  disabled={pending}
                  onChange={(e) => enter(e.target.value.replace(/\D/g, "").slice(0, 15))}
                />
                {tab === 1 && s ? (
                  <button
                    disabled={pending}
                    onClick={() => enter(String(BigInt(s.ep) > BigInt(s.max) ? s.max : s.ep))}
                  >
                    MAX
                  </button>
                ) : (
                  <b>{tab ? "EP" : "GRAM"}</b>
                )}
              </label>
            )}
            {tab === 0 ? (
              <>
                <output className="vault-rate">
                  <Currency kind="gram"/>1 GRAM = {fmt(rate)} AV <Currency kind="av"/>
                </output>
                {input && (
                  <strong className="vault-total">
                    {t("Você recebe")} · {fmt(n * BigInt(rate))} AV
                  </strong>
                )}
                {s?.native&&s.deposit&&<p>TESTNET · {t(s.openDeposit?"Aguardando pagamento":"Apenas em rede de testes.")}</p>}
                <button className="vault-action" onClick={()=>void deposit()}
                  disabled={!s?.native||!s.deposit||!!s.openDeposit||!online||wrongNetwork||pending||n<1n||n*BigInt(rate)>100000000n}>
                  <Currency kind="gram"/>
                  {t("Depositar GRAM")}
                </button>
              </>
            ) : tab === 1 ? (
              <>
                <p>
                  {t("Prévia em GRAM")} · {fmt(10000)} EP = {gram(10000n*BigInt(s?.gramUnit||100000))}
                </p>
                <dl>
                  {[
                    [t("Bruto"), gram(q.gross)],
                    [t("Taxa") + " " + (fee / 100).toLocaleString(lang) + "%", gram(q.fee)],
                    [t("Líquido"), gram(q.net)],
                  ].map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <small>
                  {t("Mínimo")} {fmt(s?.min ?? 10000)} EP · {t("Antes das taxas de rede")}
                </small>
                {s && n > BigInt(s.ep) && <p>{t("Saldo insuficiente")}</p>}
                {s?.withdraw&&s.native&&<p>TESTNET · {t("Reserva de teste em GRAM")}</p>}
                <button className="vault-action" disabled={!s?.withdraw||!online||wrongNetwork||pending||n<BigInt(s.min)||n>BigInt(s.max)||n>BigInt(s.ep)}
                   onClick={()=>{if(window.confirm(t("A carteira será reconectada para validar a prova de teste. Continuar?")))void requestTest()}}>
                 <Currency kind="ep"/>
                 {t(pending?"Processando":s?.withdraw?s.native?"Reservar em GRAM de teste":"Reservar em TON de teste":"Confirmar saque")}
                </button>
                <p>{t("Saques reais desativados.")}</p>
                {s&&<p>{t("Reservado")} · {fmt(BigInt(s.held))} EP</p>}
              </>
            ) : s ? (
              <>
                {s.events.map((e) => {
                  const Icon =
                    e.kind === "deposit" ? Download : e.kind === "withdraw" ? Upload : FileClock;
                  return (
                    <details className={"vault-event " + e.kind} key={e.id}>
                      <summary>
                        <Icon />
                        {t(labels[e.kind] ?? e.kind)}{" "}
                        <small>{new Date(e.at).toLocaleString(lang)}</small>
                      </summary>
                      <p>
                        {e.av} AV · {e.ep} EP · {ton(BigInt(e.nano),e.asset)}
                      </p>
                      <small>
                        ID {e.id} · {t("Ordem")} {e.ref}
                      </small>
                      {e.hash && (
                        <a
                          href={
                            "https://testnet.tonviewer.com/transaction/" +
                            encodeURIComponent(e.hash)
                          }
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t("Ver transação")}
                        </a>
                      )}
                    </details>
                  );
                })}
                {!s.events.length && <p>{t("Sem movimentos")}</p>}
                {offset > 0 && (
                  <button onClick={() => load("state", undefined, offset - 50)}>
                    {t("Anterior")}
                  </button>
                )}
                {s.events.length === 50 && (
                  <button onClick={() => load("state", undefined, offset + 50)}>
                    {t("Próxima")}
                  </button>
                )}
              </>
            ) : guest ? (
              <p>{t("Dados indisponíveis")}</p>
            ) : !msg ? (
              <p>{t("Carregando saldos…")}</p>
            ) : null}
            {s?.eligible && (
              <button onClick={() => load("mission")}>
                {t("Primeiras raízes · resgatar 100 EP de teste")}
              </button>
            )}
          </div>
          {msg && <p role="status">{t(msg)}</p>}
          {!guest && !s && msg && <button onClick={() => load()}>{t("Atualizar")}</button>}
        </div>
      </div>
    </div>
  );
}
