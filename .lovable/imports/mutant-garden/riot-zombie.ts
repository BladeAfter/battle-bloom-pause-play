import type { PlantPart } from "./plant-anatomy.ts";

const { sin, cos, abs, min, max } = Math;

/** Premium riot zombie: authored armor, polycarbonate shield and weighted motion. */
export function renderRiotPolice(
  time: number,
  hit: number,
  shieldRatio: number,
  attack: number,
  collapse: number,
  put: PlantPart,
) {
  const breath = sin(time * 1.65);
  const step = sin(time * 4.4);
  const recoil = min(1, hit * 7);
  const bash = min(1, max(0, attack));
  const fall = min(1.18, collapse * 1.18);
  const skin = recoil > 0.35 ? "#d8dfc4" : "#788c78";
  const skinDark = "#475c52";
  const cloth = "#243d50";
  const metal = "#66747b";
  const dark = "#18252c";
  const rust = "#8a5c42";
  const p: PlantPart = (color, x, y, z, w, h = w, d = w, angle = 0, kind = 0, pitch = 0) => {
    const px = x * cos(fall) - y * sin(fall);
    const py = x * sin(fall) + y * cos(fall);
    put(color, px, py - collapse * 0.18, z, w, h, d, angle + fall, kind, pitch);
  };

  // Wide, planted legs and heavy boots establish a defensive silhouette.
  for (const side of [-1, 1]) {
    const stride = side * step * (collapse ? 0 : 0.055);
    p("#202c33", side * 0.18, 0.29 + abs(stride) * 0.2, stride, 0.145, 0.27, 0.15, side * 0.04, 21);
    p("#46535a", side * 0.18, 0.3, 0.16 + stride, 0.16, 0.13, 0.07, 0, 20);
    p("#141e24", side * 0.19, 0.075, 0.1 + stride, 0.18, 0.085, 0.27, 0, 23);
    p("#738087", side * 0.19, 0.09, 0.36 + stride, 0.14, 0.025, 0.025, 0, 20);
    p(rust, side * 0.18 + 0.035, 0.3, 0.225 + stride, 0.018, 0.09, 0.012, side * 0.3, 5);
  }

  const bodyY = 0.68 + breath * 0.012;
  const bodyZ = 0.035 + recoil * 0.055;
  // Uniform volume remains visible below independent metal armor.
  p(cloth, 0, bodyY, bodyZ, 0.37, 0.38, 0.25, 0.1, 21);
  p("#314f61", 0, bodyY + 0.05, 0.21, 0.3, 0.29, 0.08, 0.1, 21);
  p(metal, 0, bodyY + 0.07, 0.29, 0.29, 0.25, 0.075, 0.1, 20);
  p("#89949a", 0, bodyY + 0.18, 0.34, 0.23, 0.045, 0.025, 0.1, 20);
  p("#313d43", 0, bodyY - 0.16, 0.24, 0.36, 0.06, 0.1, 0, 23);
  for (let j = -2; j <= 2; j++) {
    p(
      j === 0 ? "#b49448" : "#27333a",
      j * 0.12,
      bodyY - 0.19,
      0.31,
      0.055,
      0.09 + abs(j) * 0.015,
      0.055,
      j * 0.08,
      j === 0 ? 20 : 23,
    );
  }
  // Corrupted police badge, torn belt and scratches read at close range.
  p("#c6a84d", -0.12, bodyY + 0.11, 0.375, 0.055, 0.075, 0.018, -0.12, 13);
  p("#7b342d", 0.11, bodyY - 0.06, 0.365, 0.055, 0.13, 0.016, 0.4, 5);
  for (let j = 0; j < 4; j++)
    p(
      j % 2 ? rust : "#b5bdba",
      -0.08 + j * 0.055,
      bodyY + 0.09 - j * 0.025,
      0.38,
      0.012,
      0.12,
      0.009,
      0.55 + j * 0.17,
      5,
    );

  // Broad shoulders, articulated bracers and asymmetrical mutation.
  for (const side of [-1, 1]) {
    p("#53636b", side * 0.37, bodyY + 0.16, 0.01, 0.21, 0.14, 0.24, side * 0.13, 20);
    p("#8c9698", side * 0.39, bodyY + 0.22, 0.1, 0.13, 0.035, 0.13, side * 0.13, 20);
    const armSwing = side === 1 ? bash * 0.65 : recoil * 0.2;
    p(
      cloth,
      side * 0.4,
      bodyY - 0.05 + armSwing * 0.1,
      0.09,
      0.14,
      0.29,
      0.14,
      side * (0.25 + armSwing),
      21,
    );
    p(
      "#53616a",
      side * 0.43,
      bodyY - 0.22 + armSwing * 0.13,
      0.18,
      0.145,
      0.19,
      0.15,
      side * (0.2 + armSwing),
      20,
    );
    p(
      side === 1 ? skinDark : skin,
      side * 0.44,
      bodyY - 0.35 + armSwing * 0.16,
      0.24,
      0.14,
      0.12,
      0.13,
      0,
      15,
    );
    for (let j = -1; j <= 1; j++)
      p(
        skin,
        side * 0.44 + j * 0.055,
        bodyY - 0.39 + armSwing * 0.16,
        0.33,
        0.025,
        0.07,
        0.035,
        0,
        3,
        -0.35,
      );
  }

  // Baton arm is independent from the shield arm and drives the heavy strike.
  p(
    "#151e22",
    0.47 + bash * 0.06,
    0.52 + bash * 0.18,
    0.37 + bash * 0.12,
    0.045,
    0.37,
    0.045,
    -0.25 - bash * 0.75,
    23,
  );
  p(
    "#889398",
    0.54 + bash * 0.14,
    0.85 + bash * 0.14,
    0.4 + bash * 0.13,
    0.065,
    0.09,
    0.065,
    -0.25 - bash * 0.75,
    20,
  );
  p("#a44737", 0.44, 0.29, 0.39, 0.055, 0.04, 0.025, -0.25, 21);

  if (shieldRatio > 0) {
    const shieldX = -0.42 - bash * 0.12;
    const shieldY = 0.69 + recoil * 0.07 + bash * 0.04;
    const shieldZ = 0.39 + recoil * 0.12 + bash * 0.2;
    const wear = 1 - shieldRatio;
    // Curved, beveled polycarbonate body; metal and visor use distinct materials.
    p("#7295a0", shieldX, shieldY, shieldZ, 0.39, 0.61, 0.07, -0.06, 19);
    p("#35454d", shieldX, shieldY + 0.57, shieldZ + 0.035, 0.37, 0.045, 0.075, -0.06, 20);
    p("#35454d", shieldX, shieldY - 0.54, shieldZ + 0.035, 0.26, 0.045, 0.075, -0.06, 20);
    for (const side of [-1, 1]) {
      p("#596970", shieldX + side * 0.34, shieldY, shieldZ + 0.045, 0.035, 0.49, 0.065, -0.06, 20);
      p("#c0c8c5", shieldX + side * 0.31, shieldY + 0.44, shieldZ + 0.1, 0.035, 0.035, 0.025, 0, 0);
      p("#c0c8c5", shieldX + side * 0.24, shieldY - 0.42, shieldZ + 0.1, 0.035, 0.035, 0.025, 0, 0);
    }
    p("#8bc3cc", shieldX, shieldY + 0.29, shieldZ + 0.085, 0.29, 0.14, 0.025, -0.06, 22);
    p("#273b45", shieldX, shieldY + 0.29, shieldZ + 0.07, 0.32, 0.17, 0.018, -0.06, 20);
    p("#a8d9dc", shieldX, shieldY + 0.29, shieldZ + 0.105, 0.26, 0.105, 0.018, -0.06, 22);
    // Warning stripe, containment mark and impacts remain visible from afar.
    p("#c9a848", shieldX, shieldY - 0.12, shieldZ + 0.1, 0.27, 0.035, 0.012, -0.06, 20);
    p("#a84438", shieldX - 0.17, shieldY - 0.3, shieldZ + 0.11, 0.06, 0.11, 0.012, -0.2, 21);
    p("#d1d8cf", shieldX + 0.04, shieldY - 0.28, shieldZ + 0.11, 0.12, 0.12, 0.012, 0, 13);
    p("#4a5b5d", shieldX + 0.04, shieldY - 0.28, shieldZ + 0.125, 0.075, 0.075, 0.012, 0, 10);
    for (let j = 0; j < 5 + Math.floor(wear * 6); j++) {
      const x = shieldX - 0.24 + ((j * 0.17) % 0.48);
      const y = shieldY + 0.4 - ((j * 0.21) % 0.78);
      p(
        j % 3 ? "#b7c5c3" : rust,
        x,
        y,
        shieldZ + 0.125,
        0.009,
        0.1 + (j % 3) * 0.035,
        0.008,
        0.45 + j * 0.4,
        5,
      );
    }
    if (shieldRatio < 0.65) {
      p("#26373a", shieldX + 0.16, shieldY + 0.02, shieldZ + 0.13, 0.1, 0.13, 0.012, 0.2, 13);
      for (let j = 0; j < 4; j++)
        p(
          "#c3d3ce",
          shieldX + 0.16 + sin(j * 2.4) * 0.08,
          shieldY + 0.02 + cos(j * 2.4) * 0.09,
          shieldZ + 0.14,
          0.008,
          0.13,
          0.007,
          j * 1.2,
          5,
        );
    }
  }

  // Deformed undead face under a cracked riot helmet.
  const headY = 1.16 + breath * 0.018 - recoil * 0.02;
  p(skinDark, -0.025, headY, 0.13 + recoil * 0.06, 0.31, 0.3, 0.25, 0.08, 15);
  p(skin, -0.07, headY + 0.015, 0.28, 0.23, 0.25, 0.12, -0.08, 3);
  p("#354b45", 0.16, headY - 0.04, 0.3, 0.1, 0.18, 0.06, 0.25, 15);
  p("#263b38", -0.12, headY + 0.04, 0.385, 0.115, 0.12, 0.04, -0.12, 0);
  p("#263b38", 0.09, headY + 0.02, 0.38, 0.12, 0.13, 0.04, 0.16, 0);
  p("#d9d98f", -0.12, headY + 0.035, 0.425, 0.065, 0.055, 0.025, -0.1, 0);
  p("#fbca57", -0.135, headY + 0.04, 0.45, 0.025, 0.03, 0.015, 0, 4);
  p("#c2c8ae", 0.09, headY + 0.01, 0.423, 0.045, 0.035, 0.022, 0.18, 0);
  p("#30362f", 0.07, headY + 0.005, 0.445, 0.025, 0.02, 0.012, 0.2, 0);
  p("#392d32", -0.015, headY - 0.15, 0.37, 0.17, 0.07, 0.055, 0.2, 3);
  for (let j = -2; j <= 2; j++)
    p(
      "#d7d0a5",
      j * 0.055 - 0.02,
      headY - 0.125 + abs(j) * 0.008,
      0.415,
      0.024,
      0.045 - abs(j) * 0.004,
      0.02,
      j * 0.09,
      2,
    );
  p("#64756a", -0.2, headY - 0.08, 0.32, 0.065, 0.12, 0.055, -0.35, 5);
  for (let j = 0; j < 4; j++)
    p(
      j % 2 ? "#252f2c" : "#a1a88f",
      -0.21 + j * 0.035,
      headY - 0.06 + j * 0.025,
      0.37,
      0.012,
      0.065,
      0.01,
      -0.6 + j * 0.3,
      5,
    );
  // Helmet plates, fractured visor and aged police markings.
  p("#253943", -0.02, headY + 0.26, 0.08, 0.36, 0.16, 0.3, 0.04, 20);
  p("#52656d", -0.03, headY + 0.19, 0.32, 0.34, 0.055, 0.16, 0.04, 20);
  p("#141f26", -0.03, headY + 0.17, 0.39, 0.3, 0.025, 0.1, 0.04, 23);
  p("#b79c4b", -0.04, headY + 0.31, 0.31, 0.06, 0.075, 0.02, 0.04, 13);
  p("#9c4b3e", 0.17, headY + 0.25, 0.3, 0.08, 0.11, 0.018, 0.45, 5);
  p("#aab5b1", 0.12, headY + 0.34, 0.24, 0.012, 0.16, 0.01, 0.6, 5);

  if (recoil > 0.1) {
    for (let j = 0; j < 7; j++)
      p(
        "#f2d48a",
        -0.35 + sin(j * 2.4) * 0.28,
        0.85 + cos(j * 2.4) * 0.35,
        0.75,
        0.018,
        0.08,
        0.015,
        j * 0.8,
        5,
      );
  }
}

