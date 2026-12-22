import {analyze,describe} from "./mutant.ts";
import {burst,damagePlant,fields,impact,pulse,roll,type Field} from "./ascension.ts";
import { applyStatus, advanceStatus, HZ, type StatusEffects } from "./status-effects.ts";
import { firstWave, getStageConfig, type StageRules } from "./stages.ts";
import { emptyGenetics, plantStats, type GeneticSnapshot } from "./genetics.ts";
import { baseStats, BASE_DEFENSE_INTERVAL, enemyBaseDamage, enemyBaseInterval } from "./base.ts";

export const seeds: [
  string,
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  string,
][] = [
  ["Inferno Bloom", "Brasa", 60, 4, 105, 9, 1.25, 20, "20 de dano + 5/s por 4 s. Renova sem acumular."],
  ["Frost Orchid", "Geada", 80, 5, 90, 9, 1.6, 15, "15 de dano. −40% de velocidade por 5 s. Cada 5º disparo congela por 2 s."],
  ["Thunder Cactus", "Raio", 110, 7, 130, 7, 2, 35, "35 de dano em cadeia, até 3 alvos. −30% por salto. 20% de paralisar por 1 s."],
  ["Iron Root", "Raiz", 40, 6, 500, 0, 0, 0, "500 de vida. Bloqueia inimigos e recupera 10 de vida a cada 5 s."],
  ["Toxic Mushroom", "Esporo", 75, 6, 120, 3, 2, 14, "Envenena uma área"],
  [
    "Solar Lotus",
    "Lótus",
    50,
    6,
    85,
    0,
    12,
    0,
    "Gera 25 de energia a cada 12 s",
  ],
  ["Devourer", "Presa", 85, 8, 180, 1, 10, 350, "Devora de perto"],
  ["Nuclear Rose", "Nova", 135, 9, 75, 9, 4, 60, "60 de dano no alvo e 30 nos inimigos próximos."],
  ["Shadow Vine", "Sombra", 70, 5, 95, 6, 2.4, 13, "Prende por 1,3 s"],
  ["Dragon Bloom", "Dragão", 115, 8, 140, 3, 0.8, 21, "Queima em linha"],
  [
    "Crystal Fern",
    "Cristal",
    65,
    6,
    310,
    0,
    0,
    0,
    "Reflete metade do dano de contato",
  ],
  ["Lava Pumpkin", "Lava", 90, 6, 230, 2, 0.5, 12, "Queima a trilha próxima"],
  ["Storm Bamboo", "Bambu", 95, 5, 90, 9, 0.4, 10, "Rajadas rápidas"],
  ["Ghost Lily", "Alma", 100, 7, 95, 9, 1.9, 26, "Atravessa a fileira"],
  ["Medic Moss", "Musgo", 75, 5, 110, 0, 2, 0, "Cura vizinhas em 22"],
  ["Acid Ivy", "Ácido", 65, 4, 110, 8, 1.4, 21, "Dissolve a blindagem"],
  ["Titan Oak", "Titã", 100, 10, 990, 1, 2, 17, "Muralha com contra-ataque"],
  ["Moon Flower", "Lua", 65, 6, 100, 0, 9, 0, "Gera 15 de dia ou 40 à noite"],
  ["Venom Thorn", "Veneno", 70, 4, 110, 9, 1.4, 15, "Veneno por 4 s"],
  ["Gravity Seed", "Órbita", 110, 8, 95, 7, 3, 25, "Empurra grupos"],
  ["Steam Orchid", "Vapor", 100, 6, 110, 8, 2, 32, "Névoa gelada em área"],
  ["Plasma Thorn", "Plasma", 125, 7, 110, 8, 2, 27, "Corrente venenosa"],
  ["Verdant Lotus", "Silva", 115, 7, 125, 8, 1.7, 28, "Fogo-fátuo prende o alvo por 1 s."],
  ["Moon Orchid", "Véspera", 125, 8, 105, 9, 2.2, 42, "Pétalas lunares reduzem a velocidade em 35% por 3 s."],
];
export const base = [0, 5, 3, 1, 2, 7];
export type EnemySpec = {
  name: string;
  hp: number;
  speed: number;
  damage: number;
  armor: boolean;
  shield: number;
  weakness?: string;
};
export const enemies: EnemySpec[] = [
  { name: "Errante", hp: 110, speed: 0.21, damage: 1.4, armor: false, shield: 0 },
  { name: "Corredor", hp: 84, speed: 0.42, damage: 1.4, armor: false, shield: 0 },
  { name: "Capacete", hp: 220, speed: 0.16, damage: 1.4, armor: true, shield: 0 },
  { name: "Saltador", hp: 155, speed: 0.27, damage: 1.4, armor: false, shield: 0 },
  { name: "Curandeiro", hp: 180, speed: 0.18, damage: 1.4, armor: false, shield: 0 },
  { name: "Paciente Zero", hp: 950, speed: 0.145, damage: 3, armor: false, shield: 0 },
  { name: "Blindado", hp: 340, speed: 0.12, damage: 2, armor: true, shield: 0 },
  { name: "Policial de Choque", hp: 230, speed: 0.14, damage: 2, armor: true, shield: 240, weakness: "Nova e Órbita atingem o lado; Ácido penetra o escudo" },
  { name: "Patrulheiro", hp: 135, speed: 0.32, damage: 1.8, armor: false, shield: 0 },
  { name: "Zumbi Colossal", hp: 1800, speed: 0.09, damage: 4, armor: true, shield: 0, weakness: "Ácido rompe a blindagem" },
  { name: "Devorador Tóxico", hp: 1550, speed: 0.12, damage: 3.4, armor: false, shield: 0, weakness: "Fogo interrompe a toxina" },
  { name: "Carniçal Glacial", hp: 1700, speed: 0.105, damage: 3.6, armor: false, shield: 180, weakness: "Nova atravessa o gelo" },
  { name: "Titã Radioativo", hp: 2200, speed: 0.08, damage: 4.4, armor: true, shield: 120, weakness: "Ácido expõe o núcleo" },
  { name: "Abominação Vulcânica", hp: 1950, speed: 0.13, damage: 4.2, armor: false, shield: 0, weakness: "Geada contém a erupção" },
  { name: "Parasita Gigante", hp: 1450, speed: 0.15, damage: 3, armor: false, shield: 0, weakness: "Veneno impede regeneração" },
  { name: "Colosso Mecânico", hp: 2400, speed: 0.075, damage: 4.5, armor: true, shield: 250, weakness: "Raio sobrecarrega o escudo" },
  { name: "Imperador Infectado", hp: 2100, speed: 0.11, damage: 4, armor: false, shield: 160, weakness: "Sombra prende as invocações" },
  { name: "Devorador Dimensional", hp: 1850, speed: 0.16, damage: 4.2, armor: false, shield: 0, weakness: "Órbita anula o deslocamento" },
  { name: "Origem da Infecção", hp: 3000, speed: 0.1, damage: 5, armor: true, shield: 200, weakness: "Combine Ácido e Nova" },
];
export function enemyKind(n: number, total: number, stage = 0) {
  return n === total - 1
    ? stage % 10 === 9
      ? 9 + Math.floor(stage / 10) % 10
      : 5
    : n >= 9 && n % 10 === 9
      ? 6
      : n >= 6 && n % 6 === 0
        ? 7
        : n >= 3 && n % 6 === 3
          ? 8
          : n > 23 && n % 7 === 0
            ? 4
            : n > 15 && n % 5 === 0
              ? 3
              : n >= 9 && n % 4 === 0
                ? 2
                : n >= 5 && n % 3 === 0
                  ? 1
                  : 0;
}
export function combatSeed(g:Game,i:number){return i===24?g.custom!:seeds[i]!}
const battleEnergy = { passivePerSecond: 2.5, perDefeat: 5 } as const;
export function start(
  deck = base,
  stage = 0,
  genetics: GeneticSnapshot = emptyGenetics(),
  rules?: StageRules,
  baseLevel = 1,
  raid = -1,
) {
  const baseState = baseStats(baseLevel);
  const m=genetics.mutant, team=[...deck], growth=[...genetics.growth], rarity=[...genetics.rarity]
  const mutation=m?analyze(m,m.xp,m.rank):null
  let custom:typeof seeds[number]|null=null
  if(m&&mutation&&m.slot>=0&&m.slot<6){
    team[Math.min(m.slot,team.length)]=24;rarity[24]=m.rank;growth[24]=mutation.level-1
    custom=["Mutant",m.name,mutation.energy,6,mutation.hp,mutation.range,mutation.interval,mutation.damage,describe(m)]
  }
  const config=getStageConfig(stage,rules);
  const tutorial=!!genetics.starterJourney&&stage<3&&raid===-1;
  if(tutorial)config.enemyCount=Math.min(config.enemyCount,[16,25,36][stage]!);
  const firstDefense=tutorial && stage===0 && genetics.firstDefense===true && !m && team.includes(0) && team.includes(5);
  if(firstDefense)config.enemyCount=firstWave.length;
  if(raid>=0){
    config.alpha=true;config.alphaIndex=raid;config.alphaName=enemies[9+raid]!.name;
    config.enemyCount=24;config.enemyScale=1+raid*.04;
  }
  return {
    raid,tutorial,firstDefense,
    deck:team,custom,mutation,mutant:m,
    stage,
    config,
    genetics: { forms: [...(genetics.forms??[])], growth,rarity, implant: [...genetics.implant] },
    t: 0,
    step: 0,
    randomState: (stage + 1) >>> 0,
    fields: [] as Field[],
    bursts: [] as {kind:number|"gold"|"arcane"|"electric"|"meteor"|"earth"|"fire"|"storm"|"ice"; x:number; y:number; at:number; dx:number; dy:number}[],
    power: raid >= 0 ? 220 : 110,
    base: { ...baseState, hp: baseState.maxHp, hit: 0, impacts: [-10,-10,-10,-10,-10], pulse: 0, defenseAt: 1, collapsedAt: 0 },
    cd: Array<number>(m?25:24).fill(0),
    pulse: 0,
    pulseRow: -1,
    kills: 0,
    n: 0,
    end: "",
    bossIntro: 0,
    bossDefeated: "",
    bossCast: null as null | { row: number; until: number; skill: string },
    p: [] as { x: number; y: number; i: number; h: number; m: number; a: number; armor?:number; shots?: number; regenAt?:number|undefined; barrier?:number; radiance?:number; vigor?:number; pulseAt?:number; ultimateAt?:number; tox: number }[],
    e: [] as {
      x: number;
      y: number;
      k: number;
      h: number;
      m: number;
      vulnerable?:number; effects: StatusEffects; ice: number;
      root: number;
      tox: number;
      hit: number;
      armor: boolean;
      jump: boolean;
      shield: number;
      shieldMax: number;
      ability: number;
      phase: number;
      attackAt: number;
      strike: number;
    }[],
    b: [] as { freeze?:boolean; extra?:boolean; boosted?:boolean; x: number; y: number; i: number }[],
    fallen: [] as { k: number; x: number; y: number; at: number }[],
  };
}
export type Game = ReturnType<typeof start>;
export function act(g: Game, i: number, x: number, y: number) {
  if (
    g.end ||
    ![i, x, y].every(Number.isInteger) ||
    x < 0 ||
    x > 8 ||
    y < 0 ||
    y > 4
  )
    return;
  const p = g.p.find((a) => a.x === x && a.y === y);
  if (i === -1 && g.t >= g.pulse) {
    g.pulse = g.t + 35;
    g.pulseRow = y;
    for (const a of g.e)
      if (a.y === y) {
        wound(a, 120);
        a.root = g.t + 2;
        a.hit = g.t + 0.25;
      }
    return;
  }
  if (i === -2 && p) {
    g.power += Math.floor(combatSeed(g,p.i)[2] / 4);
    g.p.splice(g.p.indexOf(p), 1);
    return;
  }
  if (p || !g.deck.includes(i) || (g.cd[i] ?? Infinity) > g.t) return;
  const s = combatSeed(g,i);
  if (g.power < s[2]) return;
  const stats = plantStats(g.genetics, i, s[4], s[6]);
  if(i===24)stats.hp=s[4];
  g.power -= s[2];
  g.cd[i] = g.t + s[3] * Math.max(0.8, 1 - (g.genetics.growth[i] ?? 0) * 0.04);
  g.p.push({
    x,
    y,
    i,
    armor:i===24?g.mutation!.armor:0,
    h: stats.hp,
    m: stats.hp,
    a: g.t + (s[5] ? 0.3 : stats.interval),
    pulseAt:g.step+HZ*(i===3?6:i===1||i===2?10:15),
    regenAt: i === 3 ? g.step + 5 * HZ : undefined,
    tox: 0,
  });
}
export const count = (g: Game) => g.config.enemyCount;
export function lane(n: number) {
  return (2 + n * 3 + Math.floor(n / 5) * 2) % 5;
}
export function spawn(g: Game, k: number, n = g.n) {
  const kind = enemies[k] ? k : 0;
  const enemy = enemies[kind]!;
  const scale = kind >= 9 ? Math.min(2.4, g.config.enemyScale) : g.config.enemyScale;
  const h = enemy.hp * scale;
  const shield = enemy.shield * scale;
  g.e.push({
    x: 9,
    y: g.firstDefense ? 2 : lane(n),
    k: kind,
    h,
    m: h,
    effects: {}, ice: 0,
    root: 0,
    tox: 0,
    hit: 0,
    armor: enemy.armor,
    jump: kind === 3,
    shield,
    shieldMax: shield,
    ability: g.t + 5,
    phase: 0,
    attackAt: 0,
    strike: 0,
  });
  if (kind >= 9) g.bossIntro = g.t + 2.5;
}
export function wound(e: Game["e"][number], amount: number, acid = false, side = false) {
  if (acid) e.armor = false;
  const riot = e.k === 7;
  // Frontal projectiles meet the polycarbonate shield. Acid seeps through and
  // orbital/explosive hits attack its side, so neither is a simple recolor.
  const coverage = riot ? (acid ? 0.25 : side ? 0.35 : 1) : 1;
  const absorbed = Math.min(e.shield, amount * coverage);
  e.shield -= absorbed;
  amount -= absorbed;
  if (riot && side) amount *= 1.25;
  if (amount <= 0) return;
  if (!riot && e.h < e.m * 0.55) e.armor = false;
  e.h -= amount * (e.armor ? 0.55 : 1);
}
export function damageBase(g: Game, rawDamage: number) {
  if (g.end || g.base.hp <= 0 || !Number.isFinite(rawDamage) || rawDamage <= 0) return 0;
  const damage = Math.max(1, Math.round(rawDamage * (1 - g.base.resistance)));
  g.base.hp = Math.max(0, g.base.hp - damage);
  g.base.hit = g.t + 0.3;
  if (g.base.hp === 0) {
    g.base.collapsedAt = g.t;
    g.end = "Base destruída";
  }
  return damage;
}
type Enemy = Game["e"][number];
function chain(g: Game, first: Enemy, rank:number) {
  const targets = [first];
  while (targets.length < (rank>=2?4:3)) {
    const from = targets[targets.length - 1]!;
    let best: Enemy | undefined,
      distance = (rank>=3?2.4:1.55) ** 2;
    for (const e of g.e) {
      if (e.h <= 0 || targets.includes(e)) continue;
      const d = (from.x - e.x) ** 2 + (from.y - e.y) ** 2;
      if (d < distance) {
        distance = d;
        best = e;
      }
    }
    if (!best) break;
    targets.push(best);
  }
  return targets;
}
export type ReplayMeter={damageFromWall:number;hits:number;casts:number;defeated:(enemy:Game["e"][number])=>void};
export function tick(g: Game,meter?:ReplayMeter) {
  if (g.end) return;
  g.step++;
  const t = (g.t = g.step / HZ);
  if (g.bursts.length) g.bursts = g.bursts.filter((b) => g.step - b.at < 12);
  for (const e of g.e) e.h -= advanceStatus(e.effects, g.step);
  fields(g,wound);
  g.power = Math.min(999, g.power + battleEnergy.passivePerSecond / HZ);
  const arrival = g.firstDefense ? firstWave[g.n] ?? Infinity :
    (g.tutorial?10:5) + (g.n * (g.tutorial?105+25*g.stage:175)) / count(g);
  if (g.n < count(g) && t >= arrival) {
    const n = g.n++;
    spawn(g, g.tutorial&&n<8?0:g.raid>=0 && n===count(g)-1?9+g.raid:enemyKind(n, count(g), g.stage), n);
  }
  const cast = g.bossCast;
  if (cast && t >= cast.until) {
    const damage = cast.skill === "Erupção" ? 22 : 15;
    for (const p of g.p) if (p.y === cast.row) damagePlant(p,damage);
    g.bossCast = null;
  }
  for (const p of g.p) {
    const s = combatSeed(g,p.i);
    const stats = plantStats(g.genetics, p.i, s[4], s[6]);
    if (p.tox > t) damagePlant(p,.3);
    if (p.h <= 0) continue;
    if(p.i===24)stats.interval=s[6];else pulse(g,p,stats,wound);
    if (p.i === 3 && g.step >= (p.regenAt ?? Infinity)) {
      if(p.h<p.m)burst(g,14,p);
      p.h = Math.min(p.m, p.h + (stats.rank?20:10));
      p.regenAt = g.step + 5 * HZ;
    }
    if (!s[6] || t + 1e-8 < p.a) continue;
    if (p.i === 5 || p.i === 17) {
      const baseEnergy = p.i === 5 ? 25 : g.config.night ? 40 : 15;
      g.power = Math.min(999, g.power + Math.round((baseEnergy+(p.i===5 && stats.rank>=2 && roll(g,.25)?15:0))*stats.ability*((p.radiance??0)>g.step?1.5:1)));
      if (p.i === 5) burst(g, "gold", p); else burst(g,17,p);
    } else if (p.i === 14) {
      burst(g,14,p);
      for (const q of g.p)
        if (Math.hypot(q.x - p.x, q.y - p.y) < 1.5) { if(q!==p && q.h<q.m)burst(g,14,q); q.h = Math.min(q.m, q.h + 22*stats.ability * stats.ability); }
    } else if (g.e.some((a) => a.h > 0 && a.y === p.y && a.x >= p.x - 0.1 && a.x <= p.x + s[5])) {
      p.shots = (p.shots ?? 0) + 1;
      if(meter)meter.casts++;
      g.b.push({ x: p.x + 0.15, y: p.y, i: p.i, freeze: p.i === 1 && p.shots % (stats.rank>=2?3:5) === 0,boosted:(p.vigor??0)>g.step });
      if(p.i===0&&stats.rank>=5)for(const offset of [.28,.56])g.b.push({x:p.x+.15-offset,y:p.y,i:0,extra:true,boosted:(p.vigor??0)>g.step});
    } else continue;
    p.a = t + stats.interval;
  }
  g.b = g.b.filter((b) => {
    const i = b.i;
    const stats = plantStats(g.genetics, i, combatSeed(g,i)[4], combatSeed(g,i)[6]);
    if(b.boosted)stats.damage*=1.25;
    b.x += 0.24;
    let a: Enemy | undefined;
    for (const e of g.e)
      if (e.h > 0 && e.y === b.y && e.x >= b.x - 0.32 && e.x <= b.x + 0.18 && (!a || e.x < a.x)) a = e;
    if (!a) return b.x < 9.4;
    if(meter)meter.hits++;
    if(i===24){
      const m=g.mutation!
      const victims=m.attack===1?chain(g,a,0).slice(0,3):m.attack===2?[a,...g.e.filter(e=>e!==a&&e.h>0&&Math.hypot(e.x-a!.x,e.y-a!.y)<1.45).slice(0,4)]:[a]
      for(const [n,e] of victims.entries()){
        const scale=n?(m.attack===1?m.chain**n:.5):1
        wound(e,m.damage*scale*(b.boosted?1.25:1))
        if(m.effect===0)applyStatus(e.effects,g.step,"burn",3,m.dot*scale)
        if(m.effect===1)applyStatus(e.effects,g.step,"slow",3,m.slow)
        if(m.effect===2)e.tox=t+1.6*m.potency
        if(m.effect===3)e.root=Math.max(e.root,t+.55*m.potency)
        e.hit=t+.14
        burst(g,n&&m.attack===1?"electric":m.attack===2?"arcane":[0,1,2,4,8,5][m.element]!,victims[Math.max(0,n-1)]!,e)
      }
      return false
    }
    const targets = i === 2 ? chain(g, a,stats.rank) : [a];
    if ([4, 7, 19, 20, 21, 9, 11, 13].includes(i)) {
      for (const other of g.e) {
        if (other === a || other.h <= 0) continue;
        const dx = other.x - a.x,
          dy = other.y - a.y;
        if ([9, 11, 13].includes(i) ? dy === 0 && dx >= 0 && dx < seeds[i]![5] : dx * dx + dy * dy < (i===7 && stats.rank>=1?1.9:1.55) ** 2)
          targets.push(other);
        if (i === 21 && targets.length === 3) break;
      }
    }
    if (i === 7) burst(g, "arcane", a);
    for (const [jump, e] of targets.entries()) {
      if(i!==2 && i!==7) burst(g,i,i===21?targets[Math.max(0,jump-1)]!:e,e);
      let amount = seeds[i]![7] * stats.damage;
      if (b.extra)amount*=.4;
      if ((e.vulnerable??0)>g.step)amount*=1.2;
      if (i === 7 && jump) amount *= 0.5;
      if (i === 2) {
        amount *= 0.7 ** jump;
        burst(g, "electric", targets[Math.max(0, jump - 1)]!, e);
        if (roll(g,stats.rank>=1?.3:.2)) applyStatus(e.effects, g.step, "stun", 1);
      }
      if (i === 0) applyStatus(e.effects, g.step, "burn",stats.rank>=1?6:4,5*stats.damage);
      if(i===6 && (g.genetics.forms[6]??-1)>=0) applyStatus(e.effects,g.step,"burn",4,5*stats.damage);
      if (i === 1) {
        applyStatus(e.effects, g.step, "slow", Math.min(8,5*stats.duration), 0.4);
        if (b.freeze) applyStatus(e.effects, g.step, "freeze",Math.min(3,2*stats.duration));
      }
      if (e.k === 9 && i === 15) amount *= 1.35;
      if (e.k === 10 && i === 0) {
        amount *= 1.3;
        e.tox = 0;
      }
      if (e.k === 11 && i === 7) amount *= 1.35;
      if (e.k === 12 && i === 15) amount *= 1.35;
      if (e.k === 13 && i === 1) amount *= 1.4;
      if (e.k === 14 && i === 18) amount *= 1.4;
      if (e.k === 15 && i === 2 && e.shield > 0) amount *= 1.6;
      if (e.k === 16 && i === 8) amount *= 1.3;
      if (e.k === 17 && i === 19) amount *= 1.4;
      if (e.k === 18 && (i === 15 || i === 7)) amount *= 1.3;
      wound(e, amount, i === 15, i === 7 || i === 19);
      if(i===7&&stats.rank>=2)e.vulnerable=g.step+60;
      e.hit = t + 0.14;
      if(i===22)e.root=Math.max(e.root,t+1);
      if(i===23)applyStatus(e.effects,g.step,"slow",3,.35);
      if (i === 20) e.ice = t + Math.min(6,2 * stats.ability);
      if ([4, 18, 21].includes(i)) e.tox = t + 4 * stats.ability;
      if (i === 8) e.root = Math.max(e.root,t + Math.min(2.2,1.3 * stats.ability));
      if (i === 19) e.x = Math.min(9, e.x + Math.min(1.25,0.5 * stats.ability));
    }
    impact(g,i,a,stats,wound,!b.extra);
    return false;
  });
  for (const e of g.e) {
    if (e.tox > t) e.h -= 0.6;
    if (e.k === 14 && e.tox <= t && e.h > 0) e.h = Math.min(e.m, e.h + 0.25);
    if (e.h <= 0 || e.root > t || e.effects.freeze || e.effects.stun) continue;
    if (e.k >= 9 && e.phase === 0 && e.h < e.m * 0.5) {
      e.phase = 1;
      e.ability = t + 1;
      for (const side of [-1, 1]) {
        spawn(g, e.k === 15 ? 2 : e.k === 16 ? 1 : 0);
        const minion = g.e[g.e.length - 1]!;
        minion.x = Math.min(9, e.x + 0.45);
        minion.y = Math.max(0, Math.min(4, e.y + side));
      }
    }
    if (e.k >= 9 && t >= e.ability && g.bossIntro <= t) {
      const boss = e.k - 9;
      const row = [0, 1, 2, 3, 4].sort(
        (a, b) => g.p.filter((p) => p.y === b).length - g.p.filter((p) => p.y === a).length || a - b,
      )[0]!;
      if (boss === 0 || boss === 4 || boss === 9)
        g.bossCast = { row, until: t + 1.2, skill: boss === 4 ? "Erupção" : "Impacto de raízes" };
      if (boss === 1 || boss === 9) for (const p of g.p) p.tox = t + 4 + e.phase;
      if (boss === 2 || boss === 8) for (const p of g.p) if (p.y === row) p.a += 1.5 + e.phase * 0.5;
      if (boss === 3) for (const p of g.p) damagePlant(p,3+e.phase*2);
      if (boss === 5 || boss === 7) {
        spawn(g, boss === 7 ? 1 : 4);
        const minion = g.e[g.e.length - 1]!;
        minion.x = Math.min(9, e.x + 0.4);
        minion.y = row;
      }
      if (boss === 6) {
        e.shieldMax += 60;
        e.shield += 60;
        e.armor = true;
      }
      if (boss === 8 && !e.effects.slow && e.ice <= t) e.x = Math.min(9, e.x + 0.8);
      e.ability = t + (e.phase ? 4.5 : 7.5);
      e.hit = t + 0.35;
    }
    const p = g.p.find((p) => p.y === e.y && e.x - p.x >= 0 && e.x - p.x < 0.56);
    if (p && e.jump && p.i !== 3) {
      e.x -= 1;
      e.jump = false;
    } else if (p) {
      const d = enemies[e.k]!.damage;
      const rank=g.genetics.rarity[p.i]??0;
      if((p.i===3||p.i===10) && g.step%10===0)burst(g,p.i,p,e);
      damagePlant(p,p.i===3&&rank>=2?d*.75:d);
      if(p.i===3&&rank>=3)wound(e,d*.35);
      if (p.i === 10) e.h -= d * 0.5 * plantStats(g.genetics,10,310,0).factor;
    } else if (e.x <= -0.45) {
      e.x = -0.45;
      if (e.attackAt === 0) e.attackAt = t + 0.3;
      if (t >= e.attackAt) {
        damageBase(g, enemyBaseDamage(enemies[e.k]!.damage, e.k >= 9, e.phase > 0));
        g.base.impacts[e.y]=t;
        e.strike = t + 0.38;
        e.attackAt = t + enemyBaseInterval(e.k);
      }
    } else if (e.k < 9 || g.bossIntro <= t) {
      e.x -=
        enemies[e.k]!.speed *
        (e.phase ? 1.25 : 1) *
        0.05 *
        (e.ice > t ? 0.4 : 1 - (e.effects.slow?.reduction ?? 0));
    }
    if (e.k === 4)
      for (const q of g.e)
        if (q !== e && q.h > 0 && Math.hypot(q.x - e.x, q.y - e.y) < 1.6) q.h = Math.min(q.m, q.h + 0.32);
  }
  if (!g.end && t >= g.base.defenseAt) {
    const target = g.e.filter((e) => e.h > 0 && e.x <= -0.45).sort((a, b) => b.h - a.h)[0];
    if (target) {
      const before=target.h+target.shield;
      wound(target, g.base.defense);
      if(meter) meter.damageFromWall+=before-Math.max(0,target.h)-target.shield;
      target.hit = t + 0.2;
      g.base.pulse = t + 0.35;
      g.base.defenseAt = t + BASE_DEFENSE_INTERVAL;
    }
  }
  g.fallen = g.fallen.filter((fallen) => t - fallen.at < 1.6);
  g.p = g.p.filter((p) => p.h > 0);
  g.e = g.e.filter((e) => {
    if (e.h <= 0) {
      e.effects = {};
      if (e.k === 7) g.fallen.push({ k: e.k, x: e.x, y: e.y, at: t });
      meter?.defeated(e);
      g.kills++;
      g.power = Math.min(999, g.power + battleEnergy.perDefeat);
      if (e.k >= 9) g.bossDefeated = enemies[e.k]!.name;
      return false;
    }
    return true;
  });
  if (!g.end && !g.e.length && g.n === count(g)) g.end = "Jardim protegido";
}
