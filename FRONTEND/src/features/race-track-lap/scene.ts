import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildFlags, createDust } from './trackActors';
import { pointAt } from './trackGeometry';
import { buildWorld } from './trackWorld';

export type FlagState = 'pending' | 'passed' | 'warning';
export interface FlagPoint { x: number; y: number; depth: number; visible: boolean }

export interface TrackScene {
  setProgress: (fraction: number) => void;
  setGalloping: (on: boolean) => void;
  setFlags: (states: FlagState[]) => void;
  zoom: (factor: number) => void;
  dispose: () => void;
}

const HORSE_LENGTH = 6.8;
const HORSE_YAW = Math.PI / 2;
const MIN_DISTANCE = 45;
const MAX_DISTANCE = 210;
const WIDE_ASPECT = 16 / 9;
const HALF_FOV = THREE.MathUtils.degToRad(16);
const WORLD_RISE = 0.058;
const WORLD_MIDDLE = 0.162;
const FLAG_COLORS: Record<FlagState, number> = { pending: 0xa9b3bd, passed: 0x149a63, warning: 0xe0402f };

const disposeScene = (scene: THREE.Scene) => scene.traverse((o) => {
  if (!(o instanceof THREE.Mesh)) return;
  o.geometry.dispose();
  (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: THREE.Material & { map?: THREE.Texture | null }) => { m.map?.dispose(); m.dispose(); });
  if (o instanceof THREE.InstancedMesh) o.dispose();
});

export const createTrackScene = (
  host: HTMLElement,
  modelUrl: string,
  flagCount: number,
  onFrame: (flags: FlagPoint[]) => void,
  onError: () => void,
): TrackScene => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, WIDE_ASPECT, 5, 400);
  camera.position.set(0, 30, 127);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, -2.8, 0);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = 0.3;
  controls.maxPolarAngle = 1.45;
  renderer.domElement.style.touchAction = 'pan-y';

  let mixer: THREE.AnimationMixer | null = null;
  let action: THREE.AnimationAction | null = null;
  let galloping = false;
  let fraction = 0;
  let dirty = true;
  let visible = true;
  let dusty = false;
  const refresh = () => { dirty = true; };
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.addEventListener('change', refresh);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fae8a, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(30, 70, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50 });
  scene.add(sun);

  buildWorld(scene, refresh);
  const flags = buildFlags(scene, flagCount, FLAG_COLORS.pending);
  const stepDust = createDust(scene);
  const horse = new THREE.Group();
  scene.add(horse);

  new GLTFLoader().load(modelUrl, (gltf) => {
    const model = gltf.scene;
    const size = new THREE.Box3().setFromObject(model, true).getSize(new THREE.Vector3());
    model.scale.setScalar(HORSE_LENGTH / (Math.max(size.x, size.z) || 1));
    model.position.y -= new THREE.Box3().setFromObject(model, true).min.y;
    model.rotation.y = HORSE_YAW;
    model.traverse((o) => { o.castShadow = true; });
    horse.add(model);
    if (gltf.animations[0]) {
      mixer = new THREE.AnimationMixer(model);
      action = mixer.clipAction(gltf.animations[0]);
      action.play();
      mixer.update(0.12);
      action.paused = !galloping;
    }
    host.dataset.animated = String(!!mixer);
    refresh();
  }, undefined, onError);

  const place = () => {
    const p = pointAt(fraction);
    horse.position.set(p.x, 0.06, p.z);
    horse.rotation.y = p.heading;
    refresh();
  };
  place();

  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan((Math.tan(HALF_FOV) * WIDE_ASPECT) / camera.aspect));
    camera.setViewOffset(w, h, 0, h / 2 - (WORLD_MIDDLE + WORLD_RISE) * w, w, h);
    refresh();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const viewport = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); });
  viewport.observe(host);
  resize();

  const projected = new THREE.Vector3();
  let before = performance.now();
  let frame = 0;
  const loop = () => {
    frame = requestAnimationFrame(loop);
    const now = performance.now();
    const dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    if (!visible || document.hidden) return;
    controls.update();
    const moving = galloping && !!mixer;
    if (moving) {
      mixer?.update(dt);
      host.dataset.gait = (action?.time ?? 0).toFixed(3);
    }
    if (!calm && (moving || dusty)) {
      dusty = stepDust(dt, fraction, moving);
      if (moving) flags.forEach((f) => f.wave(now / 1000));
      dirty = true;
    }
    if (!dirty && !moving) return;
    dirty = false;
    renderer.render(scene, camera);
    const w = host.clientWidth, h = host.clientHeight;
    onFrame(flags.map((f) => {
      projected.copy(f.tip).project(camera);
      return { x: ((projected.x + 1) / 2) * w, y: ((1 - projected.y) / 2) * h, depth: projected.z, visible: projected.z < 1 };
    }));
  };
  loop();

  return {
    setProgress: (f) => {
      const next = Math.max(0, Math.min(1, f));
      if (next === fraction) return;
      fraction = next;
      place();
    },
    setGalloping: (on) => {
      if (on === galloping) return;
      galloping = on;
      if (action) action.paused = !on;
      refresh();
    },
    zoom: (factor) => {
      const offset = camera.position.clone().sub(controls.target);
      offset.setLength(Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, offset.length() * factor)));
      camera.position.copy(controls.target).add(offset);
      refresh();
    },
    setFlags: (states) => states.forEach((s, i) => {
      const cloth = flags[i]?.cloth;
      if (!cloth || cloth.color.getHex() === FLAG_COLORS[s]) return;
      cloth.color.setHex(FLAG_COLORS[s]);
      refresh();
    }),
    dispose: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      viewport.disconnect();
      controls.dispose();
      disposeScene(scene);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
};
