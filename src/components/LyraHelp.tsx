import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useServerFn } from "@tanstack/react-start";
import { guideFn, readGuideFn } from "@/lib/guide.functions";
import { locale } from "../../.lovable/imports/mutant-garden/language";
import "./lyra.css";

const tips = {
  resources: [
    "Toque em um recurso no alto da coleção para ver sua função.",
    "Tap a resource above the collection to learn how to use it.",
  ],
  evolution: [
    "Escolha uma planta e compare os atributos e materiais exigidos antes de confirmar. A melhoria na coleção usa recursos reais.",
    "Choose a plant and compare stats and required materials before confirming. Collection upgrades spend real resources.",
  ],
  map: [
    "Arraste e aproxime o mapa. Toque em uma construção para conhecer a região. Cada destino tem uma orientação minha.",
    "Drag and zoom. Tap a landmark to visit it. I’ll guide you at each destination.",
  ],
  lands: [
    "Toque numa duração. Cada rota mostra a fase exigida, o poder recomendado, a afinidade e o XP possível.",
    "Tap a duration. Each route shows its required stage, recommended power, affinity and possible XP.",
  ],
  tower: [
    "Monte sua equipe e enfrente um andar por vez. Treine em andares anteriores e acompanhe seu recorde no ranking semanal.",
    "Build a team and climb floor by floor. Practice on earlier floors and track your weekly record.",
  ],
  raid: [
    "A vida do chefe é compartilhada. Confira as tentativas, ataque a fraqueza e evite a resistência. Seu dano conta no ranking. A prévia não usa tentativas.",
    "Boss health is shared. Check attempts, target weaknesses and avoid resistances. Your damage counts towards ranking. Preview costs no attempts.",
  ],
  garden: [
    "Escolha uma planta e toque em um terreno. Volte para colher XP e ampliar o jardim.",
    "Choose a plant and tap a plot. Return to harvest XP and expand your garden.",
  ],
  arena: [
    "Salve uma equipe de defesa antes de procurar adversários. Confira sua divisão e escolha uma tática para a ofensiva.",
    "Save your defense before matchmaking. Check your division and choose an attacking tactic.",
  ],
  clan: [
    "Entre em uma colônia ou funde a sua. Contribua na missão semanal para avançar a pesquisa coletiva.",
    "Join or found a colony. Contribute to the weekly mission to advance shared research.",
  ],
  archive: [
    "Confira as espécies registradas e descubra quais mutações ainda faltam na coleção.",
    "Review recorded species and find mutations missing from your collection.",
  ],
  patrol: [
    "Confira os requisitos da patrulha antes de iniciar o progresso offline.",
    "Check patrol requirements before starting offline progress.",
  ],
  checkin: [
    "Confira o dia atual e toque na recompensa disponível para coletar.",
    "Check today’s reward and tap to claim it.",
  ],
  wallet: [
    "Conectar a carteira TON é opcional. Depósitos geram saldo interno. Em Saque, confira EP disponível, conversão, mínimo, taxa e limite antes de confirmar. Consulte o histórico. Não há retorno garantido.",
    "TON connection is optional. Deposits fund your internal balance. Check available EP, conversion, minimum, fees and limits under Cash out. Review History. Returns are not guaranteed.",
  ],
};
const details: Record<string, [string, string]> = {
  coins: ["Biomoedas de batalhas financiam melhorias.", "Battle coins fund upgrades."],
  energy: [
    "Bioenergia é material de evolução. Energia de combate serve só para plantar.",
    "Bioenergy is for evolution. Battle energy only pays for planting.",
  ],
  seed: [
    "Aqui você confere quantas sementes genéticas possui.",
    "Check your genetic seed count here.",
  ],
  dna: [
    "DNA da estufa alimenta metamorfoses e experimentos.",
    "Greenhouse DNA powers metamorphoses and experiments.",
  ],
  core: [
    "Núcleos Alfa de chefes fortalecem evoluções avançadas.",
    "Alpha cores from bosses enable advanced evolution.",
  ],
  "0": [
    "Depósitos são opcionais. Confira a rede e o saldo interno antes de enviar TON.",
    "Deposits are optional. Check the network and internal balance before sending TON.",
  ],
  "1": [
    "Confira o mínimo, o limite restante, a taxa e o valor líquido exibidos pelo servidor. Nenhum saque é necessário.",
    "Review the minimum, remaining limit, fees and net amount shown by the server. No withdrawal is required.",
  ],
  "2": [
    "O histórico mostra as operações da sua conta. Você pode fechar o guia sem movimentar saldo.",
    "History lists account activity. Close this guide without moving funds.",
  ],
};
const spanish: Record<keyof typeof tips, string> = {
  resources: "Toca un recurso sobre la colección para saber cómo usarlo.",
  evolution:
    "Elige una planta y compara sus atributos y materiales antes de confirmar. La evolución consume recursos reales.",
  map: "Arrastra el mapa y acerca la vista. Toca un edificio para visitar la región. Te guiaré en cada destino.",
  lands:
    "Toca una duración. Cada ruta muestra el nivel necesario, el poder recomendado, la afinidad y la experiencia posible.",
  tower:
    "Prepara tu equipo y sube piso a piso. Entrena en pisos anteriores y consulta tu récord semanal.",
  raid: "La vida del jefe es compartida. Revisa los intentos y aprovecha su debilidad. Tu daño cuenta para la clasificación. La vista previa es gratis.",
  garden:
    "Elige una planta y toca una parcela. Regresa para recoger experiencia y ampliar el jardín.",
  arena:
    "Guarda una defensa antes de buscar rivales. Consulta tu división y elige una táctica de ataque.",
  clan: "Únete a una colonia o funda la tuya. Participa en la misión semanal para avanzar en la investigación.",
  archive: "Consulta las especies registradas y descubre qué mutaciones te faltan.",
  patrol: "Revisa los requisitos de la patrulla antes de activar el progreso sin conexión.",
  checkin: "Revisa el día actual y toca la recompensa disponible para recogerla.",
  wallet:
    "La cartera TON es opcional. Los depósitos añaden saldo interno. Antes de retirar, revisa los EP disponibles, la conversión, el mínimo, la comisión, el límite y el historial. No hay ganancias garantizadas.",
};
const detailsEs: Record<string, string> = {
  coins: "Las biomonedas de las batallas sirven para mejorar.",
  energy: "La bioenergía se usa para evolucionar. La energía de combate solo sirve para plantar.",
  seed: "Aquí puedes ver cuántas semillas genéticas tienes.",
  dna: "El ADN del invernadero sirve para metamorfosis y experimentos.",
  core: "Los núcleos alfa de los jefes permiten evoluciones avanzadas.",
  "0": "Los depósitos son opcionales. Comprueba la red y el saldo interno antes de enviar TON.",
  "1": "Revisa el mínimo, el límite restante, la comisión y el importe neto. No necesitas retirar fondos.",
  "2": "El historial muestra tus operaciones. Puedes cerrar la guía sin mover fondos.",
};
export function LyraHelp({
  topic,
  force = false,
  preview,
}: {
  topic: keyof typeof tips;
  force?: boolean;
  preview?: () => void;
}) {
  const read = useServerFn(readGuideFn),
    save = useServerFn(guideFn);
  const [shown, show] = useState(force),
    [route, pick] = useState(false);
  const [detail, inspect] = useState("");
  useEffect(() => {
    if (!shown || !(topic === "wallet" || topic === "resources")) return;
    const target = document.querySelector(topic === "wallet" ? ".vault-tabs" : ".harvest");
    if (!target) return;
    target.classList.add("lyTarget");
    target.scrollIntoView?.({ block: "center" });
    function explain(e: Event) {
      if (!(e.target instanceof Element)) return;
      const hit = e.target.closest<HTMLElement>("button,[data-resource]");
      if (hit)
        inspect(hit.dataset["resource"] ?? String(Array.from(target!.children).indexOf(hit)));
    }
    target.addEventListener("click", explain);
    return () => {
      target.classList.remove("lyTarget");
      target.removeEventListener("click", explain);
    };
  }, [shown, topic]);
  const pt = locale().startsWith("pt"),
    es = locale() === "es";
  const title = pt ? "Guia do Guardião" : es ? "Guía del Guardián" : "Guardian Guide";
  useEffect(() => {
    let current = true;
    if (!force && topic !== "wallet")
      void read()
        .then((s) => {
          if (current && !s.skipped && !s.paused && !s.seen.includes(topic)) show(true);
        })
        .catch(() => {});
    return () => {
      current = false;
    };
  }, [topic, force, read]);
  useEffect(() => {
    if (!shown || topic !== "lands") return;
    const target = document.querySelector(route ? ".mbRoster" : ".mbRoute");
    if (!target) return;
    target.classList.add("lyTarget");
    target.scrollIntoView?.({ block: "center" });
    function select(e: Event) {
      if (e.target instanceof Element && e.target.closest("button")) pick(true);
    }
    target.addEventListener("click", select);
    return () => {
      target.classList.remove("lyTarget");
      target.removeEventListener("click", select);
    };
  }, [shown, topic, route]);
  function close() {
    inspect("");
    show(false);
    pick(false);
    void save({ data: { op: "context", topic } }).catch(() => {});
  }
  if (typeof document === "undefined") return null;
  return createPortal(
    shown ? (
      <aside className="lyAdvisor" role="status">
        <i />
        <div>
          <strong>LYRA</strong> · {title}
          <p>
            {route
              ? es
                ? "Selecciona plantas libres. Solo las expediciones reales ocupan al equipo. El servidor guarda el viaje sin conexión. Recoge al equipo a su regreso."
                : pt
                  ? "Selecione plantas livres. Apenas a partida real ocupa a equipe. O servidor guarda a viagem offline. Ao terminar, toque em Receber equipe."
                  : "Select free plants. Only real trips occupy the team. The server tracks time offline. Collect the team when the trip ends."
              : es
                ? (detailsEs[detail] ?? spanish[topic])
                : (details[detail] ?? tips[topic])[pt ? 0 : 1]}
          </p>
          {preview && (
            <button
              onClick={() => {
                close();
                preview();
              }}
            >
              {pt ? "Prévia da arena" : es ? "Vista previa" : "Arena preview"}
            </button>
          )}
          <button onClick={close}>{pt ? "Entendi" : es ? "Entendido" : "Got it"}</button>
        </div>
      </aside>
    ) : (
      <button className="lyAsk" aria-label={title} onClick={() => show(true)}>
        ?
      </button>
    ),
    document.body,
  );
}
