import { rarities } from "./genetics.ts";

export const colors = [
  "#ff582d", "#5eeaff", "#f9da37", "#cb9262", "#bf65eb", "#ffbc18",
  "#ed2956", "#ff427b", "#9870ed", "#ff9225", "#73f5ff", "#fb4724",
  "#b1f451", "#d4aeff", "#6ff090", "#caff29", "#be874e", "#a7aaff",
  "#f354bd", "#9476ff", "#fff2ed", "#61ffd7",
];

export type PlantPart = (
  color: string, x: number, y: number, z: number,
  w: number, h?: number, d?: number, angle?: number,
  kind?: number, pitch?: number,
) => void;

const { sin, cos, PI, abs } = Math;
const ink = "#291629", cream = "#fff7d2", leaf = "#32942b", lime = "#a6eb36", gold = "#ffb31c";

function eyes(p: PlantPart, y: number, z: number, spread = 0.12, mood = 0, blink = false, size = 1) {
  for (const side of [-1, 1]) {
    const x = side * spread;
    p("#fff9e8", x, y, z, 0.074 * size, (blink ? 0.014 : 0.092) * size, 0.045 * size, 0, 0);
    p(ink, x - 0.015, y - 0.006, z + 0.047, 0.032 * size, (blink ? 0.012 : 0.052) * size, 0.025 * size, 0, 0);
    if (!blink) p("#fff", x + 0.004, y + 0.022, z + 0.069, 0.012 * size);
    p(ink, x, y + 0.103 * size, z - 0.005, 0.025 * size, 0.085 * size, 0.025 * size, side * (mood ? 0.95 : 0.2), 3);
  }
}

function smile(p: PlantPart, y: number, z: number, happy = false) {
  p(ink, 0, y, z, 0.085, happy ? 0.055 : 0.026, 0.028, 0, 3);
  if (happy) p("#ff8c87", 0, y - 0.025, z + 0.025, 0.046, 0.018, 0.018);
}

function roots(p: PlantPart, color = "#365f27", spread = 0.18) {
  for (const side of [-1, 1]) {
    p(color, side * spread, 0.09, 0.01, 0.1, 0.2, 0.1, -side * 1.08, 17);
    p("#7cba42", side * spread * 0.83, 0.15, 0.06, 0.055, 0.16, 0.045, -side * 0.9, 5);
  }
}

function petals(p: PlantPart, count: number, radius: number, color: string, t: number, kind = 5, width = 0.14, length = 0.26, z = -0.04) {
  for (let j = 0; j < count; j++) {
    const a = (j * 2 * PI) / count + t;
    p(color, sin(a) * radius, cos(a) * radius, z, width, length, 0.07, -a, kind);
  }
}

function growthAnatomy(i: number, growth: number, rank: number, t: number, p: PlantPart) {
  if (growth >= 1) {
    for (let j = -2; j <= 2; j++) p("#68492b", j * 0.12, 0.035, -0.01, 0.033, 0.15 + abs(j) * 0.025, 0.035, j * 0.45, 17);
  }
  if (growth >= 2) {
    const kind = [14, 6, 16, 17, 7, 5, 8, 13, 17, 9, 6, 15, 11, 16, 5, 17, 2, 12, 18, 13, 5, 6][i]!;
    for (const side of [-1, 1]) p(colors[i]!, side * 0.37, 0.42, -0.13, 0.08, 0.19, 0.065, -side * 0.75, kind);
  }
  if (growth >= 3) {
    const kind = i === 9 ? 9 : i === 16 ? 2 : i === 18 ? 18 : 6;
    for (let j = -2; j <= 2; j++) p(rarities[rank]!.color, j * 0.13, 0.92 - abs(j) * 0.06, -0.14, 0.045, 0.16, 0.045, -j * 0.26, kind);
  }
  if (growth >= 4) {
    const kind = [14, 6, 16, 17, 7, 12, 8, 13, 17, 9, 6, 15, 11, 12, 5, 16, 2, 12, 18, 10, 5, 6][i]!;
    for (const side of [-1, 1]) p(rarities[rank]!.color, side * 0.29, 1.07, -0.1, 0.09, 0.23, 0.075, -side * 0.48, kind);
  }
  if (rank >= 3) {
    const kind = [14, 6, 13, 17, 7, 5, 18, 13, 17, 9, 6, 15, 11, 16, 5, 16, 2, 12, 18, 13, 16, 6][i]!;
    for (const side of [-1, 1]) p(rarities[rank]!.color, side * 0.47, 0.7, -0.17, 0.07 + rank * 0.006, 0.17 + rank * 0.015, 0.06, -side * 0.9, kind);
  }
  if (rank >= 5) {
    for (let j = 0; j < rank - 3; j++) {
      const a = t * (0.45 + i * 0.006) + (j * 2 * PI) / (rank - 3);
      p(rarities[rank]!.color, sin(a) * 0.54, 0.69 + cos(a) * 0.42, -0.25, 0.04, 0.09, 0.035, -a, i === 17 ? 12 : 13);
    }
  }
}

