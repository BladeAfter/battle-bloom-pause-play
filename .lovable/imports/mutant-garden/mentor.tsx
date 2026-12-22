import {lite} from "../../../src/lib/graphics";
import React, { useState, useEffect } from "react";

import { seeds, type Game } from "./game";
import { plantStats, emptyGenetics, rarities, elements } from "./genetics";
import { analyze, initial, options } from "./mutant";
import { Organism } from "./organism";
import { Avatar, type Player } from "./player";
import { locale, t } from "./language";
import {lyraEs} from "../../../src/lib/lyra-es";
export const say = (pt: string, english: string) => locale()==="es" ? lyraEs[pt] ?? english : locale().startsWith("pt") ? pt : english;
export const line = () => [
  say(
    "Durante milhares de anos, a natureza evoluiu em silêncio. Até que uma misteriosa energia genética despertou, transformando plantas comuns em criaturas extraordinárias.",
    "For thousands of years, nature evolved in silence. Then a mysterious genetic energy awakened, transforming ordinary plants into extraordinary creatures.",
  ),
  say(
    "Novas espécies surgiram. Florestas inteiras sofreram mutações. Organismos ancestrais despertaram.",
    "New species emerged. Entire forests mutated. Ancient organisms awakened.",
  ),
  say(
    "Agora, uma nova geração de Guardiões precisa descobrir, evoluir e dominar o poder da vida.",
    "Now a new generation of Guardians must discover, evolve and master the power of life.",
  ),
  say(
    "Sua jornada começa aqui. Bem-vindo ao Muta Bloom.",
    "Your journey begins here. Welcome to Muta Bloom.",
  ),
  say(
    "Sou Lyra, a Guardiã Genética. Toque nas sementes para conhecer suas companheiras.",
    "I'm Lyra, the Genetic Guardian. Touch the seeds to meet your companions.",
  ),
];
const scenes = ["haven", "raid-duel", "wallet-lab", "garden-explore", "pond-0"];
export function lyra(mood = 0) {
  return <i aria-hidden className="lyra" style={{ backgroundPosition: mood * 50 + "% 50%" }} />;
}
function Sprout({ i }: { i: number }) {
  return (
    <i
      className="ly-seed"
      style={{ backgroundPosition: (i % 6) * 20 + "% " + (Math.floor(i / 6) * 100) / 3 + "%" }}
    />
  );
}
function Dust() {
  const ref = React.useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!,
      c = el.getContext("2d");
    if (!c) return;
    let frame = 0;
    const quiet = lite() || matchMedia("(prefers-reduced-motion:reduce)").matches;
    function draw(ms: number) {
      c!.clearRect(0, 0, 400, 700);
      for (let n = 1; n <= 34; n++) {
        c!.fillStyle = n % 2 ? "#fff69f" : "#95ffcf";
        c!.globalAlpha = 0.5 + 0.38 * Math.sin(ms / 900 + n);
        c!.beginPath();
        c!.arc(
          200 + 180 * Math.sin(16 * n + ms / 8000),
          700 - ((n * 151 + ms * 0.025) % 700),
          1 + (n % 3) * 0.5,
          0,
          Math.PI * 2,
        );
        c!.fill();
      }
      if (!quiet) frame = requestAnimationFrame(draw);
    }
    draw(0);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas className="ly-dust" ref={ref} width="400" height="700" />;
}
function Intro({ start }: { start: () => void }) {
  const [scene, set] = useState(0);
  const [music, mute] = useState(false);
  useEffect(() => {
    if (scene === 4) return;
    const timer = setTimeout(() => set(scene + 1), [8500, 5600, 6000, 4200][scene]);
    return () => clearTimeout(timer);
  }, [scene]);
  useEffect(() => {
    if (!music || !window.AudioContext) return;
    const ctx = new AudioContext();
    for (let i = 0; i < 44; i++) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        at = ctx.currentTime + i * 0.78;
      osc.frequency.value = [196, 294, 392, 494, 440, 330, 294, 247][i % 8]!;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.035, at + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 2.4);
    }
    return () => {
      void ctx.close();
    };
  }, [music]);
  return (
    <>
      <div
        className="ly-land"
        key={scene}
        style={{ backgroundImage: "url(./bloom/" + (lite()?"lite/haven":scenes[scene]) + ".webp)" }}
      />
      <Dust />
      <div className="ly-story">
        <button aria-pressed={music} onClick={() => mute(!music)}>
          ♫ {music ? "ON" : "OFF"}
        </button>
        {scene === 0 && (
          <div>
            <Sprout i={0} />
            <Sprout i={5} />
          </div>
        )}
        {scene === 4 && lyra()}
        <p key={scene}>{line()[scene]}</p>
        <button className="ly-gold" onClick={start}>
          {scene === 4
            ? say("Conhecer as plantas", "Meet the plants")
            : say("Pular introdução", "Skip intro")}
        </button>
      </div>
    </>
  );
}
function Focus({ target }: { target: string }) {
  const [rect, set] = useState<DOMRect | null>(null);
  useEffect(() => {
    let f = 0;
    let last = "";
    function align() {
      const r = document.querySelector(target)?.getBoundingClientRect();
      const key = r ? [r.x, r.y, r.width, r.height].join() : "missing";
      if (last !== key) {
        last = key;
        set(r && r.width ? r : null);
      }
      f = requestAnimationFrame(align);
    }
    align();
    return () => cancelAnimationFrame(f);
  }, [target]);
  return rect ? (
    <div
      className="ly-focus"
      style={{
        top: rect.top - 3,
        left: rect.left - 3,
        width: rect.width + 6,
        height: rect.height + 6,
      }}
    />
  ) : null;
}
export function Coach({
  step,
  selected,
  game,
  cell,
}: {
  step: number;
  selected: number;
  game: Game;
  cell: (x: number, y: number) => number[];
}) {
  const need = [5, 0, 0, -1][step - 3]!,
    x = step === 3 ? 0 : step === 4 ? 2 : 6;
  const [left, top, size] = cell(x, 2);
  const aim = selected === need && step !== 5;
  const lines = [
    say(
      "Escolha Lótus. Plante no círculo atrás da linha de defesa. Ela gera energia a cada 12 segundos.",
      "Select Lotus. Plant in the ring behind your defense. She generates energy every 12 seconds.",
    ),
    say(
      "Escolha Brasa e plante na mesma fileira. Ela ataca sozinha e queima os infectados. A barra verde mostra a vida.",
      "Choose Ember and plant in the same lane. She attacks automatically and burns zombies. Green bars show health.",
    ),
    say(
      "Toque na velocidade para acelerar. O fogo causa dano contínuo. Contra alvos resistentes, combine outros elementos.",
      "Tap speed to accelerate. Fire deals damage over time. Mix elements against resistant targets.",
    ),
    say(
      "Escolha Pulso e toque na fileira central para causar dano e prender o invasor.",
      "Choose Pulse, then tap the middle lane to damage and root the invader.",
    ),
  ];
  return (
    <>
      {aim ? (
        <div className="ly-ring" style={{ left, top, width: size, height: size }} />
      ) : (
        <Focus target={step === 5 ? ".tempo" : '[data-lesson="' + need + '"]'} />
      )}
      <div className="ly-coach" role="status">
        {lyra(step === 6 ? 1 : 0)}
        <div>
          <b>LYRA · {step - 2}/4</b>
          <br />
          {game.pulse > 0
            ? say("Impacto direto!", "Direct hit!")
            : step === 6 && game.step < 248
              ? say(
                  "Observe a Brasa atacar e a Lótus gerar energia. Prepare o Pulso!",
                  "Watch Ember attack and Lotus generate energy. Get Pulse ready!",
                )
              : lines[step - 3]}
        </div>
      </div>
    </>
  );
}
type Props = {
  visit: () => void;
  step: number;
  profile: Player;
  done: (v?: number) => void;
  odds: () => Promise<number[] | undefined>;
  nickname: string;
  balances?: {
    dnaSamples: number;
    biomoedas: number;
    bioenergia?: number;
    alphaCores?: number;
    bioimplants?: number;
  };
  amber: string | null;
  replay: boolean;
};
export function Lesson({
  visit,
  step,
  profile,
  done,
  odds,
  nickname,
  balances,
  amber,
  replay,
}: Props) {
  const [pick, set] = useState(-1);
  const [weights, load] = useState<number[]>();
  const [draws, reveal] = useState<{ species: number; rank: number }[]>([]);
  const [error, fail] = useState(false);
  const [tab, choose] = useState(0);
  const [body, shape] = useState(initial.parts[0]!);
  const art =
    step === 8 ? "wallet-lab" : step === 9 ? "shrine" : step === 7 ? "garden-green" : "haven";
  if (step === 0) return <Intro start={() => done()} />;
  const i = pick === 5 ? 5 : 0,
    s = seeds[i]!;
  const genes = {
    ...initial,
    parts: initial.parts.map((n, j) => (j === 7 ? Math.max(0, pick) : j === 0 ? body : n)),
  };
  const stats = analyze(genes);
  const growth = plantStats({ ...emptyGenetics(), growth: [1] }, 0, seeds[0]![4], seeds[0]![6]);
  async function draw(n: number) {
    fail(false);
    try {
      const w = weights ?? (await odds());
      if (!w || w.reduce((a, b) => a + b, 0) !== 10000) throw Error();
      load(w);
      reveal(
        Array.from({ length: n }, () => {
          let roll = Math.floor(Math.random() * 10000);
          return {
            species: Math.floor(Math.random() * 22),
            rank: w.findIndex((v) => (roll -= v) < 0),
          };
        }),
      );
    } catch {
      fail(true);
    }
  }
  const lessons = [
    say(
      "Ember domina o fogo. Lotus transforma luz em energia. Abra os detalhes de uma delas.",
      "Ember wields fire. Lotus turns light into energy. Inspect either companion.",
    ),
    say(
      "A energia se renova em batalha. Selecione as reservas e descubra o que cada uma faz.",
      "Energy recharges in battle. Explore your resources to see how each works.",
    ),
    "",
    "",
    "",
    "",
    say(
      "A vitória dá XP ao Guardião. Experimente fortalecer Brasa com uma amostra de treino. Na coleção, a metamorfose usa DNA, bioenergia e, em níveis avançados, núcleos.",
      "Victory gives Guardian XP. Try strengthening Ember with a practice sample. Metamorphosis uses DNA, bioenergy and, at higher levels, cores.",
    ),
    say(
      "O verdadeiro poder da natureza está no DNA. Escolha um elemento e combine os genes. A estufa produz DNA. No laboratório, as partes alteram custo, habilidades e chances.",
      "Nature’s power lies in DNA. Choose an element and splice the genes. The greenhouse produces DNA. Parts affect costs, abilities and odds.",
    ),
    say(
      "Experimente uma ou cinco invocações. Na loja elas usam Âmbar Vital e ficam no histórico. Aqui nada será cobrado ou adicionado à coleção.",
      "Try one or five summons. The shop spends Vital Amber and records your draws. Here nothing is charged or added to your collection.",
    ),
    say(
      "Abra o mapa e visite uma região. Em Terras Contaminadas você pode praticar uma expedição. Nas Incursões, veja a entrada do chefe sem gastar tentativas. Feche o mapa para voltar.",
      "Open the map and visit a region. Practice a trip in Contaminated Lands or preview the raid boss without spending attempts. Close the map to return.",
    ),
    say(
      "Você concluiu seu treinamento! Agora está preparado para descobrir os segredos da evolução. Explore, fortaleça suas criaturas e escreva sua própria história. O futuro da natureza está em suas mãos, Guardião!",
      "Training complete! Discover the secrets of evolution. Explore, strengthen your creatures and write your story. The future of nature is in your hands, Guardian!",
    ),
  ];
  const resources = [
    [
      "⚡",
      say(
        "Energia de combate paga o plantio. Lótus custa 50 e Brasa 60.",
        "Battle energy pays for planting. Lotus costs 50 and Ember 60.",
      ),
    ],
    [
      "DNA · " + (balances?.dnaSamples ?? "—"),
      say(
        "Cultive na estufa. Use amostras para evoluir e criar plantas.",
        "Grow samples in the greenhouse to evolve and create plants.",
      ),
    ],
    [
      "AV · " + (amber ?? "—"),
      say(
        "Âmbar Vital serve para invocar. Recargas são opcionais.",
        "Vital Amber funds summons. Top-ups are optional.",
      ),
    ],
    [
      "EP",
      say(
        "Essência Primordial é o saldo de saque. Consulte as taxas e limites na carteira.",
        "Primordial Essence is the withdrawal balance. Check wallet fees and limits.",
      ),
    ],
    [
      "✦ " + (balances?.biomoedas ?? "—"),
      say(
        "Vitórias rendem biomoedas e bioenergia. Chefes Alfa podem render núcleos para evolução.",
        "Wins earn coins and bioenergy. Alpha bosses can yield evolution cores.",
      ),
    ],
    [
      say("Bioenergia", "Bioenergy") + " · " + (balances?.bioenergia ?? "—"),
      say(
        "Use bioenergia na metamorfose. Ela é diferente da energia de plantio.",
        "Use bioenergy for metamorphosis. Planting uses separate battle energy.",
      ),
    ],
    [
      say("Núcleos", "Cores") + " · " + (balances?.alphaCores ?? "—"),
      say(
        "Chefes Alfa podem fornecer núcleos para evoluções avançadas.",
        "Alpha bosses can yield cores for advanced evolution.",
      ),
    ],
    [
      say("Bioimplantes", "Bioimplants") + " · " + (balances?.bioimplants ?? "—"),
      say(
        "Instale na coleção para fortalecer uma planta.",
        "Equip in the collection to strengthen a plant.",
      ),
    ],
  ];
  return (
    <>
      <div className="ly-land" style={{ backgroundImage: "url(./bloom/" + (lite()?"lite/haven":art) + ".webp)" }} />
      <Dust />
      <div className="ly-content">
        <div className="ly-talk">
          {lyra(step === 11 ? 2 : step === 8 ? 1 : 0)}
          <div>
            <b>LYRA · {say("Guardiã Genética", "Genetic Guardian")}</b>
            <p>{lessons[step - 1]}</p>
          </div>
        </div>
        {step === 1 && (
          <>
            <div className="ly-group">
              {[0, 5].map((j) => (
                <button key={j} aria-pressed={pick === j} onClick={() => set(j)}>
                  <Sprout i={j} />
                  {t(seeds[j]![1])}
                </button>
              ))}
            </div>
            {pick >= 0 && (
              <>
                <p>
                  {t(elements[i]!)} · {s[4]} HP · {s[2]} ⚡<br />
                  {t(s[8])}
                </p>
                <button className="ly-gold" onClick={() => done(i)}>
                  {say("Examinar energia", "Inspect energy")}
                </button>
              </>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <div className="ly-group">
              {resources.map(([name], j) => (
                <button key={j} aria-pressed={tab === j} onClick={() => choose(j)}>
                  {name}
                </button>
              ))}
            </div>
            <p>{resources[tab]![1]}</p>
            <button className="ly-gold" onClick={() => done()}>
              {say("Treinar na arena", "Train in the arena")}
            </button>
          </>
        )}
        {step === 7 && (
          <>
            <Sprout i={0} />
            <p>
              Ember · Lv. 1 → 2<br />
              HP {seeds[0]![4]} → {growth.hp} · {t("Dano")} {seeds[0]![7]} →{" "}
              {(growth.damage * seeds[0]![7]).toFixed(1)}
            </p>
            <button className="ly-gold" onClick={() => (pick < 0 ? set(1) : done(1))}>
              {pick < 0
                ? say("Usar amostra de treino", "Use practice sample")
                : say("Abrir laboratório", "Open laboratory")}
            </button>
            {pick === 1 && <p>✦ Ember · Lv. 2 · {growth.hp} HP</p>}
          </>
        )}
        {step === 8 && (
          <>
            <Organism genes={genes} />
            <label>
              {say("Corpo", "Body")}{" "}
              <select value={body} onChange={(e) => shape(Number(e.target.value))}>
                {options[0]!.map((part, k) => (
                  <option value={k} key={k}>
                    {t(part)}
                  </option>
                ))}
              </select>
            </label>
            <div className="ly-group">
              {options[7]!.map((name, j) => (
                <button key={j} aria-pressed={pick === j} onClick={() => set(j)}>
                  {t(name)}
                </button>
              ))}
            </div>
            {pick >= 0 && (
              <>
                <p>
                  {stats.cost} DNA · {stats.hp} HP
                </p>
                <small>
                  {stats.weights
                    .map((v, j) => t(rarities[j]!.name) + " " + v / 1000 + "%")
                    .join(" · ")}
                </small>
              </>
            )}
            <button disabled={pick < 0} className="ly-gold" onClick={() => done(pick)}>
              {say("Combinar genes", "Splice genes")}
            </button>
          </>
        )}
        {step === 9 && (
          <>
            <div className="ly-group">
              {[1, 5].map((n) => (
                <button key={n} onClick={() => void draw(n)}>
                  ✦ ×{n}
                </button>
              ))}
            </div>
            {error && <p>{t("Dados indisponíveis")}</p>}
            {draws.length > 0 && (
              <>
                <div className="ly-group">
                  {draws.map(({ species, rank }, j) => (
                    <span key={j} style={{ color: rarities[rank]!.color }}>
                      <Sprout i={species} />
                      {t(rarities[rank]!.name)}
                    </span>
                  ))}
                </div>
                <small>
                  {weights?.map((w, j) => t(rarities[j]!.name) + " " + w / 100 + "%").join(" · ")}
                </small>
              </>
            )}
            {(error || draws.length > 0) && (
              <button className="ly-gold" onClick={() => done(draws.length || 1)}>
                {error
                  ? say("Pular demonstração", "Skip demo")
                  : say("Encerrar treino", "Finish training")}
              </button>
            )}
          </>
        )}
        {step === 10 && (
          <button className="ly-gold" onClick={visit}>
            {say("Abrir mapa", "Open map")}
          </button>
        )}
        {step === 11 && (
          <>
            <Avatar a={profile.active} />
            <h2>{profile.name || nickname || t("Meu perfil")}</h2>
            <progress max={11} value={11} />
            <p>✦ {say("Guardião Iniciante", "Novice Guardian")} · 11/11</p>
            <button className="ly-gold" onClick={() => done()}>
              {replay ? t("Início") : say("Iniciar minha jornada", "Start my journey")}
            </button>
          </>
        )}
      </div>
    </>
  );
}
