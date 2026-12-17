import { muzzle } from "./plant-anatomy.ts";
// Species order matches seeds. The third atlas contains cells 32–47.
const motif = [
  0, 36, 20, 42, 32, 31, 33, 24, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 39, 43,
];
const pigment = [
  "#ff8231",
  "#77eaff",
  "#faff73",
  "#ffcc75",
  "#cc6aff",
  "#fff184",
  "#ff5049",
  "#ffaaf7",
  "#ad67ff",
  "#ff8032",
  "#7dfaff",
  "#ff6129",
  "#afff60",
  "#96edff",
  "#5dffad",
  "#bfff30",
  "#efbb78",
  "#fff3a3",
  "#ff489e",
  "#ba78ff",
  "#aeeaff",
  "#ff69f4",
  "#65ffad",
  "#e58cff",
];
import * as T from "three";
import type { Game } from "./game.ts";
import { rarities } from "./genetics.ts";
type Enemy = Game["e"][number];
const { sin, cos, PI } = Math;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
// A fixed instance pool is rewritten in place. Cells 0–15 are fire, 16–31 are spells.
export function elementalVfx(scene: T.Scene) {
  const capacity = 1536,
    geo = new T.PlaneGeometry(1, 1);
  const frames = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
  geo.setAttribute("frame", frames);
  const loader = new T.TextureLoader();
  function atlas(file: string) {
    const map = loader.load("./bloom/" + file + ".webp");
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      wall: { value: atlas("wall") },
      comet: { value: atlas("comet") },
      fragments: { value: atlas("genesis") },
      attack: { value: atlas("attacks") },
      flame: { value: atlas("combustion") },
      magic: { value: atlas("spells") },
    },
    vertexShader: `
 attribute vec2 frame;
 varying vec2 cell;
 varying vec2 local;
 varying vec2 indexFade;
 varying vec3 tint;
 void main(){
   local=uv;indexFade=frame;tint=instanceColor;
   float id=mod(frame.x,16.);
   cell=vec2(mod(id,4.),3.-floor(id/4.));
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,
    fragmentShader: `
 uniform sampler2D flame,magic,attack,wall,comet,fragments;
 varying vec2 cell,local,indexFade;
 varying vec3 tint;
 void main(){
   vec2 at=(cell+local)*.25;
   vec4 texel=indexFade.x<16.?texture2D(flame,at):indexFade.x<32.?texture2D(magic,at):texture2D(attack,at);
   vec2 edge=smoothstep(vec2(0.),vec2(.105),min(local,1.-local));
   float n=indexFade.x;
   if(n>=62.){texel=texture2D(fragments,(vec2(2.,0.)+local)/vec2(3.,2.));}
   else if(n>=57.){texel=texture2D(wall,vec2((n-57.+local.x)*.2,local.y));edge=vec2(1.);}
   else if(n>=48.){float k=n-48.;texel=texture2D(comet,(vec2(mod(k,3.),2.-floor(k/3.))+local)/3.);}
   else if(n>=32.)texel.a*=smoothstep(.62,.98,texel.a);
   float alpha=texel.a*indexFade.y*edge.x*edge.y;
   if(alpha<.008)discard;
   gl_FragColor=vec4(texel.rgb*tint,alpha);
   #include <colorspace_fragment>
 }`,
  });
  const batch = new T.InstancedMesh(geo, material, capacity),
    pose = new T.Object3D(),
    color = new T.Color();
  batch.frustumCulled = false;
  batch.renderOrder = 4;
  batch.count = 0;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  frames.setUsage(T.DynamicDrawUsage);
  batch.setColorAt(0, color);
  scene.add(batch);
  const memory = new WeakMap<
    Enemy,
    { fire: number; ice: number; steam: number; shatter: number; phase: number }
  >();
  let clock = 0,
    quality = 0,
    serial = 0;
  function draw(
    id: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    alpha = 1,
    angle = 0,
    tint = "#ffffff",
  ) {
    if (batch.count >= capacity || alpha < 0.01 || w <= 0 || h <= 0) return;
    const j = batch.count++;
    pose.position.set(x, y, z);
    pose.scale.set(w, h, 1);
    pose.rotation.z = angle;
    pose.updateMatrix();
    batch.setMatrixAt(j, pose.matrix);
    batch.setColorAt(j, color.set(tint));
    frames.setXY(j, id, alpha);
  }
  function particles(
    id: number,
    x: number,
    y: number,
    z: number,
    size: number,
    phase: number,
    alpha: number,
    tint = "#ffffff",
  ) {
    const count = quality ? 7 : 3;
    for (let j = 0; j < count; j++) {
      const age = (phase + j / count) % 1,
        angle = j * 2.4 + age * 4,
        orbit = id === 31;
      const w = size * (id === 29 ? 0.18 : 0.13) * (1 - 0.45 * age);
      draw(
        id,
        x + size * (orbit ? 0.45 * cos(angle) : 0.36 * sin(angle)),
        y + size * (orbit ? 0.37 * sin(angle) : id === 30 ? 1 - age : age * 1.13),
        z,
        w,
        w,
        alpha * sin(age * PI),
        angle,
        tint,
      );
    }
  }
  const shade = new T.Color();
  let mix = 0;
  function enemy(e: Enemy, x: number, y: number, z: number, u: number, game: Game) {
    let m = memory.get(e);
    if (!m) {
      m = { fire: -1, ice: -1, steam: -2, shatter: -2, phase: (serial++ * 0.618) % 1 };
      memory.set(e, m);
    }
    const t = clock + m.phase,
      front = z + 0.85,
      fx = e.effects;
    mix = 0;
    if (e.root > game.t) draw(34, x, y + 0.32 * u, front, u, u * 0.94, 0.91, 0.07 * sin(t * 9));
    if (e.tox > game.t) particles(31, x, y + 0.2 * u, front, u, t, 0.83, "#aaff42");
    if (e.ice > game.t && !fx.freeze)
      draw(46, x, y + 0.22 * u, front, u, 0.66 * u, 0.68, 0.1 * sin(t * 8));
    if (fx.burn) {
      if (m.fire < 0) m.fire = clock;
      const intensity = clamp((clock - m.fire + 0.04) * 7) * clamp((fx.burn.until - game.step) / 7);
      const h = u * (1.16 + 0.12 * sin(t * 11)) * intensity;
      draw(Math.floor(t * 17) % 16, x, y + h * 0.39, z - 0.55, u * 1.32, h, 0.91 * intensity);
      draw(
        Math.floor(t * 21 + 5) % 16,
        x + 0.06 * u * sin(t * 7),
        y + h * 0.16,
        front,
        u * 0.89,
        h * 0.48,
        0.87 * intensity,
      );
      if (quality)
        draw(
          Math.floor(t * 14 + 8) % 16,
          x - 0.23 * u,
          y + h * 0.32,
          front,
          u * 0.48,
          h * 0.48,
          0.54 * intensity,
        );
      particles(29, x, y, front, u, t * 1.43, intensity);
      shade.set("#ff7618");
      mix = intensity * (0.26 + 0.07 * sin(t * 24));
      m.steam = clock;
    } else m.fire = -1;
    if (clock - m.steam < 0.7) {
      const age = clock - m.steam;
      draw(
        28,
        x + 0.12 * sin(t * 4),
        y + (0.97 + age * 0.68) * u,
        front,
        0.57 * u,
        0.65 * u,
        0.18 * (1 - age / 0.7),
        sin(t),
      );
    }
    if (fx.freeze) {
      if (m.ice < 0) m.ice = clock;
      const growth = clamp((clock - m.ice + 0.04) * 4);
      const crack = clamp(1 - (fx.freeze.until - game.step) / 8);
      const h = u * (0.4 + 0.6 * growth);
      draw(17, x, y + h * 0.4, front, u, h, 0.86 * (1 - crack));
      draw(18, x, y + h * 0.4, front, u, h, 0.82 * crack);
      draw(16, x, y + 0.49 * u, front, 0.88 * u, 0.9 * u, 0.54 * growth);
      shade.set("#5fbfff");
      mix = 0.46 * growth;
    } else if (m.ice >= 0) {
      m.shatter = clock;
      m.ice = -1;
    }
    const age = (clock - m.shatter) * 2.4;
    if (age < 1)
      draw(
        19,
        x,
        y + u * (0.44 + 0.18 * age),
        front,
        u * (1 + age),
        u * (1 + age),
        1 - age,
        age * 0.2,
      );
    if (fx.slow || fx.freeze || e.ice > game.t) {
      if (!fx.freeze) draw(16, x, y + 0.21 * u, front, u, 0.68 * u, 0.85 + 0.12 * sin(t * 8));
      particles(30, x, y, front, u, t * 0.57, 0.86);
    }
    if (fx.stun) {
      draw(
        20 + (Math.floor(t * 24) % 4),
        x,
        y + 0.62 * u,
        front,
        u * 1.25,
        u,
        0.92,
        sin(t * 17) * 1.6,
      );
      particles(31, x, y + 0.6 * u, front, u, t * 3, 1, "#fff65c");
      shade.set("#fff27c");
      mix = 0.19 + 0.18 * sin(t * 31);
    }
    if ((e.vulnerable ?? 0) > game.step)
      particles(31, x, y + 0.62 * u, front, u, t * 0.66, 1, "#fb83ff");
  }
  function effects(game: Game, v: number, u: number) {
    const life = game.base.hp / game.base.maxHp;
    const collapse = life <= 0 ? clamp((clock - game.base.collapsedAt) * 1.8) : 0;
    const band = life > 0.75 ? 0 : life > 0.5 ? 1 : life > 0.25 ? 2 : life > 0 ? 3 : 4;
    if (band === 4 && collapse < 1)
      draw(
        60,
        -5.13,
        -collapse * v,
        -1,
        1.51,
        5.18 * v * (1 - 0.38 * collapse),
        1 - collapse,
        -0.04 * collapse,
      );
    draw(57 + band, -5.13, 0, -1, 1.51, 5.18 * v, band === 4 ? collapse : 1);
    for (let row = 0; row < 5; row++) {
      const y = (2 - row) * v,
        z = row * 1.65 + 1.39;
      if (band === 3)
        draw(
          31,
          -5.13,
          y,
          z,
          0.76 * u,
          0.8 * u,
          0.52 + 0.36 * sin(clock * 13 + row * 7),
          0,
          "#59ff97",
        );
      const age = band === 4 ? collapse : (clock - game.base.impacts[row]!) / 0.54;
      if (age < 0 || age >= 1) continue;
      draw(25, -4.68, y, z, u * 0.92, v * 0.92, (1 - age) ** 2, age, "#ffeaa0");
      draw(
        62,
        -4.85,
        y - 0.23 * age,
        z,
        u * (0.48 + age),
        u * (0.48 + age),
        1 - age,
        age * 1.7,
        "#d2f697",
      );
      for (let j = 0; j < (quality ? 7 : 4); j++) {
        const d = age * (0.65 + j * 0.09),
          a = j * 2.4;
        draw(
          j % 2 ? 38 : 19,
          -4.77 + cos(a) * d * 0.6,
          y + sin(a) * d * 0.42 + 0.23 * sin(age * PI) - age * age * 0.51,
          z,
          u * 0.27,
          u * 0.23,
          1 - age * age,
          a + age * 5,
          j % 2 ? "#c5ff87" : "#dbc5ac",
        );
      }
    }
    const elapsed = clock + 35 - game.pulse;
    if (game.pulseRow >= 0 && elapsed >= 0 && elapsed < 1.08) {
      const row = game.pulseRow,
        y = (2 - row) * v,
        z = row * 1.65 + 1.32;
      const f = elapsed / 1.08,
        alpha = 1 - clamp((f - 0.69) / 0.31);
      const head = -4.55 + 10.1 * (1 - (1 - clamp(f * 1.26)) ** 1.38);
      draw(45, -4.52, y, z, 1.14 * u, 1.18 * v, clamp(1 - f * 2.2), -f * 9);
      for (let j = 0; j < 10; j++) {
        const x = -4.4 + j,
          d = head - x;
        if (d < 0) break;
        const wave = alpha * Math.exp(-0.24 * d);
        draw(
          20 + ((game.step + j) % 4),
          x,
          y + 0.07 * v * sin(j + clock * 27),
          z,
          1.85,
          v * 0.94,
          wave,
          0,
          "#f48aff",
        );
        draw(26, x, y, z, 1.65, v * 0.83, wave * 0.78, clock * 4 + j);
        if (quality) particles(31, x, y, z, u * 0.8, f + j * 0.33, wave, "#ffbaff");
      }
      for (let j = 0; j < 4; j++) {
        const d = j * 0.34;
        draw(
          27,
          head - d,
          y,
          z,
          0.6 + u * d,
          v * (1.24 - d * 0.36),
          alpha * (1 - j * 0.17),
          0,
          "#ed91ff",
        );
      }
      draw(24 + (game.step % 4), head, y, z, u * 1.7, v * 1.3, alpha, clock * 7);
      draw(31, head, y, z, u * 1.12, v * 1.2, alpha);
    }
    if (game.base.hp <= game.base.maxHp * 0.25) {
      for (let j = 0; j < 3; j++) {
        const drift = (clock * 0.46 + j / 3) % 1;
        draw(
          28,
          -5.13 + sin(drift * 5) * 0.14,
          0.55 * v + drift * 1.3,
          0.3,
          0.65 * u,
          0.88 * u,
          0.52 * (1 - drift),
          drift,
          "#918c87",
        );
      }
    }
    mix = 0;
    for (const b of game.b) {
      const i = b.i===24?[0,1,2,4,8,5][game.mutation!.element]!:b.i,
        x = b.x - 4,
        y = (1.6 - b.y) * v + (muzzle[i] ?? 0.5) * u,
        z = b.y * 1.65 + 0.8;
      const tier = game.genetics.rarity[i] ?? 0;
      if (tier) {
        const hue = rarities[tier]!.color;
        const phase = clock * (5 + tier) + x;
        draw(31, x, y, z, u, u, 0.35 + tier * 0.07, phase, hue);
        if (tier >= 2)
          for (let j = 0; j < (quality ? tier : 2); j++)
            draw(
              31,
              x - u * j * 0.12,
              y + 0.16 * u * sin(phase + j * 2),
              z,
              u * 0.24,
              u * 0.24,
              0.88,
              phase,
              hue,
            );
        if (tier >= 4) draw(27, x, y, z, u, u * 0.66, 0.68, phase, hue);
        if (tier === 6) draw(26, x, y, z, u * 1.15, u * 1.15, 0.55, -phase, hue);
      }
      const scale = u * (b.boosted ? 0.8 : 0.66),
        wave = sin(clock * 19 + b.y);
      const id =
        i === 0
          ? 48 + (game.step % 9)
          : i === 2
            ? 20 + (game.step % 4)
            : i === 7
              ? 24 + (game.step % 3)
              : motif[i]!;
      const angle = i === 19 || i === 7 ? clock * 6 : i === 11 ? -clock * 4 : 0.09 * wave;
      const wide = i === 0 || i === 9 || i === 13 || i === 12;
      draw(
        id,
        x,
        y,
        z,
        scale * (wide ? 1.6 : 1),
        scale * (i === 12 ? 0.6 : 1 + 0.08 * wave),
        1,
        angle,
      );
      if (quality)
        for (let j = 1; j <= 3; j++) {
          draw(
            i === 0 || i === 9 || i === 11 ? 29 : 31,
            x - j * 0.16 * u,
            y + 0.06 * u * sin(clock * 17 - j),
            z,
            0.19 * u,
            0.16 * u,
            1 - j * 0.24,
            clock,
            pigment[i],
          );
        }
    }
    for (const b of game.bursts) {
      const age = clamp((clock - b.at / 20) / 0.6),
        x = b.x - 4,
        y = (1.6 - b.y) * v + 0.57 * u,
        z = Math.max(b.y, b.y + b.dy) * 1.65 + 1.18;
      const alpha = 1 - age * age;
      if (typeof b.kind === "number") {
        const i = b.kind,
          dx = b.dx,
          dy = -b.dy * v,
          dist = Math.hypot(dx, dy);
        const grow = 1 - (1 - age) ** 4,
          pulse = sin(PI * age),
          tint = pigment[i];
        const id = i === 0 ? 24 + (game.step % 4) : motif[i]!;
        let cx = x + dx,
          cy = y + dy,
          w = 0.56 + grow * 0.78,
          h = w,
          angle = 0.25 * age;
        if (i === 21 && dist > 0.01)
          draw(
            20 + (game.step % 4),
            x + dx / 2,
            y + dy / 2,
            z,
            dist + 0.28 * u,
            0.65 * u,
            alpha,
            Math.atan2(dy, dx),
            "#ff75ff",
          );
        switch (i) {
          case 6: // The bite snaps shut before the jaws recede.
            cx -= u * 0.26 * (1 - grow);
            h = 1.45 - 0.98 * grow;
            angle = -0.3 + 0.45 * grow;
            break;
          case 3:
          case 8:
          case 16:
            h = 0.3 + grow * 0.94;
            cy += u * (h * 0.42 - 0.48);
            angle = 0;
            break;
          case 9:
          case 13:
            cx += u * (age - 0.32);
            w = 1.3 + pulse;
            h = 0.8 + 0.27 * pulse;
            angle = 0.08 * sin(clock * 22);
            break;
          case 11:
            cy -= u * 0.24;
            angle = -grow * 2;
            draw(game.step % 16, x, cy, z, u, u, alpha);
            break;
          case 12:
            for (let j = -1; j <= 1; j++)
              draw(
                id,
                x + u * (age - 0.3),
                y + j * 0.14 * u,
                z,
                1.15 * u,
                0.38 * u,
                alpha,
                j * 0.4,
              );
            continue;
          case 14:
          case 17:
            cy += u * age * 0.62;
            angle = pulse * 0.33;
            break;
          case 4:
          case 19:
          case 20:
            w = h = 0.6 + 1.35 * grow;
            angle = i === 19 ? age * 5 : 0.16 * pulse;
            break;
          case 1:
          case 10:
          case 15:
          case 18:
            angle = -0.5 + grow * 0.8;
            cx += u * 0.22 * age;
            break;
        }
        draw(id, cx, cy, z, w * u, h * u, alpha * 0.94, angle);
        if (quality)
          particles(
            i === 0 || i === 9 || i === 11 ? 29 : i === 1 || i === 20 ? 30 : 31,
            cx,
            cy,
            z,
            u,
            age,
            alpha,
            tint,
          );
        continue;
      }
      if (b.kind === "electric" || b.kind === "storm") {
        const dx = b.dx,
          dy = -b.dy * v,
          dist = Math.hypot(dx, dy);
        draw(
          20 + (Math.floor(clock * 25) % 4),
          x + dx / 2,
          y + dy / 2,
          z,
          dist ? dist * 1.19 : u * 1.32,
          0.9 * u,
          alpha,
          dist ? Math.atan2(dy, dx) : sin(clock * 22) * 1.7,
        );
        if (b.kind === "storm") draw(20 + (game.step % 4), x, y + u, z, u * 2.5, u, alpha, PI / 2);
        draw(31, x, y, z, u, u, alpha * 0.62);
      } else if (b.kind === "arcane") {
        const w = (0.6 + age * 2.7) * u;
        draw(24 + Math.min(3, Math.floor(age * 4)), x, y, z, w, w, alpha);
        particles(31, x, y, z, u, age, alpha, "#e48cff");
      } else if (b.kind === "fire" || b.kind === "meteor") {
        draw(
          Math.floor(age * 15),
          x,
          y + (b.kind === "meteor" ? Math.max(0, 1 - age * 3) * 2 : 0),
          z,
          u * 1.45,
          u,
          alpha,
        );
      } else
        particles(
          b.kind === "ice" ? 30 : 31,
          x,
          y,
          z,
          u,
          age,
          alpha,
          b.kind === "gold" ? "#ffce2d" : b.kind === "earth" ? "#80ff9b" : "#ffffff",
        );
    }
    for (const f of game.fields) {
      const w = f.radius * 1.92,
        alpha = (f.kind === "gravity" ? 0.31 : 0.45) * clamp((f.until - game.step) / 10);
      draw(
        f.kind === "fire"
          ? Math.floor(clock * 17) % 16
          : f.kind === "ice"
            ? 16
            : f.kind === "gravity"
              ? 27
              : 26,
        f.x - 4,
        (1.6 - f.y) * v + 0.14,
        f.y * 1.65 - 0.35,
        w,
        0.65 * w,
        alpha,
        f.kind === "gravity" ? clock * 0.8 : 0,
      );
    }
    for (const p of game.p) {
      const r = game.genetics.rarity[p.i] ?? 0;
      const x = p.x - 4,
        y = (1.6 - p.y) * v,
        z = p.y * 1.65;
      if (p.barrier) draw(26, x, y + 0.45 * u, z + 0.43, u * 1.23, u * 1.23, 0.5, clock, "#91eaff");
      if (r < 1) continue;
      const tint = rarities[r]!.color;
      draw(
        31,
        x,
        y + 0.47 * u,
        z - 0.1,
        1.6 * u,
        1.55 * u,
        0.26 + 0.05 * r + 0.13 * sin(clock * 4 + x),
        clock * 0.27,
        tint,
      );
      if (r >= 3) draw(27, x, y + 0.12 * u, z + 0.1, 1.18 * u, 0.47 * u, 0.67, 0, tint);
      if (r >= 5 || quality)
        particles(
          31,
          x,
          y + 0.48 * u,
          z + 0.15,
          u,
          clock * 0.4 + p.y * 0.23,
          r * 0.11 + 0.23,
          tint,
        );
      if (r === 6)
        particles(
          p.i === 0 ? 29 : p.i === 1 ? 30 : 31,
          x,
          y,
          z + 0.2,
          u,
          clock * 0.7,
          0.72,
          "#ff98ef",
        );
    }
    frames.needsUpdate = true;
    batch.instanceMatrix.needsUpdate = true;
    batch.instanceColor!.needsUpdate = true;
  }
  return {
    begin(t: number, q: number) {
      batch.count = 0;
      clock = t;
      quality = q;
      mix = 0;
    },
    enemy,
    effects,
    tint(c: T.Color) {
      return mix ? c.lerp(shade, mix) : c;
    },
    resetTint() {
      mix = 0;
    },
  };
}
