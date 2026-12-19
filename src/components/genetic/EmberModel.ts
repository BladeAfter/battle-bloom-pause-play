import * as T from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";

type Point = [number, number, number];
const curve = (points: Point[]) => new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
const pi = Math.PI;

// Sweep a closed, tapered section along each spiral. The raised vein and
// turned lip remain visible from the back and sides when the player rotates it.
function blade(path: T.CatmullRomCurve3, width: number, palette: string[], leaf = false) {
  const steps = 44,
    sides = 16;
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const stops = palette.map((c) => new T.Color(c));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      p = path.getPoint(t),
      tangent = path.getTangent(t);
    const side = new T.Vector3().crossVectors(tangent, new T.Vector3(0, 0, 1)).normalize();
    const normal = new T.Vector3().crossVectors(side, tangent).normalize();
    const w =
      width *
      Math.pow(Math.max(0.0001, Math.sin(pi * t)), 0.7) *
      (1.35 - 1.08 * t) *
      (leaf ? 1 : 1 - 0.5 * t * t);
    const n = t * (stops.length - 1),
      k = Math.min(stops.length - 2, Math.floor(n));
    const base = stops[k]!.clone().lerp(stops[k + 1]!, n - k);
    for (let j = 0; j < sides; j++) {
      const a = (2 * pi * j) / sides,
        x = Math.cos(a),
        y = Math.sin(a);
      const ridge = Math.pow(1 - Math.abs(x), 6);
      const z = 0.26 * y + 0.28 * x * x + 0.12 * ridge + 0.16 * x * Math.sin(6 * t);
      const v = p
        .clone()
        .addScaledVector(side, w * x)
        .addScaledVector(normal, w * z);
      positions.push(v.x, v.y, v.z);
      const c = base.clone().multiplyScalar(0.68 + 0.4 * ridge + 0.28 * x);
      c.lerp(new T.Color(leaf ? 0xd8ff42 : 0xffaf22), Math.pow(Math.abs(x), 18) * 0.52);
      colors.push(c.r, c.g, c.b);
      const u = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      if (i < steps) indices.push(u, u + sides, b, b, u + sides, b + sides);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.48,
      emissive: leaf ? 0x122000 : 0x540500,
      emissiveIntensity: 0.32,
    }),
  );
}

