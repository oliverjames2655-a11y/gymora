import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MUSCLES } from "./muscles";
import type { MuscleId } from "./types";

type Anchor = { point: THREE.Vector3; normal: THREE.Vector3 };
type Part = { material: THREE.MeshStandardMaterial; anchors: Anchor[]; glow: number };
/** Where a part is on screen, in pixels; `facing` is false while it is on the far side. */
export type Spot = { id: MuscleId; x: number; y: number; facing: boolean };

const GREY = new THREE.Color("#7b808c");
const RED = new THREE.Color("#d1000c");
const TONES: Record<string, string> = { tendon: "#b9bcc4", bone: "#c9c6be", eye: "#4a4e58" };
const HEIGHT = 1.71; // metres, feet at 0

/** The middle of a part's left and right half, on the front and on the back, where a label line can end. */
function findAnchors(mesh: THREE.Mesh, only?: "front" | "back"): Anchor[] {
  const { position, normal } = mesh.geometry.attributes;
  const spots = [[-1, 1], [1, 1], [-1, -1], [1, -1]].filter(([, face]) => !only || (face > 0) === (only === "front")).map(([side, face]) => ({ side, face, points: [] as Anchor[] }));
  const toWorld = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i < position.count; i += 1) {
    const point = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    const direction = new THREE.Vector3().fromBufferAttribute(normal, i).applyMatrix3(toWorld).normalize();
    spots.find(({ side, face }) => point.x * side >= 0 && direction.z * face > 0.4)?.points.push({ point, normal: direction });
  }
  return spots.filter(({ points }) => points.length > position.count * 0.09).map(({ points }) => {
    const middle = points.reduce((sum, item) => sum.add(item.point), new THREE.Vector3()).divideScalar(points.length);
    return points.reduce((best, item) => (item.point.distanceToSquared(middle) < best.point.distanceToSquared(middle) ? item : best));
  });
}

/** One row per visible part: labels stand in a column on the left and right, `gap` apart, each level with its part where it can be. */
export function placeLabels(spots: Spot[], width: number, height: number, gap: number) {
  return [true, false].flatMap((left) => {
    const side = spots.filter((spot) => spot.facing && spot.x < width / 2 === left).sort((a, b) => a.y - b.y);
    const tops: number[] = [];
    side.forEach((spot, index) => { tops[index] = Math.max(spot.y, index ? tops[index - 1] + gap : gap * 0.6); });
    for (let index = side.length - 1, limit = height - gap * 0.6; index >= 0; index -= 1, limit = tops[index + 1] - gap) tops[index] = Math.min(tops[index], limit);
    return side.map((spot, index) => ({ ...spot, left, top: tops[index] }));
  });
}

/** Radians the body turns for each pixel a finger moves. */
export const TURN = 0.011;

