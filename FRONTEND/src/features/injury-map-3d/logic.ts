export const HORSE_MODEL_URL = '/models/horse-poly.glb';
export const HORSE_MODEL_ANIMATION = '';
export const HORSE_MODEL_SOURCE = 'https://poly.pizza/m/f0_m8hH9BI9';
export const HORSE_MODEL_TITLE = 'Horse';
export const HORSE_MODEL_AUTHOR = 'Poly by Google';
export const HORSE_MODEL_LICENSE = 'CC-BY 3.0';

export const severityTone = (severity: string) => (severity === 'Nặng' ? 'danger' : severity === 'Trung bình' ? 'warning' : 'neutral');

type MapPoint = { x: number; y: number };
type SidePoint = { y: number; z: number };

const AXIS_Z = { origin: 12.58, perPercent: 0.2262 };
const AXIS_Y = { origin: 13.52, perPercent: 0.1404 };
const clampPercent = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
const linearToModel = (m: MapPoint): SidePoint => ({ y: AXIS_Y.origin - AXIS_Y.perPercent * m.y, z: AXIS_Z.origin - AXIS_Z.perPercent * m.x });
const linearToMap = (p: SidePoint): MapPoint => ({ x: (AXIS_Z.origin - p.z) / AXIS_Z.perPercent, y: (AXIS_Y.origin - p.y) / AXIS_Y.perPercent });
const fixed = (map: MapPoint) => ({ map, model: linearToModel(map) });

const ANCHORS: { map: MapPoint; model: SidePoint }[] = [
  { map: { x: 14, y: 27 }, model: { y: 10.2, z: 8.43 } },
  { map: { x: 20, y: 6 }, model: { y: 12.8, z: 6.3 } },
  { map: { x: 24, y: 27 }, model: { y: 9.85, z: 7.0 } },
  { map: { x: 35, y: 25 }, model: { y: 10.0, z: 3.6 } },
  fixed({ x: 35, y: 40 }),
  fixed({ x: 45, y: 45 }),
  fixed({ x: 55, y: 35 }),
  fixed({ x: 58, y: 55 }),
  fixed({ x: 70, y: 35 }),
  fixed({ x: 80, y: 45 }),
  fixed({ x: 86, y: 60 }),
  fixed({ x: 41, y: 75 }),
  fixed({ x: 75, y: 75 }),
  fixed({ x: 41, y: 96 }),
  fixed({ x: 75, y: 96 }),
];

const blend = <T extends Record<string, number>>(distances: number[], values: T[]): T => {
  const exact = distances.findIndex((d) => d < 1e-6);
  if (exact >= 0) return values[exact];
  const weights = distances.map((d) => 1 / (d * d * d));
  const total = weights.reduce((a, b) => a + b, 0);
  const keys = Object.keys(values[0]) as (keyof T)[];
  return Object.fromEntries(keys.map((k) => [k, values.reduce((acc, v, i) => acc + (v[k] as number) * weights[i], 0) / total])) as T;
};

const approximateModel = (x: number, y: number): SidePoint => {
  const base = linearToModel({ x, y });
  const offset = blend(
    ANCHORS.map((a) => Math.hypot(a.map.x - x, a.map.y - y)),
    ANCHORS.map((a) => { const l = linearToModel(a.map); return { y: a.model.y - l.y, z: a.model.z - l.z }; }),
  );
  return { y: base.y + offset.y, z: base.z + offset.z };
};

export const modelToMap = (p: SidePoint): MapPoint => {
  const base = linearToMap(p);
  const offset = blend(
    ANCHORS.map((a) => Math.hypot((a.model.y - p.y) / AXIS_Y.perPercent, (a.model.z - p.z) / AXIS_Z.perPercent)),
    ANCHORS.map((a) => { const l = linearToMap(a.model); return { x: a.map.x - l.x, y: a.map.y - l.y }; }),
  );
  return { x: clampPercent(base.x + offset.x), y: clampPercent(base.y + offset.y) };
};

const REFINE_STEPS = 12;
export const mapToModel = (x: number, y: number): SidePoint => {
  const guess = { x, y };
  for (let i = 0; i < REFINE_STEPS; i += 1) {
    const back = modelToMap(approximateModel(guess.x, guess.y));
    guess.x += x - back.x;
    guess.y += y - back.y;
  }
  return approximateModel(guess.x, guess.y);
};

export const severityKey = (severity: string) => (severity === 'Nặng' ? 'high' : severity === 'Trung bình' ? 'mid' : 'low');
export const CLICK_TOLERANCE_PX = 6;