/** Every species has its own body plan and movement; only facial marks are shared. */
export function renderPlant(
  i: number, t: number, kick: number, growth: number, rank: number, p: PlantPart,
) {
  const c = colors[i] ?? colors[0]!;
  const a = Math.min(1, kick * 9);
  const blink = sin(t * 2.6 + i * 1.7) > 0.992;
  const breathe = sin(t * (2.1 + (i % 5) * 0.17) + i);

  if (i === 0) { // Brasa — radial volcanic flower with a furnace heart.
    roots(p, "#6e3924");
    p("#39792d", 0, 0.36, 0, 0.09, 0.34, 0.09, breathe * 0.06, 3);
    petals(p, 8, 0.29, "#d82c16", t * 0.025, 14, 0.16, 0.29);
    petals(p, 6, 0.19, "#ff8b1f", -t * 0.04, 14, 0.11, 0.22, 0.03);
    p("#63251c", 0, 0.67, 0.07, 0.26, 0.25, 0.21, 0, 15);
    p("#ffcf3c", 0, 0.65, 0.28, 0.14 + a * 0.04, 0.15 + a * 0.05, 0.065, 0, 4);
    eyes(p, 0.71, 0.3, 0.1, 1, blink, 0.78); smile(p, 0.54, 0.34);
  } else if (i === 1) { // Geada — crystalline orchid, no soft petals.
    for (const side of [-1, 1]) p("#438ba5", side * 0.15, 0.11, 0, 0.08, 0.25, 0.07, -side * 0.75, 6);
    p("#65bfd0", 0, 0.39, 0, 0.1, 0.37, 0.1, 0, 6);
    for (let j = 0; j < 7; j++) {
      const angle = (j * 2 * PI) / 7 + breathe * 0.025 + a * 0.08;
      p(j % 2 ? "#baf7ff" : c, sin(angle) * (0.3 + a * 0.035), 0.72 + cos(angle) * 0.25 + breathe * 0.012, -0.02, 0.11, 0.3 + (j % 3) * 0.04, 0.075, -angle, 6);
    }
    p("#267e9d", 0, 0.67 + breathe * 0.015, 0.09, 0.22, 0.24, 0.17, 0, 6);
    p("#e9ffff", 0, 0.67, 0.25, 0.1, 0.13, 0.04, 0, 6);
    eyes(p, 0.72, 0.27, 0.105, 0, blink, 0.8); smile(p, 0.54, 0.29);
  } else if (i === 2) { // Raio — cactus body, vegetal antennae and suspended charge.
    for (const side of [-1, 1]) {
      p("#3f8c42", side * 0.2, 0.17, 0, 0.13, 0.18, 0.12, side * 0.15, 3);
      p("#4da54b", side * 0.3, 0.52, 0, 0.1, 0.27, 0.1, -side * (0.5 + a * 0.3), 3);
      p("#d8f06b", side * 0.39, 0.68, 0, 0.09, 0.13, 0.09, 0, 16);
      p("#718f2e", side * 0.1, 0.99, 0, 0.035, 0.25, 0.035, side * (0.35 + breathe * 0.08), 17);
      p("#fff075", side * 0.17, 1.19, 0, 0.065, 0.065, 0.065, 0, 13);
    }
    p("#4a9d45", 0, 0.52, 0, 0.25, 0.48, 0.21, 0, 3);
    for (let j = -2; j <= 2; j++) p("#d5e88a", j * 0.075, 0.52, 0.21, 0.015, 0.28, 0.015, 0, 18);
    p("#fff56b", 0, 1.03 + breathe * 0.025, 0.02, 0.14 + a * 0.05, 0.14 + a * 0.05, 0.12, t, 13);
    eyes(p, 0.58, 0.24, 0.11, 1, blink); smile(p, 0.4, 0.27);
  } else if (i === 3) { // Raiz — little living stump with jointed wooden arms.
    for (const side of [-1, 1]) {
      p("#5b3523", side * 0.16, 0.12, 0.03, 0.13, 0.16, 0.14, side * 0.08, 15);
      p("#80502e", side * 0.34, 0.53 + a * 0.05, 0.01, 0.1, 0.3, 0.1, -side * (0.75 + a * 0.3), 17);
      p("#a06a3c", side * 0.49, 0.38, 0.08, 0.12, 0.13, 0.11, 0, 15);
      p("#4b812e", side * 0.17, 0.96, -0.03, 0.12, 0.24, 0.07, -side * 0.7, 5);
    }
    p("#77472b", 0, 0.49, 0, 0.31, 0.44, 0.25, breathe * 0.025, 15);
    p("#a06c3d", 0, 0.51, 0.21, 0.21, 0.34, 0.055, 0, 15);
    p("#4a2c20", 0, 0.84, 0, 0.28, 0.06, 0.22, 0, 7);
    for (let j = 0; j < 3; j++) p("#c28c50", 0, 0.84 + j * 0.012, 0.02, 0.21 - j * 0.045, 0.012, 0.17 - j * 0.035, 0, 10);
    eyes(p, 0.58, 0.28, 0.11, 0, blink); smile(p, 0.37, 0.29);
  } else if (i === 4) { // Esporo — broad mushroom with a colony of small fungi.
    p("#e6d3a6", 0, 0.35, 0, 0.19, 0.36, 0.17, breathe * 0.04, 3);
    p("#794395", 0, 0.77 + breathe * 0.02, 0, 0.47, 0.26 + a * 0.035, 0.38, 0, 7);
    p("#bf65eb", 0, 0.82, 0.04, 0.4, 0.18, 0.31, 0, 7);
    for (let j = 0; j < 7; j++) {
      const angle = j * 2.4;
      p("#ffe7b2", sin(angle) * 0.28, 0.88 + cos(angle) * 0.08, 0.28, 0.045, 0.03, 0.025, 0, 0);
    }
    for (const side of [-1, 1]) {
      p("#d6c393", side * 0.31, 0.17, -0.03, 0.07, 0.16, 0.07, 0, 3);
      p("#8c51a4", side * 0.31, 0.33, -0.03, 0.16, 0.09, 0.13, 0, 7);
    }
    for (let j = 0; j < 4; j++) p("#e9c8ff", sin(t + j) * 0.4, 0.9 + ((t * 0.15 + j * 0.23) % 0.45), -0.1, 0.025, 0.04, 0.025, 0, 0);
    eyes(p, 0.4, 0.18, 0.085, 0, blink, 0.85); smile(p, 0.24, 0.2, true);
  } else if (i === 5) { // Lótus — layered golden flower and solar halo.
    p("#4d8c3c", 0, 0.29, 0, 0.07, 0.3, 0.07, 0, 3);
    for (const side of [-1, 1]) p("#6cae4c", side * 0.25, 0.25, 0, 0.17, 0.31, 0.06, -side * 1.1, 5);
    p("#f6cf54", 0, 0.68, -0.17, 0.43, 0.43, 0.025, t * 0.08, 10);
    petals(p, 12, 0.31, "#f3a928", t * 0.035, 5, 0.13, 0.28);
    petals(p, 10, 0.22, "#fff29a", -t * 0.05, 5, 0.11, 0.22, 0.04);
    petals(p, 7, 0.13, "#fffbd0", t * 0.07, 5, 0.08, 0.17, 0.1);
    p("#ffbf25", 0, 0.68, 0.17, 0.18, 0.19, 0.13, 0, 4);
    eyes(p, 0.7, 0.3, 0.09, 0, blink, 0.75); smile(p, 0.56, 0.32, true);
  } else if (i === 6) { // Presa — articulated carnivorous jaws, teeth and tongue.
    roots(p, "#5c6f27", 0.2);
    p("#4a812f", 0, 0.35, 0, 0.1, 0.35, 0.1, -0.15, 3);
    const open = 0.25 + a * 0.65 + (breathe + 1) * 0.04;
    p("#9c2645", 0, 0.76, 0.04, 0.4, 0.24, 0.28, -open, 8);
    p("#e34862", 0, 0.55, 0.13, 0.38, 0.2, 0.28, open * 0.75, 8);
    for (let j = -2; j <= 2; j++) {
      p(cream, j * 0.11, 0.66 + abs(j) * 0.012, 0.37, 0.035, 0.1, 0.03, PI, 18);
      p(cream, j * 0.11, 0.56, 0.38, 0.033, 0.085, 0.03, 0, 18);
    }
    p("#ff7990", a * 0.13, 0.54, 0.42 + a * 0.13, 0.09, 0.22 + a * 0.08, 0.035, PI / 2, 16);
    eyes(p, 0.91, 0.2, 0.15, 1, blink, 0.9);
  } else if (i === 7) { // Nova — star core wrapped by independently orbiting petals.
    p("#44295f", 0, 0.28, 0, 0.08, 0.28, 0.08, 0, 3);
    p("#ffcf44", 0, 0.68, 0.05, 0.23 + a * 0.05, 0.23 + a * 0.05, 0.18, t * 0.3, 13);
    for (let j = 0; j < 6; j++) {
      const angle = t * (0.45 + a) + (j * 2 * PI) / 6;
      p(j % 2 ? "#ff75bd" : c, sin(angle) * 0.39, 0.68 + cos(angle) * 0.34, -0.03 + sin(angle) * 0.08, 0.12, 0.25, 0.06, -angle, 5);
    }
    p("#fff7c7", 0, 0.68, 0.26, 0.12, 0.12, 0.045, -t * 0.4, 13);
    eyes(p, 0.71, 0.29, 0.095, 0, blink, 0.72); smile(p, 0.57, 0.31);
  } else if (i === 8) { // Sombra — torn ghost leaves and a crown of dark tentacles.
    for (let j = 0; j < 6; j++) {
      const angle = (j * 2 * PI) / 6 + breathe * 0.08;
      p("#432957", sin(angle) * 0.22, 0.25, cos(angle) * 0.08, 0.075, 0.37, 0.06, sin(angle) * 0.35, 17);
    }
    p("#57406f", 0, 0.65 + breathe * 0.035, 0, 0.28, 0.36, 0.2, 0, 4);
    for (const side of [-1, 1]) {
      p("#32243f", side * 0.28, 0.76, -0.05, 0.14, 0.34, 0.05, -side * 0.65, 9);
      p("#a789e8", side * 0.18, 1.0, -0.06, 0.055, 0.2, 0.04, -side * 0.4, 18);
    }
    p("#b99aff", 0, 0.68, 0.22, 0.15, 0.18, 0.035, 0, 16);
    eyes(p, 0.72, 0.25, 0.1, 0, blink, 0.85); smile(p, 0.54, 0.26);
  } else if (i === 9) { // Dragão — leaf-winged vegetable dragon with horns and tail.
    for (const side of [-1, 1]) {
      p("#497c2f", side * 0.16, 0.13, 0.02, 0.12, 0.16, 0.16, 0, 15);
      const flap = sin(t * 5 + side) * 0.18 + a * 0.45;
      p("#75a843", side * 0.41, 0.73, -0.15, 0.31, 0.39, 0.06, -side * (0.55 + flap), 9);
      p("#d2b067", side * 0.17, 1.04, -0.03, 0.055, 0.22, 0.05, -side * 0.4, 18);
    }
    p("#547f32", 0, 0.52, 0, 0.28, 0.39, 0.24, 0, 15);
    p("#7b9c3d", 0, 0.52, 0.24, 0.17, 0.28, 0.05, 0, 5);
    p("#6c963b", 0, 0.86, 0.06, 0.29, 0.24, 0.24, 0, 15);
    p("#89aa45", 0, 0.77, 0.29, 0.24, 0.12, 0.22, -a * 0.2, 8);
    p("#ffce45", 0, 0.76, 0.49 + a * 0.12, 0.07 + a * 0.05, 0.15 + a * 0.14, 0.05, PI / 2, 14);
    p("#5b8736", 0.34, 0.32 + breathe * 0.03, -0.16, 0.09, 0.42, 0.08, -1.0 + breathe * 0.12, 17);
    p("#9aba50", 0.56, 0.21, -0.13, 0.12, 0.19, 0.055, -1.1, 5);
    eyes(p, 0.91, 0.29, 0.12, 1, blink, 0.82); smile(p, 0.73, 0.45);
  } else if (i === 10) { // Cristal — botanical golem with mineral plates and separate arms.
    for (const side of [-1, 1]) {
      p("#315f61", side * 0.17, 0.14, 0, 0.15, 0.17, 0.16, 0, 6);
      p("#397e83", side * 0.4, 0.58 + a * 0.05, 0, 0.17, 0.32, 0.15, -side * (0.35 + a * 0.3), 15);
      p("#80e6e8", side * 0.46, 0.37, 0.08, 0.17, 0.18, 0.15, 0, 6);
    }
    p("#316b70", 0, 0.52, 0, 0.32, 0.4, 0.26, 0, 15);
    for (let j = -2; j <= 2; j++) p(j % 2 ? "#d5ffff" : c, j * 0.13, 0.92 - abs(j) * 0.08, -0.04, 0.09, 0.27, 0.08, -j * 0.2, 6);
    p("#58b9c0", 0, 0.66, 0.12, 0.25, 0.25, 0.19, 0, 6);
    p("#dfffff", 0, 0.54, 0.31, 0.09, 0.14, 0.04, 0, 6);
    eyes(p, 0.72, 0.29, 0.11, 1, blink, 0.78); smile(p, 0.48, 0.31);
  } else if (i === 11) { // Lava — asymmetric volcanic rock creature with magma fissures and fists.
    for (const side of [-1, 1]) {
      p("#4a302c", side * 0.18, 0.13, 0, 0.17, 0.15, 0.18, 0, 15);
      p("#5b332b", side * 0.39, 0.58 - a * 0.08, 0, 0.19, 0.3, 0.18, side * (0.25 + a * 0.6), 15);
      p("#362727", side * 0.43, 0.32 - a * 0.09, 0.13, 0.22, 0.18, 0.2, 0, 15);
      p("#ff7025", side * 0.43, 0.34 - a * 0.09, 0.32, 0.11, 0.035, 0.025, side * 0.25, 14);
    }
    p("#4c2d29", 0, 0.57, 0, 0.37, 0.42, 0.29, breathe * 0.025, 15);
    p("#792f24", 0, 0.61, 0.19, 0.29, 0.31, 0.09, 0, 15);
    for (let j = -2; j <= 2; j++) p(j % 2 ? "#ffb32b" : "#ff5122", j * 0.1, 0.61, 0.29, 0.025, 0.27 - abs(j) * 0.03, 0.025, j * 0.25, 14);
    p("#ff9e28", 0, 0.89, 0.01, 0.16, 0.16, 0.13, 0, 14);
    eyes(p, 0.7, 0.3, 0.12, 1, blink, 0.88); smile(p, 0.48, 0.33);
  } else if (i === 12) { // Bambu — segmented warrior body and a natural spear.
    for (const side of [-1, 1]) p("#47772c", side * 0.14, 0.12, 0, 0.09, 0.17, 0.09, side * 0.12, 11);
    for (let j = 0; j < 4; j++) p(j % 2 ? "#80b93f" : "#6da538", 0, 0.28 + j * 0.19, 0, 0.18 - j * 0.012, 0.115, 0.16, sin(t * 2 + j) * 0.025, 11);
    for (const side of [-1, 1]) {
      p("#7fb642", side * 0.28, 0.63, 0, 0.08, 0.29, 0.07, -side * 0.7, 11);
      p("#b5dc60", side * 0.34, 0.93, -0.03, 0.1, 0.25, 0.045, -side * 0.65, 5);
    }
    p("#76502b", 0.42 + a * 0.14, 0.57, 0.19, 0.035, 0.62, 0.035, -0.15 - a * 0.45, 17);
    p("#d4ed83", 0.54 + a * 0.22, 1.13, 0.19, 0.09, 0.22, 0.045, -0.15 - a * 0.45, 18);
    eyes(p, 0.79, 0.18, 0.09, 1, blink, 0.75); smile(p, 0.64, 0.19);
  } else if (i === 13) { // Alma — floating floral spirit with translucent-looking wisps.
    for (let j = 0; j < 5; j++) {
      const angle = (j * 2 * PI) / 5 + t * 0.18;
      p("#8d75bb", sin(angle) * 0.18, 0.25, cos(angle) * 0.08, 0.07, 0.34, 0.04, sin(angle) * 0.3, 16);
    }
    p("#d8c8ff", 0, 0.67 + breathe * 0.05, 0, 0.24, 0.31, 0.17, 0, 4);
    petals(p, 5, 0.3, "#b79be9", -t * 0.09, 16, 0.12, 0.28);
    p("#f3ebff", 0, 0.68, 0.2, 0.14, 0.16, 0.06, 0, 16);
    for (const side of [-1, 1]) p("#eee5ff", side * 0.34, 0.7 + sin(t * 2 + side) * 0.06, -0.1, 0.06, 0.22, 0.04, -side * 0.8, 16);
    eyes(p, 0.72, 0.26, 0.1, 0, blink, 0.85); smile(p, 0.55, 0.28, true);
  } else if (i === 14) { // Musgo — round moss creature with a tiny ecosystem on its back.
    for (const side of [-1, 1]) p("#385d2d", side * 0.15, 0.1, 0.03, 0.13, 0.1, 0.15, 0, 15);
    p("#447a38", 0, 0.48 + breathe * 0.018, 0, 0.43, 0.4 + breathe * 0.015, 0.34, 0, 15);
    p("#6da744", 0, 0.63, -0.03, 0.39, 0.27, 0.31, 0, 15);
    for (let j = 0; j < 9; j++) {
      const angle = j * 2.4;
      p(j % 2 ? "#9ac754" : "#5c943b", sin(angle) * 0.32, 0.76 + cos(angle) * 0.09, -0.02, 0.07, 0.15, 0.05, sin(angle) * 0.5, 5);
    }
    p("#8c6437", -0.15, 0.98, -0.03, 0.035, 0.24, 0.035, -0.2, 17);
    p("#ffdf72", -0.19, 1.17, -0.03, 0.12, 0.12, 0.06, 0, 13);
    eyes(p, 0.52, 0.34, 0.12, 0, blink); smile(p, 0.33, 0.36, true);
  } else if (i === 15) { // Ácido — living corrosive reservoir held by hooked tentacles.
    for (let j = 0; j < 6; j++) {
      const angle = (j * 2 * PI) / 6;
      p("#547a25", sin(angle) * 0.3, 0.24, cos(angle) * 0.12, 0.065, 0.36, 0.055, sin(angle) * (0.45 + breathe * 0.06), 17);
    }
    p("#779b27", 0, 0.56, 0, 0.32, 0.39, 0.27, 0, 16);
    p("#d8f43f", 0, 0.49 + breathe * 0.02, 0.18, 0.24, 0.25 + breathe * 0.02, 0.12, 0, 16);
    p("#efff8b", 0, 0.41, 0.31, 0.15, 0.08, 0.035, 0, 4);
    for (const side of [-1, 1]) {
      p("#a4c837", side * 0.3, 0.88, 0, 0.08, 0.31, 0.06, -side * 0.5, 17);
      p("#d9f94b", side * 0.4, 1.03, 0.02, 0.12, 0.14, 0.09, 0, 16);
    }
    eyes(p, 0.68, 0.31, 0.11, 1, blink, 0.85); smile(p, 0.55, 0.34);
  } else if (i === 16) { // Titã — giant bark armor, root feet and enormous articulated fists.
    for (const side of [-1, 1]) {
      p("#4f3828", side * 0.23, 0.13, 0, 0.2, 0.16, 0.24, 0, 15);
      p("#65452d", side * 0.45, 0.69 - a * 0.12, 0, 0.2, 0.37, 0.2, side * (0.28 + a * 0.55), 15);
      p("#4c3527", side * 0.49, 0.35 - a * 0.17, 0.16, 0.27, 0.24, 0.25, 0, 2);
      for (let j = -1; j <= 1; j++) p("#967044", side * 0.49 + j * 0.08, 0.24 - a * 0.17, 0.36, 0.045, 0.09, 0.05, 0, 17);
      p("#3c5f2c", side * 0.22, 1.12, -0.04, 0.17, 0.3, 0.08, -side * 0.55, 5);
    }
    p("#5e402c", 0, 0.62, 0, 0.4, 0.48, 0.32, breathe * 0.015, 15);
    for (let j = -1; j <= 1; j++) p("#8c663d", j * 0.25, 0.65, 0.25, 0.13, 0.38, 0.08, -j * 0.08, 2);
    p("#3c2b23", 0, 0.88, 0.06, 0.32, 0.25, 0.25, 0, 15);
    p("#d0a45d", 0, 0.54, 0.37, 0.12, 0.19, 0.04, 0, 6);
    eyes(p, 0.9, 0.3, 0.13, 1, blink, 0.9); smile(p, 0.71, 0.33);
  } else if (i === 17) { // Lua — crescent petals and a suspended celestial seed.
    p("#4b557d", 0, 0.3, 0, 0.07, 0.3, 0.07, 0, 3);
    p("#8995d6", 0, 0.68, -0.16, 0.44, 0.44, 0.025, -t * 0.06, 10);
    petals(p, 7, 0.31, "#b9c2ff", t * 0.035, 12, 0.16, 0.26);
    p("#6572b5", 0, 0.66, 0.06, 0.22, 0.24, 0.17, 0, 4);
    p("#fff6bd", 0, 0.69, 0.26, 0.13 + a * 0.03, 0.13 + a * 0.03, 0.05, t * 0.2, 13);
    for (let j = 0; j < 4; j++) p("#fffbd7", sin(t * 0.5 + j * 1.7) * 0.48, 0.7 + cos(t * 0.4 + j) * 0.42, -0.08, 0.035, 0.055, 0.025, j, 13);
    eyes(p, 0.73, 0.28, 0.1, 0, blink, 0.75); smile(p, 0.54, 0.3, true);
  } else if (i === 18) { // Veneno — eight-legged botanical spider with toxic pollen sacs.
    for (const side of [-1, 1]) for (let j = 0; j < 4; j++) {
      const y = 0.31 + j * 0.12;
      const sway = sin(t * 4 + j + side) * 0.08;
      p("#71385c", side * (0.32 + j * 0.035), y, -0.02, 0.055, 0.34, 0.05, -side * (0.8 + j * 0.14 + sway), 17);
      p("#bc5a91", side * (0.53 + j * 0.035), y - 0.17, 0.02, 0.06, 0.24, 0.05, side * (0.55 + sway), 18);
    }
    p("#6d355e", 0, 0.49, 0, 0.29, 0.33, 0.24, 0, 15);
    p("#f354bd", 0, 0.53, 0.18, 0.21, 0.25, 0.13, 0, 4);
    for (const side of [-1, 1]) {
      p("#bdff4c", side * 0.26, 0.75 + breathe * 0.025, -0.06, 0.13, 0.18, 0.12, 0, 16);
      p("#d78fb9", side * 0.13, 0.96, 0, 0.05, 0.2, 0.04, -side * 0.35, 18);
    }
    eyes(p, 0.59, 0.31, 0.105, 1, blink, 0.78); smile(p, 0.4, 0.33);
  } else if (i === 19) { // Órbita — gravitational heart, broken rings and orbiting seeds.
    p("#433768", 0, 0.29, 0, 0.07, 0.3, 0.07, 0, 3);
    p("#8d76e8", 0, 0.67, 0, 0.25 + a * 0.04, 0.25 + a * 0.04, 0.22, t * 0.2, 4);
    p("#d9ccff", 0, 0.67, 0.24, 0.12, 0.12, 0.04, -t * 0.3, 13);
    p("#b8a4ff", 0, 0.67, -0.05, 0.48, 0.33, 0.045, 0.25, 10, 0.55);
    p("#675099", 0, 0.67, -0.08, 0.37, 0.52, 0.035, -0.45, 10, -0.35);
    for (let j = 0; j < 5; j++) {
      const angle = t * (0.65 + a * 0.6) + (j * 2 * PI) / 5;
      p(j % 2 ? "#e0d5ff" : c, sin(angle) * 0.52, 0.67 + cos(angle) * 0.42, sin(angle * 2) * 0.12, 0.065, 0.12, 0.055, -angle, 16);
    }
    eyes(p, 0.7, 0.29, 0.1, 0, blink, 0.75); smile(p, 0.54, 0.3);
  } else if (i === 20) { // Vapor — kettle orchid with hollow pipes and drifting condensate.
    roots(p, "#47745c");
    p("#5b9b82", 0, 0.4, 0, 0.12, 0.38, 0.1, 0, 3);
    p("#d8f1e8", 0, 0.67, 0.03, 0.3, 0.3, 0.24, 0, 4);
    for (const side of [-1, 1]) {
      p("#8fc7b4", side * 0.31, 0.65, -0.04, 0.09, 0.34, 0.08, -side * 0.55, 11);
      p("#eafff7", side * 0.43, 0.88, -0.02, 0.14, 0.08, 0.12, 0, 10);
      p("#a5d9c8", side * 0.24, 0.36, 0, 0.15, 0.27, 0.055, -side * 0.9, 5);
    }
    for (let j = 0; j < 5; j++) {
      const age = (t * 0.22 + j * 0.2) % 1;
      p("#f4fffc", sin(j * 2.4 + t) * 0.23, 0.98 + age * 0.5, -0.12, 0.05 + age * 0.07, 0.06 + age * 0.08, 0.04, 0, 4);
    }
    eyes(p, 0.7, 0.28, 0.11, 0, blink, 0.85); smile(p, 0.53, 0.3, true);
  } else { // Plasma — split electric thorn with coils instead of petals.
    for (const side of [-1, 1]) p("#267b63", side * 0.16, 0.13, 0, 0.09, 0.2, 0.08, -side * 0.8, 6);
    p("#278c6f", 0, 0.49, 0, 0.24, 0.42, 0.2, 0, 3);
    for (const side of [-1, 1]) {
      p("#43c99c", side * 0.3, 0.63, -0.02, 0.08, 0.38, 0.06, -side * (0.65 + breathe * 0.08), 17);
      p("#8dffdf", side * 0.42, 0.91, -0.03, 0.09, 0.22, 0.07, -side * 0.45, 6);
      p("#d4fff1", side * 0.15, 1.0, 0, 0.05, 0.29, 0.04, -side * 0.3, 18);
    }
    p("#a1ffe1", 0, 0.71, 0.18, 0.16 + a * 0.04, 0.19 + a * 0.04, 0.09, t * 0.5, 6);
    p("#61ffd7", 0, 0.72, -0.05, 0.4, 0.26, 0.035, t * 0.4, 10, 0.5);
    for (let j = 0; j < 3; j++) p("#ecfff8", sin(t * 3 + j * 2) * 0.34, 0.72 + cos(t * 2 + j) * 0.33, 0.26, 0.025, 0.09, 0.02, j, 13);
    eyes(p, 0.57, 0.24, 0.1, 1, blink, 0.8); smile(p, 0.39, 0.27);
  }

  growthAnatomy(i, growth, rank, t, p);
}

export function anatomySignature(species: number) {
  const parts: Parameters<PlantPart>[] = [];
  renderPlant(species, 0, 0, 0, 0, (...part) => parts.push(part));
  const kinds = [...new Set(parts.map((part) => part[8] ?? 0))].sort((a, b) => a - b);
  const xs = parts.map((part) => part[1]), ys = parts.map((part) => part[2]);
  return `${parts.length}:${kinds.join(".")}:${Math.min(...xs).toFixed(2)}:${Math.max(...xs).toFixed(2)}:${Math.max(...ys).toFixed(2)}`;
}
