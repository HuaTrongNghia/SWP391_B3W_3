import * as THREE from 'three';
import { LANE, RADIUS, add, box, flat, lambert, many, oval, pointAt, signTexture, texture, textured, unit, type Placed } from './trackGeometry';

let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const pick = <T,>(list: T[]) => list[Math.floor(rnd(0, list.length))];

const speckle = (g: CanvasRenderingContext2D, w: number, h: number, colors: string[], count: number, size: number) => {
  for (let i = 0; i < count; i += 1) { g.fillStyle = pick(colors); g.fillRect(rnd(0, w), rnd(0, h), rnd(1, size), rnd(1, size)); }
};

const ribbon = (scene: THREE.Scene, a: number, b: number, y: number, material: THREE.Material) => {
  const g = new THREE.PlaneGeometry(1, 1, 240, 2), pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i < pos.count; i += 1) {
    const p = pointAt(Math.min(1, pos.getX(i) + 0.5), b - (b - a) * (pos.getY(i) + 0.5));
    pos.setXYZ(i, p.x, y, p.z); nor.setXYZ(i, 0, 1, 0);
  }
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; scene.add(m);
  return m;
};
const ovalRail = (scene: THREE.Scene, offset: number, heights: number[], color: number, posts: number, radius = 0.08) => {
  const mat = lambert(color), top = Math.max(...heights);
  for (const y of heights) {
    const pts = Array.from({ length: 120 }, (_, i) => { const p = pointAt(i / 120, offset); return new THREE.Vector3(p.x, y, p.z); });
    add(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, radius, 5, true), mat);
  }
  many(scene, new THREE.CylinderGeometry(radius, radius, top, 6), mat, Array.from({ length: posts }, (_, i) => { const p = pointAt(i / posts, offset); return { p: [p.x, top / 2, p.z] }; }));
};
const woodFence = (scene: THREE.Scene, x0: number, z0: number, x1: number, z1: number, gapX: number) => {
  const mat = lambert(0xf3efe6), posts: Placed[] = [], rails: Placed[] = [];
  const side = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 2), alongX = az === bz;
    for (let i = 0; i <= n; i += 1) posts.push({ p: [ax + ((bx - ax) * i) / n, 0.7, az + ((bz - az) * i) / n], s: [0.2, 1.4, 0.2] });
    for (const y of [0.6, 1.15]) rails.push({ p: [(ax + bx) / 2, y, (az + bz) / 2], s: alongX ? [len, 0.14, 0.1] : [0.1, 0.14, len] });
  };
  side(x0, z0, gapX, z0); side(gapX + 2.4, z0, x1, z0); side(x0, z1, x1, z1); side(x0, z0, x0, z1); side(x1, z0, x1, z1);
  many(scene, unit(), mat, [...posts, ...rails]);
};

