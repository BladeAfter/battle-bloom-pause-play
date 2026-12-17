import * as T from "three";
import { rarities } from "./genetics.ts";
import { F } from "./plant-geometries.ts";

export const colors = [
  "#ff582d", "#5eeaff", "#f9da37", "#cb9262", "#bf65eb", "#ffbc18",
  "#ed2956", "#ff427b", "#9870ed", "#ff9225", "#73f5ff", "#fb4724",
  "#b1f451", "#d4aeff", "#6ff090", "#caff29", "#be874e", "#a7aaff",
  "#f354bd", "#9476ff", "#fff2ed", "#61ffd7", "#76ffbc", "#de9cff",
];

/** Height, in plant units, where each species releases its projectile. */
export const muzzle = [
  0.66, 0.68, 0.62, 0.5, 0.78, 0.7, 0.62, 0.74, 0.62, 0.84, 0.6,
  0.36, 0.72, 0.74, 0.5, 0.74, 0.5, 0.8, 0.3, 0.84, 0.92, 0.74, .61,.66,
];

/** Legacy box-and-solid emitter, still used by the armoured zombies. */
export type PlantPart = (
  color: string, x: number, y: number, z: number,
  w: number, h?: number, d?: number, angle?: number,
  kind?: number, pitch?: number,
) => void;

/** Organic emitter: the matrix is reused between calls, so copy it to keep it. */
export type OrganicPart = (color: string, kind: number, matrix: T.Matrix4) => void;

/** Visual-only inputs; none of them feed back into the deterministic rules. */
export type PlantFx = { next?: number; hurt?: number; fade?: number; detail?: number };

const { sin, cos, PI, abs, sqrt, min, max } = Math;
const ink = "#2a1730", white = "#fffdf2", blush = "#ff8f9c";
const clamp = (value: number) => max(0, min(1, value));

const stack = Array.from({ length: 12 }, () => new T.Matrix4());
const local = new T.Matrix4(), out = new T.Matrix4(), at = new T.Vector3(), turn = new T.Quaternion();
const euler = new T.Euler(), size = new T.Vector3(), dir = new T.Vector3(), yAxis = new T.Vector3(0, 1, 0);
let depth = 0;
let emit: OrganicPart = () => {};

function frame(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number) {
  return local.compose(at.set(x, y, z), turn.setFromEuler(euler.set(rx, ry, rz, "ZXY")), size.set(sx, sy, sz));
}
function push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  stack[depth + 1]!.multiplyMatrices(stack[depth]!, frame(x, y, z, rx, ry, rz, sx, sy, sz));
  depth++;
}
function pop() { depth--; }
/** Places a solid: rz spins it in the facing plane, rx tips it toward the camera, ry twists it. */
function put(color: string, kind: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  out.multiplyMatrices(stack[depth]!, frame(x, y, z, rx, ry, rz, sx, sy, sz));
  emit(color, kind, out);
}
/** Stretches a base-pivoted solid from one point to another. */
function span(color: string, kind: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, flat = r) {
  dir.set(x1 - x0, y1 - y0, z1 - z0);
  const length = dir.length() || 0.001;
  local.compose(at.set(x0, y0, z0), turn.setFromUnitVectors(yAxis, dir.divideScalar(length)), size.set(r, length, flat));
  out.multiplyMatrices(stack[depth]!, local);
  emit(color, kind, out);
}
/** A flexible stalk: overlapping rounded segments along a bowed path. */
function stem(color: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r0: number, r1 = r0, bowX = 0, bowZ = 0, n = 4) {
  let px = x0, py = y0, pz = z0;
  for (let k = 1; k <= n; k++) {
    const s = k / n, w = sin(PI * s), r = r0 + (r1 - r0) * s;
    const x = x0 + (x1 - x0) * s + bowX * w, y = y0 + (y1 - y0) * s, z = z0 + (z1 - z0) * s + bowZ * w;
    span(color, F.seg, px, py, pz, x, y, z, r);
    put(color, F.dot, x, y, z, r * 0.98);
    px = x; py = y; pz = z;
  }
}
/** A wheel of blades around the current origin, all facing the camera. */
function ring(color: string, kind: number, n: number, r0: number, length: number, w: number, d: number, tilt: number, phase: number, z: number, vary?: (j: number) => number) {
  for (let j = 0; j < n; j++) {
    const a = phase + (j * 2 * PI) / n, k = vary ? vary(j) : 1;
    put(color, kind, -sin(a) * r0, cos(a) * r0, z, w, length * k, d, tilt, 0, a);
  }
}
/** A cup of blades around the vertical axis (buds, bells, crowns). */
function cup(color: string, kind: number, n: number, r0: number, length: number, w: number, d: number, lean: number, phase: number, y = 0, inward = true, vary?: (j: number, heading: number) => number) {
  for (let j = 0; j < n; j++) {
    const heading = phase + (j * 2 * PI) / n;
    push(0, y, 0, 0, heading + (inward ? PI : 0), 0);
    put(color, kind, 0, 0, inward ? -r0 : r0, w, length * (vary ? vary(j, heading) : 1), d, inward ? -lean : lean);
    pop();
  }
}
function leaves(color: string, kind: number, y: number, length: number, w: number, swing: number, spread = 1.15, x = 0.02) {
  for (const side of [-1, 1])
    put(color, kind, side * x, y, 0.03, w, length, length * 0.6, 0.35, -side * 0.35, -side * (spread + swing * 0.06 * side));
}

type Face = {
  s?: number; spread?: number; iris?: string; lid?: string; mood?: number; look?: number;
  mouth?: number; w?: number; cheeks?: boolean; ey?: number; my?: number; blink?: number; glow?: string;
};
function eye(x: number, y: number, z: number, s: number, side: number, f: Face) {
  const mood = f.mood ?? 0, blink = f.blink ?? 0;
  push(x, y, z, 0, side * 0.14 + (f.look ?? 0.16), 0);
  if (f.glow) {
    put(f.glow, F.glow, 0, 0, s * 0.3, s * 0.9, s * (1.15 - blink), s * 0.6, 0, 0, side * 0.35 * mood);
  } else {
    put(white, F.ball, 0, 0, 0, s);
    put(f.iris ?? "#5a3320", F.iris, 0, 0, 0.835 * s, 0.58 * s, 0.58 * s, 0.62 * s);
    put(ink, F.dot, 0, 0, 0.955 * s, 0.3 * s, 0.34 * s, 0.1 * s);
    put("#ffffff", F.dot, -0.2 * s, 0.22 * s, 1.03 * s, 0.13 * s, 0.13 * s, 0.05 * s);
    const open = -0.78 + 0.34 * abs(mood);
    put(f.lid ?? "#3f8f2e", F.lid, 0, 0, 0, s * 1.1, s * 1.1, s * 1.1, open + (1.3 - open) * blink, 0, side * 0.42 * mood);
  }
  pop();
}
/** Eyes, mouth and cheeks seated on a head of radius R centred on the current origin. */
function face(R: number, f: Face) {
  const s = f.s ?? R * 0.36, spread = f.spread ?? R * 0.48, ey = f.ey ?? R * 0.2, my = f.my ?? -R * 0.4;
  const surface = (x: number, y: number) => sqrt(max(0.0001, R * R - x * x - y * y));
  for (const side of [-1, 1]) eye(side * spread, ey, surface(spread, ey) * 0.84, s, side, f);
  const w = f.w ?? R * 0.26, z = surface(0, my) * 1.01, style = f.mouth ?? 0;
  if (style === 0) put(ink, F.smile, 0, my + w * 0.3, z, w, w, w * 1.3);
  else if (style === 2) put(ink, F.smile, 0, my - w * 0.25, z, w * 0.8, w * 0.6, w * 1.3, 0, 0, PI);
  else if (style === 3) {
    put(ink, F.dot, 0, my, z, w * 0.62, w * 0.7, w * 0.4);
    put("#ff8fa0", F.dot, 0, my - w * 0.3, z + w * 0.1, w * 0.36, w * 0.24, w * 0.3);
  } else {
    put("#5a1530", F.dot, 0, my, z - w * 0.1, w, w * 0.62, w * 0.5);
    put("#ff7d92", F.dot, 0, my - w * 0.28, z + w * 0.12, w * 0.55, w * 0.26, w * 0.3);
    if (style === 4) for (const side of [-1, 1]) put(white, F.cone, side * w * 0.5, my + w * 0.45, z + w * 0.25, w * 0.2, w * 0.5, w * 0.2, 0, 0, PI);
  }
  if (f.cheeks) for (const side of [-1, 1]) {
    const x = side * (spread + s * 1.25), y = ey - s * 1.15;
    put(blush, F.dot, x, y, surface(x, y) * 0.97, s * 0.5, s * 0.32, s * 0.2, 0, side * 0.5);
  }
}

