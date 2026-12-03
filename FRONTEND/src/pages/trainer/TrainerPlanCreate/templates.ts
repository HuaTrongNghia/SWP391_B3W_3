import { TRACK_TYPES, type Intensity, type PlanPhase, type TrackType, type TrainingPlan } from '../../../api/trainerApi';

export const TYPES = ['Sức bền', 'Tốc độ', 'Phục hồi', 'Kỹ thuật'] as const;
export type PlanType = (typeof TYPES)[number];
export const INTENSITIES: Intensity[] = ['Nhẹ', 'Vừa', 'Cao'];
export const MAX_SPEED_KMH = 100;
export const MAX_DISTANCE_M = 20000;
export const MAX_PLAN_DAYS = 52 * 7;
export interface PhaseDraft { intensity: Intensity; trackType: TrackType | ''; targetSpeedKmh: number; distanceM: number; hrLimit: number }

export const TEMPLATES: Record<PlanType, PhaseDraft> = {
  'Sức bền': { intensity: 'Nhẹ', trackType: '', targetSpeedKmh: 25, distanceM: 1600, hrLimit: 160 },
  'Tốc độ': { intensity: 'Vừa', trackType: '', targetSpeedKmh: 45, distanceM: 1000, hrLimit: 175 },
  'Phục hồi': { intensity: 'Nhẹ', trackType: '', targetSpeedKmh: 12, distanceM: 800, hrLimit: 150 },
  'Kỹ thuật': { intensity: 'Vừa', trackType: '', targetSpeedKmh: 30, distanceM: 1200, hrLimit: 170 },
};

export const phaseError = (p: PhaseDraft) =>
  !TRACK_TYPES.includes(p.trackType as TrackType) ? 'Chọn loại đường tập'
    : !(p.targetSpeedKmh > 0 && p.targetSpeedKmh <= MAX_SPEED_KMH) ? `Tốc độ mục tiêu phải lớn hơn 0 và không quá ${MAX_SPEED_KMH} km/h`
      : !(p.distanceM > 0 && p.distanceM <= MAX_DISTANCE_M) ? `Quãng đường phải lớn hơn 0 và không quá ${MAX_DISTANCE_M} m`
        : !(p.hrLimit >= 120 && p.hrLimit <= 200) ? 'Ngưỡng nhịp tim từ 120 đến 200 bpm' : '';

export const draftOf = (plan: TrainingPlan): PhaseDraft => {
  const ph: PlanPhase | undefined = plan.phases[0];
  return {
    intensity: ph?.intensity ?? 'Vừa', trackType: ph?.trackType ?? plan.trackType ?? '',
    targetSpeedKmh: ph?.targetSpeedKmh ?? 0, distanceM: ph?.distanceM ?? 0, hrLimit: ph?.hrLimit ?? 160,
  };
};

export const shiftIso = (isoDay: string, days: number) => {
  const [y, m, d] = isoDay.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
export const planDays = (start: string, end: string) => Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1;
