import { glow } from "../world/scene";
type C = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;
export const clamp = (a: number) => Math.max(0, Math.min(1, a));
export const palette = [
  "#ff621b",
  "#65eaff",
  "#ffe84b",
  "#adff56",
  "#a6ff22",
  "#fff6a1",
  "#68f36e",
  "#c555ff",
  "#a77cff",
  "#ff7833",
  "#84fcff",
  "#ff562e",
  "#5edbff",
  "#e3aaff",
  "#48ffab",
  "#9bff43",
  "#f7b936",
  "#ffe788",
  "#bfff24",
  "#db8aff",
  "#88ddff",
  "#f0a3ff",
  "#5dffa0",
  "#a6a3ff",
];
export function leaf(c: C, x: number, y: number, angle: number, len: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(0.55 * len, -0.4 * len, len, 0);
  c.quadraticCurveTo(0.45 * len, 0.27 * len, 0, 0);
  c.fill();
  c.strokeStyle = "#fffa9859";
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(len * 0.88, -0.045 * len);
  c.stroke();
  c.restore();
}
export function vine(
  c: C,
  x: number,
  y: number,
  len: number,
  side: number,
  t: number,
  corrupt = false,
) {
  c.save();
  c.translate(x, y);
  c.scale(side, 1);
  c.rotate(0.08 * sin(t));
  const size = Math.abs(len);
  for (let j = 0; j < 10; j++) {
    const a = j / 10,
      thick = (1 - a) * size * 0.19;
    c.rotate(0.28 * cos(a * 7 + t * 0.5));
    c.fillStyle = corrupt ? "#42122e" : "#513221";
    c.beginPath();
    c.moveTo(-thick * 0.5, 0);
    c.lineTo(-thick * 0.42, -size * 0.11);
    c.lineTo(thick * 0.42, -size * 0.11);
    c.lineTo(thick * 0.5, 0);
    c.fill();
    c.fillStyle = corrupt ? "#fa3a69" : "#99c43f";
    c.fillRect(-thick * 0.35, -size * 0.11, thick * 0.18, size * 0.11);
    if (j % 2 === 0)
      leaf(c, 0, 0, j % 4 ? -2.64 : -0.6, size * 0.22, corrupt ? "#9e2356" : "#70a42e");
    c.translate(0, -size * 0.1);
  }
  c.restore();
}
export function crystal(c: C, x: number, y: number, angle: number, len: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-len * 0.17, 0);
  c.lineTo(0, -len);
  c.lineTo(len * 0.19, -len * 0.18);
  c.lineTo(0, 0);
  c.fill();
  c.fillStyle = "#ffffffb0";
  c.beginPath();
  c.moveTo(-len * 0.17, 0);
  c.lineTo(0, -len);
  c.lineTo(0, -len * 0.17);
  c.fill();
  c.restore();
}
function bolt(
  c: C,
  x: number,
  y: number,
  tx: number,
  ty: number,
  t: number,
  color: string,
  branch = false,
) {
  c.save();
  c.beginPath();
  c.moveTo(x, y);
  for (let j = 1; j <= 10; j++) {
    const a = j / 10,
      px = x + (tx - x) * a + (j === 10 ? 0 : sin(j * 34 + Math.floor(t * 18)) * 11),
      py = y + (ty - y) * a;
    c.lineTo(px, py);
    if (!branch && j % 3 === 0) bolt(c, px, py, px + sin(j) * 40, py - 32, t, color, true);
  }
  c.strokeStyle = color;
  c.shadowColor = color;
  c.shadowBlur = 8;
  c.lineWidth = branch ? 1.8 : 5;
  c.stroke();
  c.strokeStyle = "white";
  c.lineWidth = branch ? 0.65 : 2;
  c.stroke();
  c.restore();
}
export function cloud(c: C, x: number, y: number, r: number, color: string, t: number, n: number) {
  c.save();
  c.globalAlpha *= 0.17;
  for (let k = 0; k < n; k++) {
    const px = x + r * sin(k * 27 + t) * 0.75,
      py = y + r * cos(k * 7.5 + t * 0.4) * 0.4;
    c.fillStyle = color;
    c.beginPath();
    c.arc(px, py, r * (0.25 + 0.14 * sin(k * 31 + t)), 0, PI * 2);
    c.fill();
  }
  c.restore();
}
export function flash(
  c: C,
  x: number,
  y: number,
  r: number,
  color: string,
  q: number,
  ice = false,
) {
  if (q < 0 || q >= 1) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = 1 - q;
  for (let j = 0; j < 16; j++) {
    const a = j * 2.4,
      d = r * (0.2 + q) * (0.8 + 0.3 * cos(j * 21)),
      px = x + cos(a) * d,
      py = y + sin(a) * d * 0.76 + q * q * 16;
    crystal(c, px, py, a + 1.57, r * (ice ? 0.45 : 0.27) * (1 - q), j % 3 === 0 ? "#fff" : color);
  }
  c.restore();
  glow(c, x, y, r, color, 0.86 * (1 - q));
}
// Parameter q is one strike's normalized time on the shared battle clock.
export function cast(
  c: C,
  s: number,
  x: number,
  y: number,
  tx: number,
  ty: number,
  q: number,
  boost: boolean,
  t: number,
) {
  if (q <= 0 || q > 1) return;
  const a = clamp(q / 0.64),
    px = x + (tx - x) * a + sin(a * PI) * 18,
    py = y + (ty - y) * a - 21 * sin(PI * a);
  const color = palette[s]!,
    size = boost ? 42 : 25;
  const cold = s === 1 || s === 20 || s === 10;
  c.save();
  if (q < 0.7) {
    glow(c, px, py, size, color, 0.65);
    if ([2, 12, 21].includes(s)) bolt(c, x, y, px, py, q, color);
    else if (cold) {
      for (let i = -1; i < 2; i++)
        crystal(
          c,
          px + i * 10,
          py,
          Math.atan2(tx - x, y - ty) + i * 0.32,
          size * 0.76 - i * 3,
          color,
        );
    } else if ([4, 15, 18].includes(s)) {
      cloud(c, px, py, size, color, t * 5, 11);
      for (let i = 0; i < 9; i++)
        glow(c, px + sin(t * 3 + i) * size * 0.5, py + cos(i * 7 + t) * 10, 5, "#ccff37", 0.9);
    } else if ([0, 9, 11].includes(s)) {
      c.globalCompositeOperation = "lighter";
      for (let k = 0; k < 14; k++) {
        const tail = k / 14;
        leaf(
          c,
          px + (x - tx) * tail * 0.22 + sin(k * 13 + t * 29) * 6,
          py + (y - ty) * tail * 0.22,
          Math.atan2(y - ty, x - tx) + sin(t * 24 + k) * 0.43,
          size * (1 - tail),
          k < 3 ? "#fff194" : color,
        );
      }
    } else {
      vine(c, px, py, size * 0.84, -1, t * 2);
      for (let j = 0; j < 7; j++) leaf(c, px, py, j * 0.9 + q * 9, 18, color);
    }
  }
  flash(c, tx, ty, size * 1.6, color, (q - 0.6) * 2.5, cold);
  c.restore();
}
export function numberAt(
  c: C,
  value: string,
  x: number,
  y: number,
  age: number,
  color: string,
  size = 20,
) {
  if (age < 0 || age >= 1) return;
  c.save();
  c.globalAlpha = clamp((1 - age) * 3);
  c.textAlign = "center";
  c.font = "900 " + size + "px system-ui";
  c.lineWidth = 4;
  c.strokeStyle = "#170e21";
  c.fillStyle = color;
  c.strokeText(value, x, y - age * 34);
  c.fillText(value, x, y - age * 34);
  c.restore();
}