const buildGround = (scene: THREE.Scene) => {
  const grass = texture(512, 512, (g, w, h) => {
    for (let i = 0; i < 4; i += 1) { g.fillStyle = i % 2 ? '#66bd5f' : '#59b153'; g.fillRect((i * w) / 4, 0, w / 4, h); }
    speckle(g, w, h, ['rgba(40,110,45,.22)', 'rgba(190,235,150,.2)', 'rgba(60,140,60,.2)'], 5200, 3);
  }, 4, 2.7);
  const top = add(scene, new THREE.PlaneGeometry(96, 64), textured(grass), 0, 0, 0, false); top.rotation.x = -Math.PI / 2;
  box(scene, 96, 0.7, 64, 0x57a94f, 0, -0.37, 0).castShadow = false;
  const soil = texture(1024, 64, (g, w, h) => {
    g.fillStyle = '#9a6f48'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#865d3a'; for (let x = 0; x < w; x += 8) g.fillRect(x, h * 0.45 + Math.sin(x / 40) * 5, 8, h);
    speckle(g, w, h, ['#b98d62', '#6f4b2d', '#c7a57e'], 420, 6);
  });
  add(scene, new THREE.BoxGeometry(95.4, 1.5, 63.4), textured(soil), 0, -1.45, 0, false);

  const haze = texture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    grad.addColorStop(0, 'rgba(50,56,85,.62)');
    grad.addColorStop(0.55, 'rgba(60,66,95,.34)');
    grad.addColorStop(1, 'rgba(60,66,95,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(128, 92), new THREE.MeshBasicMaterial({ map: haze, transparent: true, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(0, -9, 4); scene.add(glow);
};

const buildTracks = (scene: THREE.Scene) => {
  const sand = texture(256, 256, (g, w, h) => {
    g.fillStyle = '#dcb688'; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 13) { g.fillStyle = 'rgba(150,108,62,.28)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,236,200,.3)'; g.fillRect(0, y + 4, w, 2); }
    speckle(g, w, h, ['rgba(140,98,55,.4)', 'rgba(250,228,190,.5)'], 900, 4);
    g.fillStyle = 'rgba(120,84,48,.35)'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
  }, 40, 1);
  ribbon(scene, -LANE / 2, LANE / 2, 0.06, textured(sand));
  const turf = texture(128, 64, (g, w, h) => {
    g.fillStyle = '#7fcd6c'; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#70c160'; g.fillRect(w / 2, 0, w / 2, h);
    speckle(g, w, h, ['rgba(50,130,50,.25)', 'rgba(215,245,170,.3)'], 260, 3);
  }, 26, 1);
  ribbon(scene, 6.2, 9.8, 0.04, textured(turf));
  const infield = texture(256, 256, (g, w, h) => {
    g.fillStyle = '#6fc965'; g.fillRect(0, 0, w, h); g.fillStyle = '#64c05b'; g.fillRect(0, 0, w, h / 2);
    speckle(g, w, h, ['rgba(45,125,50,.25)', 'rgba(210,245,165,.28)'], 1300, 3);
  }, 1 / 7, 1 / 7);
  flat(scene, new THREE.ShapeGeometry(oval(RADIUS - LANE / 2 - 0.1), 48), textured(infield), 0.05);

  ovalRail(scene, -LANE / 2 - 0.2, [0.5, 1], 0xffffff, 48);
  ovalRail(scene, LANE / 2 + 0.2, [0.5, 1], 0xffffff, 58);
  ovalRail(scene, 6.1, [0.8], 0xf6fbf4, 60, 0.1);
  ovalRail(scene, 9.9, [0.8], 0xf6fbf4, 68, 0.1);

  const s = new THREE.Shape();
  s.moveTo(1.1, 0); s.lineTo(-0.5, 0.8); s.lineTo(-0.1, 0); s.lineTo(-0.5, -0.8); s.closePath();
  const arrow = new THREE.ShapeGeometry(s); arrow.rotateX(-Math.PI / 2);
  many(scene, arrow, new THREE.MeshBasicMaterial({ color: 0xffffff }), Array.from({ length: 18 }, (_, i) => { const p = pointAt((i + 0.5) / 18); return { p: [p.x, 0.12, p.z], r: [0, p.heading, 0] }; }), false);

  const poles: Placed[] = [];
  for (let i = 0; i < 8; i += 1) {
    const p = pointAt((i + 0.5) / 8, -LANE / 2 - 0.9);
    for (let k = 0; k < 4; k += 1) poles.push({ p: [p.x, 0.25 + k * 0.5, p.z], s: [0.16, 0.5, 0.16], c: k % 2 ? 0xffffff : 0x2f6fd0 });
  }
  many(scene, new THREE.CylinderGeometry(1, 1, 1, 8), lambert(0xffffff), poles);
};

const buildFinish = (scene: THREE.Scene, refresh: () => void) => {
  const check: Placed[] = [];
  for (let i = 0; i < 6; i += 1) for (let k = 0; k < 10; k += 1) check.push({ p: [(i - 2.5) * 0.3, 0.1, RADIUS - LANE / 2 + 0.22 + k * 0.44], s: [0.3, 0.05, 0.44], c: (i + k) % 2 ? 0x15181c : 0xffffff });
  many(scene, unit(), new THREE.MeshBasicMaterial({ color: 0xffffff }), check, false);
  const stripes: Placed[] = [];
  for (const z of [RADIUS - LANE / 2 - 0.6, RADIUS + LANE / 2 + 0.6]) for (let i = 0; i < 9; i += 1) stripes.push({ p: [0, 0.35 + i * 0.7, z], s: [0.3, 0.7, 0.3], c: i % 2 ? 0xffffff : 0xe0402f });
  many(scene, unit(), lambert(0xffffff), stripes);
  const banner = signTexture(512, 96, (g, w, h) => {
    g.fillStyle = '#0f7a52'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '600 58px "Be Vietnam Pro", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('XUẤT PHÁT · ĐÍCH', w / 2, h / 2 + 4);
  }, refresh);
  const side = textured(banner), edge = lambert(0x0f7a52);
  add(scene, new THREE.BoxGeometry(0.25, 1.1, LANE + 1.2), [side, side, edge, edge, edge, edge], 0, 6.1, RADIUS);
};

