import { HR_TOLERANCE, hrAlert, minHrOf } from '../../api/trainerApi/labels';
import type { Reading, Segment, SimSummary, TrainingAlert, TrainingSession } from '../../api/trainerApi/types';

export const TICK_MS = 1800;
export const TICK_SECONDS = 10;
export const ALERT_EVERY = 5;
export const TRAINER_RESPONSE_MINUTES = 10;

export type SimMode = 'normal' | 'exceed' | 'recovery' | 'standing';
export interface SimSample { hr: number; speed: number }

const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;
const between = (rand: () => number, lo: number, hi: number) => lo + rand() * (hi - lo);

export const generateSample = (s: Pick<TrainingSession, 'thresholds' | 'targetSpeedKmh'>, mode: SimMode, last: Reading | undefined, rand: () => number = Math.random): SimSample => {
  const max = s.thresholds.hr;
  const min = minHrOf(s.thresholds);
  const speedCap = s.thresholds.speed;
  const target = s.targetSpeedKmh ?? Math.min(28, speedCap * 0.6);
  if (mode === 'exceed') return { hr: Math.round(between(rand, max + 6, max + 22)), speed: round1(Math.min(speedCap - 0.5, between(rand, target, target * 1.1))) };
  if (mode === 'standing') {
    const from = last?.hr ?? max;
    const floor = Math.max(min, max - 45);
    return { hr: Math.max(floor, Math.round(from - (from > max ? between(rand, 6, 10) : between(rand, 1, 6)))), speed: 0 };
  }
  if (mode === 'recovery') {
    const from = last?.hr ?? max;
    const floor = Math.max(min, max - 40);
    return { hr: Math.max(floor, Math.round(from - between(rand, 8, 16))), speed: round1(between(rand, 4, 7)) };
  }
  return { hr: Math.round(between(rand, Math.max(min, max - 50), max - 8)), speed: round1(Math.min(speedCap - 0.5, between(rand, target * 0.85, target * 1.05))) };
};

export const isOneExceedBeforeAlert = (s: Pick<TrainingSession, 'status' | 'simulated' | 'consecutiveExceedCount' | 'recoveryState'>) =>
  !!s.simulated && (s.status === 'IN_PROGRESS' || s.status === 'RESUMED') && !s.recoveryState && (s.consecutiveExceedCount ?? 0) >= ALERT_EVERY - 1;

export const isSimulated = (s: Pick<TrainingSession, 'simulated'>) => !!s.simulated;
export const trainingReadings = (s: Pick<TrainingSession, 'readings'>) => s.readings.filter((r) => !r.recovery);

export const segmentBounds = (totalM: number, no: number) => ({ fromM: round2((totalM * (no - 1)) / 3), toM: no === 3 ? totalM : round2((totalM * no) / 3) });
export const segmentNoAt = (totalM: number, coveredM: number) => Math.min(3, Math.floor(coveredM / (totalM / 3)) + 1);
export const simSegments = (totalM: number, coveredM: number): Segment[] => [1, 2, 3].map((no) => {
  const b = segmentBounds(totalM, no);
  return { segmentNo: no, ...b, recorded: coveredM >= b.toM };
});

export const exceedsLimit = (s: Pick<TrainingSession, 'thresholds'>, sample: SimSample) => !!hrAlert(sample.hr, s.thresholds.hr, minHrOf(s.thresholds)) || sample.speed > s.thresholds.speed;
export const reasonsOf = (s: Pick<TrainingSession, 'thresholds'>, sample: SimSample) => {
  const issue = hrAlert(sample.hr, s.thresholds.hr, minHrOf(s.thresholds));
  return [issue === 'Dưới ngưỡng' && 'HEART_RATE_LOW', issue === 'Vượt ngưỡng' && 'HEART_RATE_HIGH', sample.speed > s.thresholds.speed && 'SPEED_HIGH'].filter((x): x is string => !!x);
};
export const isRecoveredHr = (s: Pick<TrainingSession, 'thresholds'>, hr: number) => hr >= minHrOf(s.thresholds) - HR_TOLERANCE && hr <= s.thresholds.hr;

