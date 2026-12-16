import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type FlagState = 'pending' | 'passed' | 'warning';

export interface TrackScene {
  setProgress: (fraction: number) => void;
  setGalloping: (on: boolean) => void;
  setFlags: (states: FlagState[]) => void;
  zoom: (factor: number) => void;
  dispose: () => void;
}

const STRAIGHT = 34;
const RADIUS = 13;
const LANE = 4.4;
const PERIMETER = 2 * STRAIGHT + 2 * Math.PI * RADIUS;
const HORSE_LENGTH = 6;
const MIN_DISTANCE = 30;
const MAX_DISTANCE = 170;
const HORSE_YAW = Math.PI / 2;
const FLAG_COLORS: Record<FlagState, number> = { pending: 0xb8c2bd, passed: 0x10b981, warning: 0xef4444 };

const stadiumPoint = (fraction: number, offset = 0) => {
  const r = RADIUS + offset;
  let d = (((fraction % 1) + 1) % 1) * PERIMETER;
  const half = STRAIGHT / 2;
  if (d < half) return { x: d, z: r, heading: 0 };
  d -= half;
  const arc = Math.PI * RADIUS;
  if (d < arc) {
    const a = d / RADIUS;
    return { x: half + Math.sin(a) * r, z: Math.cos(a) * r, heading: a };
  }
  d -= arc;
  if (d < STRAIGHT) return { x: half - d, z: -r, heading: Math.PI };
  d -= STRAIGHT;
  if (d < arc) {
    const a = d / RADIUS;
    return { x: -half - Math.sin(a) * r, z: -Math.cos(a) * r, heading: Math.PI + a };
  }
  d -= arc;
  return { x: -half + d, z: r, heading: 0 };
};

const stadiumShape = (r: number) => {
  const half = STRAIGHT / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half, r);
  shape.lineTo(half, r);
  shape.absarc(half, 0, r, Math.PI / 2, -Math.PI / 2, true);
  shape.lineTo(-half, -r);
  shape.absarc(-half, 0, r, -Math.PI / 2, -Math.PI * 1.5, true);
  return shape;
};

const flat = (geometry: THREE.BufferGeometry, color: number, y: number) => {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
};

const box = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

const railLine = (offset: number) => {
  const pts = Array.from({ length: 241 }, (_, i) => {
    const p = stadiumPoint(i / 240, offset);
    return new THREE.Vector3(p.x, 0.55, p.z);
  });
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff }));
};

const buildWorld = (scene: THREE.Scene) => {
  scene.add(box(96, 2, 64, 0x5fb85a, 0, -1, 0));
  const ring = stadiumShape(RADIUS + LANE / 2);
  ring.holes.push(stadiumShape(RADIUS - LANE / 2));
  scene.add(flat(new THREE.ShapeGeometry(ring, 48), 0xd9b98a, 0.02));
  scene.add(flat(new THREE.ShapeGeometry(stadiumShape(RADIUS - LANE / 2 - 0.2), 48), 0x7cc96f, 0.015));
  const pond = flat(new THREE.CircleGeometry(3, 32), 0x4fa3e0, 0.03);
  pond.scale.set(1.5, 1, 1);
  pond.position.set(-8, 0.03, 2);
  scene.add(pond);
  scene.add(railLine(RADIUS + LANE / 2), railLine(RADIUS - LANE / 2));
  for (let i = 0; i < 6; i += 1) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(LANE + 0.6, 0.05, i % 2 ? 0.25 : 0.25), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x111111 : 0xffffff }));
    post.position.set(0.12 + (i - 2.5) * 0.25, 0.05, RADIUS);
    post.rotation.y = Math.PI / 2;
    scene.add(post);
  }
  const startGate = box(0.25, 2.6, 0.25, 0xffffff, 0, 1.3, RADIUS + LANE / 2 + 0.6);
  const startGate2 = box(0.25, 2.6, 0.25, 0xffffff, 0, 1.3, RADIUS - LANE / 2 - 0.6);
  const startBar = box(0.3, 0.5, LANE + 1.5, 0xef4444, 0, 2.7, RADIUS);
  scene.add(startGate, startGate2, startBar);
  scene.add(box(30, 3.5, 6, 0xe8ecef, 0, 1.75, -26));
  const seats = box(30, 1.2, 4, 0xf28c38, 0, 4, -25.6);
  seats.rotation.x = -0.35;
  scene.add(seats);
  scene.add(box(32, 0.4, 7.5, 0x9aa7b4, 0, 6.2, -26.2));
  scene.add(box(8, 14, 8, 0xdbe6f2, -40, 7, -24), box(8.2, 0.4, 8.2, 0x6b8fb8, -40, 14.2, -24));
  scene.add(box(10, 3, 6, 0x3d7fd0, 34, 1.5, -26));
  const treeMat = new THREE.MeshLambertMaterial({ color: 0x2f8f4a });
  for (let i = 0; i < 14; i += 1) {
    const tree = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.2, 8), treeMat);
    tree.position.set(-44 + i * 6.8, 1.6, -31);
    tree.castShadow = true;
    scene.add(tree);
  }
};

