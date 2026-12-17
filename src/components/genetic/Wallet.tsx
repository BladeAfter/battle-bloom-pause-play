import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { challengeFn, reserveFn, financeFn } from "@/lib/finance.functions";
import { quote, ton, type Statement, type Policy } from "@/lib/finance";
import type { TonConnectUI } from "@tonconnect/ui";
let connector: TonConnectUI | undefined;
const labels: Record<string, string> = {
  deposit: "Depósito",
  conversion: "Conversão",
  reserve: "Reserva",
  refund: "Estorno",
  withdraw: "Saque",
  fee: "Taxa",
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
  const liability = BigInt(a.ep) * 100000n;
  return (
    <>
      <h2>Controle financeiro · testes</h2>
      <p>Hot wallet · referência inativa</p>
      <code style={{ overflowWrap: "anywhere" }}>{a.treasuryReference ?? "Endereço ausente ou inválido"}</code>
      <p>Propriedade e rede pendentes de confirmação. Sem movimentações.</p>
      <p>Depósitos convertidos · {a.deposits} AV</p>
      <p>
        Saques líquidos · {ton(BigInt(a.withdrawn))} · {a.pending} pendentes
      </p>
      <p>Taxas · {ton(BigInt(a.fees))}</p>
      <p>Reserva · {ton(BigInt(a.reserve))}</p>
      <p>
        Circulação · {a.ep} EP · {ton(liability)}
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
  const run = useServerFn(financeFn);
  const challenge = useServerFn(challengeFn),
    reserve = useServerFn(reserveFn);
  const [pending, mark] = useState(false);
  async function requestTest() {
    if (!s || pending || !connector) return;
    mark(true);
    let stop: (() => void) | undefined, timer: number | undefined;
    function clear() {
      stop?.();
      window.clearTimeout(timer);
      mark(false);
      connector?.setConnectRequestParameters(null);
    }
    try {
      const order = { id: crypto.randomUUID(), fee: s.fee, amount: Number(input) };
      const tonProof = await challenge({ data: order });
      if (connector.connected) await connector.disconnect();
      connector.setConnectRequestParameters({ state: "ready", value: { tonProof } });
      stop = connector.onStatusChange(async (w) => {
        if (!w) return;
        clear();
        const item = w.connectItems?.tonProof;
        if (!item || !("proof" in item) || w.account.chain !== "-3" || !w.account.publicKey)
          return note("Use uma carteira de teste v4 ou v5 com TON Proof.");
        try {
          update(
            await reserve({
              data: {
                ...order,
                account: {
                  chain: "-3",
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
      timer = window.setTimeout(clear, 120000);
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
  const [address, set] = useState("");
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
    if (admin) return;
    let stop: (() => void) | undefined,
      active = true;
    async function init() {
      const manifestUrl = import.meta.env["VITE_TON_MANIFEST_URL"];
      if (!manifestUrl) return;
      const { TonConnectUI } = await import("@tonconnect/ui");
      if (!active) return;
      connector ??= new TonConnectUI({ manifestUrl });
      const sync = () => set(connector?.account?.address ?? "");
      stop = connector.onStatusChange(sync);
      sync();
    }
    void init().catch(() => note("Conexão indisponível"));
    return () => {
      active = false;
      stop?.();
    };
  }, []);
  async function connect() {
    if (!connector) return note("Aguardando manifesto TON Connect do ambiente de testes.");
    try {
      if (connector.connected) await connector.disconnect();
      else await connector.openModal();
    } catch {
      note("Falha ao conectar carteira");
    }
  }
  const n = BigInt(input || 0),
    q = quote(n, s?.fee ?? 1000);
  return (
    <div className={admin ? "money embedded" : "money"}>
      <div>
        {close && <button onClick={close}>‹ {guest ? "Jardim" : "Santuário"}</button>}
        <small>TON TESTNET · SEM VALOR REAL</small>
        {msg && <p role="status">{msg}</p>}
        {admin ? (
          s?.admin && <Controls s={s} save={(p) => load("configure", p)} />
        ) : (
          <>
            <h1>Carteira do jardim</h1>
            {guest && <p>Abra pelo bot para consultar saldos e histórico.</p>}
            <div className="balances">
              <div>
                <i />
                Âmbar Vital<b>{s ? BigInt(s.av).toLocaleString("pt-BR") : "—"} AV</b>Consumo no jogo
              </div>
              <div>
                <i />
                Essência Primordial<b>{s ? BigInt(s.ep).toLocaleString("pt-BR") : "—"} EP</b>
                {s ? ton(BigInt(s.ep) * 100000n) : "—"} bruto
              </div>
            </div>
            {s && <p>Reservado · {s.held} EP</p>}
            <button onClick={connect}>
              {address
                ? address.slice(0, 8) + "…" + address.slice(-6) + " · Desconectar"
                : "Conectar carteira"}
            </button>
            <div>
              {["Depositar", "Sacar", "Histórico"].map((v, i) => (
                <button
                  aria-pressed={tab === i}
                  key={v}
                  onClick={() => {
                    show(i);
                    enter("");
                    if (i === 2 && !guest) void load();
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
            {tab < 2 && (
              <input
                inputMode="numeric"
                aria-label={tab ? "EP" : "GRAM"}
                placeholder={tab ? "Quantidade de EP" : "Quantidade de GRAM"}
                value={input}
                onChange={(e) => enter(e.target.value.replace(/\D/g, "").slice(0, 15))}
              />
            )}
            {tab === 0 ? (
              <>
                <h2>{(n * BigInt(s?.rate ?? 10000)).toLocaleString("pt-BR")} AV</h2>
                <p>Simulação · 1 GRAM = {(s?.rate ?? 10000).toLocaleString("pt-BR")} AV</p>
                <p>
                  Depósitos desativados. Ativo e taxas de rede aguardam validação. Compras digitais
                  no Telegram exigem Stars.
                </p>
              </>
            ) : tab === 1 ? (
              <>
                <p>Bruto · {ton(q.gross)}</p>
                <p>
                  Taxa {(s?.fee ?? 1000) / 100}% · {ton(q.fee)}
                </p>
                <h2>Líquido · {ton(q.net)}</h2>
                <p>Mínimo {s?.min ?? 10000} EP · antes de taxas de rede</p>
                <p>
                  {s && n > BigInt(s.ep) ? "Saldo insuficiente. " : ""}Simulação sem envio de
                  fundos.
                </p>
                {s?.withdraw && (
                  <button
                    disabled={
                      pending ||
                      !address ||
                      n < BigInt(s.min) ||
                      n > BigInt(s.max) ||
                      n > BigInt(s.ep)
                    }
                    onClick={requestTest}
                  >
                    Confirmar reserva de teste · TON Proof
                  </button>
                )}
              </>
            ) : (
              s && (
                <>
                  {s.events.map((e) => (
                    <div className="receipt" key={e.id}>
                      <b>
                        {labels[e.kind]} · {new Date(e.at).toLocaleString("pt-BR")}
                      </b>
                      <p>
                        {e.av} AV · {e.ep} EP · {ton(BigInt(e.nano))}
                      </p>
                      {e.id}
                      <br />
                      Ordem {e.ref}
                      {e.hash && (
                        <a
                          href={"https://testnet.tonviewer.com/transaction/" + e.hash}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {" "}
                          Ver transação
                        </a>
                      )}
                    </div>
                  ))}
                  {!s.events.length && "Sem movimentos"}
                  {offset > 0 && (
                    <button onClick={() => load("state", undefined, offset - 50)}>Anterior</button>
                  )}
                  {s.events.length === 50 && (
                    <button onClick={() => load("state", undefined, offset + 50)}>Próxima</button>
                  )}
                </>
              )
            )}
            {s?.eligible && (
              <button onClick={() => load("mission")}>
                Primeiras raízes · resgatar 100 EP de teste
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