const buildInfield = (scene: THREE.Scene) => {
  const blob = (k: number) => {
    const s = new THREE.Shape();
    for (let i = 0; i <= 40; i += 1) {
      const a = (i / 40) * Math.PI * 2, r = k * (1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.cos(a * 2));
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 4.5, Math.sin(a) * r * 3);
    }
    return new THREE.ShapeGeometry(s);
  };
  const water = texture(256, 256, (g, w, h) => {
    g.fillStyle = '#3f9be0'; g.fillRect(0, 0, w, h); g.lineWidth = 3;
    for (let i = 0; i < 26; i += 1) { g.strokeStyle = pick(['rgba(255,255,255,.4)', 'rgba(150,215,250,.6)', 'rgba(25,95,160,.28)']); const x = rnd(0, w), y = rnd(0, h), l = rnd(20, 60); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 7, x + l, y); g.stroke(); }
  }, 1 / 5, 1 / 4);
  flat(scene, blob(1.17), lambert(0xd8c496), 0.08).position.set(-8, 0.08, 1.5);
  const pond = flat(scene, blob(1), textured(water), 0.12); pond.position.set(-8, 0.12, 1.5);
  const stones: Placed[] = [], reeds: Placed[] = [], lilies: Placed[] = [];
  for (let i = 0; i < 26; i += 1) {
    const a = rnd(0, Math.PI * 2), s = rnd(0.16, 0.4);
    stones.push({ p: [-8 + Math.cos(a) * 5, 0.14, 1.5 + Math.sin(a) * 3.35], s: [s * 1.3, s * 0.8, s], r: [0, a * 3, 0], c: pick([0x9aa2a6, 0xb5bbbd, 0x868f94]) });
  }
  for (let i = 0; i < 34; i += 1) { const a = rnd(2.2, 4.2); reeds.push({ p: [-8 + Math.cos(a) * rnd(4.5, 5.1), 0.6, 1.5 - Math.sin(a) * rnd(2.9, 3.3)], s: [1, rnd(0.7, 1.3), 1], r: [rnd(-0.15, 0.15), 0, rnd(-0.15, 0.15)] }); }
  for (let i = 0; i < 7; i += 1) lilies.push({ p: [-8 + rnd(-2.8, 2.8), 0.15, 1.5 + rnd(-1.6, 1.6)], s: [rnd(0.6, 1), 1, rnd(0.6, 1)] });
  many(scene, new THREE.IcosahedronGeometry(1, 0), lambert(0xffffff), stones);
  many(scene, new THREE.ConeGeometry(0.07, 1.3, 5), lambert(0x3c8a3f), reeds);
  many(scene, new THREE.CylinderGeometry(0.35, 0.35, 0.04, 10), lambert(0x3fa35a), lilies, false);

  const px = 12, pz = 0, pr = 4.6;
  flat(scene, new THREE.CircleGeometry(pr, 48), lambert(0xe2c295), 0.09).position.set(px, 0.09, pz);
  const white = lambert(0xffffff);
  for (const y of [0.55, 1.1]) add(scene, new THREE.TorusGeometry(pr, 0.07, 6, 48), white, px, y, pz).rotation.x = Math.PI / 2;
  many(scene, new THREE.CylinderGeometry(0.1, 0.1, 1.3, 6), white, Array.from({ length: 16 }, (_, i) => ({ p: [px + Math.cos((i / 16) * Math.PI * 2) * pr, 0.65, pz + Math.sin((i / 16) * Math.PI * 2) * pr] })));

  const bars: Placed[] = [];
  [[-20, -3.5, 0xe0402f], [-20, 1, 0x2f6fd0], [-20, 5.5, 0xf0a020], [2.5, -5, 0xe0402f]].forEach(([x, z, color]) => {
    for (const side of [-1, 1]) {
      bars.push({ p: [x + side * 1.9, 0.8, z], s: [0.18, 1.6, 0.18], c: 0xffffff }, { p: [x + side * 2.3, 0.45, z], s: [0.7, 0.9, 0.12], c: color }, { p: [x + side * 2.1, 0.06, z], s: [0.9, 0.12, 1.1], c: 0xe8ecef });
    }
    for (const y of [0.45, 0.85, 1.25]) for (let k = 0; k < 6; k += 1) bars.push({ p: [x - 1.5 + k * 0.6, y, z], s: [0.6, 0.15, 0.15], c: k % 2 ? 0xffffff : color });
  });
  many(scene, unit(), lambert(0xffffff), bars);
};

