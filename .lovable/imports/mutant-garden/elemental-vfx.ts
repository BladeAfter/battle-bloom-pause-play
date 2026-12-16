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
    uniforms: { flame: { value: atlas("combustion") }, magic: { value: atlas("spells") } },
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
 uniform sampler2D flame,magic;
 varying vec2 cell,local,indexFade;
 varying vec3 tint;
 void main(){
   vec2 at=(cell+local)*.25;
   vec4 texel=indexFade.x<16.?texture2D(flame,at):texture2D(magic,at);
   vec2 edge=smoothstep(vec2(0.),vec2(.105),min(local,1.-local));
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
      draw(19, x, y + u * (0.44 + 0.18 * age), front, u * (1 + age), u * (1 + age), 1 - age, age * 0.2);
    if (fx.slow || fx.freeze || e.ice > game.t) {
      if (!fx.freeze) draw(16, x, y + 0.21 * u, front, u, 0.68 * u, 0.85 + 0.12 * sin(t * 8));
      particles(30, x, y, front, u, t * 0.57, 0.86);
    }
    if (fx.stun) {
      draw(20 + (Math.floor(t * 24) % 4), x, y + 0.62 * u, front, u * 1.25, u, 0.92, sin(t * 17) * 1.6);
      particles(31, x, y + 0.6 * u, front, u, t * 3, 1, "#fff65c");
      shade.set("#fff27c");
      mix = 0.19 + 0.18 * sin(t * 31);
    }
    if ((e.vulnerable ?? 0) > game.step) particles(31, x, y + 0.62 * u, front, u, t * 0.66, 1, "#fb83ff");
  }
  function effects(game: Game, v: number, u: number) {
    mix = 0;
    for (const b of game.bursts) {
      const age = clamp((clock - b.at / 20) / 0.6),
        x = b.x - 4,
        y = (1.6 - b.y) * v + 0.57 * u,
        z = Math.max(b.y, b.y + b.dy) * 1.65 + 1.18;
      const alpha = 1 - age * age;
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
        f.kind === "fire" ? Math.floor(clock * 17) % 16 : f.kind === "ice" ? 16 : f.kind === "gravity" ? 27 : 26,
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
        particles(31, x, y + 0.48 * u, z + 0.15, u, clock * 0.4 + p.y * 0.23, r * 0.11 + 0.23, tint);
      if (r === 6)
        particles(p.i === 0 ? 29 : p.i === 1 ? 30 : 31, x, y, z + 0.2, u, clock * 0.7, 0.72, "#ff98ef");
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
