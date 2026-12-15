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
  ["Inferno Bloom", "Brasa", 60, 4, 105, 9, 1.25, 24, "Fogo de longo alcance"],
  ["Frost Orchid", "Geada", 80, 5, 90, 9, 1.6, 18, "Reduz o avanço em 60%"],
  ["Thunder Cactus", "Raio", 110, 7, 130, 7, 2, 32, "Salta para dois vizinhos"],
  ["Iron Root", "Raiz", 40, 6, 540, 0, 0, 0, "Bloqueia o corredor"],
  ["Toxic Mushroom", "Esporo", 75, 6, 120, 3, 2, 14, "Envenena uma área"],
  [
    "Solar Lotus",
    "Lótus",
    50,
    6,
    85,
    0,
    10,
    0,
    "Gera 25 de energia a cada 10 s",
  ],
  ["Devourer", "Presa", 85, 8, 180, 1, 10, 350, "Devora de perto"],
  ["Nuclear Rose", "Nova", 135, 9, 75, 9, 4, 85, "Explosão entre fileiras"],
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
];
export const base = [0, 5, 3, 1, 2, 7];
export const enemies = [
  { name: "Errante", hp: 110, speed: 0.21, damage: 1.4, armor: false, shield: 0 },
  { name: "Corredor", hp: 84, speed: 0.42, damage: 1.4, armor: false, shield: 0 },
  { name: "Capacete", hp: 220, speed: 0.16, damage: 1.4, armor: true, shield: 0 },
  { name: "Saltador", hp: 155, speed: 0.27, damage: 1.4, armor: false, shield: 0 },
  { name: "Curandeiro", hp: 180, speed: 0.18, damage: 1.4, armor: false, shield: 0 },
  { name: "Paciente Zero", hp: 950, speed: 0.145, damage: 3, armor: false, shield: 0 },
  { name: "Blindado", hp: 340, speed: 0.12, damage: 2, armor: true, shield: 0 },
  { name: "Escudo", hp: 150, speed: 0.22, damage: 1.4, armor: false, shield: 130 },
  { name: "Policial", hp: 135, speed: 0.32, damage: 1.8, armor: false, shield: 0 },
];
export function enemyKind(n: number, total: number) {
  return n === total - 1
    ? 5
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
export function start(deck = base, stage = 0) {
  return {
    deck,
    stage,
    t: 0,
    power: 220,
    core: 3,
    cd: seeds.map(() => 0),
    pulse: 0,
    pulseRow: -1,
    kills: 0,
    n: 0,
    end: "",
    p: [] as { x: number; y: number; i: number; h: number; a: number }[],
    e: [] as {
      x: number;
      y: number;
      k: number;
      h: number;
      m: number;
      ice: number;
      root: number;
      tox: number;
      hit: number;
      armor: boolean;
      jump: boolean;
      shield: number;
      shieldMax: number;
    }[],
    b: [] as { x: number; y: number; i: number }[],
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
    g.power += Math.floor(seeds[p.i][2] / 4);
    g.p.splice(g.p.indexOf(p), 1);
    return;
  }
  if (p || !g.deck.includes(i) || g.cd[i] > g.t) return;
  const s = seeds[i];
  if (g.power < s[2]) return;
  g.power -= s[2];
  g.cd[i] = g.t + s[3];
  g.p.push({ x, y, i, h: s[4], a: g.t + (s[5] ? 0.3 : s[6]) });
}
export const count = (g: Game) => 45 + g.stage * 10;
export function lane(n: number) {
  return (2 + n * 3 + Math.floor(n / 5) * 2) % 5;
}
export function spawn(g: Game, k: number, n = g.n) {
  const kind = enemies[k] ? k : 0;
  const enemy = enemies[kind]!;
  const scale = 1 + 0.12 * g.stage;
  const h = enemy.hp * scale;
  const shield = enemy.shield * scale;
  g.e.push({
    x: 9,
    y: lane(n),
    k: kind,
    h,
    m: h,
    ice: 0,
    root: 0,
    tox: 0,
    hit: 0,
    armor: enemy.armor,
    jump: kind === 3,
    shield,
    shieldMax: shield,
  });
}
export function wound(e: Game["e"][number], amount: number, acid = false) {
  if (acid) e.armor = false;
  const absorbed = Math.min(e.shield, amount);
  e.shield -= absorbed;
  amount -= absorbed;
  if (amount <= 0) return;
  if (e.h < e.m * 0.55) e.armor = false;
  e.h -= amount * (e.armor ? 0.55 : 1);
}
export function tick(g: Game) {
  if (g.end) return;
  let t = (g.t += 0.05);
  g.power = Math.min(999, g.power + 0.25);
  if (g.n < count(g) && t >= 5 + (g.n * 175) / count(g)) {
    const n = g.n++;
    spawn(g, enemyKind(n, count(g)), n);
  }
  for (let p of g.p) {
    let s = seeds[p.i];
    if (!s[6] || t < p.a) continue;
    if (p.i === 5 || p.i === 17)
      g.power += p.i === 5 ? 25 : g.stage === 1 ? 40 : 15;
    else if (p.i === 14) {
      for (let q of g.p)
        if (Math.hypot(q.x - p.x, q.y - p.y) < 1.5)
          q.h = Math.min(seeds[q.i][4], q.h + 22);
    } else if (
      g.e.some((a) => a.y === p.y && a.x >= p.x - 0.1 && a.x <= p.x + s[5])
    )
      g.b.push({ x: p.x + 0.15, y: p.y, i: p.i });
    else continue;
    p.a = t + s[6];
  }
  g.b = g.b.filter((b) => {
    let i = b.i;
    b.x += 0.24;
    let a = g.e
      .filter((a) => a.y === b.y && a.x >= b.x - 0.32 && a.x <= b.x + 0.18)
      .sort((a, b) => a.x - b.x)[0];
    if (!a) return b.x < 9.4;
    let near = g.e.filter(
      (e) => e !== a && Math.hypot(e.x - a.x, e.y - a.y) < 1.55,
    );
    let targets = [
      a,
      ...([2, 21].includes(i)
        ? near.slice(0, 2)
        : [4, 7, 19, 20].includes(i)
          ? near
          : [9, 11, 13].includes(i)
            ? g.e.filter(
                (e) =>
                  e !== a &&
                  e.y === a.y &&
                  e.x >= a.x &&
                  e.x - a.x < seeds[i][5],
              )
            : []),
    ];
    for (let e of targets) {
      wound(e, seeds[i][7], i === 15);
      e.hit = t + 0.14;
      if (i === 1 || i === 20) e.ice = t + 2;
      if ([4, 18, 21].includes(i)) e.tox = t + 4;
      if (i === 8) e.root = t + 1.3;
      if (i === 19) e.x = Math.min(9, e.x + 0.5);
    }
    return false;
  });
  for (let e of g.e) {
    if (e.tox > t) e.h -= 0.6;
    if (e.h <= 0 || e.root > t) continue;
    let p = g.p.find((p) => p.y === e.y && e.x - p.x >= 0 && e.x - p.x < 0.56);
    if (p && e.jump) {
      e.x -= 1;
      e.jump = false;
    } else if (p) {
      let d = enemies[e.k]!.damage;
      p.h -= d;
      if (p.i === 10) e.h -= d * 0.5;
    } else
      e.x -= enemies[e.k]!.speed * 0.05 * (e.ice > t ? 0.4 : 1);
    if (e.k === 4)
      for (let q of g.e)
        if (q !== e && q.h > 0 && Math.hypot(q.x - e.x, q.y - e.y) < 1.6)
          q.h = Math.min(q.m, q.h + 0.32);
  }
  g.p = g.p.filter((p) => p.h > 0);
  g.e = g.e.filter((e) => {
    if (e.h <= 0) {
      g.kills++;
      g.power += 8;
      return false;
    }
    if (e.x < -0.65) {
      g.core -= e.k === 5 ? 3 : 1;
      return false;
    }
    return true;
  });
  if (g.core <= 0) g.end = "Núcleo perdido";
  else if (!g.e.length && g.n === count(g)) g.end = "Jardim protegido";
}
