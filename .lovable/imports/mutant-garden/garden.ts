import * as T from "three";
import { lane, count, enemies, type Game } from "./game.ts";
import { level, rarity } from "./genetics.ts";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { blooms } from "./bloom.ts";
import { colors, muzzle } from "./plant-anatomy.ts";
import { plantForms, type Finish } from "./plant-geometries.ts";
import { renderRiotPolice } from "./riot-zombie.ts";
export { colors };
const { sin, cos, PI } = Math;
export function garden() {
  const canvas = document.querySelector("canvas")!,
    r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }),
    scene = new T.Scene(),
    cam = new T.OrthographicCamera(-6, 6, 4, -4, 0.1, 80);
  cam.position.set(0, 0, 20);
  cam.lookAt(0, 0, 0);
  let sun = new T.DirectionalLight(0xffebbc, 2.25);
  sun.position.set(-5, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6 });
  sun.shadow.normalBias = 0.025;
  scene.add(sun, new T.HemisphereLight(0xfffcef, 0xc68bc2, 1.68));
  const rim = new T.DirectionalLight(0xffeb96, 1.6);
  rim.position.set(4, 5, -4);
  scene.add(rim);
  const forms = plantForms();
  // One shared material per finish keeps the organic plants cheap to draw.
  const environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  const finishes = new Map<Finish, T.Material>();
  function organic(finish: Finish) {
    const cached = finishes.get(finish);
    if (cached) return cached;
    const glass = finish === "glass";
    const material = glass
      ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.64, depthWrite: false, envMap: environment, envMapIntensity: 1 })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: finish === "gloss" ? 0.36 : finish === "satin" ? 0.62 : 0.5, envMap: environment, envMapIntensity: finish === "gloss" ? 0.55 : 0.32 });
    const glow = finish === "glow" ? 0.9 : finish === "ember" ? 0.34 : glass ? 0.2 : 0;
    const edge = finish === "glow" ? 0.3 : glass ? 0.75 : finish === "satin" ? 0.2 : 0.3;
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float plantRim = pow(1.0 - saturate(normal.z), 2.4);
        totalEmissiveRadiance += diffuseColor.rgb * (${glow.toFixed(2)} + plantRim * ${edge.toFixed(2)});`,
      );
    };
    material.customProgramCacheKey = () => "plant-" + finish;
    finishes.set(finish, material);
    return material;
  }
  let obj = new T.Object3D(),
    color = new T.Color();
  function batch(cap: number) {
    let parts = forms.map((geo, kind) => {
      const finish = geo.userData["finish"] as Finish | undefined;
      const material: T.Material = finish ? organic(finish) : kind === 19 || kind === 22
        ? new T.MeshPhysicalMaterial({
            roughness: kind === 19 ? 0.3 : 0.16,
            metalness: 0.05,
            transparent: true,
            opacity: kind === 19 ? 0.68 : 0.52,
            depthWrite: false,
            side: T.DoubleSide,
          })
        : new T.MeshStandardMaterial({
            roughness: kind === 20 ? 0.38 : kind === 21 ? 0.95 : kind === 23 ? 0.82 : 0.53,
            metalness: kind === 20 ? 0.58 : 0,
          });
      let m = new T.InstancedMesh(geo, material, cap);
      m.count = 0;
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.castShadow = kind !== 19 && kind !== 22 && finish !== "glass";
      scene.add(m);
      return m;
    });
    function put(
      c: string,
      x: number,
      h: number,
      z: number,
      w: number,
      b = w,
      d = w,
      tilt = 0,
      kind = 0,
      yaw = 0,
      pitch = 0,
    ) {
      let m = parts[kind];
      if (m.count >= cap) return;
      obj.position.set(x, h, z);
      obj.rotation.set(pitch, yaw, tilt, "YXZ");
      obj.scale.set(w, b, d);
      obj.updateMatrix();
      m.setMatrixAt(m.count, obj.matrix);
      m.setColorAt(m.count++, color.set(c));
    }
    function putMatrix(c: string, kind: number, matrix: T.Matrix4) {
      const m = parts[kind];
      if (!m || m.count >= cap) return;
      m.setMatrixAt(m.count, matrix);
      m.setColorAt(m.count++, color.set(c));
    }
    return {
      put,
      putMatrix,
      clear() {
        parts.forEach((m) => (m.count = 0));
      },
      flush() {
        parts.forEach((m) => {
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        });
      },
    };
  }
  const mesh = batch(4200),
    f = mesh.put;
  // Local frames keep feet anchored at lane depth as the head turns.
  let X = 0,
    Y = 0,
    Z = 0,
    angle = 0,
    size = 1;
  function pose(x: number, y: number, z: number, theta: number, u: number) {
    X = x;
    Y = y;
    Z = z;
    angle = theta;
    size = u;
  }
  function part(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    a = 0,
    k = 0,
    pitch = 0,
  ) {
    f(
      c,
      X + size * (cos(angle) * x + sin(angle) * z),
      Y + y * size,
      Z + size * (z * cos(angle) - x * sin(angle)),
      w * size,
      h * size,
      d * size,
      a,
      k,
      angle,
      pitch,
    );
  }
  const ink = "#291629",
    leaf = "#32942b",
    lime = "#a6eb36",
    cream = "#fff7d2",
    gold = "#ffb31c";
  const {plant, reset} = blooms(scene);
  // Visual-only memory: damage wobble and wilting never touch the deterministic rules.
  type Seen = { cooldown: number; fired: number; i: number; h: number; hurt: number; x: number; y: number; growth: number; rank: number; at: number };
  const seen = new Map<string, Seen>();
  let wilting: Seen[] = [], watched: Game | null = null;
  function infected(
    e: Game["e"][number],
    x: number,
    y: number,
    z: number,
    t: number,
    u: number,
    bite: boolean,
  ) {
    let k = e.k;
    if (k === 7) {
      pose(x, y, z, -0.4, u * 1.13);
      const attack = bite
        ? Math.max(0, e.strike) * 2.6
        : 0;
      renderRiotPolice(
        t + z,
        Math.max(0, e.hit),
        e.shieldMax ? e.shield / e.shieldMax : 0,
        attack,
        0,
        (color, px, py, pz, w, h = w, d = w, angle = 0, kind = 0, pitch = 0) =>
          part(color, px, py, pz, w, h, d, angle, kind, pitch),
      );
      return;
    }
    let walk = sin(t * (bite ? 12 : k === 1 ? 14 : 7) + z),
      skin =
        e.hit > 0
          ? "#ffe5ce"
          : e.ice > 0
            ? "#7be7ff"
            : e.tox > 0
              ? "#a5e44b"
              : "#88bf87",
      coat = [
        "#74328d",
        "#ed5e1b",
        "#476781",
        "#246c8a",
        "#fff4ce",
        "#85254c",
        "#39454e",
        "#244c68",
        "#173f67",
      ][k];
    pose(x, y, z, -0.65, u);
    for (let j of [-1, 1]) {
      let d = j * walk * 0.114;
      part(
        "#353344",
        j * 0.12,
        0.19,
        d,
        0.084,
        0.181,
        0.085,
        -j * 0.13,
        3,
        d * 3,
      );
      part(
        "#452436",
        j * 0.139,
        0.067 + d * 0.28,
        0.05 + d,
        0.123,
        0.078,
        0.19,
        0.03,
        3,
      );
      part(
        "#b47c4d",
        j * 0.14,
        0.034 + d * 0.28,
        0.063 + d,
        0.12,
        0.028,
        0.185,
      );
    }
    let b = 0.383 + 0.033 * Math.abs(walk);
    part(coat, 0, b, 0, 0.229, 0.233, 0.175, 0.1, 3);
    part("#f7ce85", 0, b, 0.15, 0.074, 0.163, 0.037, 0.1, 1);
    if (k === 6) {
      part("#26333d", 0, b + 0.015, 0.145, 0.252, 0.218, 0.071, 0.1, 2);
      part("#829aa2", 0, b + 0.046, 0.215, 0.198, 0.115, 0.025, 0.1, 2);
      part("#c0d0cd", 0, b + 0.079, 0.243, 0.15, 0.022, 0.012, 0.1, 2);
      for (let j of [-1, 1]) {
        part("#526b76", j * 0.225, b + 0.16, 0.015, 0.125, 0.075, 0.14, j * 0.15, 2);
        part("#26333d", j * 0.12, 0.19, 0.087, 0.096, 0.078, 0.042, 0, 2);
      }
    }
    if (k === 8) {
      part("#102c4c", 0, b - 0.14, 0.03, 0.235, 0.038, 0.184, 0.1, 2);
      part("#f4c75c", -0.105, b + 0.075, 0.193, 0.043, 0.055, 0.018, 0.1, 2);
      part("#e9f2ef", 0.082, b + 0.04, 0.194, 0.062, 0.025, 0.015, 0.1, 2);
    }
    for (let j of [-1, 1]) {
      part(
        coat,
        j * 0.214,
        b + 0.025,
        0.065,
        0.094,
        0.188,
        0.091,
        j * 0.4,
        3,
        -1.04,
      );
      part(
        skin,
        j * 0.237,
        b + 0.005 + walk * 0.047,
        0.246,
        0.078,
        0.086,
        0.146,
        0,
        3,
        -1.25,
      );
      for (let a = -1; a <= 1; a++)
        part(
          skin,
          j * 0.237 + a * 0.046,
          b + 0.028 + walk * 0.047,
          0.344,
          0.024,
          0.028,
          0.079,
        );
    }
    if (k === 7 && e.shield > 0) {
      const steel = e.shield < e.shieldMax * 0.35 ? "#9a6e5d" : "#6f9cac";
      part("#263f56", -0.255, b + 0.035, 0.385, 0.285, 0.405, 0.066, -0.08, 2);
      part(steel, -0.255, b + 0.035, 0.45, 0.246, 0.363, 0.024, -0.08, 2);
      part("#b9f1ef", -0.255, b + 0.19, 0.474, 0.158, 0.067, 0.018, -0.08, 2);
      part("#d5e3dd", -0.255, b - 0.075, 0.477, 0.17, 0.025, 0.012, -0.08, 2);
      for (let j of [-1, 1])
        part("#d5e3dd", -0.255 + j * 0.106, b + 0.02, 0.474, 0.018, 0.31, 0.012, -0.08, 2);
    }
    if (k === 8) {
      part("#17202c", 0.32, b - 0.04, 0.36, 0.035, 0.25, 0.035, -0.18, 3);
      part("#8d9ba1", 0.32, b + 0.17, 0.36, 0.047, 0.035, 0.047, -0.18, 2);
    }
    pose(
      x - (bite ? 0.1 * (1 + walk) : 0.041) * u,
      y + (b + 0.331) * u,
      z + 0.049 * u,
      -0.46,
      u,
    );
    part(skin, 0, 0, 0, 0.308, 0.298, 0.26, 0.11, 3);
    for (let j of [-1, 1]) {
      part(skin, j * 0.301, -0.031, 0, 0.075, 0.092, 0.057, j * 0.65, 1);
      part("#4b2941", j * 0.119, 0.02, 0.218, 0.126, 0.129, 0.067);
      part("#fff3bd", j * 0.119, 0.024, 0.248, 0.105, 0.109, 0.064);
      part(ink, j * 0.119 - 0.035, 0.019, 0.303, 0.036, 0.048, 0.021);
      part("#fff", j * 0.119 - 0.029, 0.036, 0.323, 0.011);
      part(
        "#44203f",
        j * 0.133,
        0.137,
        0.234,
        0.033,
        0.125,
        0.04,
        -j * 1.16,
        1,
      );
    }
    part(
      "#462035",
      0,
      -0.138,
      0.222,
      0.141,
      0.072 + (bite ? 0.04 * walk : 0),
      0.038,
      0.16,
    );
    for (let j of [-1, 1])
      part(cream, j * 0.067, -0.113, 0.254, 0.032, 0.046, 0.019, 0.06, 2);
    part("#74965e", 0, -0.055, 0.288, 0.046, 0.038, 0.045);
    if (![6, 7, 8].includes(k))
      for (let j = -2; j <= 2; j++)
        part(
          e.armor ? "#456676" : "#552069",
          j * 0.106,
          0.253 - j * j * 0.014,
          -0.013,
          0.089,
          0.132 + 0.04 * cos(j * 3),
          0.145,
          -j * 0.32 - 0.28,
          1,
        );
    if (k === 6) {
      part("#354b57", 0, 0.23, -0.005, 0.38, 0.205, 0.305, 0, 2);
      part("#8da6ac", 0, 0.058, 0.287, 0.283, 0.083, 0.035, 0, 2);
      part("#182a34", 0, 0.046, 0.323, 0.235, 0.038, 0.018, 0, 2);
      part("#526b76", 0, -0.124, 0.264, 0.147, 0.09, 0.07, 0, 2);
      for (let j of [-1, 1])
        part("#a9bcb9", j * 0.11, -0.123, 0.3, 0.046, 0.055, 0.025, 0, 2);
    } else if (k === 7) {
      part("#263f56", 0, 0.25, -0.01, 0.36, 0.16, 0.29, 0, 2);
      part("#9fd8dc", 0, 0.045, 0.296, 0.282, 0.065, 0.026, 0, 2);
      part("#d5e3dd", 0, 0.276, 0.13, 0.042, 0.04, 0.02, 0, 2);
    } else if (k === 8) {
      part("#102c4c", 0, 0.266, -0.018, 0.34, 0.112, 0.282, 0, 2);
      part("#1d4e78", 0, 0.312, -0.015, 0.278, 0.09, 0.23, 0, 3);
      part("#101c2d", 0, 0.205, 0.207, 0.31, 0.035, 0.145, 0, 2);
      part("#f4c75c", 0, 0.28, 0.233, 0.047, 0.055, 0.018, 0, 2);
    } else if (e.armor)
      part("#668592", 0, 0.227, 0, 0.363, 0.197, 0.289, 0, 4);
    else if (k === 4) {
      part("#ff593b", 0, 0.301, 0.153, 0.148, 0.106, 0.156, 0, 4);
      part("#fff", 0, 0.34, 0.29, 0.041);
    } else
      for (let j of [-1, 1]) {
        part("#ee7e12", j * 0.128, 0.21, 0.15, 0.139, 0.108, 0.078);
        part("#452343", j * 0.128, 0.217, 0.204, 0.094, 0.073, 0.048);
        part(
          "#a376c2",
          j * 0.128 - 0.022,
          0.243,
          0.244,
          0.046,
          0.014,
          0.013,
          0.41,
        );
      }
  }
  function aberration(
    e: Game["e"][number],
    x: number,
    y: number,
    z: number,
    t: number,
    u: number,
    bite: boolean,
  ) {
    const boss = e.k - 9;
    const palette = [
      "#73847b", "#78b84c", "#76d9ef", "#b8d83e", "#f2783c",
      "#c56dba", "#6e8f9e", "#9a4cba", "#8b79ff", "#ed5d9c",
    ];
    const dark = ["#34473f", "#36552c", "#285d77", "#4c5d24", "#733126"][boss % 5]!;
    const body = palette[boss]!;
    const pulse = 1 + sin(t * 4 + boss) * 0.045;
    const walk = sin(t * (bite ? 10 : 4.5) + boss);
    pose(x, y, z, -0.42, u);
    for (const side of [-1, 1]) {
      part(dark, side * 0.18, 0.19, side * walk * 0.08, 0.14, 0.19, 0.15, side * 0.08, 3);
      part("#2b2738", side * 0.19, 0.055, 0.09, 0.18, 0.065, 0.25, 0, 2);
    }
    part(dark, 0, 0.55, 0, 0.37, 0.37, 0.26, 0.06, 3);
    part(body, 0, 0.62, 0.18, 0.29, 0.25, 0.12, 0.06, 4);
    part("#e9ff88", 0, 0.64, 0.29, 0.105 * pulse, 0.13 * pulse, 0.055, 0, 4);
    part("#fff8cf", 0, 0.64, 0.337, 0.045, 0.07, 0.025);
    for (const side of [-1, 1]) {
      part(body, side * 0.38, 0.66, 0.02, 0.15, 0.29, 0.15, side * 0.55, 3);
      part(dark, side * 0.47, 0.39 + walk * 0.03, 0.15, 0.13, 0.24, 0.13, -side * 0.2, 3);
      part(body, side * 0.29, 0.92, -0.04, 0.11, 0.25, 0.12, -side * 0.75, 3);
    }
    part(body, 0, 1.03, 0.025, 0.31, 0.28, 0.26, 0.08, 3);
    for (const side of [-1, 1]) {
      part("#fff2c0", side * 0.12, 1.06, 0.245, 0.095, 0.105, 0.045);
      part(ink, side * 0.12 - 0.025, 1.055, 0.283, 0.035, 0.055, 0.02);
      part("#fff2c0", side * 0.08, 0.89, 0.267, 0.045, 0.075, 0.025, side * 0.2, 2);
    }
    part("#442035", 0, 0.9, 0.25, 0.15, bite ? 0.11 : 0.06, 0.05, 0, 2);
    if (boss === 0) {
      for (const side of [-1, 1]) part("#9aaba0", side * 0.48, 0.25, 0.22, 0.24, 0.16, 0.24, 0, 2);
      part("#5e7068", 0, 1.27, 0, 0.39, 0.08, 0.31, 0, 2);
    } else if (boss === 1) {
      for (const side of [-1, 1]) {
        part("#a6ed4f", side * 0.32, 0.74, -0.2, 0.18, 0.24, 0.18, 0, 4);
        part("#e1ff79", side * 0.32, 0.75, -0.05, 0.07, 0.11, 0.05);
      }
    } else if (boss === 2) {
      for (let j = -2; j <= 2; j++) part("#c5f7ff", j * 0.15, 1.3 - Math.abs(j) * 0.07, -0.04, 0.07, 0.28, 0.07, -j * 0.25, 1);
    } else if (boss === 3) {
      for (const side of [-1, 1]) {
        part("#3c4c46", side * 0.29, 0.75, -0.18, 0.09, 0.4, 0.09, 0, 2);
        part("#d9ff45", side * 0.29, 1.02, -0.18, 0.12, 0.08, 0.12, 0, 4);
      }
    } else if (boss === 4) {
      for (let j = -2; j <= 2; j++) part(j % 2 ? "#ffcb45" : "#672d2b", j * 0.14, 1.26 - Math.abs(j) * 0.06, -0.06, 0.1, 0.22, 0.1, -j * 0.2, 3);
    } else if (boss === 5) {
      for (let j = 0; j < 6; j++) {
        const a = (j * PI) / 3 + t * 0.2;
        part("#ed9bd7", sin(a) * 0.43, 0.67 + cos(a) * 0.42, -0.18, 0.065, 0.28, 0.065, -a, 3);
      }
    } else if (boss === 6) {
      part("#344b5a", 0, 0.64, 0.27, 0.38, 0.31, 0.09, 0, 2);
      for (const side of [-1, 1]) part("#a8c5cf", side * 0.38, 0.86, 0, 0.18, 0.1, 0.24, 0, 2);
      part("#ffdf62", 0, 1.27, 0.03, 0.08, 0.18, 0.08, 0, 2);
    } else if (boss === 7) {
      part("#3f205d", 0, 0.55, -0.22, 0.43, 0.46, 0.08, 0, 2);
      for (let j = -2; j <= 2; j++) part("#ffd45e", j * 0.12, 1.31 - Math.abs(j) * 0.04, 0, 0.055, 0.2, 0.055, -j * 0.15, 2);
    } else if (boss === 8) {
      for (let j = 0; j < 10; j++) {
        const a = (j * 2 * PI) / 10 + t * 0.35;
        part(j % 2 ? "#c6b5ff" : "#5b3e9e", sin(a) * 0.53, 0.7 + cos(a) * 0.53, -0.14, 0.055, 0.12, 0.045, -a, 1);
      }
    } else {
      for (const side of [-1, 1]) {
        part("#a43b76", side * 0.28, 1.15, -0.05, 0.17, 0.17, 0.17, 0, 4);
        part("#fff2c0", side * 0.28, 1.15, 0.1, 0.08, 0.08, 0.04);
        part(ink, side * 0.28, 1.15, 0.135, 0.035, 0.04, 0.02);
      }
    }
    if (e.phase)
      for (let j = 0; j < 8; j++) {
        const a = (j * 2 * PI) / 8 - t;
        part("#ff816e", sin(a) * 0.48, 0.62 + cos(a) * 0.47, 0.22, 0.025, 0.08, 0.025, -a, 1);
      }
  }
  let sx = 1,
    sy = 1,
    center = 0,
    hover = [-1, -1];
  function pick(x: number, y: number) {
    return [
      Math.round((x - innerWidth / 2) / sx + 4),
      Math.round((y - center) / sy + 2),
    ];
  }
  canvas.onpointermove = (e) => (hover = pick(e.clientX, e.clientY));
  canvas.onpointerleave = () => (hover = [-1, -1]);
  const lawn = document.getElementById("lawn")!;
  for (let j = 0; j < 45; j++) lawn.append(document.createElement("i"));
  function draw(g: Game, t: number, q: number, show: boolean) {
    if (show) return;
    reset();
    const w = innerWidth,
      h = innerHeight;
    sx = Math.min(w / 11.61, h / 6.32);
    sy = Math.min(h / 7.87, sx * 1.16);
    center = h * (h > w * 1.36 ? 0.419 : 0.481);
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--base-left", `${w / 2 - 5.8 * sx}px`);
    rootStyle.setProperty("--base-top", `${center - 3.77 * sy}px`);
    rootStyle.setProperty("--base-width", `${1.34 * sx}px`);
    rootStyle.setProperty("--base-height", `${4.45 * sy}px`);
    let ratio = Math.min(devicePixelRatio, [0.85, 1.25, 1.6, 2][q]);
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    ) {
      r.setPixelRatio(ratio);
      r.setSize(w, h, false);
    }
    const v = sy / sx,
      u = Math.min(1, v * 0.907);
    Object.assign(lawn.style, {
      width: 9 * sx + "px",
      height: sy * 5 + "px",
      top: center + "px",
      filter: [
        "none",
        "hue-rotate(65deg) brightness(.65) saturate(.78)",
        "hue-rotate(110deg) saturate(.43) brightness(1.27)",
      ][g.config.biome],
    });
    for (let j = 0; j < 45; j++)
      lawn.children[j].className =
        j % 9 === hover[0] && Math.floor(j / 9) === hover[1] ? "focus" : "";
    Object.assign(cam, {
      left: -w / sx / 2,
      right: w / sx / 2,
      bottom: (center - h) / sx,
      top: center / sx,
    });
    cam.updateProjectionMatrix();
    mesh.clear();
    function shadow(x: number, y: number, z: number, a: number) {
      f("#5b8521", x + 0.018, y, z - 0.43, 0.42 * a, 0.092 * a, 0.03);
      f("#3a5c1a", x, y + 0.013, z - 0.38, 0.29 * a, 0.062 * a, 0.022);
    }
    function hp(x: number, y: number, z: number, val: number, c: string) {
      if (val >= 1 || val <= 0) return;
      f(ink, x, y, z + 0.61, 0.324 * u, 0.033 * u, 0.012, 0, 2);
      f(
        c,
        x + (val - 1) * 0.3 * u,
        y,
        z + 0.64,
        0.3 * val * u,
        0.018 * u,
        0.01,
        0,
        2,
      );
    }
    const environmentColors = [
      "#9b7048", "#6bd68a", "#7fc24c", "#6d8c9c", "#d7b45b",
      "#a8e8ff", "#e66b3d", "#8e9aa8", "#62ffd1", "#b27cff",
    ];
    const environmentColor = environmentColors[g.config.environment]!;
    for (let j = 0; j < 6; j++) {
      const ey = (2.4 - j * 0.92) * v;
      const ez = j * 1.12 + 0.3;
      const ex = 4.75 + (j % 2) * 0.35;
      const height = 0.18 + ((j + g.config.environment) % 3) * 0.12;
      f(environmentColor, ex, ey + height, ez, 0.12 + (j % 2) * 0.05, height, 0.13, j * 0.17, g.config.environment % 5);
      if (g.config.environment === 3 || g.config.environment === 6 || g.config.environment === 7)
        f("#354751", ex + 0.12, ey + height * 2.2, ez, 0.055, height * 0.8, 0.055, 0, 2);
      if (g.config.environment === 2 || g.config.environment === 8 || g.config.environment === 9)
        f(environmentColor, ex - 0.09, ey + height * 1.8, ez + 0.1, 0.045, 0.045, 0.045, 0, 4);
    }
    const baseRatio = g.base.hp / g.base.maxHp;
    const fortification = Math.min(6, g.base.level);
    for (let j = 0; j < fortification; j++) {
      const y = (1.8 - j * 0.68) * v;
      f(g.base.level >= 3 ? "#b8c9a0" : "#9a6a36", -4.93, y, 0.45, 0.07, 0.28 * u, 0.06, j % 2 ? 0.08 : -0.08, 2);
      f(g.base.level >= 5 ? "#d8ef77" : "#dfbd68", -4.93, y + 0.24 * u, 0.49, 0.09, 0.045, 0.07, 0, 2);
    }
    if (g.base.hit > g.t)
      for (let j = 0; j < 12; j++) {
        const a = j * 2.4;
        f(j % 2 ? "#ffcb68" : "#fff1ad", -4.75 + sin(a) * 0.25, cos(a) * 0.38, 1.1, 0.035, 0.12, 0.025, a, 1);
      }
    if (g.base.pulse > g.t)
      for (let j = 0; j < 9; j++)
        f("#c9f06b", -4.82 + j * 0.055, -0.2 + sin(j * 2.1) * 0.4, 1.15, 0.035, 0.16, 0.03, -1.1 + j * 0.2, 1);
    if (baseRatio <= 0.25)
      for (let j = 0; j < 5; j++) {
        const drift = (t * 0.22 + j * 0.17) % 1;
        f(j % 2 ? "#3c453d" : "#596057", -5.15 + sin(j * 4.2) * 0.18, 1.2 + drift * 1.4, 0.2, (0.09 + drift * 0.13) * u, (0.08 + drift * 0.12) * u, 0.07, j, 4);
      }
    if (g.bossCast)
      for (let j = 0; j < 9; j++)
        f(
          g.bossCast.skill === "Erupção" ? "#ff7a32" : "#e8ff63",
          j - 4,
          (1.6 - g.bossCast.row) * v + 0.03,
          g.bossCast.row * 1.65 + 0.35,
          0.34,
          0.035,
          0.04,
          0,
          2,
        );
    if (watched !== g) {
      watched = g;
      seen.clear();
      wilting = [];
    }
    const alive = new Set<string>();
    for (let p of g.p) {
      const x = p.x - 4,
        y = (1.6 - p.y) * v,
        z = p.y * 1.65;
      const key = p.x + "," + p.y;
      let memory = seen.get(key);
      if (!memory || memory.i !== p.i) {
        memory = { cooldown: p.a, fired: -9, i: p.i, h: p.h, hurt: -9, x, y, growth: 0, rank: 0, at: 0 };
        seen.set(key, memory);
      }
      if (p.a > memory.cooldown) memory.fired = t;
      memory.cooldown = p.a;
      if (p.h < memory.h - 0.5) memory.hurt = t;
      Object.assign(memory, { h: p.h, x, y, growth: level(g.genetics, p.i), rank: rarity(g.genetics, p.i) });
      alive.add(key);
      shadow(x, y, z, u);
      plant(
        p.i,
        x,
        y,
        z,
        t,
        Math.max(0, 1 - (t - memory.fired) / 0.24),
        u,
        memory.growth,
        memory.rank,
        { next: p.a - g.t, hurt: Math.max(0, 1 - (t - memory.hurt) / 0.4), detail: q },
      );
      hp(x, y - 0.061 * u, z, p.h / p.m, "#9fff2c");
    }
    for (const [key, memory] of seen)
      if (!alive.has(key)) {
        seen.delete(key);
        wilting.push({ ...memory, at: t });
      }
    wilting = wilting.filter((memory) => t - memory.at < 0.7);
    for (const memory of wilting)
      plant(memory.i, memory.x, memory.y, memory.y / v * -1.65 + 1.6 * 1.65, t, 0, u, memory.growth, memory.rank, { fade: (t - memory.at) / 0.7, detail: 0 });
    for (const fallen of g.fallen) {
      const x = fallen.x - 4;
      const y = (1.6 - fallen.y) * v;
      const z = fallen.y * 1.65 + 0.16;
      pose(x, y, z, -0.4, u * 1.13);
      renderRiotPolice(
        t + z,
        0,
        0,
        0,
        Math.min(1, (g.t - fallen.at) / 0.85),
        (color, px, py, pz, w, h = w, d = w, angle = 0, kind = 0, pitch = 0) =>
          part(color, px, py, pz, w, h, d, angle, kind, pitch),
      );
    }
    for (let e of g.e) {
      const x = e.x - 4,
        y = (1.6 - e.y) * v,
        z = e.y * 1.65 + 0.16,
        a = u * (e.k >= 9 ? 1.28 : e.k === 5 ? 1.43 : 1);
      shadow(x, y, z, a);
      const { burn, slow, freeze, stun } = e.effects;
      const front = z + 1.02;
      if (burn)
        for (let j = -1; j <= 1; j++) {
          const wave = sin(g.t * 19 + j * 4);
          const flameY = y + a * (0.85 + 0.09 * wave - 0.13 * Math.abs(j));
          f("#ff5413", x + j * 0.16 * a, flameY, front, 0.13 * a, (0.22 + 0.05 * wave) * a, 0.06, wave * 0.23, 14);
          if (q)
            f(
              "#ffdf37",
              x + j * 0.16 * a,
              flameY - 0.06 * a,
              front + 0.08,
              0.08 * a,
              0.14 * a,
              0.03,
              wave * 0.23,
              14,
            );
        }
      if (slow || freeze || e.ice > g.t)
        for (let j = -1; j <= 1; j++)
          f(
            j ? "#6ce4ff" : "#ccfaff",
            x + j * 0.19 * a,
            y + a * (freeze ? 0.38 : 0.15),
            front + 0.04,
            0.11 * a,
            (freeze ? 0.46 : 0.17) * a,
            0.06,
            -j * 0.4,
            6,
          );
      if (stun)
        for (let j = 0; j < 3; j++) {
          const angle = g.t * 8 + j * 2.094;
          f(
            "#fff253",
            x + 0.32 * a * cos(angle),
            y + a * (1.12 + 0.1 * sin(angle)),
            front + 0.1,
            0.09 * a,
            0.12 * a,
            0.04,
            angle,
            13,
          );
        }
      const visual = { ...e, hit: e.hit - g.t, ice: slow || freeze ? 1 : e.ice - g.t, tox: e.tox - g.t };
      const biting = e.strike > g.t || g.p.some((p) => p.y === e.y && e.x >= p.x && e.x - p.x < 0.56);
      if (e.k >= 9) aberration(visual, x, y, z, freeze ? 0 : t, a, biting && !freeze && !stun);
      else infected(visual, x, y, z, freeze ? 0 : t, a, biting && !freeze && !stun);
      hp(x, y - 0.065 * u, z, e.h / e.m, "#ff5832");
      if (e.shieldMax > 0) hp(x, y - 0.018 * u, z, e.shield / e.shieldMax, "#67e7ff");
      if (e.hit > g.t)
        for (let j = 0; j < 7; j++)
          f(
            "#fff59a",
            x + 0.38 * sin((j * 6.28) / 7),
            y + 0.5 * u + 0.38 * cos((j * 6.28) / 7),
            z + 0.52,
            0.027,
            0.091,
            0.022,
            (-j * 6.28) / 7,
            1,
          );
    }
    // Short-lived bursts use the existing instanced meshes, never a DOM node per particle.
    for (const b of g.bursts) {
      const age = (g.step - b.at) / 12,
        x = b.x - 4,
        y = (1.6 - b.y) * v + 0.57 * u;
      const z = Math.max(b.y, b.y + b.dy) * 1.65 + 1.1;
      if (b.kind === "electric") {
        if (age > 0.5) continue;
        let px = x,
          py = y;
        for (let j = 1; j <= 6; j++) {
          const wobble = j === 6 ? 0 : 0.08 * sin(j * 4 + g.step);
          const tx = x + (b.dx * j) / 6 + wobble,
            ty = y - (b.dy * v * j) / 6 + wobble;
          const angle = Math.atan2(ty - py, tx - px);
          f(
            "#fcff76",
            (tx + px) / 2,
            (ty + py) / 2,
            z,
            Math.hypot(tx - px, ty - py) / 2 + 0.012,
            0.018,
            0.018,
            angle,
            2,
          );
          px = tx;
          py = ty;
        }
        f("#feff88", x, y, z, 0.19 * (1 - age), 0.26 * (1 - age), 0.04, g.step, 13);
        continue;
      }
      const gold = b.kind === "gold",
        n = q ? 12 : 6,
        radius = (gold ? 0.47 : 1.55) * Math.sqrt(age);
      if (!gold) f("#ed86ff", x, y, z, radius * 1.35, radius * v * 1.35, 0.015, 0, 10);
      for (let j = 0; j < n; j++) {
        const angle = (j * 2 * PI) / n;
        const size = (1 - age) * 0.09;
        f(
          gold ? "#ffe458" : j % 2 ? "#fa93ff" : "#bc79ff",
          x + radius * cos(angle),
          y + radius * sin(angle) * v + (gold ? age * 0.9 : 0),
          z + 0.02,
          size,
          size * 1.6,
          0.03,
          angle + age * 4,
          13,
        );
      }
    }
    for (let b of g.b) {
      const bx = b.x - 4,
        by = (1.6 - b.y) * v + (muzzle[b.i] ?? 0.5) * u,
        bz = b.y * 1.65 + 0.54;
      const hot = [0, 7, 9, 11].includes(b.i);
      for (let j = 0; j < 5; j++)
        f(
          colors[b.i],
          bx - j * 0.068 * u,
          by + 0.019 * sin(t * 28 + j),
          bz - j * 0.02,
          (0.094 - j * 0.014) * u,
          0.134 * u,
          0.06,
          1.57,
          1,
        );
      f(
        hot ? "#ffdc26" : "#e5ffff",
        bx + 0.02,
        by,
        bz + 0.05,
        0.056 * u,
        0.092 * u,
        0.038,
        1.56,
        1,
      );
      if (q > 0)
        for (let j = 0; j < 6; j++) {
          const age = (t * 3 + j * 0.1667) % 1;
          f(
            hot ? "#ffde48" : colors[b.i],
            bx - age * 0.52,
            by + sin(j * 5) * age * 0.19,
            bz,
            0.025 * (1 - age),
            0.052 * (1 - age),
            0.02,
            1.3,
            1,
          );
        }
    }
    const age = g.t + 35 - g.pulse;
    if (g.pulseRow >= 0 && age >= 0 && age < 0.8)
      for (let j = 0; j < 44; j++) {
        const a = j * 2.4 + age * 7;
        f(
          j % 2 ? "#ddff6b" : "#2de9cc",
          -4.8 + age * 14 - j * 0.042,
          (2 - g.pulseRow) * v + sin(a) * 0.35 * u,
          g.pulseRow * 1.65 + 0.7,
          0.04,
          0.14,
          0.035,
          a,
          1,
        );
      }
    if (g.n < count(g))
      for (let j of [-1, 1])
        f(
          "#ff4313",
          5.32 + 0.062 * sin(t * 6),
          (2 - lane(g.n)) * v + j * 0.085,
          8,
          0.054,
          0.161,
          0.05,
          -j * 0.83,
          2,
        );
    mesh.flush();
    r.render(scene, cam);
  }
  return {
    draw,
    pick,
    highlight: (x: number, y: number) => (hover = pick(x, y)),
  };
}
