import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HORSE_MODEL_ANIMATION, mapToModel, modelToMap } from './logic';
import { sideOf, type InjuryDirection, type InjurySpot } from './direction';

export type Marker = { key: string; y: number; z: number; direction: InjuryDirection };
export type ScreenSpot = { x: number; y: number; front: boolean };

export interface InjuryScene {
  setRunning: (on: boolean) => void;
  setMarkers: (markers: Marker[]) => void;
  pick: (clientX: number, clientY: number) => InjurySpot | null;
  look: (direction: InjuryDirection) => void;
  animationTime: () => number;
  dispose: () => void;
}

interface Options {
  host: HTMLElement;
  modelUrl: string;
  view: InjuryDirection;
  onReady: (info: { animated: boolean }) => void;
  onError: () => void;
  onFrame: (spots: Record<string, ScreenSpot>) => void;
}

const BODY_COLOR = 0x2d6a4f;
const RIM_COLOR = new THREE.Color(0x14532d);
const CAMERA_FOV = 30;
const CAMERA_TILT = Math.cos(THREE.MathUtils.degToRad(80));
const CAMERA_FROM: Record<InjuryDirection, [number, number, number]> = {
  left: [1, CAMERA_TILT, 0],
  innerLeft: [-1, CAMERA_TILT, 0],
  right: [-1, CAMERA_TILT, 0],
  innerRight: [1, CAMERA_TILT, 0],
  front: [0, CAMERA_TILT, 1],
  back: [0, CAMERA_TILT, -1],
  top: [0.01, 1, 0],
  bottom: [0.01, -1, 0],
};
const OUTWARD: Record<InjuryDirection, THREE.Vector3> = {
  left: new THREE.Vector3(1, 0, 0),
  innerLeft: new THREE.Vector3(-1, 0, 0),
  right: new THREE.Vector3(-1, 0, 0),
  innerRight: new THREE.Vector3(1, 0, 0),
  front: new THREE.Vector3(0, 0, 1),
  back: new THREE.Vector3(0, 0, -1),
  top: new THREE.Vector3(0, 1, 0),
  bottom: new THREE.Vector3(0, -1, 0),
};
const MIDLINE_HALF_WIDTH = 0.3;
const SAME_SIDE_MIN = 0.02;
const SEARCH_RADII = [0, 0.05, 0.1, 0.2, 0.35, 0.6, 1, 1.5];
const SEARCH_ANGLES = 16;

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

export const createInjuryScene = ({ host, modelUrl, view, onReady, onError, onFrame }: Options): InjuryScene => {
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
  let placed: { key: string; position: THREE.Vector3; outward: THREE.Vector3 }[] = [];
  let fitDistance = 500;
  controls.addEventListener('change', () => { dirty = true; });

  const surfaceRay = new THREE.Raycaster();
  const crossings = (mesh: THREE.Mesh, y: number, z: number, side: 1 | -1) => {
    const reach = new THREE.Box3().setFromObject(mesh).max.x + 1;
    surfaceRay.set(new THREE.Vector3(reach * side, y, z), new THREE.Vector3(-side, 0, 0));
    return surfaceRay.intersectObject(mesh, false).map((h) => ({ x: h.point.x * side, outward: h.face ? h.face.normal.clone().transformDirection(mesh.matrixWorld) : new THREE.Vector3(side, 0, 0) }))
      .filter((c) => c.x > SAME_SIDE_MIN)
      .sort((a, b) => a.x - b.x);
  };
  const surfacePoint = ({ y, z, direction }: Marker) => {
    const side = sideOf(direction);
    const fallback = { position: new THREE.Vector3(0, y, z), outward: OUTWARD[direction] };
    if (!body || !side) return fallback;
    const sign = side === 'left' ? 1 : -1;
    const inner = direction === 'innerLeft' || direction === 'innerRight';
    for (const radius of SEARCH_RADII) {
      for (let i = 0; i < (radius ? SEARCH_ANGLES : 1); i += 1) {
        const angle = (i / SEARCH_ANGLES) * Math.PI * 2;
        const nearY = y + radius * Math.sin(angle), nearZ = z + radius * Math.cos(angle);
        const found = crossings(body, nearY, nearZ, sign);
        if (!found.length) continue;
        const { x, outward } = inner ? found[0] : found[found.length - 1];
        return { position: new THREE.Vector3(x * sign, nearY, nearZ), outward };
      }
    }
    return fallback;
  };
  const directionAt = (mesh: THREE.Mesh, hit: THREE.Intersection, spot: { y: number; z: number }): InjuryDirection => {
    const { x } = hit.point;
    if (Math.abs(x) < MIDLINE_HALF_WIDTH) {
      const normal = hit.face ? hit.face.normal.clone().transformDirection(mesh.matrixWorld) : new THREE.Vector3(0, 1, 0);
      if (Math.abs(normal.z) > Math.abs(normal.y)) return normal.z > 0 ? 'front' : 'back';
      return normal.y > 0 ? 'top' : 'bottom';
    }
    const found = crossings(mesh, spot.y, spot.z, x > 0 ? 1 : -1);
    const inner = found.length > 1 && Math.abs(found[0].x - Math.abs(x)) < Math.abs(found[found.length - 1].x - Math.abs(x));
    if (x > 0) return inner ? 'innerLeft' : 'left';
    return inner ? 'innerRight' : 'right';
  };
  const placeMarkers = () => {
    placed = markers.map((m) => ({ key: m.key, ...surfacePoint(m) }));
    dirty = true;
  };

  const look = (direction: InjuryDirection) => {
    const offset = new THREE.Vector3(...CAMERA_FROM[direction]).normalize().multiplyScalar(fitDistance);
    camera.position.copy(controls.target).add(offset);
    controls.update();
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
    controls.minDistance = fitDistance * 0.35;
    controls.maxDistance = fitDistance * 1.8;
    camera.near = fitDistance / 100;
    camera.far = fitDistance * 20;
    camera.updateProjectionMatrix();
    look(view);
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
  const toCamera = new THREE.Vector3();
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
      spots[m.key] = { x: ((projected.x + 1) / 2) * w, y: ((1 - projected.y) / 2) * h, front: toCamera.copy(camera.position).sub(m.position).dot(m.outward) > 0 };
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
      if (!hit) return null;
      const map = modelToMap(hit.point);
      return { ...map, direction: directionAt(body, hit, mapToModel(map.x, map.y)) };
    },
    look,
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