const buildGrandstand = (scene: THREE.Scene, refresh: () => void) => {
  const front = -24, tiers = 6;
  const concrete = texture(128, 128, (g, w, h) => { g.fillStyle = '#e4e7e6'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['rgba(120,130,130,.18)', 'rgba(255,255,255,.5)'], 260, 4); g.fillStyle = 'rgba(110,120,125,.35)'; g.fillRect(0, 0, 2, h); }, 10, 1);
  const wall = textured(concrete);
  for (let i = 0; i < tiers; i += 1) { const h = 2 + i * 0.75; add(scene, new THREE.BoxGeometry(30, h, 1), wall, 0, h / 2, front - 0.6 - i); }
  add(scene, new THREE.BoxGeometry(30, 2.7, 0.25), wall, 0, 1.35, front);
  add(scene, new THREE.BoxGeometry(30.4, 8.2, 0.4), wall, 0, 4.1, front - 6.9);
  for (const x of [-15.1, 15.1]) box(scene, 0.35, 4.6, 6.6, 0xd2d8da, x, 2.3, front - 3.3);

  const seats: Placed[] = [], bodies: Placed[] = [], heads: Placed[] = [], steps: Placed[] = [];
  for (let i = 0; i < tiers; i += 1) {
    const y = 2 + i * 0.75, z = front - 0.6 - i;
    for (let x = -14.4; x <= 14.5; x += 0.8) {
      if ([-7.2, 0, 7.2].some((a) => Math.abs(x - a) < 0.6)) continue;
      seats.push({ p: [x, y + 0.14, z + 0.08], s: [0.62, 0.14, 0.5], c: 0xf28c38 }, { p: [x, y + 0.42, z - 0.22], s: [0.62, 0.56, 0.1], c: i % 2 ? 0xf6a050 : 0xec7f2a });
      if (rnd() < 0.3) { bodies.push({ p: [x, y + 0.55, z], c: pick([0x2f6fd0, 0xffffff, 0xe0402f, 0x22a06b, 0xf2c230, 0x5a4a8a, 0x37414d]) }); heads.push({ p: [x, y + 1.05, z], c: pick([0xf0c49c, 0xd9a273, 0xe8b68c]) }); }
    }
    for (const x of [-7.2, 0, 7.2]) steps.push({ p: [x, y + 0.02, z], s: [0.9, 0.06, 0.95] });
  }
  many(scene, unit(), lambert(0xffffff), seats);
  many(scene, new THREE.CapsuleGeometry(0.2, 0.42, 3, 8), lambert(0xffffff), bodies);
  many(scene, new THREE.SphereGeometry(0.17, 10, 8), lambert(0xffffff), heads);
  many(scene, unit(), lambert(0xb9c0c4), steps, false);

  const doors: Placed[] = [];
  for (const x of [-12, -4, 4, 12]) doors.push({ p: [x, 0.9, front + 0.15], s: [1.5, 1.8, 0.08], c: 0x35566f }, { p: [x, 1.9, front + 0.18], s: [1.9, 0.16, 0.2], c: 0x8c99a6 });
  for (const x of [-9.6, -6.6, 6.6, 9.6]) doors.push({ p: [x, 1.3, front + 0.15], s: [1.6, 0.8, 0.06], c: 0x7fb4d6 });
  many(scene, unit(), lambert(0xffffff), doors);
  const metal = lambert(0xeef1f3), guard: Placed[] = [{ p: [0, 3.3, front + 0.05], s: [30, 0.09, 0.09] }, { p: [0, 3, front + 0.05], s: [30, 0.05, 0.05] }];
  for (let x = -15; x <= 15; x += 1.5) guard.push({ p: [x, 3, front + 0.05], s: [0.07, 0.65, 0.07] });
  for (const x of [-14.8, -7.2, 0, 7.2, 14.8]) guard.push({ p: [x, 7.4, front - 5.9], s: [0.28, 2, 0.28] }, { p: [x, 8.35, front - 3.2], s: [0.2, 0.25, 7.4], r: [-0.06, 0, 0] }, { p: [x, 7.65, front - 4.3], s: [0.16, 0.16, 3.4], r: [-0.4, 0, 0] });
  many(scene, unit(), metal, guard);

  const roof = texture(256, 64, (g, w, h) => { g.fillStyle = '#93a1af'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = '#7f8e9d'; g.fillRect(x, 0, 3, h); g.fillStyle = '#aab6c2'; g.fillRect(x + 3, 0, 2, h); } }, 4, 1);
  add(scene, new THREE.BoxGeometry(32.4, 0.3, 8.4), textured(roof), 0, 8.65, front - 3.3).rotation.x = -0.06;
  const sign = signTexture(2048, 96, (g, w, h) => {
    g.fillStyle = '#0f5f43'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2b84b'; g.fillRect(0, h - 8, w, 8);
    g.fillStyle = '#fff'; g.font = '600 58px "Be Vietnam Pro", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HORSETRACK  ·  SÂN HUẤN LUYỆN', w / 2, h / 2);
  }, refresh);
  const green = lambert(0x0f5f43);
  add(scene, new THREE.BoxGeometry(32.4, 1.4, 0.25), [green, green, green, green, textured(sign), green], 0, 8.75, front + 0.95);
  const pennants: Placed[] = [], masts: Placed[] = [];
  for (let i = 0; i < 7; i += 1) { const x = -15 + i * 5; masts.push({ p: [x, 10.1, front - 1], s: [0.08, 1.8, 0.08] }); pennants.push({ p: [x + 0.55, 10.65, front - 1], s: [1.1, 0.6, 0.04], c: [0xe0402f, 0xf2c230, 0x2f6fd0][i % 3] }); }
  many(scene, unit(), metal, masts);
  many(scene, unit(), lambert(0xffffff), pennants);
};

