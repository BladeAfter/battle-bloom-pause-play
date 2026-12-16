import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const { sin, cos, PI } = Math;

function lathe(profile: number[][], segments = 14) {
  return new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), segments);
}

function solid(shape: T.Shape, depth = 0.18) {
  const geometry = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.045,
    curveSegments: 8,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function leafShape() {
  return new T.Shape()
    .moveTo(0, -1)
    .bezierCurveTo(-0.9, -0.45, -0.82, 0.48, 0, 1)
    .bezierCurveTo(0.82, 0.48, 0.9, -0.45, 0, -1);
}

function crystal() {
  const positions: number[] = [];
  const ring = Array.from({ length: 6 }, (_, i) => [cos((i * PI) / 3) * 0.72, 0, sin((i * PI) / 3) * 0.72]);
  const top = [0, 1, 0], bottom = [0, -1, 0];
  for (let i = 0; i < 6; i++) {
    const a = ring[i]!, b = ring[(i + 1) % 6]!;
    positions.push(...top, ...a, ...b, ...bottom, ...b, ...a);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function star() {
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -PI / 2 + (i * PI) / 5;
    const radius = i % 2 ? 0.42 : 1;
    const x = cos(a) * radius, y = sin(a) * radius;
    if (!i) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  return solid(shape, 0.16);
}

function crescent() {
  const shape = new T.Shape();
  const points: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -PI * 0.73 + (i / 24) * PI * 1.46;
    points.push([cos(a), sin(a)]);
  }
  for (let i = 24; i >= 0; i--) {
    const a = -PI * 0.61 + (i / 24) * PI * 1.22;
    points.push([0.42 + cos(a) * 0.76, sin(a) * 0.76]);
  }
  points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  return solid(shape, 0.2);
}

function flame() {
  return solid(new T.Shape()
    .moveTo(0, -1)
    .bezierCurveTo(-0.75, -0.45, -0.52, 0.1, -0.18, 0.42)
    .bezierCurveTo(-0.28, 0.85, 0.12, 0.7, 0.22, 1)
    .bezierCurveTo(0.82, 0.25, 0.72, -0.5, 0, -1), 0.16);
}

function wing() {
  return solid(new T.Shape()
    .moveTo(0, -0.9)
    .lineTo(-0.85, -0.35)
    .quadraticCurveTo(-0.55, -0.05, -1, 0.25)
    .quadraticCurveTo(-0.48, 0.25, -0.62, 0.78)
    .quadraticCurveTo(-0.15, 0.45, 0, 1)
    .quadraticCurveTo(0.4, 0.25, 0.28, -0.3)
    .closePath(), 0.12);
}

function jaw() {
  return solid(new T.Shape()
    .moveTo(-0.9, -0.55)
    .lineTo(0.85, -0.28)
    .lineTo(1, 0.12)
    .lineTo(0.45, 0.25)
    .lineTo(0.22, 0.65)
    .lineTo(-0.05, 0.28)
    .lineTo(-0.38, 0.62)
    .lineTo(-0.55, 0.18)
    .lineTo(-0.9, 0.4)
    .closePath(), 0.3);
}

function rock() {
  const geometry = new T.SphereGeometry(1, 10, 7);
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const distortion = 0.88 + 0.1 * sin(x * 7 + y * 5) + 0.06 * cos(z * 9 - y * 4);
    positions.setXYZ(i, x * distortion, y * (0.93 + 0.08 * cos(x * 6)), z * distortion);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Shared low-poly solids are assembled into species-specific authored silhouettes. */
function riotShield() {
  const s = new T.Shape();
  s.moveTo(-0.82, 0.95);
  s.lineTo(0.82, 0.95);
  s.lineTo(1, 0.7);
  s.lineTo(0.82, -0.58);
  s.quadraticCurveTo(0.58, -0.9, 0, -1.05);
  s.quadraticCurveTo(-0.58, -0.9, -0.82, -0.58);
  s.lineTo(-1, 0.7);
  s.closePath();
  const geometry = new T.ExtrudeGeometry(s, {
    steps: 1,
    depth: 1.1,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 2,
    curveSegments: 5,
  });
  geometry.translate(0, 0, -0.55);
  return geometry;
}

export function plantForms() {
  return [
    lathe([[0, -1], [0.62, -0.8], [0.92, -0.42], [1, 0], [0.91, 0.48], [0.64, 0.82], [0, 1]]),
    lathe([[0, -1], [0.55, -0.87], [1, -0.45], [0.9, 0.15], [0.55, 0.65], [0, 1]]),
    new RoundedBoxGeometry(2, 2, 2, 2, 0.24),
    lathe([[0, -1], [0.52, -0.9], [0.87, -0.48], [1, 0.22], [0.87, 0.7], [0.4, 0.95], [0, 1]]),
    lathe([[0, -1], [0.9, -0.84], [1, -0.45], [0.79, 0.16], [0.42, 0.68], [0, 1]]),
    solid(leafShape(), 0.14),
    crystal(),
    lathe([[0, -0.45], [0.88, -0.38], [1, -0.1], [0.83, 0.4], [0.45, 0.85], [0, 1]], 18),
    jaw(),
    wing(),
    new T.TorusGeometry(0.72, 0.12, 8, 28),
    lathe([[0, -1], [0.72, -0.96], [0.78, -0.72], [0.62, -0.62], [0.66, 0.62], [0.82, 0.72], [0.76, 0.96], [0, 1]], 12),
    crescent(),
    star(),
    flame(),
    rock(),
    lathe([[0, -1], [0.45, -0.5], [0.72, 0.1], [0.4, 0.72], [0, 1.2]], 12),
    lathe([[0, -1], [0.55, -0.88], [0.62, -0.45], [0.25, 0.2], [0.08, 0.8], [0, 1]], 10),
    solid(new T.Shape().moveTo(0, 1).lineTo(-0.8, -0.8).quadraticCurveTo(0, -0.45, 0.8, -0.8).closePath(), 0.12),
    riotShield(),
    new RoundedBoxGeometry(2, 2, 2, 2, 0.16),
    new RoundedBoxGeometry(2, 2, 2, 1, 0.1),
    new RoundedBoxGeometry(2, 2, 2, 2, 0.22),
    new RoundedBoxGeometry(2, 2, 2, 1, 0.14),
    ...organicForms(),
  ];
}

/**
 * Organic character solids. Every one carries baked vertex shading (gradients,
 * veins, ambient occlusion) and a `finish` that selects its shared material.
 * Blades, stems and cones pivot at their base (y from 0 to 1) so they can bend and flap.
 */
export type Finish = "gloss" | "satin" | "glass" | "glow" | "ember";
export const F = {
  petal: 24, leaf: 25, flame: 26, ice: 27, broad: 28, wing: 29, torn: 30,
  ball: 31, dot: 32, seg: 33, tendril: 34, cone: 35, cap: 36, bark: 37,
  shard: 38, gem: 39, iris: 40, lid: 41, smile: 42, star: 43, jaw: 44,
  cactus: 45, pumpkin: 46, puff: 47, glow: 48, crescent: 49, petalGlass: 50,
  ring: 51, moss: 52, glowDot: 53,
} as const;

type Shade = number | [number, number, number];
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (a: number, b: number, k: number) => a + (b - a) * clamp(k);

function done(geometry: T.BufferGeometry, finish: Finish, shade?: (x: number, y: number, z: number) => Shade) {
  const position = geometry.getAttribute("position");
  if (!geometry.getAttribute("color")) {
    const values = new Float32Array(position.count * 3).fill(1);
    geometry.setAttribute("color", new T.BufferAttribute(values, 3));
  }
  if (shade) {
    const color = geometry.getAttribute("color");
    for (let i = 0; i < position.count; i++) {
      const value = shade(position.getX(i), position.getY(i), position.getZ(i));
      if (typeof value === "number") color.setXYZ(i, value, value, value);
      else color.setXYZ(i, value[0], value[1], value[2]);
    }
  }
  geometry.userData = { finish };
  return geometry;
}

/** Welds seams and recomputes normals so displaced surfaces stay perfectly smooth. */
function smooth(source: T.BufferGeometry) {
  source.deleteAttribute("uv");
  source.deleteAttribute("normal");
  const geometry = mergeVertices(source, 0.0005);
  geometry.computeVertexNormals();
  return geometry;
}

function outward(geometry: T.BufferGeometry) {
  const index = geometry.getIndex(), position = geometry.getAttribute("position");
  if (!index) return geometry;
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  let volume = 0;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(position, index.getX(i));
    b.fromBufferAttribute(position, index.getX(i + 1));
    c.fromBufferAttribute(position, index.getX(i + 2));
    volume += a.dot(b.cross(c));
  }
  if (volume < 0) {
    const values = index.array;
    for (let i = 0; i < values.length; i += 3) {
      const swap = values[i + 1]!;
      values[i + 1] = values[i + 2]!;
      values[i + 2] = swap;
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

type BladeSpec = {
  outline: (v: number) => number;
  thick: number;
  ridge?: boolean;
  cup?: number;
  fold?: number;
  curl?: (v: number) => number;
  sway?: (v: number) => number;
  shade: (u: number, v: number, front: boolean) => Shade;
  nu?: number;
  nv?: number;
};

/** A closed, thick, cupped and curled sheet: the base of every petal and leaf. */
function blade(spec: BladeSpec, finish: Finish) {
  const nu = spec.nu ?? 6, nv = spec.nv ?? 9;
  const positions: number[] = [], shades: number[] = [], indices: number[] = [];
  const front: number[][] = [], back: number[][] = [];
  const add = (x: number, y: number, z: number, shade: Shade) => {
    positions.push(x, y, z);
    if (typeof shade === "number") shades.push(shade, shade, shade); else shades.push(...shade);
    return positions.length / 3 - 1;
  };
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, half = spec.outline(v);
    const taper = Math.pow(clamp(sin(PI * v) * 2.4), 0.6);
    const rowFront: number[] = [], rowBack: number[] = [];
    for (let i = 0; i <= nu; i++) {
      const u = -1 + (2 * i) / nu;
      const lens = spec.ridge ? 1 - Math.abs(u) : Math.sqrt(Math.max(0, 1 - u * u));
      const depth = spec.thick * lens * taper * Math.min(1, half * 3 + 0.25);
      const x = (spec.sway?.(v) ?? 0) + u * half;
      const z = (spec.curl?.(v) ?? 0) + (spec.cup ?? 0) * u * u * half + (spec.fold ?? 0) * Math.abs(u) * half;
      const id = add(x, v, z + depth, spec.shade(u, v, true));
      rowFront.push(id);
      rowBack.push(depth < 0.0001 ? id : add(x, v, z - depth, spec.shade(u, v, false)));
    }
    front.push(rowFront);
    back.push(rowBack);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = front[j]![i]!, b = front[j]![i + 1]!, c = front[j + 1]![i]!, d = front[j + 1]![i + 1]!;
    indices.push(a, b, d, a, d, c);
    const e = back[j]![i]!, f = back[j]![i + 1]!, g = back[j + 1]![i]!, h = back[j + 1]![i + 1]!;
    indices.push(e, h, f, e, g, h);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return done(geometry, finish);
}

/** A tapered tube that follows a planar path: tendrils, horns, tails and crescents. */
function tube(path: (s: number) => [number, number], radius: (s: number) => number, finish: Finish, rings = 10, sides = 8, flat = 1) {
  const positions: number[] = [], indices: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const s = j / rings;
    const [x, y] = path(s);
    const [x0, y0] = path(Math.max(0, s - 0.02)), [x1, y1] = path(Math.min(1, s + 0.02));
    const length = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = (y1 - y0) / length, ny = -(x1 - x0) / length, r = radius(s);
    for (let k = 0; k < sides; k++) {
      const a = (k * 2 * PI) / sides;
      positions.push(x + nx * cos(a) * r, y + ny * cos(a) * r, sin(a) * r * flat);
    }
  }
  const [sx, sy] = path(0), [ex, ey] = path(1);
  positions.push(sx, sy, 0, ex, ey, 0);
  const start = (rings + 1) * sides, end = start + 1;
  for (let j = 0; j < rings; j++) for (let k = 0; k < sides; k++) {
    const a = j * sides + k, b = j * sides + ((k + 1) % sides), c = a + sides, d = b + sides;
    indices.push(a, b, d, a, d, c);
  }
  for (let k = 0; k < sides; k++) {
    indices.push(start, (k + 1) % sides, k);
    indices.push(end, rings * sides + k, rings * sides + ((k + 1) % sides));
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return done(outward(geometry), finish);
}

function spin(profile: number[][], segments: number, samples = 0) {
  const points = profile.map(([x, y]) => new T.Vector2(x, y));
  const curve = samples ? new T.SplineCurve(points).getPoints(samples).map((point) => new T.Vector2(Math.max(0, point.x), point.y)) : points;
  return outward(smooth(new T.LatheGeometry(curve, segments)));
}

function displaced(source: T.BufferGeometry, factor: (angle: number, y: number, x: number, z: number) => number) {
  const position = source.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const k = factor(Math.atan2(z, x), y, x, z);
    position.setXYZ(i, x * k, y, z * k);
  }
  return smooth(source);
}

function organicForms() {
  const veins = (u: number, v: number) => {
    const rib = Math.abs(u) < 0.1 ? 1.28 : 1;
    const side = 0.5 + 0.5 * cos((v * 1.25 - Math.abs(u) * 0.55) * PI * 9);
    return rib * (0.86 + 0.18 * Math.pow(side, 6)) * mix(1.05, 0.8, Math.abs(u) * Math.abs(u));
  };
  const leafShade = (u: number, v: number, front: boolean) => {
    const k = veins(u, v) * mix(0.72, 1.12, v * 1.4) * (front ? 1 : 0.72);
    return [k * 0.96, k, k * 0.9] as Shade;
  };
  const petalShade = (u: number, v: number, front: boolean) => {
    const streak = 0.94 + 0.08 * cos(u * PI * 3);
    return mix(0.58, 1.16, v * 1.25) * streak * (front ? 1 : 0.7);
  };
  const round = (v: number) => 0.13 * (1 - v) + 0.87 * Math.pow(sin(PI * Math.pow(v, 1.35)), 0.68);
  const petal = (finish: Finish) => blade({
    outline: round, thick: 0.19, cup: 0.3,
    curl: (v) => 0.2 * sin(PI * v) - 0.3 * v * v * v,
    shade: petalShade,
  }, finish);
  const ballShade = (_x: number, y: number) => 0.8 + 0.26 * (y * 0.5 + 0.5);
  const iris = new T.SphereGeometry(1, 18, 5, 0, PI * 2, 0, 1);
  iris.rotateX(PI / 2);
  const irisPosition = iris.getAttribute("position");
  for (let i = 0; i < irisPosition.count; i++) {
    irisPosition.setXYZ(i, irisPosition.getX(i) / 0.84, irisPosition.getY(i) / 0.84, ((irisPosition.getZ(i) - 0.54) / 0.46) * 0.3);
  }
  const smile = new T.TorusGeometry(1, 0.17, 6, 14, PI * 0.75);
  smile.rotateZ(PI * 1.125);
  smile.translate(0, 0.7, 0);
  const starShape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -PI / 2 + (i * PI) / 5, r = i % 2 ? 0.5 : 0.86;
    if (i) starShape.lineTo(cos(a) * r, -sin(a) * r); else starShape.moveTo(cos(a) * r, -sin(a) * r);
  }
  starShape.closePath();
  const star = new T.ExtrudeGeometry(starShape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.2, bevelSegments: 3, curveSegments: 2 });
  star.translate(0, 0, -0.05);
  const jawProfile: number[][] = [];
  for (let k = 0; k <= 8; k++) jawProfile.push([sin((k * PI) / 16), cos((k * PI) / 16)]);
  for (let k = 8; k >= 0; k--) jawProfile.push([0.82 * sin((k * PI) / 16), 0.82 * cos((k * PI) / 16)]);
  const jaw = spin(jawProfile, 18);
  jaw.translate(0, 0, 1);
  jaw.scale(1, 1, 0.5);
  const shard = new T.LatheGeometry([[0, 0], [0.62, 0], [1, 0.24], [0.8, 0.7], [0, 1]].map(([x, y]) => new T.Vector2(x, y)), 6).toNonIndexed();
  shard.deleteAttribute("uv");
  shard.computeVertexNormals();
  const shardShade = (_x: number, y: number) => mix(0.72, 1.25, y);
  return [
    petal("gloss"),
    blade({
      outline: (v) => Math.pow(sin(PI * Math.pow(v, 0.82)), 0.95), thick: 0.07, fold: 0.42,
      curl: (v) => -0.55 * v * v, shade: leafShade, nu: 6, nv: 10,
    }, "satin"),
    blade({
      outline: (v) => Math.pow(sin(PI * Math.pow(v, 0.52)), 0.85), thick: 0.46, cup: 0.12,
      sway: (v) => 0.34 * sin(v * PI * 1.35) * v,
      curl: (v) => 0.16 * sin(PI * v),
      shade: (u, v, front) => mix(0.62, 1.3, v) * (front ? 1 : 0.68) * (0.95 + 0.07 * cos(u * PI * 2)),
      nv: 10,
    }, "ember"),
    blade({
      outline: (v) => 0.1 * (1 - v) + 0.9 * Math.pow(sin(PI * Math.pow(v, 0.9)), 0.8), thick: 0.34, ridge: true, cup: 0.18,
      curl: (v) => 0.12 * sin(PI * v) - 0.18 * v * v,
      shade: (u, v) => mix(0.78, 1.3, v) * (1.12 - 0.3 * Math.abs(u)),
    }, "glass"),
    blade({
      outline: (v) => Math.pow(sin(PI * Math.pow(v, 0.5)), 0.62), thick: 0.06, fold: 0.3,
      curl: (v) => -0.45 * v * v, shade: leafShade, nu: 6, nv: 10,
    }, "satin"),
    blade({
      outline: (v) => Math.pow(sin(PI * Math.pow(v, 0.6)), 0.7) * (0.8 + 0.2 * Math.abs(sin(v * PI * 3.5))), thick: 0.05, fold: 0.2,
      curl: (v) => 0.3 * sin(PI * v), shade: leafShade, nu: 6, nv: 14,
    }, "satin"),
    blade({
      outline: (v) => Math.pow(sin(PI * Math.pow(v, 0.7)), 0.8) * (0.7 + 0.3 * Math.abs(sin(v * PI * 5))), thick: 0.06,
      curl: (v) => 0.28 * sin(PI * v * 1.6), sway: (v) => 0.12 * sin(v * PI * 2),
      shade: (u, v, front) => mix(0.6, 1.1, v) * (front ? 1 : 0.7), nv: 14,
    }, "satin"),
    done(new T.SphereGeometry(1, 22, 15), "gloss", ballShade),
    done(new T.SphereGeometry(1, 10, 7), "gloss", ballShade),
    done(spin([[0, 0], [0.72, 0.015], [1, 0.1], [1, 0.9], [0.72, 0.985], [0, 1]], 10), "satin", (_x, y) => 0.86 + 0.18 * y),
    done(tube((s) => {
      const a = s * 1.3;
      return [(1 - cos(a)) * 0.98, sin(a) * 1.04];
    }, (s) => 0.2 * Math.pow(1 - s, 0.75) + 0.012, "satin"), "satin", (_x, y) => 0.84 + 0.24 * y),
    done(spin([[0, 0], [0.9, 0.01], [1, 0.08], [0.82, 0.34], [0.5, 0.68], [0.17, 0.94], [0, 1]], 10), "gloss", (_x, y) => 0.82 + 0.3 * y),
    done(spin([[0, 0.2], [0.34, 0.17], [0.66, 0.1], [0.88, 0], [1, 0.1], [0.97, 0.32], [0.84, 0.6], [0.6, 0.84], [0.3, 0.97], [0, 1]], 22, 22), "gloss",
      (x, y, z) => (y < 0.16 && Math.hypot(x, z) < 0.92 ? 1.25 + 0.2 * cos(Math.atan2(z, x) * 22) : mix(0.84, 1.1, y))),
    done(displaced(new T.LatheGeometry([[0, 0], [1.12, 0], [0.98, 0.1], [0.9, 0.3], [0.86, 0.72], [0.84, 0.93], [0.7, 1], [0, 1]].map(([x, y]) => new T.Vector2(x, y)), 22),
      (a, y) => 1 + 0.07 * sin(a * 7 + sin(y * 6) * 0.9) + 0.035 * sin(a * 13 + y * 9)), "satin",
      (x, y, z) => {
        const a = Math.atan2(z, x), radius = Math.hypot(x, z);
        if (y > 0.985) return 1.25 + 0.22 * cos(radius * 26);
        return (0.72 + 0.34 * (0.5 + 0.5 * sin(a * 7 + sin(y * 6) * 0.9))) * mix(0.8, 1.06, y);
      }),
    done(shard, "glass", shardShade),
    done(shard.clone(), "gloss", shardShade),
    done(iris, "gloss", (x, y) => (Math.hypot(x, y) > 0.8 ? 0.34 : mix(1.3, 0.62, y * 0.5 + 0.5))),
    done(new T.SphereGeometry(1, 16, 7, 0, PI * 2, 0, PI / 2), "gloss", (_x, y) => (y < 0.1 ? 0.5 : 0.92 + 0.12 * y)),
    done(smile, "gloss"),
    done(star, "glow"),
    done(jaw, "gloss", (x, y, z) => (Math.hypot(x, y, (z - 0.5) * 2) < 0.9 ? [0.52, 0.2, 0.26] : mix(0.82, 1.12, y))),
    done(displaced(new T.LatheGeometry([[0, 0], [0.8, 0.02], [1, 0.13], [1, 0.8], [0.86, 0.93], [0.5, 0.99], [0, 1]].map(([x, y]) => new T.Vector2(x, y)), 32),
      (a) => 1 + 0.08 * cos(a * 8)), "satin", (x, y, z) => (0.76 + 0.3 * (0.5 + 0.5 * cos(Math.atan2(z, x) * 8))) * mix(0.84, 1.08, y)),
    done(displaced(new T.SphereGeometry(1, 32, 14), (a) => 0.9 + 0.13 * Math.pow(Math.abs(sin(a * 4)), 0.55)), "gloss",
      (x, y, z) => (0.68 + 0.4 * Math.pow(Math.abs(sin(Math.atan2(z, x) * 4)), 0.6)) * mix(0.82, 1.08, y * 0.5 + 0.5)),
    done(new T.SphereGeometry(1, 16, 11), "glass"),
    done(new T.SphereGeometry(1, 18, 12), "glow"),
    done(tube((s) => {
      const a = -1.3 + s * 2.6;
      return [-cos(a), sin(a)];
    }, (s) => 0.36 * Math.pow(sin(PI * s), 0.7) + 0.01, "glow", 16, 10, 0.62), "glow", (x) => 0.9 - 0.14 * x),
    petal("glass"),
    done(new T.TorusGeometry(1, 0.055, 8, 44), "glow"),
    done(displaced(new T.IcosahedronGeometry(1, 3), (_a, y, x, z) => 1 + 0.1 * sin(x * 7 + 1) * sin(y * 8) + 0.07 * cos(z * 9 - y * 5)), "satin",
      (x, y, z) => (0.84 + 0.22 * sin(x * 7 + 1) * sin(y * 8) + 0.1 * cos(z * 9 - y * 5)) * mix(0.74, 1.12, y * 0.5 + 0.5)),
    done(new T.SphereGeometry(1, 8, 6), "glow"),
  ];
}
