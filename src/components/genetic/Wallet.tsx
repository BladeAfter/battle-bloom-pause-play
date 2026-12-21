import {LyraHelp} from "@/components/LyraHelp";
import {vipGoals} from "@/lib/vip";
import {Crown,Check,LockKeyhole} from "lucide-react";
import {nativePayload} from "@/lib/native-gram";
import {manifestUrl} from "@/lib/ton-manifest";
import {TON_CHAIN,MAX_TON_DEPOSIT} from "@/lib/ton-payments";
import {withdrawalQuote,WITHDRAWAL_FEE_BPS} from "@/lib/ton-withdrawals";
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
import { depositFn,manualWithdrawalFn, financeFn } from "@/lib/finance.functions";
import { ton, type Statement, type Policy } from "@/lib/finance";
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
  guide=false,
  close,
  admin = false,
  guest = false,
}: {
  guide?:boolean;
  close?: () => void;
  admin?: boolean;
  guest?: boolean;
}) {
  const requestDeposit=useServerFn(depositFn);
  const run = useServerFn(financeFn);
  const withdraw = useServerFn(manualWithdrawalFn);
  const [{ raw: displayedAccount, destination }, setDestination] = useState({raw:"", destination:""});
  const withdrawalId = useRef<string | null>(null);
  const [pending, mark] = useState(false);
  async function deposit(){
    const wallet=connector,account=wallet?.account;
    if(!wallet||!account||account.chain!==TON_CHAIN||!s?.native||!s.deposit||s.openDeposit||pending)return;
    mark(true);note("");
    let created=false;
    try{
      const order=await requestDeposit({data:{chain:TON_CHAIN,address:account.address,ton:Number(input)}});
      created=true;
      if(wallet.account?.address!==account.address||wallet.account?.chain!==TON_CHAIN)throw Error("Carteira alterada");
      await wallet.sendTransaction({network:account.chain,from:account.address,validUntil:order.validUntil,
        messages:[{address:order.destination,amount:order.nano,payload:nativePayload(order.id)}]});
      note("Em processamento");
    }catch{note(created?"Aguardando pagamento":"Operação recusada. Confira os limites e a reserva.")}
    finally{mark(false);if(created)void load()}
  }
  async function requestWithdrawal() {
    const account=connector?.account;
    if(!s?.withdraw||pending||!account||account.chain!==TON_CHAIN)return;
    if (!destination || account.address !== displayedAccount) return;
    if(!window.confirm(`${t("Confirmar saque")}\n${formatTon(withdrawalQuote(BigInt(input||0)).net)}`))return;
    mark(true);note("");
    withdrawalId.current??=crypto.randomUUID();
    try {
      const order=await withdraw({data:{id:withdrawalId.current,amount:Number(input),chain:TON_CHAIN,address:account.address}});
      await load();
      note(order.notification_status==="sent"?"Saque manual solicitado. O administrador recebeu o valor líquido em TON.":"Saque reservado. O aviso ao administrador não foi confirmado. Não crie outro pedido.");
    } catch { note("Pedido não confirmado. Tente novamente com o mesmo valor."); }
    finally { mark(false); }
  }
  const [s, update] = useState<Statement>(),
    [msg, note] = useState(""),
    [tab, show] = useState(0),
    [input, enter] = useState(""),
    [offset, page] = useState(0);
  const [link, setLink] = useState<"off" | "busy" | "on">("off");
  const [wrongNetwork, wrong] = useState(false);
  const [confirmExit, askExit] = useState(false);
  const [themeChoice,setThemeChoice]=useState<number|null>(null);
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
    const timer=setInterval(()=>{if(!document.hidden&&!pending)void load()},10000);
    return ()=>clearInterval(timer)
  },[s?.openDeposit,admin,guest,pending]);
  useEffect(() => {
    if (admin || !manifest) return;
    let alive = true;
    const stops: Array<() => void> = [];
    let formatAddress: typeof import("@tonconnect/ui").toUserFriendlyAddress;
    function sync() {
      if (!alive) return;
      const raw = connector?.account?.address ?? "";
      setDestination({raw, destination: /^0:[0-9a-f]{64}$/i.test(raw) ? formatAddress(raw) : ""});
      setLink(connector?.connected ? "on" : "off");
      wrong(!!connector?.account && connector.account.chain !== TON_CHAIN);
      askExit(false);
    }
    async function start() {
      setLink("busy");
      const { TonConnectUI, toUserFriendlyAddress } = await import("@tonconnect/ui");
      formatAddress = toUserFriendlyAddress;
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
  const fee = WITHDRAWAL_FEE_BPS,
    rate = s?.rate ?? 10000;
  const q = withdrawalQuote(n > 1000000000n ? 1000000000n : n);
  const formatTon = (v: bigint) => {
    const fraction = (v % 1000000000n)
      .toString()
      .padStart(9, "0")
      .replace(/0{1,5}$/, "");
    const sep =
      new Intl.NumberFormat(lang).formatToParts(1.1).find((part) => part.type === "decimal")
        ?.value ?? ".";
    return fmt(v / 1000000000n) + sep + fraction + " TON";
  };
  const vip=s?.vip;

  const theme=Math.min(themeChoice??vip?.level??0,vip?.level??0);
  const styles=["","AFK","Jade","Solar","Aurora","Supernova"];
  const cap = BigInt(s?.limits?.depositedNano ?? 0) * 2n;
  const used = BigInt(s?.limits?.usedNano ?? 0);
  const remaining = cap > used ? cap - used : 0n;
  const available = [remaining / 100000n, BigInt(s?.ep ?? 0), BigInt(s?.max ?? 0)].reduce((a,b)=>a<b?a:b);
  const art = busy ? "tube" : online ? "shield" : "lock";
  return (
    <div className="bloom-wallet" lang={lang} ref={screen}>
      <LyraHelp topic="wallet" force={guide}/>
      <div className="vault" data-vip={theme}>
        <div className="vault-scene">
          {close && (
            <button className="vault-back" aria-label={t("Voltar")} onClick={close}>
              <ArrowLeft />
            </button>
          )}
          <img className="vault-logo" src="/bloom/mutabloom.webp" alt="Muta Bloom" />
          <h1>
            <WalletIcon /> {t("Carteira").toUpperCase()}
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
                  wrongNetwork && s ? "Rede incompatível. Use a rede principal TON." : "Conexão ativa",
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
                  {i===1&&s?.mining&&<small>+{s.mining.daily} EP/{lang.startsWith("pt")?"dia":"day"} · {lang.startsWith("pt")?"Flores":"Flowers"}</small>}
                  <small>{t(i ? "Disponível para saque" : "Uso no jogo")}</small>
                </div>
              </div>
            ))}
          </div>
          {!guest && !s && msg && <button onClick={() => void load()}>{t("Tentar novamente")}</button>}
          {vip && <details className="vip-track">
            <summary><Crown/> VIP {vip.level} <span>{formatTon(BigInt(vip.total)).replace("TON",vip.unit)} {vip.next ? "/ "+vip.next+" "+vip.unit : " · MAX"}</span></summary>
            <progress max={100} value={vip.percent} aria-label="VIP"/>
            <p>{t("VIP 1 inicia a patrulha após a primeira vitória e coleta os ciclos ao entrar. Os demais níveis liberam temas da carteira.")}</p>
            {vipGoals.map((goal,i)=><button key={goal} type="button" aria-pressed={theme===i+1} disabled={vip.level<=i} onClick={()=>setThemeChoice(i+1)}>
              {vip.level<=i?<LockKeyhole/>:<Check/>}<b>VIP {i+1}</b> {styles[i+1]} <span>{goal} {vip.unit}</span>
            </button>)}
          </details>}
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
                    withdrawalId.current=null;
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
                  aria-label={tab ? "EP" : "TON"}
                  placeholder={t(tab ? "Quantidade de EP" : "Quantidade de TON")}
                  value={input}
                  disabled={pending}
                  onChange={(e) => {enter(e.target.value.replace(/\D/g, "").slice(0, 10));withdrawalId.current=null;}}
                />
                {tab === 1 && s ? (
                  <button
                    disabled={pending || available < 10000n}
                    onClick={() => {enter(String(available));withdrawalId.current=null;}}
                  >
                    MAX
                  </button>
                ) : (
                  <b>{tab ? "EP" : "TON"}</b>
                )}
              </label>
            )}
            {tab === 0 ? (
              <>
                <output className="vault-rate">
                  <Currency kind="gram"/>1 TON = {fmt(rate)} AV <Currency kind="av"/>
                </output>
                {input && (
                  <strong className="vault-total">
                    {t("Você recebe")} · {fmt(n * BigInt(rate))} AV
                  </strong>
                )}
                {s?.native&&s.deposit&&s.openDeposit&&<p>TON · {t("Aguardando pagamento")}</p>}
                <button className="vault-action" onClick={()=>void deposit()}
                  disabled={!s?.native||!s.deposit||!!s.openDeposit||!online||wrongNetwork||pending||n<1n||n>BigInt(MAX_TON_DEPOSIT)}>
                  <Currency kind="gram"/>
                  {t("Depositar TON")}
                </button>
              </>
            ) : tab === 1 ? (
              <>
                <small>{t("Mínimo")} · 1 TON = {fmt(10000)} EP</small>
                <section className="cash-summary">
                  <div className="cash-limit">
                    <b>200% × {t("Depósitos")}</b>
                    <span>{t("Limite restante")}{" "}
                    <strong>{s?.limits ? formatTon(remaining) : "—"}</strong></span>
                  </div>
                  {s?.limits ? <>
                    <progress aria-label={t("Limite utilizado")} max={10000} value={cap ? Number(used*10000n/cap) : 0}/>
                    <div className="cash-usage">
                      <span>{t("Utilizado")} · {formatTon(used)}</span>
                      <span>{t("Limite total")} · {formatTon(cap)}</span>
                    </div>
                  </> : <small role="status">{t("Dados indisponíveis")}</small>}
                  <dl className="amber-quote">
                    <div><dt>{t("Bruto")}</dt><dd>{formatTon(q.gross)}</dd></div>
                    <div><dt>{t("Taxa")} · {fee / 100}%</dt><dd>−{formatTon(q.fee)}</dd></div>
                    <div><dt>{t("Você recebe")}</dt><dd>{formatTon(q.net)}</dd></div>
                  </dl>
                </section>
                <small>{t("Pagamento manual")} · {t("Antes das taxas de rede")}</small>
                {s?.limits && <p className="cash-warning" role="status">{remaining < 1000000000n || n*100000n > remaining
                  ? t("Limite disponível abaixo do saque")
                  : n > BigInt(s.ep) ? t("Saldo insuficiente") : n > 0n && n < 10000n ? t("Mínimo")+" 1 TON" : ""}</p>}
                <button className="vault-action" disabled={!destination||!s?.withdraw||!online||wrongNetwork||pending||n<10000n||n>available}
                   onClick={()=>void requestWithdrawal()}>
                 <Currency kind="ep"/>
                 {t(pending?"Processando":"Confirmar saque")}
                </button>
                {s&&<p>{t("Reservado")} · {fmt(BigInt(s.held))} EP</p>}
              </>
            ) : s ? (
              <>
                {s.manualRequests?.map(o=><details className="vault-event withdraw" key={o.id}>
                  <summary><Upload/>{t("Saque manual")} · {formatTon(BigInt(o.net_nano))}</summary>
                  <p>{o.ep} EP · {t(({pending:"Pendente",paid:"Pago",rejected:"Recusado",cancelled:"Cancelado",canceled:"Cancelado"} as Record<string,string>)[o.status] ?? o.status)}</p>
                  <p>{t("Taxa")} 10% · {formatTon(BigInt(o.fee_nano))}</p>
                  <p>{t("Aviso ao administrador")} · {t(o.notification_status==="sent"?"Enviado":"Pendente")}</p><small>ID {o.id}</small>
                </details>)}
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
                            "https://tonviewer.com/transaction/" +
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
                {!s.events.length && !s.manualRequests?.length && <p>{t("Sem movimentos")}</p>}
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