const buildTower = (scene: THREE.Scene) => {
  const x = -40, z = -24;
  flat(scene, new THREE.PlaneGeometry(13, 11), lambert(0xcfd3d2), 0.05).position.set(x, 0.05, z + 0.6);
  box(scene, 10, 12.2, 8, 0xd9dee1, x, 6.1, z);
  const glass: Placed[] = [], trim: Placed[] = [];
  for (let f = 0; f < 4; f += 1) {
    const y = 2.3 + f * 2.7;
    trim.push({ p: [x, y + 1.35, z], s: [10.2, 0.16, 8.2] });
    for (let k = 0; k < 4; k += 1) {
      if (f === 0 && (k === 1 || k === 2)) continue;
      const wx = x - 3.6 + k * 2.4;
      glass.push({ p: [wx, y, z + 4.02], s: [1.5, 1.5, 0.08] }); trim.push({ p: [wx, y - 0.82, z + 4.1], s: [1.75, 0.12, 0.25] }, { p: [wx, y, z + 4.08], s: [0.08, 1.5, 0.05] });
    }
    for (let k = 0; k < 3; k += 1) { const wz = z - 2.4 + k * 2.4; glass.push({ p: [x + 5.02, y, wz], s: [0.08, 1.5, 1.4] }, { p: [x - 5.02, y, wz], s: [0.08, 1.5, 1.4] }); trim.push({ p: [x + 5.1, y - 0.82, wz], s: [0.25, 0.12, 1.65] }); }
  }
  many(scene, unit(), lambert(0x6ea9cf), glass, false);
  trim.push({ p: [x, 3, z + 4.7], s: [3.4, 0.18, 1.6] }, { p: [x - 1.4, 1.5, z + 5.3], s: [0.14, 3, 0.14] }, { p: [x + 1.4, 1.5, z + 5.3], s: [0.14, 3, 0.14] });
  box(scene, 2.4, 2.7, 0.12, 0x2f5270, x, 1.35, z + 4.05);
  trim.push({ p: [x, 1.35, z + 4.14], s: [0.08, 2.7, 0.06] });

  box(scene, 12, 0.35, 10, 0xb9c2c8, x, 12.35, z);
  for (const y of [13, 13.5]) trim.push({ p: [x, y, z + 4.9], s: [12, 0.07, 0.07] }, { p: [x, y, z - 4.9], s: [12, 0.07, 0.07] }, { p: [x + 5.9, y, z], s: [0.07, 0.07, 9.8] }, { p: [x - 5.9, y, z], s: [0.07, 0.07, 9.8] });
  for (let k = 0; k <= 8; k += 1) trim.push({ p: [x - 5.9 + k * 1.475, 13, z + 4.9], s: [0.08, 1, 0.08] }, { p: [x + 5.9, 13, z - 4.9 + k * 1.225], s: [0.08, 1, 0.08] });
  box(scene, 9, 2.9, 7, 0x3f7fae, x, 13.95, z);
  for (let k = 0; k <= 5; k += 1) trim.push({ p: [x - 4.5 + k * 1.8, 13.95, z + 3.52], s: [0.14, 2.9, 0.1] });
  for (let k = 0; k <= 4; k += 1) trim.push({ p: [x + 4.52, 13.95, z - 3.5 + k * 1.75], s: [0.1, 2.9, 0.14] });
  box(scene, 10.8, 0.5, 8.8, 0x4f86c6, x, 15.65, z); box(scene, 9.6, 0.25, 7.6, 0x6b9dd6, x, 16, z);
  trim.push({ p: [x + 2.5, 18, z], s: [0.14, 4, 0.14] }, { p: [x + 2.5, 18.4, z], s: [1.4, 0.07, 0.07] }, { p: [x + 2.5, 19.1, z], s: [0.9, 0.07, 0.07] });
  many(scene, unit(), lambert(0xf2f5f7), trim);
  add(scene, new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }), x + 2.5, 20.1, z);
  const dish = add(scene, new THREE.SphereGeometry(0.95, 18, 8, 0, Math.PI * 2, 0, 1), lambert(0xf4f6f8), x - 2.8, 17, z + 0.4); dish.material.side = THREE.DoubleSide; dish.rotation.set(-2.1, 0, 0.3);
};

