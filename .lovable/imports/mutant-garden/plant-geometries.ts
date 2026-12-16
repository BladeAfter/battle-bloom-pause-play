import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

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
  ];
}