/** Species-specific body material used when evolution adds structures. */
const trait = [
  F.flame, F.ice, F.cactus, F.bark, F.cap, F.petal, F.jaw, F.ring, F.torn, F.wing, F.shard,
  F.pumpkin, F.seg, F.petalGlass, F.moss, F.tendril, F.bark, F.crescent, F.cone, F.ring, F.puff, F.glowDot, F.tendril,F.wing,
];
const ornament = [
  F.flame, F.ice, F.cone, F.leaf, F.cap, F.petal, F.cone, F.star, F.torn, F.wing, F.shard,
  F.flame, F.leaf, F.petalGlass, F.broad, F.broad, F.gem, F.star, F.cone, F.star, F.petalGlass, F.shard, F.leaf,F.star,
];
const crownAt = [1.1, 1.12, 1.12, 1.02, 0.98, 1.08, 1.08, 1.12, 1.16, 1.2, 1.12, 0.92, 1.3, 1.22, 0.96, 1.08, 1.12, 1.22, 0.86, 1.22, 1.24, 1.14,1.09,1.12];

function growthAnatomy(i: number, growth: number, rank: number, t: number) {
  const c = colors[i]!, kind = ornament[i]!, top = crownAt[i]!, flat = kind === F.cone || kind === F.gem || kind === F.shard;
  const gem = rarities[rank]!.color;
  if (growth >= 1) // Germination: a skirt of fresh shoots around the base.
    for (let j = -2; j <= 2; j++) if (j) put(j % 2 ? "#57a534" : "#7cc243", F.leaf, j * 0.11, 0.01, 0.14 - abs(j) * 0.03, 0.04, 0.17 + abs(j) * 0.03, 0.1, 0.5, 0, -j * 0.42 + sin(t * 2 + j) * 0.05);
  if (growth >= 2) // Second stage: shoulder growths made of the species' own tissue.
    for (const side of [-1, 1]) put(c, kind, side * 0.33, 0.36, -0.1, flat ? 0.05 : 0.075, 0.22, flat ? 0.05 : 0.12, 0.1, 0, -side * (0.9 + sin(t * 1.7 + side) * 0.06));
  if (growth >= 3) { // Third stage: a jewelled crest.
    for (let j = -1; j <= 1; j++) put(gem, F.gem, j * 0.1, top - abs(j) * 0.05, -0.1, 0.035, 0.13 - abs(j) * 0.03, 0.035, 0, 0, -j * 0.35);
    put(gem, F.glowDot, 0, top + 0.16, -0.1, 0.025);
  }
  if (growth >= 4) // Ascension: large back fronds in the rarity colour.
    for (const side of [-1, 1]) {
      put(gem, kind, side * 0.2, 0.66, -0.2, flat ? 0.07 : 0.11, 0.42, flat ? 0.07 : 0.2, -0.15, 0, -side * (0.55 + sin(t * 1.3 + side) * 0.05));
      put(c, kind, side * 0.3, 0.52, -0.22, flat ? 0.05 : 0.08, 0.3, flat ? 0.05 : 0.15, -0.15, 0, -side * 1.05);
    }
  if (rank >= 3) for (const side of [-1, 1]) put(gem, F.gem, side * 0.42, 0.12, 0.06, 0.04 + rank * 0.004, 0.12 + rank * 0.012, 0.04, 0, 0, -side * 0.3);
  if (rank >= 5)
    for (let j = 0; j < rank - 3; j++) {
      const a = t * (0.5 + i * 0.006) + (j * 2 * PI) / (rank - 3);
      put(gem, i === 17 ? F.crescent : F.star, sin(a) * 0.52, 0.7 + cos(a) * 0.44, -0.24, 0.045, 0.045, 0.045, 0, 0, -a);
    }
}