const buildBarn = (scene: THREE.Scene) => {
  const x = 34, z = -26, parts: Placed[] = [];
  flat(scene, new THREE.PlaneGeometry(14, 8.6), lambert(0xd8bd92), 0.05).position.set(x, 0.05, z + 1.4);
  const boards = texture(256, 64, (g, w, h) => { g.fillStyle = '#3f7dcc'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 16) { g.fillStyle = 'rgba(20,50,100,.35)'; g.fillRect(i, 0, 2, h); } }, 3, 1);
  add(scene, new THREE.BoxGeometry(10.5, 3.4, 6), textured(boards), x, 1.7, z);
  const tri = new THREE.Shape(); tri.moveTo(-3, 0); tri.lineTo(3, 0); tri.lineTo(0, 2); tri.closePath();
  const gable = new THREE.ExtrudeGeometry(tri, { depth: 10.4, bevelEnabled: false }); gable.rotateY(Math.PI / 2);
  add(scene, gable, lambert(0x3b76c2), x - 5.2, 3.4, z);
  const tiles = texture(256, 128, (g, w, h) => { g.fillStyle = '#2d4f86'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = '#23406f'; g.fillRect(0, y, w, 3); for (let i = (y / 16) % 2 ? 0 : 12; i < w; i += 24) g.fillRect(i, y, 2, 16); } }, 3, 1);
  const roof = textured(tiles), pitch = Math.atan2(2, 3);
  for (const s of [1, -1]) add(scene, new THREE.BoxGeometry(11.6, 0.2, 4.2), roof, x, 4.42, z + s * 1.62).rotation.x = s * pitch;
  parts.push({ p: [x, 5.55, z], s: [11.7, 0.18, 0.4], c: 0xf4f7fa }, { p: [x, 6, z], s: [1.3, 1.1, 1.3], c: 0xf4f7fa });
  add(scene, new THREE.ConeGeometry(1.15, 0.9, 4), lambert(0x2d4f86), x, 7, z).rotation.y = Math.PI / 4;
  for (let i = 0; i < 4; i += 1) {
    const dx = x - 3.9 + i * 2.6, f = z + 3.04;
    parts.push({ p: [dx, 0.75, f + 0.04], s: [1.7, 1.5, 0.1], c: 0x9b6a3c }, { p: [dx, 2.05, f], s: [1.7, 1, 0.06], c: 0x22303f }, { p: [dx, 1.5, f + 0.08], s: [1.9, 0.12, 0.1], c: 0xffffff }, { p: [dx, 2.65, f + 0.06], s: [2, 0.14, 0.1], c: 0xffffff },
      { p: [dx, 0.75, f + 0.1], s: [2.1, 0.11, 0.05], r: [0, 0, 0.7], c: 0xffffff }, { p: [dx, 0.75, f + 0.1], s: [2.1, 0.11, 0.05], r: [0, 0, -0.7], c: 0xffffff },
      { p: [dx - 0.95, 1.35, f + 0.06], s: [0.14, 2.7, 0.1], c: 0xffffff }, { p: [dx + 0.95, 1.35, f + 0.06], s: [0.14, 2.7, 0.1], c: 0xffffff });
  }
  many(scene, unit(), lambert(0xffffff), parts);
};