/** Loads the 3D body into a canvas. Throws when the browser has no WebGL or the model cannot load. */
export async function createBodyScene(canvas: HTMLCanvasElement, signal: AbortSignal, onFrame: (spots: Spot[], back: boolean) => void, pixelRatio = Math.min(window.devicePixelRatio, 2)) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.45;
  const key = new THREE.DirectionalLight("#ffffff", 2.6);
  key.position.set(-2, 3, 5);
  const rim = new THREE.DirectionalLight("#9db8ff", 2.2);
  rim.position.set(1.5, 2, -5);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 30);
  const body = new THREE.Group();
  scene.add(body);
  const parts = new Map<string, Part>();
  const geometries: THREE.BufferGeometry[] = [];

  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let angle = 0;
  let target = 0;
  let active: MuscleId[] = [];
  let focus: MuscleId | null = null;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const dispose = () => {
    cancelAnimationFrame(frame);
    geometries.forEach((geometry) => geometry.dispose());
    parts.forEach((part) => part.material.dispose());
    environment.dispose();
    renderer.dispose();
  };
  signal.addEventListener("abort", dispose, { once: true });

  try {
    const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/body.glb");
    model.updateMatrixWorld(true);
    model.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      const muscle = MUSCLES.find(({ id }) => id === item.name);
      // The model carries baked shadows as vertex colours.
      item.material = new THREE.MeshStandardMaterial({ color: TONES[item.name] ?? GREY, vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
      geometries.push(item.geometry);
      parts.set(item.name, { material: item.material, anchors: muscle ? findAnchors(item, muscle.side) : [], glow: 0 });
    });
    if (signal.aborted) dispose();
    else body.add(model);
  } catch (error) {
    dispose();
    throw error;
  }

  const wake = () => {
    if (!frame && !signal.aborted) { last = performance.now(); frame = requestAnimationFrame(draw); }
  };

  function draw(now: number) {
    frame = 0;
    const step = calm ? 1 : 1 - Math.exp(-(now - last) / 130);
    last = now;
    let moving = Math.abs(target - angle) > 0.002;
    angle = moving ? angle + (target - angle) * step : target;
    body.rotation.y = angle;
    for (const { id } of MUSCLES) {
      const part = parts.get(id);
      if (!part) continue;
      const wanted = active.includes(id) ? (focus && focus !== id ? 0.55 : 1) : 0;
      const more = Math.abs(wanted - part.glow) > 0.01;
      part.glow = more ? part.glow + (wanted - part.glow) * step : wanted;
      moving ||= more;
      part.material.color.lerpColors(GREY, RED, part.glow);
      part.material.emissive.set("#3a0003").multiplyScalar(part.glow * (focus === id ? 2.5 : 0.6));
    }
    renderer.render(scene, camera);

    body.updateMatrixWorld();
    const spots = active.flatMap((id, index): Spot[] => {
      const seen = (parts.get(id)?.anchors ?? []).map(({ point, normal }) => {
        const world = point.clone().applyMatrix4(body.matrixWorld);
        const facing = normal.clone().transformDirection(body.matrixWorld).dot(camera.position.clone().sub(world).normalize());
        const flat = world.project(camera);
        return { x: ((flat.x + 1) / 2) * width, y: ((1 - flat.y) / 2) * height, facing };
      });
      if (!seen.length) return [];
      const front = seen.filter((spot) => spot.facing > 0.3);
      const list = front.length ? front : seen;
      // Labels take turns left and right, so neighbours do not pile up on one side.
      const spot = list.reduce((best, item) => ((index % 2 ? item.x > best.x : item.x < best.x) ? item : best));
      return [{ id, x: spot.x, y: spot.y, facing: front.length > 0 }];
    });
    onFrame(spots, Math.cos(angle) < 0);
    if (moving) wake();
  }

  /** Turns to the nearest front (0) or back (half a turn). */
  const turnTo = (back: boolean) => {
    const rest = back ? Math.PI : 0;
    target = rest + Math.round((angle - rest) / (2 * Math.PI)) * 2 * Math.PI;
    wake();
  };
  const sideOf = (id: MuscleId) => MUSCLES.find((item) => item.id === id)?.side;

  return {
    resize(newWidth: number, newHeight: number) {
      if (!newWidth || !newHeight || signal.aborted) return;
      width = newWidth;
      height = newHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.set(0, HEIGHT / 2, (HEIGHT * 1.09) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      wake();
    },
    /** Colours these parts red and turns to the side that shows most of them. */
    show(ids: MuscleId[]) {
      active = ids;
      // Back day often comes with biceps; the back is the bigger part, so it counts double.
      const weigh = (side: "front" | "back") => ids.filter((id) => sideOf(id) === side).length;
      turnTo(weigh("back") + (ids.includes("back") ? 1 : 0) > weigh("front"));
    },
    focus(id: MuscleId | null) {
      focus = id;
      const side = id && sideOf(id);
      if (side) turnTo(side === "back");
      wake();
    },
    turnTo,
    rotate(radians: number) {
      target += radians;
      angle = target;
      wake();
    },
    /** The red part under this point of the canvas, if any. */
    pick(x: number, y: number): MuscleId | null {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      const hits = ray.intersectObject(body);
      // A tap often lands on a tendon lying over the muscle, so look a little deeper than the first hit.
      const hit = hits.find((item) => item.distance < hits[0].distance + 0.04 && active.includes(item.object.name as MuscleId));
      return (hit?.object.name as MuscleId) ?? null;
    },
  };
}

export type BodyScene = Awaited<ReturnType<typeof createBodyScene>>;
