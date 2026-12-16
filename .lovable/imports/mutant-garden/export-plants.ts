import fs from "node:fs";
import * as T from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plantForms } from "./plant-geometries.ts";
import { colors, renderPlant } from "./plant-anatomy.ts";
import { seeds } from "./game.ts";

class BunFileReader {
  result: ArrayBuffer | string | null = null;
  onloadend: null | (() => void) = null;
  onerror: null | ((error: unknown) => void) = null;
  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then((value) => {
      this.result = value;
      this.onloadend?.();
    }).catch((error) => this.onerror?.(error));
  }
}
(globalThis as unknown as { FileReader: typeof BunFileReader }).FileReader = BunFileReader;

const output = "/tmp/mutant-plant-models";
fs.mkdirSync(output, { recursive: true });
const forms = plantForms();
const names = ["Raiz", "Corpo", "Copa", "MembroEsquerdo", "MembroDireito"];
const clips = ["Descanso", "Ataque", "Especial", "Dano", "Derrota", "Metamorfose", "Descoberta"];

function quaternion(x: number, y: number, z: number) {
  const value = new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
  return value.toArray();
}

function animation(species: number, name: string, bones: T.Bone[]) {
  const duration = name === "Derrota" || name === "Metamorfose" ? 1.6 : name === "Ataque" ? 0.8 : 2.4;
  const frequency = 0.8 + (species % 6) * 0.11;
  const amount = 0.07 + (species % 4) * 0.018;
  const tracks: T.KeyframeTrack[] = [];
  const [root, body, crown, left, right] = bones;
  if (!root || !body || !crown || !left || !right) throw new Error("Esqueleto incompleto");
  if (name === "Descanso") {
    tracks.push(new T.QuaternionKeyframeTrack(`${body.name}.quaternion`, [0, duration / 2, duration], [0, 0, 0, 1, ...quaternion(0, 0, amount), 0, 0, 0, 1]));
    tracks.push(new T.QuaternionKeyframeTrack(`${crown.name}.quaternion`, [0, duration / 2, duration], [...quaternion(0, 0, -amount), ...quaternion(amount, 0.05 * frequency, amount), ...quaternion(0, 0, -amount)]));
  } else if (name === "Ataque") {
    tracks.push(new T.QuaternionKeyframeTrack(`${crown.name}.quaternion`, [0, 0.28, 0.48, duration], [0, 0, 0, 1, ...quaternion(-0.35 - amount, 0, -amount), ...quaternion(0.18, 0, amount), 0, 0, 0, 1]));
    tracks.push(new T.QuaternionKeyframeTrack(`${body.name}.quaternion`, [0, 0.3, duration], [0, 0, 0, 1, ...quaternion(0, 0, -0.12 - amount), 0, 0, 0, 1]));
  } else if (name === "Especial") {
    tracks.push(new T.QuaternionKeyframeTrack(`${left.name}.quaternion`, [0, duration / 2, duration], [0, 0, 0, 1, ...quaternion(0, amount * 2, 0.5 + amount), 0, 0, 0, 1]));
    tracks.push(new T.QuaternionKeyframeTrack(`${right.name}.quaternion`, [0, duration / 2, duration], [0, 0, 0, 1, ...quaternion(0, -amount * 2, -0.5 - amount), 0, 0, 0, 1]));
    tracks.push(new T.QuaternionKeyframeTrack(`${crown.name}.quaternion`, [0, duration], [0, 0, 0, 1, ...quaternion(0, Math.PI * 2 * frequency, 0)]));
  } else if (name === "Dano") {
    tracks.push(new T.QuaternionKeyframeTrack(`${body.name}.quaternion`, [0, 0.12, 0.25, 0.4, 0.7], [0, 0, 0, 1, ...quaternion(0, 0, 0.24), ...quaternion(0, 0, -0.2), ...quaternion(0, 0, 0.1), 0, 0, 0, 1]));
  } else if (name === "Derrota") {
    tracks.push(new T.QuaternionKeyframeTrack(`${root.name}.quaternion`, [0, duration], [0, 0, 0, 1, ...quaternion(0.25, 0, 1.35)]));
    tracks.push(new T.VectorKeyframeTrack(`${root.name}.position`, [0, duration], [0, 0, 0, 0, -0.35, 0]));
  } else if (name === "Metamorfose") {
    tracks.push(new T.VectorKeyframeTrack(`${body.name}.scale`, [0, duration * 0.45, duration * 0.7, duration], [1, 1, 1, 0.82, 1.12, 0.82, 1.14, 1.14, 1.14, 1, 1, 1]));
    tracks.push(new T.QuaternionKeyframeTrack(`${crown.name}.quaternion`, [0, duration], [0, 0, 0, 1, ...quaternion(0, Math.PI * 2, 0)]));
  } else {
    tracks.push(new T.VectorKeyframeTrack(`${root.name}.scale`, [0, duration * 0.35, duration * 0.7, duration], [0.01, 0.01, 0.01, 1.12, 1.12, 1.12, 0.96, 0.96, 0.96, 1, 1, 1]));
    tracks.push(new T.QuaternionKeyframeTrack(`${body.name}.quaternion`, [0, duration], [0, 0, 0, 1, ...quaternion(0, Math.PI * 2, 0)]));
  }
  return new T.AnimationClip(name, duration, tracks);
}