export const clockLabel = (ms: number) => {
  const d = new Date(ms);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((v) => String(v).padStart(2, '0')).join(':');
};

export const unseenAlerts = (s: Pick<TrainingSession, 'trainingAlerts'>) => (s.trainingAlerts ?? []).filter((a) => a.status === 'UNSEEN');
export const lapUnfinished = (s: Pick<TrainingSession, 'totalDistanceM' | 'distanceCoveredM'>) => {
  const total = s.totalDistanceM ?? 0;
  return total > 0 && (s.distanceCoveredM ?? 0) < total;
};
export const lapUnfinishedText = (s: Pick<TrainingSession, 'totalDistanceM' | 'distanceCoveredM'>) =>
  `Ngựa chưa chạy xong 1 vòng (${Math.round(s.distanceCoveredM ?? 0).toLocaleString('vi-VN')} / ${Math.round(s.totalDistanceM ?? 0).toLocaleString('vi-VN')} m).`;
export const alertWasSent = (s: Pick<TrainingSession, 'trainingAlerts'>) => (s.trainingAlerts ?? []).some((a) => a.status !== 'RESOLVED');
export const resolveAlerts = (alerts: TrainingAlert[] = []) => alerts.map((a) => ({ ...a, status: 'RESOLVED' as const }));

export const trainerDeadlineMs = (s: Pick<TrainingSession, 'status' | 'pausedAtMs'>) =>
  s.status === 'PAUSED_PENDING_TRAINER' && s.pausedAtMs ? s.pausedAtMs + TRAINER_RESPONSE_MINUTES * 60_000 : null;
export const isTrainerOverdue = (s: Pick<TrainingSession, 'status' | 'pausedAtMs' | 'simulated'>, now = Date.now()) => {
  const deadline = trainerDeadlineMs(s);
  return !!s.simulated && deadline !== null && now >= deadline;
};
export const groomMayStop = (s: Pick<TrainingSession, 'status' | 'pausedAtMs' | 'simulated' | 'trainingAlerts'>, now = Date.now()) =>
  isTrainerOverdue(s, now) && unseenAlerts(s).length > 0;
export const countdownText = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

export const summarize = (s: Pick<TrainingSession, 'readings' | 'trainingAlerts' | 'recoveryDurationSeconds' | 'adjustmentCount' | 'simulated'>): SimSummary => {
  const rs = trainingReadings(s);
  const avg = (vs: number[]) => (vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0);
  return {
    avgHeartRate: Math.round(avg(rs.map((r) => r.hr))),
    maxHeartRate: rs.length ? Math.max(...rs.map((r) => r.hr)) : 0,
    avgSpeed: round1(avg(rs.map((r) => r.speed))),
    maxSpeed: rs.length ? Math.max(...rs.map((r) => r.speed)) : 0,
    alertCount: (s.trainingAlerts ?? []).length,
    recoveryDurationSeconds: s.recoveryDurationSeconds ?? null,
    adjustmentCount: s.adjustmentCount ?? 0,
    simulated: !!s.simulated,
  };
};

export const assertAlertsSeen = (s: Pick<TrainingSession, 'trainingAlerts'>) => {
  if (unseenAlerts(s).length) throw new Error('Hãy xác nhận đã nhận cảnh báo trước khi quyết định.');
};
export const decisionPatch = (s: TrainingSession, type: 'STOP_VET' | 'ADJUST_CONTINUE', newTotalM?: number): Partial<TrainingSession> => {
  if (!s.simulated) return {};
  const settled = { ...s, trainingAlerts: resolveAlerts(s.trainingAlerts), adjustmentCount: (s.adjustmentCount ?? 0) + (type === 'ADJUST_CONTINUE' ? 1 : 0) };
  return {
    trainingAlerts: settled.trainingAlerts, consecutiveExceedCount: 0, recoveryState: null, recoveryStartedMs: null, pausedAtMs: null, adjustmentCount: settled.adjustmentCount,
    ...(type === 'STOP_VET' ? { summary: summarize(settled) } : { monitoringStatus: 'NORMAL' as const, ...(newTotalM ? { totalDistanceM: newTotalM, segments: simSegments(newTotalM, s.distanceCoveredM ?? 0) } : {}) }),
  };
};