const buildTrees = (scene: THREE.Scene) => {
  const trunks: Placed[] = [], cones: Placed[] = [], blobs: Placed[] = [], bushes: Placed[] = [];
  const pine = (x: number, z: number, k: number) => {
    trunks.push({ p: [x, 0.5 * k, z], s: [k, k, k] });
    [[1.45, 2, 1.7], [1.15, 1.8, 2.8], [0.8, 1.6, 3.9]].forEach(([r, h, y], i) => cones.push({ p: [x, y * k, z], s: [r * k, h * k, r * k], r: [0, rnd(0, 3), 0], c: [0x2a8246, 0x31934f, 0x3ba45b][i] }));
  };
  const round = (x: number, z: number, k: number) => {
    trunks.push({ p: [x, 0.9 * k, z], s: [k, 1.8 * k, k] });
    const c = pick([0x4aa84e, 0x58b556, 0x3f9a49]);
    [[0, 2.7, 0, 1.45], [0.85, 2.3, 0.3, 1], [-0.8, 2.35, -0.2, 1.05], [0.1, 3.6, 0.1, 0.95]].forEach(([a, b, d, r]) => blobs.push({ p: [x + a * k, b * k, z + d * k], s: [r * k, r * k * 0.9, r * k], c }));
  };
  for (let i = 0; i < 14; i += 1) { const x = -44 + i * 6.8; if (Math.abs(x) > 17.5) pine(x, -30.4, rnd(1, 1.3)); }
  [[-27, -28.8], [-19.8, -28.4], [20.4, -28.6], [27.2, -29.8], [42.2, -28]].forEach(([x, z]) => round(x, z, rnd(1, 1.25)));
  for (const side of [-1, 1]) [-15, -9.5, 11, 15.5].forEach((z, i) => (i % 2 ? pine : round)(side * 45, z + rnd(-0.6, 0.6), rnd(0.9, 1.15)));
  for (let i = 0; i < 46; i += 1) bushes.push({ p: [-46.5 + i * 2.06, 0.35, 31], s: [1.15, 0.6, 0.6], c: pick([0x3d9a4b, 0x46a653, 0x378f46]) });
  for (const [x, z] of [[-33, -19.4], [-46, -19], [-18, -24.5], [18, -24.5], [27.4, -23], [40.6, -23], [-13.5, -6.5], [-2, 6.5], [20, 6.8], [22, -6]]) for (let k = 0; k < 3; k += 1) bushes.push({ p: [x + rnd(-0.8, 0.8), 0.35, z + rnd(-0.4, 0.4)], s: [rnd(0.5, 0.8), rnd(0.45, 0.65), rnd(0.5, 0.7)], c: pick([0x3d9a4b, 0x55b05a]) });
  many(scene, new THREE.CylinderGeometry(0.16, 0.24, 1, 7), lambert(0x7a5436), trunks);
  many(scene, new THREE.ConeGeometry(1, 1, 10), lambert(0xffffff), cones);
  many(scene, new THREE.IcosahedronGeometry(1, 1), lambert(0xffffff), blobs);
  many(scene, new THREE.IcosahedronGeometry(1, 1), lambert(0xffffff), bushes);
  const flowers: Placed[] = [];
  for (let i = 0; i < 90; i += 1) { const bed = pick([[-2, 7.2], [20, 7.4], [22, -6.7], [-14, -7.2]]); flowers.push({ p: [bed[0] + rnd(-1.5, 1.5), 0.2, bed[1] + rnd(-0.4, 0.4)], s: [0.11, 0.11, 0.11], c: pick([0xf2506b, 0xf7c93c, 0xffffff, 0xc56be0]) }); }
  many(scene, new THREE.IcosahedronGeometry(1, 0), lambert(0xffffff), flowers, false);
};