async function buildSpecies(species: number) {
  const pieces: T.BufferGeometry[] = [];
  let partCount = 0;
  renderPlant(species, 0, 0, 4, 6, (hex, x, y, z, w, h = w, d = w, angle = 0, kind = 0, pitch = 0) => {
    const source = forms[kind] ?? forms[0]!;
    let geometry = source.clone();
    const matrix = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(pitch, 0.14, angle, "YXZ")),
      new T.Vector3(w, h, d),
    );
    geometry.applyMatrix4(matrix);
    if (geometry.index) {
      const expanded = geometry.toNonIndexed();
      geometry.dispose();
      geometry = expanded;
    }
    for (const attribute of Object.keys(geometry.attributes)) {
      if (attribute !== "position" && attribute !== "normal") geometry.deleteAttribute(attribute);
    }
    if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
    const count = geometry.getAttribute("position").count;
    const color = new T.Color(hex);
    const colorValues = new Float32Array(count * 3);
    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);
    const positions = geometry.getAttribute("position");
    for (let vertex = 0; vertex < count; vertex++) {
      colorValues.set([color.r, color.g, color.b], vertex * 3);
      const px = positions.getX(vertex), py = positions.getY(vertex);
      const bone = py > 0.78 ? 2 : px < -0.29 ? 3 : px > 0.29 ? 4 : 1;
      skinIndices[vertex * 4] = bone;
      skinWeights[vertex * 4] = 1;
    }
    geometry.setAttribute("color", new T.BufferAttribute(colorValues, 3));
    geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(skinIndices, 4));
    geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(skinWeights, 4));
    pieces.push(geometry);
    partCount++;
  });
  const merged = mergeGeometries(pieces, false);
  if (!merged) throw new Error(`Não foi possível montar ${seeds[species]![1]}`);
  const geometry = mergeVertices(merged, 0.0001);
  merged.dispose();
  pieces.forEach((piece) => piece.dispose());
  const material = new T.MeshStandardMaterial({
    name: `${seeds[species]![1]} — material genético`,
    vertexColors: true,
    roughness: species === 10 || species === 1 ? 0.26 : 0.5 + (species % 3) * 0.08,
    metalness: species === 10 || species === 2 ? 0.28 : 0.03,
  });
  const root = new T.Bone(); root.name = names[0]!;
  const body = new T.Bone(); body.name = names[1]!;
  const crown = new T.Bone(); crown.name = names[2]!; crown.position.y = 0.65;
  const left = new T.Bone(); left.name = names[3]!; left.position.set(-0.25, 0.48, 0);
  const right = new T.Bone(); right.name = names[4]!; right.position.set(0.25, 0.48, 0);
  root.add(body); body.add(crown, left, right);
  const bones = [root, body, crown, left, right];
  const model = new T.SkinnedMesh(geometry, material);
  model.name = seeds[species]![1];
  model.add(root);
  model.bind(new T.Skeleton(bones));
  model.castShadow = true;
  model.receiveShadow = true;
  const scene = new T.Group();
  scene.name = `Mutant Garden — ${model.name}`;
  scene.add(model);
  scene.userData = { species, anatomy: "original", growth: 4, rarity: 6 };
  const animations = clips.map((name) => animation(species, name, bones));
  const data = await new GLTFExporter().parseAsync(scene, {
    binary: true,
    animations,
    onlyVisible: true,
    trs: true,
  });
  if (!(data instanceof ArrayBuffer)) throw new Error("Exportação GLB inválida");
  const file = `${String(species).padStart(2, "0")}-${seeds[species]![1].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}.glb`;
  fs.writeFileSync(`${output}/${file}`, Buffer.from(data));
  return {
    species,
    name: seeds[species]![1],
    file,
    bytes: data.byteLength,
    parts: partCount,
    triangles: (geometry.index?.count ?? geometry.getAttribute("position").count) / 3,
    bones: bones.length,
    animations: animations.map((clip) => clip.name),
  };
}

const manifest = [];
for (let species = 0; species < seeds.length; species++) {
  const entry = await buildSpecies(species);
  manifest.push(entry);
  console.log(`${entry.name}: ${entry.parts} partes, ${entry.triangles} triângulos, ${entry.bytes} bytes`);
}
fs.writeFileSync(`${output}/manifest.json`, JSON.stringify(manifest, null, 2));
console.log(`GLB exportados em ${output}`);
