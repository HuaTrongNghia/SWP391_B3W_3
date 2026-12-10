export const HORSE_MODEL_URL = '/models/galloping-horse.glb';
export const HORSE_MODEL_ANIMATION = 'horse_A';
export const HORSE_MODEL_SOURCE = 'https://poly.pizza/m/idqRg0ucZ7';

export const severityTone = (severity: string) => (severity === 'Nặng' ? 'danger' : severity === 'Trung bình' ? 'warning' : 'neutral');

let viewerReady: Promise<unknown> | null = null;
export const loadModelViewer = () => {
  viewerReady ??= import('@google/model-viewer');
  return viewerReady;
};