export function emberModel() {
  const scene = new T.Group(),
    head = new T.Group(),
    crown = new T.Group();
  head.name = "EmberHead";
  crown.name = "EmberCrown";
  scene.add(head);
  head.add(crown);
  head.position.y = 1.02;
  function orb(parent: T.Group, color: number, pos: Point, size: Point) {
    const mesh = new T.Mesh(
      new T.SphereGeometry(1, 36, 24),
      new T.MeshStandardMaterial({ color, roughness: 0.43 }),
    );
    mesh.scale.set(...size);
    mesh.position.set(...pos);
    parent.add(mesh);
    return mesh;
  }
  function stroke(parent: T.Group, pts: Point[], radius: number, color: number) {
    const mesh = new T.Mesh(
      new T.TubeGeometry(curve(pts), 28, radius, 10),
      new T.MeshStandardMaterial({ color }),
    );
    parent.add(mesh);
  }
  stroke(
    scene,
    [
      [0, 0.04, 0],
      [-0.09, 0.34, 0],
      [-0.03, 0.55, 0],
      [0.02, 0.88, 0],
    ],
    0.064,
    0x619512,
  );
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const leaf = blade(
        curve([
          [0, 0.03, 0],
          [0.18, 0.205, 0.03],
          [0.36, 0.23, 0.05],
          [0.61, 0.125, 0.05],
          [0.73, 0.128, 0.06],
          [0.79, 0.23, 0.08],
        ]),
        0.158,
        ["#235411", "#bfe33b", "#69ad17", "#285c0e", "#b1e429"],
        true,
      );
      leaf.scale.x = sign * (j ? 0.8 : 1);
      leaf.rotation.y = sign * (j ? 0.95 : -0.42);
      leaf.rotation.x = j ? -0.54 : 0.51;
      scene.add(leaf);
    }
  }
  const fire = ["#eb3217", "#cf0d22", "#ff4320", "#910126", "#ff2708", "#ffad15"];
  for (let i = 0; i < 10; i++) {
    const angle = (2 * pi * i) / 10 + 0.29;
    const petal = blade(
      curve([
        [0, 0.18, -0.1],
        [-0.055, 0.39, -0.08],
        [0.058, 0.615, -0.07],
        [0.06, 0.81, -0.06],
        [-0.073, 0.88, -0.02],
        [-0.166, 0.824, 0.005],
        [-0.154, 0.746, 0.02],
        [-0.112, 0.758, 0.036],
      ]),
      0.197,
      fire,
    );
    petal.rotation.z = angle;
    petal.scale.y = 0.82 + 0.14 * Math.cos(angle) + 0.09 * Math.sin(i * 4);
    crown.add(petal);
    if (Math.cos(angle) > -0.6) {
      const flame = blade(
        curve([
          [0, 0.31, 0.09],
          [-0.045, 0.42, 0.11],
          [0.025, 0.51, 0.08],
          [0.016, 0.59, 0.05],
          [-0.02, 0.63, 0.045],
        ]),
        0.075,
        ["#fff6a0", "#ffd500", "#ff9700", "#ff4300"],
      );
      flame.rotation.z = angle;
      flame.scale.y = 1 + 0.08 * Math.cos(i * 13);
      flame.material.emissive.set(0xff8300);
      flame.material.emissiveIntensity = 0.65;
      crown.add(flame);
    }
  }
  for (let i = 0; i < 7; i++) {
    const p = blade(
      curve([
        [0, 0.21, -0.14],
        [0.08, 0.4, -0.3],
        [0.04, 0.58, -0.36],
        [-0.12, 0.65, -0.19],
        [-0.19, 0.57, -0.12],
      ]),
      0.235,
      fire,
    );
    p.rotation.z = ((i + 0.45) * pi * 2) / 7;
    crown.add(p);
  }
  for (const sign of [-1, 1]) {
    const collar = blade(
      curve([
        [0, -0.3, 0.12],
        [0.21, -0.25, 0.25],
        [0.43, -0.31, 0.26],
        [0.55, -0.48, 0.14],
        [0.69, -0.48, 0.09],
      ]),
      0.164,
      fire,
    );
    collar.scale.x = sign;
    head.add(collar);
  }
  const face = orb(head, 0xff731a, [0, 0, 0.09], [0.401, 0.36, 0.322]);
  const skin = face.geometry.getAttribute("position");
  const tones = [];
  for (let i = 0; i < skin.count; i++) {
    const c = new T.Color(0xac1a0e).lerp(
      new T.Color(0xffaf27),
      Math.max(0, 0.88 - 0.8 * Math.abs(skin.getY(i)) + 0.13 * skin.getX(i)),
    );
    tones.push(c.r, c.g, c.b);
  }
  face.geometry.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  face.material.vertexColors = true;
  face.material.color.set(0xffffff);
  face.material.emissive.set(0x650e00);
  for (let i = -2; i <= 2; i++) {
    const tongue = blade(
      curve([
        [0, 0.2, 0.35],
        [0.046, 0.3, 0.31],
        [-0.024, 0.4, 0.25],
        [-0.045, 0.505, 0.2],
        [0.028, 0.59, 0.16],
      ]),
      0.086,
      ["#fff5a1", "#ffea24", "#ff8400", "#ff3500"],
    );
    tongue.rotation.z = i * 0.365;
    tongue.scale.y = 1 - 0.11 * Math.abs(i);
    tongue.material.emissive.set(0xff6100);
    tongue.material.emissiveIntensity = 0.68;
    head.add(tongue);
  }
  for (const sign of [-1, 1]) {
    const eye = new T.Group();
    eye.position.set(sign * 0.161, 0.025, 0.374);
    eye.rotation.y = sign * 0.32;
    head.add(eye);
    orb(eye, 0x54111b, [0, 0.007, 0], [0.119, 0.125, 0.037]);
    orb(eye, 0xfff1cc, [0, -0.004, 0.009], [0.11, 0.112, 0.038]);
    orb(eye, 0x641405, [-sign * 0.026, 0, 0.041], [0.072, 0.095, 0.024]);
    orb(eye, 0xff8704, [-sign * 0.026, -0.026, 0.053], [0.062, 0.066, 0.016]);
    orb(eye, 0x1e0811, [-sign * 0.026, 0.012, 0.062], [0.045, 0.068, 0.015]);
    orb(eye, 0xffffff, [-sign * 0.023 - 0.023, 0.045, 0.079], [0.021, 0.024, 0.009]);
    orb(eye, 0xfffece, [-sign * 0.023 + 0.026, -0.029, 0.077], [0.009, 0.009, 0.008]);
    const brow = blade(
      curve([
        [0.016, 0.038, 0.454],
        [0.11, 0.107, 0.47],
        [0.215, 0.153, 0.418],
        [0.306, 0.15, 0.344],
        [0.389, 0.095, 0.26],
      ]),
      0.079,
      ["#931011", "#fe4321", "#ff7122", "#a20b0d"],
    );
    brow.scale.x = sign;
    head.add(brow);
    stroke(
      head,
      [
        [sign * 0.05, 0.041, 0.45],
        [sign * 0.152, 0.11, 0.461],
        [sign * 0.248, 0.115, 0.408],
        [sign * 0.31, 0.088, 0.35],
      ],
      0.019,
      0x340814,
    );
  }
  // Inlaid crescent smile on the convex front of the bloom.
  for (const [w, h, offset, color] of [
    [0.107, 0.114, 0.004, 0x4a0909],
    [0.087, 0.084, 0.007, 0xfff8dd],
  ] as const) {
    const s = new T.Shape();
    s.moveTo(-w, 0);
    s.quadraticCurveTo(0, -0.033, w, 0);
    s.bezierCurveTo(w * 0.64, -h * 1.3, -w * 0.55, -h * 1.34, -w, 0);
    const geometry = new TessellateModifier(0.045, 5).modify(new T.ShapeGeometry(s));
    const pos = geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i) - (color === 0x4a0909 ? 0.096 : 0.11);
      pos.setXYZ(
        i,
        x,
        y,
        0.09 + offset + 0.322 * Math.sqrt(1 - (x / 0.401) ** 2 - (y / 0.36) ** 2),
      );
    }
    head.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ color })));
  }
  const clips = [
    ["Descanso", 3, 0.045, 0.05, 0.04],
    ["Ataque", 0.7, 0.03, 0.26, 0.32],
    ["Especial", 1.35, 0.145, -0.12, 0.55],
    ["Dano", 0.48, -0.06, -0.23, -0.17],
    ["Derrota", 1.1, -0.39, 0.94, 0.25],
    ["Metamorfose", 1.6, 0.1, -0.15, pi * 2],
    ["Descoberta", 1.25, 0.15, 0.09, -0.63],
  ] as const;
  const animations = clips.map(([name, d, y, x, z]) => {
    const fallen = name === "Derrota";
    const times = [0, d * 0.26, d * 0.55, d];
    return new T.AnimationClip(name, d, [
      new T.NumberKeyframeTrack("EmberHead.position[y]", times, [
        1.02,
        1.02 + y * 0.6,
        1.02 + y,
        fallen ? 1.02 + y : 1.02,
      ]),
      new T.NumberKeyframeTrack("EmberHead.rotation[x]", times, [0, -x * 0.4, x, fallen ? x : 0]),
      new T.NumberKeyframeTrack("EmberCrown.rotation[z]", times, [0, z * 0.25, z, 0]),
    ]);
  });
  return { scene, animations };
}