import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The feet stay on the lane while the torso leans into each shield bash.
export function guards(scene: T.Scene) {
  const sheet = new T.TextureLoader().load("./bloom/guards.webp");
  sheet.colorSpace = T.SRGBColorSpace;
  const walkers = new T.TextureLoader().load("./bloom/walkers.webp");
  walkers.colorSpace = T.SRGBColorSpace;
  // Separate the boots at the center seam so they can pass without stretching one another.
  const geometry = mergeGeometries(
    [-1, 1].map((side) => {
      const half = new T.PlaneGeometry(0.5, 1, 12, 28).translate(side * 0.25, 0, 0);
      const uv = half.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (side > 0 ? 0.5 : 0));
      half.setAttribute("leg", new T.BufferAttribute(new Float32Array(uv.count).fill(side), 1));
      return half;
    }),
  );
  function create() {
    const material = new T.ShaderMaterial({
      transparent: true,
      uniforms: {
        sheet: { value: sheet },
        tile: { value: 0 },
        motion: { value: new T.Vector4() },
        tone: { value: new T.Color() },
        light: { value: 0 },
      },
      vertexShader: `
 attribute float leg;
 uniform float tile;
 uniform vec4 motion;
 varying vec2 coord;
 void main(){
 coord=uv;
 vec3 p=position;
 p.y+=.5;
 float boot=1.-smoothstep(.105,.32,uv.y);
 float lift=max(0.,leg*motion.y);
 // Roll the raised toe down around the heel. Release the ankle on the return stroke.
 float ankle=1.-smoothstep(.13,.26,uv.y);
 float tilt=tile==9.?.18:tile==10.?.46:tile==11.?.49:tile==7.?.63:tile>=6.?.57:.24;
 float angle=ankle*(leg<0.?tilt-.4*lift:.28*lift);
 vec2 pivot=vec2(leg<0.?-.145:.26,.035);
 p.xy=pivot+mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(p.xy-pivot);
 float stride=tile>=6.?.09:.053;
 p.x-=leg*boot*stride*(.92+motion.x);
 p.y+=boot*lift*lift*.051;
 // Bend the knee on recovery. Keep both the pelvis and the planted sole level.
 p.x-=lift*.032*smoothstep(.09,.19,uv.y)*(1.-smoothstep(.19,.33,uv.y));
 float reach=(1.-smoothstep(.08,.3,uv.x))*smoothstep(.32,.43,uv.y);
 p.y+=reach*.019*motion.y;
 p.x+=reach*(.038*motion.x-.045*motion.w);
 p.x+=smoothstep(.45,.85,uv.y)*motion.y*.009;
 p.x+=uv.y*(.06*motion.z-.12*motion.w);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
      fragmentShader: `
 uniform sampler2D sheet;
 uniform float tile,light;
 uniform vec4 motion;
 uniform vec3 tone;
 varying vec2 coord;
 void main(){
 float frame=mod(tile,6.);
 vec2 st=(vec2(mod(frame,3.),1.-floor(frame/3.))+clamp(coord,.005,.995))/vec2(3.,2.);
 vec4 c=texture2D(sheet,st);
 if(c.a<.06) discard;
 c.rgb*=tone;
 c.rgb+=motion.z*.32*vec3(1.,.74,.41);
 if(tile>=3.&&tile<6.){
 vec2 d=coord-vec2(.55,.905);
 c.rgb+=exp(-145.*dot(d,d))*mix(vec3(.05,.4,1.),vec3(1.,.06,.03),light)*.65;
 }
 gl_FragColor=c;
 #include <colorspace_fragment>
 }`,
    });
    const item = new T.Mesh(geometry, material);
    scene.add(item);
    return item;
  }
  const pool: ReturnType<typeof create>[] = [];
  let used = 0;
  return {
    begin() {
      for (let i = 0; i < used; i++) pool[i]!.visible = false;
      used = 0;
    },
    draw(
      tile: number,
      x: number,
      y: number,
      z: number,
      size: number,
      time: number,
      tone: T.Color,
      hit = 0,
      attack = 0,
      fall = 0,
    ) {
      const atlas = tile >= 6 ? walkers : sheet;
      if (!atlas.image) return false;
      const item = pool[used] ?? (pool[used] = create());
      used++;
      item.visible = true;
      item.position.set(x + fall * 0.28 * size, y - 0.025 * size, z);
      item.scale.set(size * 0.99, size * (1.1 - 0.43 * fall), 1);
      item.rotation.z = -fall * 1.45;
      const u = item.material.uniforms;
      u.sheet!.value = atlas;
      u.tile!.value = tile;
      u.tone!.value.copy(tone).multiplyScalar(1 - fall * 0.55);
      // Distance drives the stance, including slows, stops and pauses.
      const stride = tile >= 6 ? 0.09 : 0.053;
      const cycle = -x / (4 * stride * size * 0.99) + z;
      const phase = cycle - Math.floor(cycle);
      const travel = 1 - 4 * abs(phase - 0.5);
      u.motion!.value.set(travel, sin(phase * 2 * Math.PI), min(1, max(0, hit * 7)), attack);
      u.light!.value = 0.5 + 0.5 * sin(time * 14);
      return true;
    },
  };
}