/** Every species has its own body plan, face and movement; only eye and mouth parts are shared. */
export function renderPlant(
  i: number, t: number, kick: number, growth: number, rank: number, part: OrganicPart, fx: PlantFx = {},
) {
  emit = part;
  depth = 0;
  stack[0]!.identity();
  const c = colors[i] ?? colors[0]!;
  const a = min(1, kick * 9);
  const lead = fx.next !== undefined && fx.next > 0 && fx.next < 0.34 ? 1 - fx.next / 0.34 : 0;
  const wind = lead * lead * (3 - 2 * lead);
  const hurt = fx.hurt ?? 0, fade = clamp(fx.fade ?? 0), detail = fx.detail ?? 1;
  const breathe = sin(t * (2.1 + (i % 5) * 0.17) + i), sway = sin(t * 1.3 + i * 2.1);
  const blink = max(clamp((sin(t * 2.6 + i * 1.7) - 0.984) / 0.012), hurt > 0.35 ? 1 : 0, fade > 0 ? 1 : 0);
  const shake = sin(t * 38) * hurt;
  const tall = (1 + 0.022 * breathe - 0.07 * wind + 0.05 * a - 0.06 * hurt) * (1 - 0.82 * fade);
  push(0, 0, 0, 0, 0, 0.09 * wind - 0.15 * a + 0.11 * shake + 0.55 * fade,
    (1 - 0.012 * breathe + 0.05 * wind + 0.04 * hurt) * (1 - 0.25 * fade), tall, 1 - 0.25 * fade);
  const nod = sway * 0.06 + 0.12 * wind - 0.2 * a + 0.08 * shake;
  const eager = a > 0.15 || wind > 0.5;

  if (i === 0) { // Brasa — a living bonfire: flame petals around a furnace face.
    leaves("#3f8f2e", F.leaf, 0.06, 0.3, 0.1, sway);
    for (const side of [-1, 1]) put("#c2452a", F.leaf, side * 0.03, 0.3, 0.02, 0.05, 0.17, 0.1, 0.3, 0, -side * (0.9 + sway * 0.05));
    stem("#4a7d2c", 0, 0, 0, 0.02, 0.6, 0, 0.065, 0.05, -0.05);
    push(0.02, 0.7, 0, 0, 0, nod);
    const flick = (j: number) => 1 + 0.1 * sin(t * 9 + j * 2.3) + 0.3 * a + 0.2 * wind;
    ring("#c41c12", F.flame, 9, 0.11, 0.36, 0.115, 0.07, -0.22, t * 0.1, -0.08, flick);
    ring("#ff6a1a", F.flame, 7, 0.1, 0.27, 0.095, 0.06, -0.08, 0.4 - t * 0.12, -0.02, flick);
    put("#ff9a22", F.ball, 0, 0, 0.03, 0.2, 0.2, 0.17);
    put("#ffd23e", F.flame, 0, 0.15, 0.06, 0.06, 0.19 * flick(3), 0.05, -0.2, 0, 0.1 * sway);
    push(0, 0, 0.03);
    face(0.185, { iris: "#a11a0a", lid: "#e2581a", mood: 0.85, mouth: eager ? 4 : 2, blink, w: 0.055 });
    if (eager) put("#fff0a0", F.glowDot, 0, -0.075, 0.18, 0.03 + 0.02 * a);
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 4; j++) {
      const age = (t * 0.55 + j * 0.25) % 1;
      put("#ffb347", F.glowDot, sin(j * 2.4 + t) * 0.28, 0.8 + age * 0.45, 0.12, 0.024 * (1 - age));
    }
  } else if (i === 1) { // Geada — frost orchid: a crown of ice petals and a puckered snow-blower mouth.
    for (const side of [-1, 1]) put("#6fc3c9", F.broad, side * 0.02, 0.05, 0.03, 0.1, 0.27, 0.16, 0.35, -side * 0.3, -side * (1.2 + sway * 0.05));
    stem("#58b3bd", 0, 0, 0, -0.01, 0.6, 0, 0.055, 0.045, 0.05);
    for (const side of [-1, 1]) put("#dffaff", F.shard, side * 0.07, 0.34, 0.02, 0.03, 0.1, 0.03, 0, 0, -side * 0.9);
    push(-0.01, 0.7, 0, 0, 0, nod);
    for (let j = 0; j < 7; j++) {
      const ang = (j - 3) * 0.5 + breathe * 0.015 * (j - 3);
      put(j % 2 ? "#c9f6ff" : c, F.ice, -sin(ang) * 0.1, cos(ang) * 0.1, -0.07, 0.085, (0.4 - abs(j - 3) * 0.035) * (1 + 0.12 * a + 0.06 * wind), 0.09, -0.2, 0, ang);
    }
    for (const side of [-1, 1]) put("#e4fbff", F.petalGlass, side * 0.1, -0.08, -0.03, 0.09, 0.26, 0.14, 0.2, 0, -side * (2.2 + breathe * 0.05));
    put("#3fb8ff", F.glow, 0, 0.02, -0.05, 0.17);
    put("#a6e6ff", F.ball, 0, 0, 0.02, 0.2, 0.2, 0.18);
    put("#e9fdff", F.gem, 0, 0.17, 0.08, 0.035, 0.09, 0.035);
    push(0, 0, 0.02);
    face(0.19, { iris: "#1f7fd1", lid: "#7fd3ee", mood: -0.25, mouth: 3, blink, w: 0.05 + 0.025 * wind + 0.02 * a, cheeks: true });
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 3; j++) {
      const age = (t * 0.3 + j * 0.33) % 1;
      put("#e8fbff", F.puff, -0.3 + j * 0.3 + sin(t + j) * 0.05, 0.06 + age * 0.08, 0.2, 0.09 + age * 0.06, 0.05 + age * 0.03, 0.07);
    }
  } else if (i === 2) { // Raio — stout ribbed cactus with flexing arms and a charged blossom.
    put("#3f9a45", F.cactus, 0, 0, 0, 0.25, 0.62, 0.22);
    put("#4bab4c", F.ball, 0, 0.62, 0, 0.245, 0.2, 0.215);
    for (const side of [-1, 1]) {
      const lift = 0.1 * breathe * side + 0.5 * wind - 0.2 * a;
      push(side * 0.22, 0.3, 0, 0, 0, -side * lift);
      span("#3f9a45", F.cactus, 0, 0, 0, side * 0.18, 0.03, 0, 0.085);
      put("#3f9a45", F.dot, side * 0.19, 0.05, 0, 0.09);
      span("#47a549", F.cactus, side * 0.19, 0.03, 0, side * 0.2, 0.3 - side * 0.05, 0, 0.085);
      put("#4bab4c", F.dot, side * 0.2, 0.31 - side * 0.05, 0, 0.083);
      put("#fff3a0", F.cone, side * 0.2, 0.38 - side * 0.05, 0, 0.018, 0.07, 0.018);
      pop();
    }
    for (let j = 0; j < 6; j++) put("#fff7c9", F.cone, (j % 2 ? 1 : -1) * (0.2 + (j % 3) * 0.02), 0.14 + j * 0.09, 0.1, 0.012, 0.06, 0.012, 0.4, 0, (j % 2 ? -1 : 1) * 1.3);
    ring("#ffe14a", F.petal, 6, 0.02, 0.1, 0.035, 0.05, 0.5, t * 0.3, 0.02, () => 1 + 0.3 * wind);
    push(0, 0.83, 0);
    ring("#ffe14a", F.petal, 6, 0.02, 0.1 + 0.04 * wind, 0.04, 0.05, -0.9, 0.3, 0);
    put("#fff27a", F.star, 0, 0.2 + breathe * 0.02, 0, 0.07 + 0.05 * wind + 0.03 * a, 0.07 + 0.05 * wind + 0.03 * a, 0.07, 0, 0, t * 0.8);
    pop();
    push(0, 0.5, 0.02);
    face(0.21, { iris: "#d98a00", lid: "#2f8238", mood: 0.6, mouth: eager ? 1 : 0, blink, s: 0.07 });
    pop();
    if (detail > 0 && (wind > 0 || a > 0)) for (let j = 0; j < 3; j++) put("#fff9b0", F.glowDot, sin(t * 31 + j * 2) * 0.3, 0.75 + cos(t * 23 + j) * 0.2, 0.2, 0.02);
  } else if (i === 3) { // Raiz — a stubborn tree stump on thick roots, with a mossy leafy crown.
    for (let j = 0; j < 5; j++) {
      const heading = (j - 2) * 0.62;
      push(0, 0.02, 0, 0, heading, 0);
      put("#7a4a2a", F.tendril, 0.2, 0.2, 0.05, 0.3, 0.2, 0.3, 0, 0, -2.2);
      pop();
    }
    push(0, 0, 0, 0, 0, breathe * 0.012 - 0.1 * hurt);
    put("#9a6236", F.bark, 0, 0.02, 0, 0.33, 0.62, 0.29);
    put("#5c9a35", F.moss, -0.06, 0.66, 0, 0.26, 0.09, 0.22);
    for (let j = 0; j < 5; j++) put(j % 2 ? "#4f9a2f" : "#6dbb3c", F.leaf, (j - 2) * 0.07, 0.68, -0.02 + (j % 2) * 0.05, 0.07, 0.26 - abs(j - 2) * 0.03, 0.15, 0.2, 0, -(j - 2) * 0.5 + sway * 0.06);
    for (const side of [-1, 1]) {
      const guard = 0.9 * hurt + 0.15 * breathe;
      push(side * 0.31, 0.34, 0.04, 0, 0, side * guard);
      span("#8a5630", F.bark, 0, 0, 0, side * 0.17, -0.1, 0.08, 0.075);
      put("#9a6236", F.moss, side * 0.2, -0.13, 0.1, 0.1);
      put("#6dbb3c", F.leaf, side * 0.12, -0.02, 0.04, 0.04, 0.14, 0.08, 0.2, 0, -side * 0.9);
      pop();
    }
    put("#6b3f22", F.dot, -0.17, 0.2, 0.25, 0.045, 0.055, 0.03);
    push(0, 0.38, 0.06);
    face(0.25, { iris: "#3d6b1f", lid: "#7a4a2a", mood: 0.55, mouth: hurt > 0.2 ? 4 : 2, blink, s: 0.078, w: 0.07 });
    pop(); pop();
  } else if (i === 4) { // Esporo — plump toadstool family under a wide spotted cap.
    for (const side of [-1, 1]) {
      put("#f1e2bd", F.ball, side * 0.36, 0.1, 0.04, 0.06, 0.1, 0.06);
      put("#9a52c4", F.cap, side * 0.36, 0.13, 0.04, 0.13, 0.12 + breathe * 0.008 * side, 0.12);
    }
    put("#f4e6c4", F.ball, 0, 0.26, 0, 0.21, 0.27, 0.19);
    put("#e3cfa0", F.ball, 0, 0.47, -0.01, 0.17, 0.05, 0.15);
    const puff = 1 + 0.03 * breathe - 0.18 * wind + 0.2 * a;
    push(0, 0.44, 0, 0, 0, nod * 0.6, 1 + 0.08 * wind - 0.05 * a, puff, 1);
    put(c, F.cap, 0, 0, 0, 0.5, 0.42, 0.44);
    for (let j = 0; j < 7; j++) {
      const ang = -1.2 + j * 0.4, level = j % 2 ? 0.62 : 0.84, radius = j % 2 ? 0.82 : 0.58;
      put("#fff1c9", F.dot, sin(ang) * radius * 0.5, level * 0.42, cos(ang) * radius * 0.44, 0.05 - (j % 3) * 0.008, 0.045, 0.03, 0, ang);
    }
    pop();
    push(0, 0.28, 0.02);
    face(0.19, { iris: "#6a2d94", lid: "#e3cfa0", mood: -0.5, mouth: eager ? 3 : 0, blink, cheeks: true, s: 0.062 });
    pop();
    if (detail > 0) for (let j = 0; j < 4; j++) {
      const age = (t * 0.28 + j * 0.25) % 1;
      put("#e9c8ff", F.glowDot, sin(t + j * 1.7) * 0.36, 0.9 + age * 0.35, 0.05, 0.022 * (1 - age));
    }
  } else if (i === 5) { // Lótus — beaming sun flower: three layers of rounded golden petals.
    for (const side of [-1, 1]) put("#4ea63a", F.broad, side * 0.02, 0.04, 0.04, 0.13, 0.33, 0.2, 0.4, -side * 0.3, -side * (1.2 + sway * 0.07));
    stem("#5aa83c", 0, 0, 0, 0, 0.56, 0, 0.065, 0.055, 0.04 * sway);
    push(0, 0.7, 0, 0, 0, nod + sway * 0.05, 1 + 0.06 * wind);
    const beat = (j: number) => 1 + 0.05 * sin(t * 2.4 + j * 0.9) + 0.14 * wind;
    ring("#f79a12", F.petal, 13, 0.17, 0.25, 0.075, 0.2, -0.28, 0.12, -0.09, beat);
    ring("#ffbe1c", F.petal, 12, 0.16, 0.21, 0.07, 0.18, -0.1, 0.38, -0.04, beat);
    ring("#ffe04a", F.petal, 10, 0.15, 0.14, 0.06, 0.14, 0.12, 0, 0.02, beat);
    put("#f3a530", F.ball, 0, 0, 0, 0.215, 0.215, 0.15);
    push(0, 0, -0.03);
    face(0.2, { iris: "#7a4a1c", lid: "#e08a1c", mood: -0.35, mouth: 1, blink, cheeks: true, s: 0.07, w: 0.06 });
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 4; j++) {
      const ang = t * 0.9 + j * 1.57, lift = wind * 0.2;
      put("#fff4a0", F.star, sin(ang) * (0.5 + lift), 0.72 + cos(ang) * (0.46 + lift), 0.16, 0.03 + 0.03 * wind, 0.03 + 0.03 * wind, 0.03, 0, 0, t);
    }
  } else if (i === 6) { // Presa — a hungry flytrap: hinged jaws, fangs, tongue and stalked eyes.
    leaves("#4d9a30", F.wing, 0.04, 0.3, 0.1, sway, 1.25);
    stem("#4f8f2f", 0, 0, 0, -0.08, 0.5, 0, 0.075, 0.07, -0.12);
    const open = 0.22 + 0.07 * breathe + 0.75 * wind + 0.5 * a;
    push(-0.1, 0.58, 0, -0.1, 0.55, nod * 0.5);
    for (let j = 0; j < 5; j++) put("#3f8a2c", F.wing, 0, 0, -0.03, 0.07, 0.22, 0.1, -0.5, 0, (j - 2) * 0.75 + PI * (j % 2 ? 0 : 0));
    for (const flip of [0, PI]) {
      push(0, 0, -0.06, -open * (flip ? 0.6 : 1), 0, flip);
      put(c, F.jaw, 0, 0, 0, 0.3, flip ? 0.2 : 0.25, 0.52);
      for (let j = 0; j < 7; j++) {
        const ang = 0.25 + j * 0.44;
        put(white, F.cone, cos(ang) * 0.27, 0.005, (sin(ang) + 1) * 0.25, 0.028, 0.085 - (j % 2) * 0.02, 0.028, 0, 0, PI);
      }
      if (!flip) for (const side of [-1, 1]) {
        put("#d81f4c", F.dot, side * 0.13, 0.24, 0.14, 0.07);
        eye(side * 0.13, 0.27, 0.17, 0.075, side, { iris: "#f2c200", lid: "#b3183f", mood: 0.9, blink, look: -0.2 });
      } else {
        put("#ff7d92", F.ball, 0, 0.04, 0.3 + 0.12 * a, 0.12, 0.035, 0.2);
        for (let j = 0; j < 4; j++) put("#ffd0dc", F.dot, (j - 1.5) * 0.11, 0.17, 0.22 + (j % 2) * 0.1, 0.022);
      }
      pop();
    }
    pop();
  } else if (i === 7) { // Nova — a rose bud wound in a spiral, orbited by its own reactor rings.
    stem("#3f6b34", 0, 0, 0, 0.01, 0.5, 0, 0.055, 0.05, 0.04);
    for (let j = 0; j < 4; j++) put("#7b2748", F.cone, (j % 2 ? 1 : -1) * 0.05, 0.12 + j * 0.09, 0, 0.022, 0.07, 0.022, 0, 0, (j % 2 ? -1 : 1) * 1.35);
    for (const side of [-1, 1]) put("#3f7d3a", F.wing, side * 0.03, 0.2, 0.02, 0.07, 0.22, 0.12, 0.3, 0, -side * (1.0 + sway * 0.05));
    push(0.01, 0.52, 0, 0, 0, nod, 1 + 0.08 * wind);
    cup("#3f7d3a", F.leaf, 5, 0.06, 0.16, 0.05, 0.1, 0.9, 0.3, 0.02, false);
    put("#e22763", F.ball, 0, 0.19, 0, 0.21, 0.21, 0.19);
    const bloom = 0.1 * breathe + 0.35 * wind + 0.5 * a;
    cup("#c4124f", F.petal, 6, 0.1, 0.34, 0.12, 0.2, 0.2 + bloom * 0.6, 0.52, 0.04, true, (_j, h) => 0.55 + 0.45 * (1 - cos(h)) / 2);
    cup(c, F.petal, 5, 0.07, 0.36, 0.11, 0.2, 0.08 + bloom * 0.4, 1.1, 0.08, true, (_j, h) => 0.6 + 0.4 * (1 - cos(h)) / 2);
    cup("#ff86ad", F.petal, 3, 0.03, 0.3, 0.09, 0.16, 0.02 + bloom * 0.3, 2.2, 0.16, true);
    put("#eaff6a", F.glow, 0, 0.45 + 0.03 * wind, 0, 0.05 + 0.04 * wind + 0.03 * a);
    for (let j = 0; j < 3; j++) {
      push(0, 0.2, 0, 1.25, t * (0.9 + wind * 3) + j * 2.09, (j - 1) * 0.7);
      put("#f2ff7a", F.ring, 0, 0, 0, 0.36 + 0.05 * a, 0.36 + 0.05 * a, 0.5);
      put("#fbffb0", F.glowDot, 0.36 + 0.05 * a, 0, 0, 0.028);
      pop();
    }
    push(0, 0.19, 0.02);
    face(0.2, { iris: "#3fae1f", lid: "#b31650", mood: 0.4, mouth: eager ? 1 : 0, blink, s: 0.066 });
    pop(); pop();
  } else if (i === 8) { // Sombra — a hooded shadow vine bent like a crook, trailing grasping tendrils.
    for (let j = 0; j < 3; j++) {
      const lash = j === 2 ? 0.9 * a + 0.4 * wind : 0;
      push(0, 0.02, 0, 0, (j - 1) * 0.9, 0);
      put("#4a2f6e", F.tendril, 0.03, 0, 0.06, 0.34 + lash * 0.3, 0.36, 0.34, 0, 0, -0.55 - lash + sin(t * 2.2 + j * 2) * 0.18);
      pop();
    }
    stem("#3b2658", 0, 0, 0, -0.14, 0.62, 0, 0.085, 0.075, -0.08);
    stem("#3b2658", -0.14, 0.62, 0, 0.08, 0.93, 0, 0.075, 0.065, -0.14, 0, 5);
    push(0.08, 0.9, 0.02, 0, 0, -0.5 + nod);
    for (let j = -2; j <= 2; j++) put(j % 2 ? "#2d1c45" : "#4a2f6e", F.torn, j * 0.07, 0.1, -0.09, 0.09, 0.44 - abs(j) * 0.04, 0.16, -0.1, 0, PI + j * 0.36 + sin(t * 1.8 + j) * 0.07);
    put("#2f1e49", F.ball, 0, 0, 0, 0.2, 0.22, 0.18);
    put("#55377d", F.cone, 0, 0.14, -0.03, 0.17, 0.26, 0.15, -0.3, 0, 0.35);
    push(0, -0.01, 0.01);
    face(0.185, { glow: "#cdb4ff", mood: 0.8, blink, s: 0.06, mouth: eager ? 1 : 0 });
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 3; j++) {
      const age = (t * 0.35 + j * 0.33) % 1;
      put("#9870ed", F.glowDot, -0.25 + j * 0.2, 0.2 + age * 0.4, 0.15, 0.02 * (1 - age));
    }
  } else if (i === 9) { // Dragão — snapdragon turned wyvern: long snout, horns, leaf wings and a fiery tail.
    for (const side of [-1, 1]) {
      const flap = sin(t * 4.2) * 0.22 + 0.5 * wind - 0.3 * a;
      put("#5fae3a", F.wing, side * 0.12, 0.42, -0.14, 0.2, 0.5, 0.2, -0.1, -side * 0.3, -side * (0.8 + flap));
      put("#3f8a2c", F.ball, side * 0.13, 0.07, 0.03, 0.09, 0.07, 0.12);
    }
    push(0, 0, 0, 0, 0, 0);
    put("#4f9a35", F.tendril, -0.14, 0.14, -0.06, 0.34, 0.32, 0.3, 0, 0, 1.9 + breathe * 0.08);
    put("#ff8a1f", F.flame, -0.47, 0.27 + breathe * 0.02, -0.06, 0.05, 0.14 + 0.03 * sin(t * 9), 0.05);
    pop();
    put("#4f9a35", F.ball, 0, 0.3, 0, 0.24, 0.27, 0.21);
    put("#f4e39a", F.ball, 0.02, 0.27, 0.1, 0.16, 0.2, 0.13);
    stem("#4f9a35", 0, 0.48, 0, 0.06, 0.74, 0.02, 0.1, 0.09, -0.04, 0, 3);
    push(0.07, 0.84, 0.03, 0, 0.5, nod);
    put("#58a83a", F.ball, 0, 0, 0, 0.19, 0.17, 0.18);
    const gape = 0.08 + 0.5 * wind + 0.4 * a;
    put("#64b340", F.ball, 0, -0.02 + gape * 0.04, 0.17, 0.13, 0.085, 0.16, -gape * 0.5);
    put("#f4e39a", F.ball, 0, -0.09 - gape * 0.03, 0.14, 0.11, 0.05, 0.14, gape);
    if (gape > 0.2) put("#ffb02e", F.flame, 0, -0.06, 0.26, 0.05, 0.12 + 0.2 * a, 0.05, 1.5);
    for (const side of [-1, 1]) {
      put("#2a1730", F.dot, side * 0.045, 0.02, 0.325, 0.014);
      put("#f2c64a", F.cone, side * 0.1, 0.12, -0.05, 0.035, 0.2, 0.035, -0.5, 0, -side * 0.35);
      put("#5fae3a", F.leaf, side * 0.17, 0.02, -0.05, 0.04, 0.15, 0.08, 0, 0, -side * 1.5);
      eye(side * 0.1, 0.07, 0.11, 0.062, side, { iris: "#ffb000", lid: "#3f8a2c", mood: 0.8, blink, look: 0 });
    }
    for (let j = 0; j < 3; j++) put("#f2c64a", F.cone, 0, 0.15 - j * 0.02, -0.08 - j * 0.06, 0.03, 0.08, 0.03, -0.8);
    pop();
  } else if (i === 10) { // Cristal — fern of arching fronds strung with crystal leaflets around a gem heart.
    for (let j = 0; j < 4; j++) put(j % 2 ? "#bff8ff" : "#49b9c4", F.gem, -0.24 + j * 0.16, 0, 0.1 - (j % 2) * 0.06, 0.07, 0.14 + (j % 2) * 0.06, 0.07, 0, 0, 0.3 - j * 0.2);
    for (let j = 0; j < 4; j++) {
      const side = j % 2 ? 1 : -1, reach = j < 2 ? 0.5 : 0.3, rise = j < 2 ? 0.86 : 1.12;
      const bend = sway * 0.03 * side + 0.05 * hurt;
      let px = side * 0.06, py = 0.3;
      for (let k = 1; k <= 6; k++) {
        const s = k / 6, x = side * (0.06 + reach * sin(s * 1.9) + bend * s), y = 0.3 + (rise - 0.3) * sin(s * 2.25) / sin(2.25) * (1 - 0.35 * s * s);
        span("#2f8f86", F.seg, px, py, -0.03, x, y, -0.03, 0.022);
        const leaf = 0.12 * (1 - s * 0.6);
        for (const d of [-1, 1]) put(k % 2 ? "#d4fbff" : c, F.shard, x, y, -0.03, 0.028, leaf, 0.028, 0, 0, -side * (0.5 + s * 1.6) + d * 1.0);
        px = x; py = y;
      }
    }
    put("#2f8f86", F.ball, 0, 0.2, 0, 0.15, 0.2, 0.14);
    push(0, 0.3, 0.02, 0, 0, nod * 0.5);
    put("#8ff0f7", F.gem, 0, 0, 0, 0.2, 0.38 + 0.02 * breathe, 0.17, 0, t * 0.2);
    put("#e8ffff", F.shard, 0, 0.02, 0, 0.23, 0.43, 0.2, 0, 0.5 + t * 0.2);
    push(0, 0.16, 0.03);
    face(0.17, { iris: "#12909e", lid: "#49b9c4", mood: 0.2, mouth: hurt > 0.2 ? 4 : 0, blink, s: 0.058 });
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 3; j++) put("#ffffff", F.star, sin(j * 2.2 + 1) * 0.36, 0.5 + j * 0.2, 0.2, 0.03 * max(0, sin(t * 2.5 + j * 2)), 0.03 * max(0, sin(t * 2.5 + j * 2)), 0.02);
  } else if (i === 11) { // Lava — a squat basalt pumpkin with a furnace grin and a curly vine.
    put("#ffb52e", F.glow, 0, 0.03, 0.02, 0.42, 0.035, 0.3);
    push(0, 0.33, 0, 0, 0, nod * 0.3, 1 + 0.03 * breathe + 0.08 * wind, 1 - 0.03 * breathe, 1);
    put("#c23a1a", F.pumpkin, 0, 0, 0, 0.42, 0.32, 0.36);
    for (let j = -2; j <= 2; j++) put("#ffa32a", F.glowDot, j * 0.17, 0.2 + 0.06 * sin(t * 2 + j * 2), 0.3 - abs(j) * 0.07, 0.022, 0.05 + 0.02 * sin(t * 3 + j), 0.02);
    const grin = 1 + 0.5 * wind + 0.7 * a;
    put("#ffc531", F.glow, 0, -0.1, 0.31, 0.19, 0.055 * grin, 0.06);
    for (let j = -2; j <= 2; j++) put("#7a2412", F.cone, j * 0.07, -0.05 - (j % 2 ? 0.1 : 0), 0.36, 0.03, 0.06, 0.025, 0, 0, j % 2 ? 0 : PI);
    for (const side of [-1, 1]) eye(side * 0.15, 0.1, 0.27, 0.085, side, { iris: "#ff7a00", lid: "#8a2714", mood: 0.9, blink });
    put("#4f8f2f", F.seg, 0, 0.27, 0, 0.05, 0.1, 0.05, 0, 0, 0.2);
    put("#5fae3a", F.tendril, 0.01, 0.35, 0, 0.16, 0.2, 0.16, 0, t * 0.6, 0.2 + sway * 0.1);
    put("#5fae3a", F.broad, -0.02, 0.33, 0.02, 0.09, 0.22, 0.14, 0.4, 0, 1.25 + sway * 0.05);
    pop();
    if (detail > 0) for (let j = 0; j < 3; j++) {
      const age = (t * 0.6 + j * 0.33) % 1;
      put("#ffb347", F.glowDot, -0.3 + j * 0.3, 0.62 + age * 0.3, 0.2, 0.02 * (1 - age));
    }
  } else if (i === 12) { // Bambu — a trio of jointed canes; the middle one aims a blowpipe.
    for (let k = 0; k < 3; k++) {
      const x = [-0.2, 0, 0.19][k]!, joints = [4, 6, 3][k]!, r = [0.065, 0.085, 0.06][k]!, z = k === 1 ? 0.04 : -0.05;
      const lean = (k - 1) * 0.08 + sway * 0.03 * (k + 1);
      push(x, 0, z, 0, 0, -lean);
      for (let j = 0; j < joints; j++) {
        put(j % 2 ? "#8cc63f" : "#79b536", F.seg, 0, j * 0.19, 0, r, 0.2, r);
        put("#4f8a2a", F.dot, 0, j * 0.19 + 0.195, 0, r * 1.12, 0.018, r * 1.12);
      }
      const top = joints * 0.19;
      for (const side of [-1, 1]) put("#a6dc4a", F.leaf, 0, top - 0.02, 0, 0.04, 0.3, 0.14, 0.2, 0, side * 0.5 + 1.0 + sin(t * 3 + k + side) * 0.12);
      if (k === 1) {
        put("#c62f3a", F.seg, 0, 0.93, 0, r * 1.08, 0.05, r * 1.08);
        put("#c62f3a", F.leaf, -0.07, 0.95, -0.02, 0.03, 0.2, 0.08, 0, 0, 1.9 + sin(t * 4) * 0.2);
        push(0, 0.76, 0.02);
        face(0.105, { iris: "#2f6b1c", lid: "#5f9a2c", mood: 0.7, mouth: eager ? 3 : 2, blink, s: 0.05, spread: 0.055, my: -0.075, w: 0.035 });
        pop();
        span("#d6c27a", F.seg, 0.02, 0.56, 0.12, 0.34 - 0.08 * a, 0.6 + 0.03 * wind, 0.14, 0.035);
        put("#3a2a18", F.dot, 0.34 - 0.08 * a, 0.6 + 0.03 * wind, 0.14, 0.024);
        put("#79b536", F.dot, 0.1, 0.56, 0.13, 0.05);
      }
      pop();
    }
  } else if (i === 13) { // Alma — a hovering ghost lily: a bell of veils, a wisp tail and a halo.
    const hover = 0.06 * breathe + 0.05 * wind;
    put("#b9a2ee", F.puff, 0, 0.03, 0.02, 0.2, 0.025, 0.12);
    push(0, 0.62 + hover, 0, 0, 0, nod);
    put("#cdb8ff", F.tendril, -0.02, -0.14, 0, 0.3, 0.42, 0.26, 0, 0, PI + 0.5 + sway * 0.25);
    cup(c, F.petalGlass, 7, 0.1, 0.46, 0.13, 0.26, -2.35 - 0.12 * breathe - 0.3 * a, 0.2, 0.08, false);
    put("#efe6ff", F.ball, 0, 0.14, 0, 0.2, 0.21, 0.185);
    cup("#f7f0ff", F.petalGlass, 5, 0.08, 0.2, 0.08, 0.14, -2.0, 0.6, 0.2, false);
    for (const side of [-1, 1]) put("#efe6ff", F.puff, side * (0.27 + 0.03 * sin(t * 2 + side)), 0.02 + 0.03 * sin(t * 2.4 + side) + 0.08 * wind, 0.1, 0.055, 0.07, 0.05);
    put("#fff2a8", F.ring, 0, 0.47 + 0.02 * breathe, 0, 0.13, 0.13, 0.3, 1.2);
    push(0, 0.14, 0.01);
    face(0.19, { iris: "#7d54d6", lid: "#cdb8ff", mood: -0.6, mouth: eager ? 3 : 0, blink, cheeks: true, s: 0.064 });
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 3; j++) {
      const age = (t * 0.3 + j * 0.33) % 1;
      put("#e8dcff", F.glowDot, sin(j * 2.1 + t * 0.6) * 0.3, 0.3 - age * 0.25, 0.1, 0.02 * (1 - age));
    }
  } else if (i === 14) { // Musgo — a soft healer mound wearing clovers, toadstools and a glowing bulb.
    push(0, 0, 0, 0, 0, nod * 0.3, 1 + 0.04 * breathe, 1 - 0.04 * breathe + 0.06 * wind, 1);
    for (const side of [-1, 1]) {
      put("#4f9a3f", F.moss, side * 0.27, 0.12, 0.04, 0.17, 0.13, 0.16);
      put("#3f8a38", F.moss, side * 0.14, 0.05, 0.2, 0.09, 0.06, 0.08);
    }
    put("#5fb24c", F.moss, 0, 0.3, 0, 0.36, 0.31, 0.31);
    put("#86d76a", F.moss, 0.1, 0.56, -0.05, 0.16, 0.1, 0.14);
    for (let j = 0; j < 3; j++) put("#3f9a3a", F.petal, -0.2, 0.56, 0.03, 0.035, 0.08, 0.06, 0.7, 0, j * 2.09 + sway * 0.2);
    put("#f1e2bd", F.seg, 0.22, 0.5, 0.05, 0.02, 0.07, 0.02, 0, 0, -0.3);
    put("#e2524a", F.cap, 0.235, 0.54, 0.05, 0.06, 0.06, 0.06, 0, 0, -0.3);
    stem("#6fc04f", -0.02, 0.58, 0, 0.05 + sway * 0.03, 0.82, 0, 0.022, 0.018, -0.05, 0, 3);
    const pulse = 0.065 + 0.012 * breathe + 0.05 * wind + 0.04 * a;
    put("#b6ffc8", F.glow, 0.05 + sway * 0.03, 0.87, 0, pulse);
    ring("#ffffff", F.petal, 5, 0.03, 0.07, 0.03, 0.06, -0.3, t * 0.4, -0.03);
    push(0.05 + sway * 0.03, 0.87, -0.04);
    ring("#ffffff", F.petal, 6, 0.04, 0.09 + 0.03 * wind, 0.035, 0.07, -0.3, t * 0.4, 0);
    pop();
    push(0, 0.3, 0.05);
    face(0.3, { iris: "#2f7d3a", lid: "#4f9a3f", mood: -0.5, mouth: 1, blink, cheeks: true, s: 0.075, spread: 0.12, ey: 0.03, my: -0.11, w: 0.06 });
    pop(); pop();
    if (detail > 0 && (wind > 0 || a > 0)) for (let j = 0; j < 5; j++) put("#b6ffc8", F.glowDot, sin(j * 1.26 + t) * (0.3 + 0.3 * a), 0.87 + cos(j * 1.26 + t) * (0.2 + 0.2 * a), 0.1, 0.02);
  } else if (i === 15) { // Ácido — a pitcher plant: bellied flask, hinged lid and dripping feeder arms.
    for (const side of [-1, 1]) {
      const reach = 0.2 * sin(t * 1.9 + side) + 0.5 * wind * side;
      put("#7fb82e", F.tendril, side * 0.14, 0.34, 0, side * 0.3, 0.34, 0.3, 0, 0, side * (0.15 + reach * 0.3) * -1);
      const age = (t * 0.7 + side * 0.25 + 1) % 1;
      if (detail > 0) put("#e6ff5a", F.glowDot, side * 0.37, 0.62 - age * 0.3, 0, 0.022 * (1 - age * 0.5), 0.035, 0.022);
    }
    put("#5f9a2a", F.cone, 0, 0.16, 0, 0.1, -0.16, 0.1);
    push(0, 0.15, 0, 0, 0, nod * 0.5, 1 + 0.03 * breathe + 0.08 * wind, 1 - 0.02 * breathe, 1);
    put("#8fc92f", F.ball, 0, 0.24, 0, 0.26, 0.28, 0.23);
    put("#9bd535", F.seg, 0, 0.42, 0, 0.19, 0.2, 0.17);
    put(c, F.ball, 0, 0.62, 0, 0.24, 0.05, 0.21);
    put("#2f4a12", F.dot, 0, 0.645, 0.01, 0.18, 0.025, 0.155);
    put("#eaff5c", F.glow, 0, 0.64 + 0.01 * breathe, 0.01, 0.16, 0.02, 0.135);
    for (let j = 0; j < 5; j++) put("#6a9a1f", F.dot, sin(j * 2.3) * 0.2, 0.12 + (j * 0.37 % 0.3), 0.14 + cos(j * 2.3) * 0.06, 0.03 - j * 0.003, 0.035, 0.015);
    push(0, 0.64, -0.19, 0.5 - 0.9 * wind - 0.8 * a + 0.08 * breathe, 0, 0);
    put("#7fb82e", F.broad, 0, 0, 0, 0.2, 0.42, 0.2, 0, 0, 0);
    put("#b3183f", F.dot, 0, 0.4, 0.02, 0.03);
    pop();
    push(0, 0.26, 0.03);
    face(0.22, { iris: "#4f7a00", lid: "#6fa828", mood: 0.5, mouth: eager ? 4 : 0, blink, s: 0.068 });
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 3; j++) {
      const age = (t * 0.5 + j * 0.33) % 1;
      put("#eaff5c", F.glowDot, -0.1 + j * 0.1, 0.8 + age * 0.22, 0.02, 0.028 * (1 - age));
    }
  } else if (i === 16) { // Titã — an oak brute: barrel chest, mossy pauldrons, boulder fists and an acorn helm.
    for (const side of [-1, 1]) put("#6b4426", F.bark, side * 0.15, 0, 0, 0.12, 0.2, 0.13);
    push(0, 0.16, 0, 0, 0, nod * 0.3);
    put("#a8733f", F.bark, 0, 0, 0, 0.31, 0.56, 0.27);
    put("#d9a964", F.ball, 0, 0.26, 0.17, 0.2, 0.2, 0.1);
    for (const side of [-1, 1]) {
      const slam = side > 0 ? 1.3 * wind - 1.0 * a : 0.5 * hurt;
      put("#4f8f35", F.moss, side * 0.33, 0.5, 0, 0.17, 0.13, 0.17);
      put(c, F.cone, side * 0.36, 0.58, 0, 0.05, 0.13, 0.05, 0, 0, -side * 0.5);
      push(side * 0.37, 0.44, 0.03, 0, 0, side * (0.12 * breathe + slam));
      span("#8a5630", F.bark, 0, 0, 0, side * 0.1, -0.24, 0.06, 0.085);
      put("#7a4a2a", F.moss, side * 0.12, -0.31, 0.09, 0.16, 0.15, 0.16);
      for (let j = 0; j < 3; j++) put("#5c351c", F.dot, side * 0.12 + (j - 1) * 0.08, -0.4, 0.2, 0.04);
      pop();
    }
    push(0, 0.6, 0.03);
    put("#b8824a", F.ball, 0, 0, 0, 0.17, 0.15, 0.16);
    put("#6b4426", F.cap, 0, 0.0, -0.01, 0.21, 0.2, 0.2);
    put("#6b4426", F.seg, 0, 0.18, -0.01, 0.025, 0.08, 0.025, 0, 0, 0.3);
    put("#6dbb3c", F.leaf, 0.01, 0.24, -0.01, 0.04, 0.14, 0.08, 0, 0, -1.0 + sway * 0.1);
    face(0.16, { iris: "#8a4a12", lid: "#8a5630", mood: 0.9, mouth: eager || hurt > 0.2 ? 4 : 2, blink, s: 0.052, ey: 0, my: -0.085, w: 0.05 });
    pop(); pop();
  } else if (i === 17) { // Lua — a drowsy moonflower bud asleep in the arms of a glowing crescent.
    for (const side of [-1, 1]) put("#3f5aa8", F.broad, side * 0.02, 0.06, 0.03, 0.09, 0.26, 0.15, 0.35, 0, -side * (1.15 + sway * 0.06));
    stem("#4a63b3", 0, 0, 0, 0.04, 0.5, 0, 0.05, 0.045, 0.08, 0, 5);
    push(0.04, 0.72, 0, 0, 0, nod * 0.7 + 0.1);
    put("#fff3b8", F.crescent, 0.02, 0.02, -0.08, 0.44 + 0.03 * wind, 0.46 + 0.03 * wind, 0.3, 0, 0, 0.25);
    cup("#8f95f5", F.petal, 6, 0.06, 0.34, 0.1, 0.2, 0.12 + 0.05 * breathe + 0.4 * wind, 0.5, -0.14, true, (_j, h) => 0.5 + 0.5 * (1 - cos(h)) / 2);
    put(c, F.ball, 0.03, 0, 0, 0.19, 0.2, 0.175);
    put("#dfe2ff", F.cone, 0.03, 0.14, -0.02, 0.13, 0.2, 0.12, -0.2, 0, -0.5 + sway * 0.08);
    put("#fff3b8", F.star, 0.19, 0.3 + sway * 0.02, -0.02, 0.04, 0.04, 0.04, 0, 0, t);
    push(0.03, 0, 0.01);
    face(0.18, { iris: "#3b3fa8", lid: "#7f86e6", mood: -0.9, mouth: 0, blink: max(blink, 0.45 - 0.45 * wind), cheeks: true, s: 0.062 });
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 3; j++) put("#fff7c9", F.star, 0.3 * sin(j * 2.4 + 0.5) + 0.05, 0.95 + 0.14 * cos(j * 1.9) + 0.03 * sin(t + j), 0.1, 0.035 * (0.6 + 0.4 * sin(t * 2 + j * 2)), 0.035 * (0.6 + 0.4 * sin(t * 2 + j * 2)), 0.03, 0, 0, t * 0.5 + j);
  } else if (i === 18) { // Veneno — a toxic bulb that walks on eight arched vine legs.
    const crouch = 0.03 * breathe - 0.05 * wind + 0.06 * a;
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const h = side * (0.45 + k * 0.6), step = 0.03 * sin(t * 5 + k * 1.6 + side);
      const hx = sin(h) * 0.16, hz = cos(h) * 0.12, kx = sin(h) * 0.4, kz = cos(h) * 0.26, fx2 = sin(h) * 0.56, fz = cos(h) * 0.36;
      span("#8a2a78", F.seg, hx, 0.3 + crouch, hz, kx, 0.5 + step + crouch * 0.5, kz, 0.04);
      put("#c23aa8", F.dot, kx, 0.5 + step + crouch * 0.5, kz, 0.048);
      span("#a8328f", F.cone, kx, 0.5 + step + crouch * 0.5, kz, fx2, 0.0 + max(0, step), fz, 0.04);
    }
    push(0, 0.3 + crouch, 0, 0, 0, nod * 0.4);
    put("#7a2a8a", F.pumpkin, -0.03, 0.26, -0.14, 0.27, 0.27 + 0.02 * breathe, 0.24);
    for (let j = 0; j < 5; j++) put("#d6ff3a", F.glowDot, -0.03 + sin(j * 1.4 - 1) * 0.2, 0.3 + cos(j * 1.9) * 0.13, 0.07 - abs(sin(j * 1.4 - 1)) * 0.1, 0.03 - (j % 2) * 0.008);
    put(c, F.ball, 0, 0.02, 0.06, 0.21, 0.17, 0.19);
    for (const side of [-1, 1]) {
      put(white, F.cone, side * 0.06, -0.08, 0.22, 0.028, 0.1 + 0.03 * a, 0.028, 0.2, 0, PI - side * (0.15 + 0.3 * wind));
      eye(side * 0.19, 0.12, 0.1, 0.035, side, { iris: "#b6e600", lid: "#b02c94", mood: 0.6, blink });
    }
    push(0, 0.02, 0.06);
    face(0.185, { iris: "#b6e600", lid: "#b02c94", mood: 0.75, mouth: eager ? 1 : 2, blink, s: 0.06, ey: 0.05, my: -0.06, w: 0.04 });
    pop(); pop();
    if (detail > 0) for (let j = 0; j < 2; j++) {
      const age = (t * 0.6 + j * 0.5) % 1;
      put("#d6ff3a", F.glowDot, -0.06 + j * 0.12, 0.2 - age * 0.18, 0.5, 0.018, 0.03, 0.018);
    }
  } else if (i === 19) { // Órbita — a ringed seed-planet hovering over a stalk that has come apart.
    put("#5a47b8", F.pumpkin, 0, 0.07, 0, 0.17, 0.09, 0.15);
    for (const side of [-1, 1]) put("#6f8fe0", F.leaf, side * 0.02, 0.1, 0.03, 0.06, 0.2, 0.12, 0.3, 0, -side * 1.25);
    for (let j = 0; j < 3; j++) {
      const lift = 0.02 * sin(t * 2 + j * 1.3);
      put(j % 2 ? "#7d6ae0" : "#5a47b8", F.seg, sin(t * 0.8 + j * 2) * 0.025, 0.2 + j * 0.13 + lift, 0, 0.045 - j * 0.006, 0.09, 0.045 - j * 0.006, 0, 0, sin(t + j) * 0.2);
    }
    for (const side of [-1, 1]) put("#8fa8ff", F.leaf, side * (0.2 + 0.02 * sin(t * 1.5 + side)), 0.36 + 0.03 * sin(t * 1.8 + side * 2), 0, 0.04, 0.13, 0.08, 0.3, 0, -side * 1.2 + sin(t + side) * 0.2);
    push(0, 0.84 + 0.03 * breathe + 0.03 * wind, 0, 0, 0, nod * 0.6);
    put(c, F.ball, 0, 0, 0, 0.215);
    put("#b9a6ff", F.ball, 0, 0.17, -0.02, 0.1, 0.06, 0.09);
    put("#6fe0b0", F.leaf, 0, 0.2, -0.02, 0.035, 0.13, 0.07, 0, 0, 0.5 + sway * 0.1);
    for (let j = 0; j < 2; j++) {
      const r = 0.34 + j * 0.07 + 0.06 * a + 0.03 * wind;
      push(0, 0, 0, 1.22, 0, 0.32 - j * 0.1);
      put(j ? "#ffd27a" : "#d8ccff", F.ring, 0, 0, 0, r, r, 0.6);
      const ang = t * (1.6 - j * 0.5 + 2 * wind) + j * 2;
      put(j ? "#ff9ac4" : "#8ff0ff", F.dot, cos(ang) * r, sin(ang) * r, 0, 0.04 - j * 0.008);
      pop();
    }
    face(0.215, { iris: "#3a2fb8", lid: "#7a5fe0", mood: 0.1, mouth: eager ? 3 : 0, blink, s: 0.07 });
    pop();
  } else if (i === 20) { // Vapor — an orchid kettle: organ-pipe chimneys puffing clouds over broad wing petals.
    for (const side of [-1, 1]) put("#5fae5a", F.leaf, side * 0.02, 0.05, 0.03, 0.08, 0.3, 0.16, 0.35, 0, -side * (1.3 + sway * 0.05));
    stem("#6fba63", 0, 0, 0, 0, 0.5, 0, 0.055, 0.05, -0.04);
    push(0, 0.64, 0, 0, 0, nod, 1 + 0.07 * wind - 0.04 * a);
    for (const side of [-1, 1]) {
      put("#fff6f2", F.petal, side * 0.1, 0.02, -0.06, 0.15, 0.36, 0.3, -0.1, 0, -side * (1.45 + 0.08 * breathe));
      put("#ffd1e4", F.petal, side * 0.08, -0.04, -0.03, 0.09, 0.24, 0.2, 0.1, 0, -side * 2.3);
    }
    put("#f354bd", F.petal, 0, -0.12, 0.06, 0.1, 0.2, 0.22, 0.5, 0, PI);
    put(c, F.ball, 0, 0.03, 0, 0.2, 0.21, 0.185);
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.105, h = [0.2, 0.3, 0.15][j]!;
      put("#d9b8a8", F.seg, x, 0.16, -0.03, 0.043, h, 0.043);
      put("#b98a78", F.dot, x, 0.16 + h, -0.03, 0.05, 0.02, 0.05);
      put("#5a3a36", F.dot, x, 0.165 + h, -0.03, 0.033, 0.016, 0.033);
      if (detail > 0) for (let k = 0; k < 2; k++) {
        const age = (t * (0.45 + 1.2 * a) + j * 0.31 + k * 0.5) % 1;
        put("#ffffff", F.puff, x + sin(t + j + k * 2) * 0.04 * age, 0.2 + h + age * 0.3, -0.03, 0.035 + age * 0.07 + 0.03 * a, 0.03 + age * 0.05, 0.04 + age * 0.05);
      }
    }
    push(0, 0.03, 0.01);
    face(0.19, { iris: "#c2347f", lid: "#f3cfc4", mood: -0.2, mouth: eager ? 3 : 0, blink, cheeks: true, s: 0.064 });
    pop(); pop();
  } else if(i===21){ // Plasma — a thistle urchin bouncing on a spring stalk between two crackling prongs.
    for (const side of [-1, 1]) put("#2f9a7d", F.wing, side * 0.02, 0.04, 0.03, 0.08, 0.26, 0.14, 0.35, 0, -side * (1.2 + sway * 0.05));
    const spring = 0.085 * (1 + 0.1 * breathe - 0.35 * wind + 0.3 * a);
    for (let j = 0; j < 6; j++) put(j % 2 ? "#3fd0a8" : "#27987c", F.dot, sin(j * 1.57) * 0.025, 0.04 + j * spring, cos(j * 1.57) * 0.02, 0.085 - j * 0.004, 0.035, 0.08 - j * 0.004);
    push(0, 0.2 + 6 * spring, 0, 0, 0, nod);
    for (const side of [-1, 1]) {
      span("#27987c", F.cone, side * 0.12, 0.05, -0.04, side * 0.36, 0.34, -0.04, 0.045);
      put("#e6fff8", F.glow, side * 0.37, 0.36, -0.04, 0.035 + 0.02 * wind);
    }
    put(c, F.glow, 0, 0, -0.04, 0.2);
    put("#3fd9b4", F.ball, 0, 0, 0, 0.21);
    for (let j = 0; j < 14; j++) {
      const ang = j * 2.4, tilt = -1.2 + (j / 13) * 1.9, bristle = 1 + 0.25 * wind + 0.35 * a + 0.06 * sin(t * 6 + j);
      push(0, 0, 0, 0, ang, 0);
      put(j % 3 ? "#1f8a70" : "#c8fff0", F.cone, 0, sin(tilt) * 0.17, -cos(tilt) * 0.17, 0.035, 0.15 * bristle, 0.035, -(PI / 2 - tilt));
      pop();
    }
    face(0.21, { iris: "#0f8f7a", lid: "#27987c", mood: 0.7, mouth: eager ? 1 : 0, blink, s: 0.068 });
    if (detail > 0) for (let j = 0; j < 4; j++) {
      const s = (j + 0.5) / 4, jitter = sin(t * 40 + j * 3) * 0.05;
      put("#ffffff", F.glowDot, -0.37 + s * 0.74, 0.36 + sin(s * PI) * (0.1 + 0.1 * wind) + jitter, -0.04, 0.02 + 0.015 * wind);
    }
    pop();
  } else {
    const silva=i===22;
    leaves("#268775",F.leaf,.06,.31,.1,sway);
    put(c,F.ball,0,.35,0,.23,.29,.18);
    for(const side of [-1,1]){
      for(let j=0;j<(silva?3:5);j++){
        put(j%2?c:silva?"#48d7a9":"#773cc7",silva?F.tendril:F.wing,side*(.16+j*.025),.31+j*.045,-.1,.095,.35,.11,0,0,-side*(.45+j*.27+.13*sin(t*3+j)));
      }

    }
    push(.01,.67,0,0,0,nod);
    const petals=silva?9:6;
    for(let j=0;j<petals;j++){
      const a=j*2*PI/petals+.04*sin(t*2);
      put(c,silva?F.petal:F.petalGlass,.24*sin(a),.24*cos(a),-.06,.13,.22,.08,0,0,-a);
    }
    put(silva?"#fff8d9":"#d391ff",F.ball,0,0,0,.26,.24,.22);
    face(.225,{iris:silva?"#16845b":"#ffc43d",lid:c,mood:.2,mouth:eager?1:0,blink,s:.08});
    pop();
  }

  growthAnatomy(i, growth, rank, t);
  pop();
  void trait;
}

/** Body structures that must be present for each species to keep its identity. */
export const speciesTrait = trait;

export function anatomySignature(species: number) {
  const kinds = new Map<number, number>();
  let count = 0, left = 0, right = 0, top = 0;
  renderPlant(species, 0, 0, 0, 0, (_color, kind, matrix) => {
    const e = matrix.elements;
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    count++;
    left = min(left, e[12]!); right = max(right, e[12]!); top = max(top, e[13]!);
  });
  const list = [...kinds].sort((a, b) => a[0] - b[0]).map(([kind, n]) => `${kind}x${n}`).join(".");
  return `${count}:${list}:${left.toFixed(2)}:${right.toFixed(2)}:${top.toFixed(2)}`;
}
