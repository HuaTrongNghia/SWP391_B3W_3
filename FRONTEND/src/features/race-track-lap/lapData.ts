import { readingIssue } from '../../api/trainerApi';
import type { Reading, TrainingSession } from '../../api/trainerApi/types';

export const CHECKPOINT_COUNT = 9;
export const LAP_SECONDS = 26;

export interface Checkpoint {
  no: number;
  label: string;
  fromM: number;
  toM: number;
  reading: Reading | null;
  issue: string;
}

export interface LapPoint { no: number; label: string; fromM: number; toM: number; hr: number; speed: number; issue: string; reading: Reading | null; start?: boolean }
export interface LapMetric { hr: number; speed: number; issue: boolean }

export interface LapSummary {
  points: number;
  distanceM: number;
  avgHr: number;
  maxHr: number;
  avgSpeed: number;
  maxSpeed: number;
  issues: number;
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;
const trainingReadings = (s: TrainingSession) => s.readings.filter((r) => !r.recovery);
const finished = (s: TrainingSession) => s.status === 'COMPLETED' || s.status === 'STOPPED';

export const lapLength = (s: TrainingSession) => {
  if (s.totalDistanceM) return s.totalDistanceM;
  const furthest = trainingReadings(s).reduce((m, r) => Math.max(m, r.distanceM ?? r.segmentEndM ?? 0), 0);
  return furthest || 1800;
};

const readingFor = (s: TrainingSession, no: number, toM: number, total: number, nineSegments: boolean): Reading | null => {
  const rs = trainingReadings(s);
  if (!rs.length) return null;
  if (nineSegments) return [...rs].reverse().find((r) => r.segmentNo === no) ?? null;
  const withDistance = rs.filter((r) => r.distanceM != null);
  if (withDistance.length) {
    const reached = withDistance.find((r) => (r.distanceM ?? 0) >= toM - 0.5);
    if (reached) return reached;
    return finished(s) && no === CHECKPOINT_COUNT ? withDistance[withDistance.length - 1] : null;
  }
  const bySegment = rs.filter((r) => r.segmentEndM != null && r.segmentEndM >= toM - 0.5);
  if (bySegment.length) return bySegment[0];
  if (!finished(s)) return null;
  return rs[Math.round(((no / CHECKPOINT_COUNT) * (rs.length - 1)) || 0)] ?? null;
};

export const buildCheckpoints = (s: TrainingSession): Checkpoint[] => {
  const total = lapLength(s);
  const nine = (s.segments?.length ?? 0) === CHECKPOINT_COUNT ? s.segments ?? [] : null;
  return Array.from({ length: CHECKPOINT_COUNT }, (_, i) => {
    const no = i + 1;
    const seg = nine?.[i];
    const fromM = seg ? seg.fromM : round2((total * i) / CHECKPOINT_COUNT);
    const toM = seg ? seg.toM : no === CHECKPOINT_COUNT ? total : round2((total * no) / CHECKPOINT_COUNT);
    const reading = readingFor(s, no, toM, total, !!nine);
    return { no, label: seg?.label?.trim() || `Điểm ${no}`, fromM, toM, reading, issue: reading ? readingIssue(reading, s.thresholds) : '' };
  });
};

export const coveredOnLap = (s: TrainingSession, checkpoints: Checkpoint[]) => {
  const total = lapLength(s);
  const fromSession = s.distanceCoveredM ?? 0;
  const lastPassed = [...checkpoints].reverse().find((c) => c.reading);
  const fromReadings = lastPassed ? lastPassed.toM : 0;
  return Math.min(total, Math.max(fromSession, fromReadings));
};

export const summarizeLap = (checkpoints: Checkpoint[]): LapSummary => {
  const rs = checkpoints.flatMap((c) => (c.reading ? [c.reading] : []));
  const avg = (vs: number[]) => (vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0);
  return {
    points: rs.length,
    distanceM: checkpoints.filter((c) => c.reading).reduce((m, c) => Math.max(m, c.toM), 0),
    avgHr: Math.round(avg(rs.map((r) => r.hr))),
    maxHr: rs.length ? Math.max(...rs.map((r) => r.hr)) : 0,
    avgSpeed: round1(avg(rs.map((r) => r.speed))),
    maxSpeed: rs.length ? Math.max(...rs.map((r) => r.speed)) : 0,
    issues: checkpoints.filter((c) => c.issue).length,
  };
};

export const lapComplete = (checkpoints: Checkpoint[]) => checkpoints.every((c) => c.reading);
export const metresText = (v: number) => `${Math.round(v).toLocaleString('vi-VN')} m`;
export const isRunning = (s: TrainingSession) => s.status === 'IN_PROGRESS' || s.status === 'RESUMED';

const START_POINT: LapPoint = { no: 0, label: 'Điểm 0', fromM: 0, toM: 0, hr: 0, speed: 0, issue: '', reading: null, start: true };

export const lapPoints = (checkpoints: Checkpoint[]): LapPoint[] => [
  START_POINT,
  ...checkpoints.map((c) => ({ no: c.no, label: `Điểm ${c.no}`, fromM: c.fromM, toM: c.toM, hr: c.reading?.hr ?? 0, speed: c.reading?.speed ?? 0, issue: c.issue, reading: c.reading })),
];

export const measuredByTimeOnly = (s: TrainingSession) => {
  const rs = trainingReadings(s);
  return !finished(s) && rs.length > 0 && rs.every((r) => r.distanceM == null && r.segmentEndM == null && !r.segmentNo);
};

export const latestMetric = (s: TrainingSession): LapMetric | null => {
  const last = s.readings[s.readings.length - 1];
  return last && !finished(s) ? { hr: last.hr, speed: last.speed, issue: !last.recovery && !!readingIssue(last, s.thresholds) } : null;
};

export const canReplayLap = (s: TrainingSession) => !isRunning(s) && coveredOnLap(s, buildCheckpoints(s)) > 0;
