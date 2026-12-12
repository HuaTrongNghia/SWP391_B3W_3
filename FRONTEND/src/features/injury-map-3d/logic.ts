export const HORSE_MODEL_URL = '/models/galloping-horse.glb';
export const HORSE_MODEL_ANIMATION = 'horse_A';
export const HORSE_MODEL_SOURCE = 'https://poly.pizza/m/idqRg0ucZ7';

export const severityTone = (severity: string) => (severity === 'Nặng' ? 'danger' : severity === 'Trung bình' ? 'warning' : 'neutral');

let viewerReady: Promise<unknown> | null = null;
export const loadModelViewer = () => {
  viewerReady ??= import('@google/model-viewer');
  return viewerReady;
};

type MapPoint = { x: number; y: number };
type ModelPoint = { x: number; y: number; z: number };

const AXIS_Z = { origin: 182, perPercent: 4.12 };
const AXIS_Y = { origin: 233, perPercent: 2.47 };
const SIDE_X = 12;
const clampPercent = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
const linearToModel = (m: MapPoint): ModelPoint => ({ x: SIDE_X, y: AXIS_Y.origin - AXIS_Y.perPercent * m.y, z: AXIS_Z.origin - AXIS_Z.perPercent * m.x });
const linearToMap = (p: { y: number; z: number }): MapPoint => ({ x: (AXIS_Z.origin - p.z) / AXIS_Z.perPercent, y: (AXIS_Y.origin - p.y) / AXIS_Y.perPercent });

const ANCHORS: { map: MapPoint; model: ModelPoint }[] = [
  { map: { x: 20, y: 17 }, model: { x: 0, y: 160, z: 108 } },
  { map: { x: 33, y: 25 }, model: linearToModel({ x: 33, y: 25 }) },
  { map: { x: 38, y: 40 }, model: linearToModel({ x: 38, y: 40 }) },
  { map: { x: 35, y: 50 }, model: linearToModel({ x: 35, y: 50 }) },
  { map: { x: 53, y: 38 }, model: linearToModel({ x: 53, y: 38 }) },
  { map: { x: 55, y: 52 }, model: linearToModel({ x: 55, y: 52 }) },
  { map: { x: 71, y: 42 }, model: linearToModel({ x: 71, y: 42 }) },
  { map: { x: 84, y: 52 }, model: { x: 0, y: 128, z: -165 } },
  { map: { x: 39, y: 66 }, model: { x: 12, y: 88, z: 80 } },
  { map: { x: 44, y: 70 }, model: { x: -12, y: 75, z: 50 } },
  { map: { x: 39, y: 74 }, model: { x: 13, y: 71, z: 96 } },
  { map: { x: 38, y: 93 }, model: { x: 10, y: 37, z: 125 } },
  { map: { x: 72, y: 64 }, model: { x: 8, y: 90, z: -115 } },
  { map: { x: 79, y: 67 }, model: { x: -10, y: 90, z: -135 } },
  { map: { x: 80, y: 72 }, model: { x: -11, y: 73, z: -143 } },
  { map: { x: 72, y: 93 }, model: { x: 3, y: 10, z: -118 } },
  { map: { x: 80, y: 93 }, model: { x: -11, y: 42, z: -174 } },
];

const blend = <T extends Record<string, number>>(distances: number[], values: T[]): T => {
  const exact = distances.findIndex((d) => d < 1e-6);
  if (exact >= 0) return values[exact];
  const weights = distances.map((d) => 1 / (d * d * d));
  const total = weights.reduce((a, b) => a + b, 0);
  const keys = Object.keys(values[0]) as (keyof T)[];
  return Object.fromEntries(keys.map((k) => [k, values.reduce((acc, v, i) => acc + (v[k] as number) * weights[i], 0) / total])) as T;
};

export const mapToModel = (x: number, y: number): ModelPoint => {
  const base = linearToModel({ x, y });
  const offset = blend(
    ANCHORS.map((a) => Math.hypot(a.map.x - x, a.map.y - y)),
    ANCHORS.map((a) => { const l = linearToModel(a.map); return { x: a.model.x, y: a.model.y - l.y, z: a.model.z - l.z }; }),
  );
  return { x: offset.x, y: base.y + offset.y, z: base.z + offset.z };
};

export const modelToMap = (p: { y: number; z: number }): MapPoint => {
  const base = linearToMap(p);
  const offset = blend(
    ANCHORS.map((a) => Math.hypot(a.model.y - p.y, a.model.z - p.z)),
    ANCHORS.map((a) => { const l = linearToMap(a.model); return { x: a.map.x - l.x, y: a.map.y - l.y }; }),
  );
  return { x: clampPercent(base.x + offset.x), y: clampPercent(base.y + offset.y) };
};

export const hotspotPosition = (x: number, y: number) => {
  const p = mapToModel(x, y);
  return `${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`;
};
export const severityKey = (severity: string) => (severity === 'Nặng' ? 'high' : severity === 'Trung bình' ? 'mid' : 'low');
export const CLICK_TOLERANCE_PX = 6;
