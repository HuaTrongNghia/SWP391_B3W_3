import * as THREE from 'three';

export const STRAIGHT = 34;
export const RADIUS = 13;
export const LANE = 4.4;
export const HALF = STRAIGHT / 2;
const PERIMETER = 2 * STRAIGHT + 2 * Math.PI * RADIUS;

export interface Placed { p: [number, number, number]; s?: [number, number, number]; r?: [number, number, number]; c?: number }

export const pointAt = (fraction: number, offset = 0) => {
  const r = RADIUS + offset;
  const arc = Math.PI * RADIUS;
  let d = (((fraction % 1) + 1) % 1) * PERIMETER;
  if (d < HALF) return { x: d, z: r, heading: 0 };
  d -= HALF;
  if (d < arc) return { x: HALF + Math.sin(d / RADIUS) * r, z: Math.cos(d / RADIUS) * r, heading: d / RADIUS };
  d -= arc;
  if (d < STRAIGHT) return { x: HALF - d, z: -r, heading: Math.PI };
  d -= STRAIGHT;
  if (d < arc) return { x: -HALF - Math.sin(d / RADIUS) * r, z: -Math.cos(d / RADIUS) * r, heading: Math.PI + d / RADIUS };
  return { x: -HALF + d - arc, z: r, heading: 0 };
};

export const oval = (r: number) => {
  const s = new THREE.Shape();
  s.moveTo(-HALF, r);
  s.lineTo(HALF, r);
  s.absarc(HALF, 0, r, Math.PI / 2, -Math.PI / 2, true);
  s.lineTo(-HALF, -r);
  s.absarc(-HALF, 0, r, -Math.PI / 2, -Math.PI * 1.5, true);
  return s;
};

export const lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
export const textured = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map });
export const unit = () => new THREE.BoxGeometry(1, 1, 1);

export const add = <M extends THREE.Material | THREE.Material[]>(scene: THREE.Scene, geometry: THREE.BufferGeometry, material: M, x = 0, y = 0, z = 0, shadow = true) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  scene.add(m);
  return m;
};

export const box = (scene: THREE.Scene, w: number, h: number, d: number, color: number, x: number, y: number, z: number) =>
  add(scene, new THREE.BoxGeometry(w, h, d), lambert(color), x, y, z);

export const flat = (scene: THREE.Scene, geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
  const m = add(scene, geometry, material, 0, y, 0, false);
  m.rotation.x = -Math.PI / 2;
  return m;
};

export const many = (scene: THREE.Scene, geometry: THREE.BufferGeometry, material: THREE.Material, items: Placed[], shadow = true) => {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const o = new THREE.Object3D();
  items.forEach((it, i) => {
    o.position.set(...it.p);
    o.rotation.set(...(it.r ?? [0, 0, 0] as const));
    o.scale.set(...(it.s ?? [1, 1, 1] as const));
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (it.c !== undefined) mesh.setColorAt(i, new THREE.Color(it.c));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
};

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export const texture = (w: number, h: number, draw: Draw, rx = 1, ry = 1) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
};

export const signTexture = (w: number, h: number, draw: Draw, onReady: () => void) => {
  const t = texture(w, h, draw);
  document.fonts?.load('600 58px "Be Vietnam Pro"', 'SÂN HUẤN LUYỆN XUẤT ĐÍCH').then(() => {
    const g = (t.image as HTMLCanvasElement).getContext('2d');
    if (g) draw(g, w, h);
    t.needsUpdate = true;
    onReady();
  }, () => undefined);
  return t;
};
