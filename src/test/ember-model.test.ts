import { AnimationMixer, Box3, Mesh, Vector3 } from "three";
import { expect, it } from "vitest";
import { emberModel } from "@/components/genetic/EmberModel";

it("mantém a Brasa tridimensional e animada em todas as ações da coleção", () => {
  const { scene, animations } = emberModel();
  const size = new Box3().setFromObject(scene).getSize(new Vector3());
  expect(size.z).toBeGreaterThan(0.5);
  expect(animations.map((clip) => clip.name)).toEqual([
    "Descanso",
    "Ataque",
    "Especial",
    "Dano",
    "Derrota",
    "Metamorfose",
    "Descoberta",
  ]);
  const mixer = new AnimationMixer(scene);
  const head = scene.getObjectByName("EmberHead")!;
  const y = head.position.y;
  for (const clip of animations) {
    expect(clip.validate()).toBe(true);
    mixer.clipAction(clip).play();
    mixer.update(clip.duration * 0.55);
    expect(head.position.y).not.toBeCloseTo(y, 3);
    mixer.stopAllAction();
  }
  scene.traverse((object) => {
    if (object instanceof Mesh) {
      expect(object.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
    }
  });
});