const buildArrows = (scene: THREE.Scene, count: number) => {
  const shape = new THREE.Shape();
  shape.moveTo(1.1, 0);
  shape.lineTo(-0.5, 0.9);
  shape.lineTo(-0.1, 0);
  shape.lineTo(-0.5, -0.9);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < count; i += 1) {
    const p = stadiumPoint((i + 0.5) / count);
    const arrow = new THREE.Mesh(geometry, material);
    arrow.position.set(p.x, 0.06, p.z);
    arrow.rotation.y = p.heading;
    scene.add(arrow);
  }
};

const buildFlags = (scene: THREE.Scene, count: number) => Array.from({ length: count }, (_, i) => {
  const p = stadiumPoint((i + 1) / count, LANE / 2 + 1.1);
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }));
  pole.position.y = 1.7;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95), new THREE.MeshLambertMaterial({ color: FLAG_COLORS.pending, side: THREE.DoubleSide }));
  cloth.position.set(0.75, 2.9, 0);
  group.add(pole, cloth);
  group.position.set(p.x, 0, p.z);
  group.rotation.y = p.heading;
  scene.add(group);
  return { group, cloth, tip: new THREE.Vector3(p.x, 3.6, p.z) };
});

export const createTrackScene = (
  host: HTMLElement,
  modelUrl: string,
  flagCount: number,
  onFrame: (flags: { x: number; y: number; visible: boolean }[]) => void,
  onError: () => void,
): TrackScene => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400);
  camera.position.set(52, 58, 78);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, -2);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.maxPolarAngle = Math.PI / 2.3;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6f8f6a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(40, 70, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 45, bottom: -45 });
  scene.add(sun);

  buildWorld(scene);
  buildArrows(scene, 18);
  const flags = buildFlags(scene, flagCount);

  const horse = new THREE.Group();
  scene.add(horse);
  let mixer: THREE.AnimationMixer | null = null;
  let action: THREE.AnimationAction | null = null;
  let galloping = false;
  let fraction = 0;
  let dirty = true;
  let visible = true;
  controls.addEventListener('change', () => { dirty = true; });

  new GLTFLoader().load(modelUrl, (gltf) => {
    const model = gltf.scene;
    const size = new THREE.Box3().setFromObject(model, true).getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.z) || 1;
    model.scale.setScalar(HORSE_LENGTH / longest);
    const fitted = new THREE.Box3().setFromObject(model, true);
    model.position.y -= fitted.min.y;
    model.rotation.y = HORSE_YAW;
    model.traverse((o) => { o.castShadow = true; });
    horse.add(model);
    dirty = true;
    if (gltf.animations[0]) {
      mixer = new THREE.AnimationMixer(model);
      action = mixer.clipAction(gltf.animations[0]);
      action.play();
      action.paused = !galloping;
    }
    host.dataset.animated = String(!!mixer);
  }, undefined, onError);

  const place = () => {
    const p = stadiumPoint(fraction);
    horse.position.set(p.x, 0.04, p.z);
    horse.rotation.y = p.heading;
    dirty = true;
  };
  place();

  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const viewport = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; dirty = true; });
  viewport.observe(host);
  resize();

  const clock = new THREE.Clock();
  const projected = new THREE.Vector3();
  let frame = 0;
  const loop = () => {
    frame = requestAnimationFrame(loop);
    const dt = clock.getDelta();
    if (!visible || document.hidden) return;
    controls.update();
    const moving = galloping && !!mixer;
    if (moving) {
      mixer?.update(dt);
      host.dataset.gait = (action?.time ?? 0).toFixed(3);
    }
    if (!dirty && !moving) return;
    dirty = false;
    renderer.render(scene, camera);
    const w = host.clientWidth, h = host.clientHeight;
    onFrame(flags.map((f) => {
      projected.copy(f.tip).project(camera);
      return { x: ((projected.x + 1) / 2) * w, y: ((1 - projected.y) / 2) * h, visible: projected.z < 1 };
    }));
  };
  loop();

  return {
    setProgress: (f) => { fraction = Math.max(0, Math.min(1, f)); place(); },
    setGalloping: (on) => { galloping = on; dirty = true; if (action) action.paused = !on; },
    zoom: (factor) => {
      const offset = camera.position.clone().sub(controls.target);
      offset.setLength(Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, offset.length() * factor)));
      camera.position.copy(controls.target).add(offset);
      dirty = true;
    },
    setFlags: (states) => states.forEach((s, i) => {
      const m = flags[i]?.cloth.material as THREE.MeshLambertMaterial | undefined;
      m?.color.setHex(FLAG_COLORS[s]);
      dirty = true;
    }),
    dispose: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      viewport.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
};
