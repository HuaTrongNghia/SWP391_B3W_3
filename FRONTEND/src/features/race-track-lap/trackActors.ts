import * as THREE from 'three';
import { HALF, LANE, add, lambert, pointAt } from './trackGeometry';

const CLOTH_WIDTH = 1.9;
const PUFFS = 26;
const PUFF_SECONDS = 1.1;

export const buildFlags = (scene: THREE.Scene, count: number, color: number) => {
  const white = lambert(0xf2f5f7);
  return Array.from({ length: count }, (_, i) => {
    const p = pointAt((i + 1) / count, LANE / 2 + 1.1);
    const cloth = lambert(color);
    cloth.side = THREE.DoubleSide;
    add(scene, new THREE.CylinderGeometry(0.09, 0.11, 4.6, 10), white, p.x, 2.3, p.z);
    add(scene, new THREE.CylinderGeometry(0.42, 0.5, 0.22, 14), lambert(0x8f9aa3), p.x, 0.11, p.z);
    add(scene, new THREE.SphereGeometry(0.17, 12, 10), lambert(0xf2b84b), p.x, 4.68, p.z);
    const side = p.z > 0 && Math.abs(p.x) < HALF + 2 ? 1 : -1;
    const geometry = new THREE.PlaneGeometry(CLOTH_WIDTH, 1.2, 10, 1);
    geometry.translate((side * CLOTH_WIDTH) / 2, 0, 0);
    add(scene, geometry, cloth, p.x, 3.95, p.z);
    const wave = (seconds: number) => {
      const pos = geometry.attributes.position;
      for (let k = 0; k < pos.count; k += 1) {
        const d = Math.abs(pos.getX(k));
        pos.setZ(k, Math.sin(seconds * 5 - d * 3 + i) * 0.16 * (d / CLOTH_WIDTH));
      }
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
    };
    wave(0);
    return { cloth, wave, tip: new THREE.Vector3(p.x, 4.9, p.z) };
  });
};

export const createDust = (scene: THREE.Scene) => {
  const material = new THREE.MeshLambertMaterial({ color: 0xe9cfa4, transparent: true, opacity: 0.55, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, PUFFS);
  const puffs = Array.from({ length: PUFFS }, () => ({ age: PUFF_SECONDS, x: 0, y: 0, z: 0 }));
  const o = new THREE.Object3D();
  mesh.frustumCulled = false;
  scene.add(mesh);
  let next = 0;
  let wait = 0;
  const step = (dt: number, fraction: number, emit: boolean) => {
    wait -= dt;
    if (emit && wait <= 0) {
      const p = pointAt(fraction);
      wait = 0.045;
      puffs[next] = { age: 0, x: p.x - Math.cos(p.heading) * 2.2 + Math.random() - 0.5, y: 0.2, z: p.z + Math.sin(p.heading) * 2.2 + Math.random() - 0.5 };
      next = (next + 1) % PUFFS;
    }
    puffs.forEach((p, i) => {
      p.age += dt;
      const k = Math.min(1, p.age / PUFF_SECONDS);
      o.position.set(p.x, p.y + k * 0.9, p.z);
      o.scale.setScalar(Math.sin(k * Math.PI) * 0.5 + 0.0001);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    return puffs.some((p) => p.age < PUFF_SECONDS);
  };
  step(0, 0, false);
  return step;
};