const buildYard = (scene: THREE.Scene) => {
  woodFence(scene, 36, 18, 46, 29, 39);
  flat(scene, new THREE.PlaneGeometry(9.6, 10.6), lambert(0xcdb583), 0.04).position.set(41, 0.04, 23.5);
  const bales: Placed['p'][] = [[43.8, 0.75, 26.8], [43.8, 0.75, 25], [43.8, 2.1, 25.9], [-35.5, 0.75, 28], [-33.6, 0.75, 28], [-34.5, 2.1, 28]];
  many(scene, new THREE.CylinderGeometry(0.8, 0.8, 1.5, 18), lambert(0xe3bd5a), bales.map((p) => ({ p, r: [Math.PI / 2, 0, 0] })));
  many(scene, new THREE.TorusGeometry(0.81, 0.035, 5, 20), lambert(0xb98f37), bales.flatMap((p) => [{ p: [p[0], p[1], p[2] + 0.35] }, { p: [p[0], p[1], p[2] - 0.35] }]), false);
  box(scene, 2.6, 0.7, 0.9, 0x8d979d, 38.6, 0.35, 27.6); box(scene, 2.3, 0.1, 0.6, 0x57aee6, 38.6, 0.7, 27.6);

  const tx = -41.5, tz = 23.5;
  flat(scene, new THREE.PlaneGeometry(12, 6), lambert(0xc9ccca), 0.05).position.set(tx + 0.4, 0.05, tz);
  const body: Placed[] = [
    { p: [tx - 1.3, 1.95, tz], s: [5.6, 2.6, 2.5], c: 0xf7f9fb }, { p: [tx - 1.3, 1.1, tz + 1.27], s: [5.6, 0.45, 0.05], c: 0x1f9d6c }, { p: [tx - 1.3, 3.3, tz], s: [5.7, 0.16, 2.6], c: 0xdfe5ea },
    { p: [tx + 3.1, 1.6, tz], s: [2.2, 1.9, 2.4], c: 0x1f9d6c }, { p: [tx + 3.4, 2, tz + 1.22], s: [1.1, 0.75, 0.05], c: 0x2b3a48 }, { p: [tx + 4.22, 2, tz], s: [0.05, 0.8, 2], c: 0x2b3a48 }, { p: [tx + 1, 0.6, tz], s: [7.6, 0.22, 2], c: 0x39424b },
  ];
  for (let k = 0; k < 3; k += 1) body.push({ p: [tx - 3 + k * 1.7, 2.45, tz + 1.27], s: [1, 0.6, 0.05], c: 0x40576b });
  many(scene, unit(), lambert(0xffffff), body);
  many(scene, new THREE.CylinderGeometry(0.5, 0.5, 0.35, 16), lambert(0x22272c), [-2.9, -1.7, 3.1].flatMap((x) => [-1.1, 1.1].map((z) => ({ p: [tx + x, 0.5, tz + z], r: [Math.PI / 2, 0, 0] }))));

  const steel: Placed[] = [], lamps: Placed[] = [];
  [[-29, -30.8], [23, -30.8], [-46.8, -3], [46.8, -3]].forEach(([x, z]) => {
    steel.push({ p: [x, 6.5, z], s: [0.28, 13, 0.28], c: 0xaab3ba }, { p: [x, 13, z + 0.2], s: [3.2, 1.7, 0.2], c: 0x76828c });
    for (let i = 0; i < 8; i += 1) lamps.push({ p: [x - 1.2 + (i % 4) * 0.8, 12.6 + Math.floor(i / 4) * 0.8, z + 0.34], s: [0.55, 0.55, 0.08] });
  });
  many(scene, unit(), lambert(0xffffff), steel);
  many(scene, unit(), new THREE.MeshBasicMaterial({ color: 0xfff6d2 }), lamps, false);

  const staff: [number, number, number][] = [[11.5, 0, 0x1f9d6c], [8.2, 9.2, 0x2f6fd0], [7, 9, 0xe0402f], [33, -21.4, 0xf2a13c], [-5, -8.6, 0x2f6fd0]];
  many(scene, new THREE.CapsuleGeometry(0.26, 0.6, 3, 8), lambert(0xffffff), staff.map(([x, z, c]) => ({ p: [x, 1.35, z], c })));
  many(scene, new THREE.CylinderGeometry(0.2, 0.15, 0.9, 8), lambert(0x343c46), staff.map(([x, z]) => ({ p: [x, 0.5, z] })));
  many(scene, new THREE.SphereGeometry(0.22, 12, 10), lambert(0xe8b68c), staff.map(([x, z]) => ({ p: [x, 2.05, z] })));
  many(scene, new THREE.CylinderGeometry(0.24, 0.27, 0.14, 12), lambert(0xffffff), staff.map(([x, z]) => ({ p: [x, 2.24, z] })));
};

export const buildWorld = (scene: THREE.Scene, refresh: () => void) => {
  seed = 7;
  buildGround(scene);
  buildTracks(scene);
  buildFinish(scene, refresh);
  buildInfield(scene);
  buildGrandstand(scene, refresh);
  buildTower(scene);
  buildBarn(scene);
  buildTrees(scene);
  buildYard(scene);
};
