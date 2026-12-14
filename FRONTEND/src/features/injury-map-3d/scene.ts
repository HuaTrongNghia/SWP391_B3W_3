import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HORSE_MODEL_ANIMATION, modelToMap } from './logic';

export type Marker = { key: string; y: number; z: number };
export type ScreenSpot = { x: number; y: number; front: boolean };

export interface InjuryScene {
  setRunning: (on: boolean) => void;
  setMarkers: (markers: Marker[]) => void;
  pick: (clientX: number, clientY: number) => { x: number; y: number } | null;
  animationTime: () => number;
  dispose: () => void;
}

interface Options {
  host: HTMLElement;
  modelUrl: string;
  onReady: (info: { animated: boolean }) => void;
  onError: () => void;
  onFrame: (spots: Record<string, ScreenSpot>) => void;
}

const BODY_COLOR = 0x2d6a4f;
const RIM_COLOR = new THREE.Color(0x14532d);
const CAMERA_FOV = 30;
const CAMERA_POLAR = THREE.MathUtils.degToRad(80);

const glassMaterial = () => {
  const material = new THREE.MeshStandardMaterial({
    color: BODY_COLOR,
    roughness: 0.35,
    metalness: 0,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: RIM_COLOR };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
gl_FragColor.rgb = mix(gl_FragColor.rgb, uRimColor, rim * 0.55);
gl_FragColor.a = clamp(gl_FragColor.a + rim * 0.4, 0.0, 1.0);`);
  };
  return material;
};

export const createInjuryScene = ({ host, modelUrl, onReady, onError, onFrame }: Options): InjuryScene => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6f8f6a, 1.8));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(300, 400, 200);
  scene.add(key);

  let body: THREE.Mesh | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  let action: THREE.AnimationAction | null = null;
  let running = false;
  let dirty = true;
  let alive = true;
  let markers: Marker[] = [];
  let placed: { key: string; position: THREE.Vector3 }[] = [];
  let fitDistance = 500;
  controls.addEventListener('change', () => { dirty = true; });

  const surfaceRay = new THREE.Raycaster();
  const placeMarkers = () => {
    const mesh = body;
    const reach = mesh ? new THREE.Box3().setFromObject(mesh).max.x + 1 : 0;
    placed = markers.map((m) => {
      if (!mesh) return { key: m.key, position: new THREE.Vector3(0, m.y, m.z) };
      surfaceRay.set(new THREE.Vector3(reach, m.y, m.z), new THREE.Vector3(-1, 0, 0));
      const hit = surfaceRay.intersectObject(mesh, false)[0];
      return { key: m.key, position: new THREE.Vector3(hit ? hit.point.x : 0, m.y, m.z) };
    });
    dirty = true;
  };

  const frame = (mesh: THREE.Mesh) => {
    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const aspect = camera.aspect || 1;
    const vertical = (size.y * 1.3) / 2 / Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
    const horizontal = (size.z * 1.2) / 2 / (Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)) * aspect);
    fitDistance = Math.max(vertical, horizontal);
    controls.target.copy(center);
    camera.position.set(center.x + fitDistance * Math.sin(CAMERA_POLAR), center.y + fitDistance * Math.cos(CAMERA_POLAR), center.z);
    controls.minDistance = fitDistance * 0.35;
    controls.maxDistance = fitDistance * 1.8;
    camera.near = fitDistance / 100;
    camera.far = fitDistance * 20;
    camera.updateProjectionMatrix();
    controls.update();
    dirty = true;
  };

  new GLTFLoader().loadAsync(modelUrl).then((gltf) => {
    if (!alive) return;
    const model = gltf.scene;
    scene.add(model);
    const clip = (HORSE_MODEL_ANIMATION && THREE.AnimationClip.findByName(gltf.animations, HORSE_MODEL_ANIMATION)) || gltf.animations[0];
    if (clip) {
      mixer = new THREE.AnimationMixer(model);
      action = mixer.clipAction(clip);
      action.play();
      action.paused = true;
      mixer.update(0);
    }
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      o.material = glassMaterial();
      body ??= o;
    });
    if (body) frame(body);
    placeMarkers();
    onReady({ animated: !!clip });
  }).catch(() => { if (alive) onError(); });

  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const clock = new THREE.Clock();
  const projected = new THREE.Vector3();
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const dt = clock.getDelta();
    controls.update();
    if (running && mixer) {
      mixer.update(dt);
      dirty = true;
    }
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
    const w = host.clientWidth, h = host.clientHeight;
    const spots: Record<string, ScreenSpot> = {};
    for (const m of placed) {
      projected.copy(m.position).project(camera);
      spots[m.key] = { x: ((projected.x + 1) / 2) * w, y: ((1 - projected.y) / 2) * h, front: Math.sign(camera.position.x - controls.target.x) === Math.sign(m.position.x || 1) };
    }
    onFrame(spots);
  };
  loop();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  return {
    setRunning: (on) => {
      running = on;
      if (action && mixer) {
        action.paused = !on;
        if (!on) {
          action.time = 0;
          mixer.update(0);
        }
      }
      dirty = true;
    },
    setMarkers: (next) => { markers = next; placeMarkers(); },
    pick: (clientX, clientY) => {
      if (!body) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(body, false)[0];
      return hit ? modelToMap(hit.point) : null;
    },
    animationTime: () => action?.time ?? 0,
    dispose: () => {
      alive = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
};
