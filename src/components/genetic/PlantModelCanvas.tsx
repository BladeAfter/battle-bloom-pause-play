/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { emberModel } from "./EmberModel";
import { plantModelUrls } from "@/lib/plant-models";

const animationNames = [
  "Descanso",
  "Ataque",
  "Especial",
  "Dano",
  "Derrota",
  "Metamorfose",
  "Descoberta",
] as const;
type AnimationName = (typeof animationNames)[number];

export default function PlantModelCanvas({ species, name }: { species: number; name: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mixerRef = useRef<T.AnimationMixer | null>(null);
  const actionsRef = useRef<Partial<Record<AnimationName, T.AnimationAction>>>({});
  const rotationRef = useRef(0.35);
  const dragRef = useRef<{ x: number; rotation: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [animation, setAnimation] = useState<AnimationName>("Descanso");

  useEffect(() => {
    const host = hostRef.current,
      canvas = canvasRef.current;
    const url = plantModelUrls[species];
    if (!host || !canvas || !url) {
      setError(true);
      return;
    }
    let disposed = false,
      frame = 0,
      firstFrame = true;
    setReady(false);
    setError(false);
    setAnimation("Descanso");
    actionsRef.current = {};
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      setError(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = species !== 0;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(31, 1, 0.1, 50);
    camera.position.set(0, 0.95, 4.25);
    camera.lookAt(0, 0.69, 0);
    const key = new T.DirectionalLight(0xffe5b0, 3.1);
    key.position.set(-3, 5, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const rim = new T.DirectionalLight(0x8fe6cc, 2.1);
    rim.position.set(3, 2, -3);
    scene.add(new T.HemisphereLight(0xf2f7e9, 0x294d41, 2.1), key, rim);
    const ground = new T.Mesh(
      new T.CircleGeometry(1.15, 48),
      new T.ShadowMaterial({ opacity: 0.22 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const modelRoot = new T.Group();
    scene.add(modelRoot);
    modelRoot.rotation.y = rotationRef.current;
    if (species === 0) {
      const backlight = new T.DirectionalLight(0xff781d, 4);
      backlight.position.set(-2, 2, -3);
      scene.add(backlight);
    }
    let span = 1.65;
    const sparks = new T.BufferGeometry();
    const positions = new T.BufferAttribute(new Float32Array(species === 0 ? 108 : 0), 3);
    sparks.setAttribute("position", positions);
    const embers = new T.Points(
      sparks,
      new T.PointsMaterial({
        size: 0.019,
        color: 0xffb738,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    embers.frustumCulled = false;
    scene.add(embers);
    const resize = () => {
      const width = Math.max(1, host.clientWidth),
        height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.zoom = Math.min(1.06, (1.94 * camera.aspect) / span);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new T.Clock();
    function animate() {
      if (disposed) return;
      frame = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      mixerRef.current?.update(delta);
      if (!dragRef.current && !reducedMotion)
        modelRoot.position.y = 0.014 * Math.sin(clock.elapsedTime * 2);
      modelRoot.rotation.y += (rotationRef.current - modelRoot.rotation.y) * 0.09;
      if (positions.count) {
        const time = reducedMotion ? 0 : clock.elapsedTime;
        for (let i = 0; i < positions.count; i++) {
          const f = (i * 0.618 + time * (0.18 + (i % 3) * 0.04)) % 1;
          const a = i * 2.4 + f * 0.72,
            r = 0.7 + 0.19 * Math.sin(i * 19 + f * 4);
          positions.setXYZ(i, r * Math.cos(a), 0.28 + 1.55 * f, r * Math.sin(a));
        }
        positions.needsUpdate = true;
      }
      renderer.render(scene, camera);
      if (firstFrame && modelRoot.children.length) {
        firstFrame = false;
        setReady(true);
      }
    }
    const display = (gltf: { scene: T.Group; animations: T.AnimationClip[] }) => {
      if (disposed) {
        gltf.scene.traverse((object) => {
          if (object instanceof T.Mesh) object.geometry.dispose();
        });
        return;
      }
      const box = new T.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new T.Vector3());
      const center = box.getCenter(new T.Vector3());
      const scale = 1.65 / Math.max(size.y, 0.01);
      span = Math.max(size.x, size.z) * scale;
      resize();
      gltf.scene.scale.setScalar(scale);
      gltf.scene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      gltf.scene.traverse((object) => {
        if (object instanceof T.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
          object.frustumCulled = false;
        }
      });
      modelRoot.add(gltf.scene);
      const mixer = new T.AnimationMixer(gltf.scene);
      mixerRef.current = mixer;
      for (const clip of gltf.animations) {
        const actionName = animationNames.find((item) => item === clip.name);
        if (!actionName) continue;
        const action = mixer.clipAction(clip);
        if (actionName !== "Descanso") {
          action.setLoop(T.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        actionsRef.current[actionName] = action;
      }
      const initial = actionsRef.current.Descanso ?? mixer.clipAction(gltf.animations[0]!);
      initial.play();
      animate();
    };
    if (species === 0) display(emberModel());
    else
      new GLTFLoader().load(url, display, undefined, () => {
        if (!disposed) setError(true);
      });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      scene.traverse((object) => {
        if (object instanceof T.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      sparks.dispose();
      embers.material.dispose();
      renderer.dispose();
    };
  }, [species]);

  useEffect(() => {
    const mixer = mixerRef.current,
      next = actionsRef.current[animation];
    if (!mixer || !next) return;
    for (const action of Object.values(actionsRef.current)) {
      if (action && action !== next) action.stop();
    }
    next.reset().play();
    if (animation === "Descanso") return;
    const finished = (event: { action: T.AnimationAction }) => {
      if (event.action === next && animation !== "Derrota") setAnimation("Descanso");
    };
    mixer.addEventListener("finished", finished);
    return () => mixer.removeEventListener("finished", finished);
  }, [animation, ready]);

  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, rotation: rotationRef.current };
  }
  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (drag) rotationRef.current = drag.rotation + (event.clientX - drag.x) * 0.012;
  }
  function keyDown(event: React.KeyboardEvent<HTMLCanvasElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      rotationRef.current += event.key === "ArrowLeft" ? -0.22 : 0.22;
    }
  }

  return (
    <div className="plant-model-viewer" ref={hostRef} data-scene-ready={ready ? "true" : undefined}>
      <canvas
        ref={canvasRef}
        className="plant-model-canvas"
        aria-label={`${name}. Arraste ou use as setas para girar o modelo.`}
        tabIndex={0}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        onKeyDown={keyDown}
      />
      {!ready && !error && (
        <div className="model-loading" role="status">
          <i />
          <span>Carregando anatomia de {name}…</span>
        </div>
      )}
      {error && (
        <p className="model-error" role="alert">
          Não foi possível carregar o modelo. Feche esta apresentação e tente novamente.
        </p>
      )}
      {ready && (
        <div className="model-controls">
          <label>
            Animação
            <select
              value={animation}
              onChange={(event) => setAnimation(event.target.value as AnimationName)}
            >
              {animationNames.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <span>Arraste para girar · setas também funcionam</span>
        </div>
      )}
    </div>
  );
}
