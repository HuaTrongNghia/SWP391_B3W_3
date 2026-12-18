import type { Actor } from '../../api/managerApi';
import { hrAlert, minHrOf } from '../../api/trainerApi/labels';
import type { Reading, TrainingAlert, TrainingSession } from '../../api/trainerApi/types';
import {
  ALERT_EVERY, TICK_SECONDS, alertWasSent, lapUnfinished, lapUnfinishedText, clearRunGate, clockLabel, exceedsLimit, heldReadingOf, isRecoveredHr, reasonsOf, segmentBounds, segmentNoAt, simSegments, summarize,
  type SimApi, type SimSample,
} from '../heart-rate-simulation';

const DEFAULT_DISTANCE_M = 1200;
const isRunning = (s: TrainingSession) => s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
const clockNow = () => clockLabel(Date.now()).slice(0, 5);

export const demoIdOf = (id: string) => `${id}-demo`;

export const freshDemo = (s: TrainingSession): TrainingSession => {
  const id = demoIdOf(s.id);
  clearRunGate(id);
  const total = s.totalDistanceM ?? DEFAULT_DISTANCE_M;
  return {
    ...s, id, status: 'IN_PROGRESS', simulated: true, readings: [], recovery: [], totalDistanceM: total, distanceCoveredM: 0,
    segments: simSegments(total, 0), monitoringStatus: 'NO_READINGS', consecutiveExceedCount: 0, trainingAlerts: [], alerts: [],
    recoveryState: null, recoveryStartedMs: null, recoveryDurationSeconds: null, adjustmentCount: 0, summary: null,
    decision: null, evaluation: null, pausedAt: undefined, pausedAtMs: null, pausedReason: undefined,
    canGroomStop: false, stoppedBy: null, waitingVet: false, stopCaseCode: null,
  };
};

const pauseReason = (s: TrainingSession, sample: SimSample) => {
  const issue = hrAlert(sample.hr, s.thresholds.hr, minHrOf(s.thresholds));
  const what = issue === 'Dưới ngưỡng'
    ? `Nhịp tim ${sample.hr} bpm thấp hơn ngưỡng dưới ${minHrOf(s.thresholds)}`
    : issue ? `Nhịp tim ${sample.hr} bpm vượt ngưỡng ${s.thresholds.hr}` : `Tốc độ ${sample.speed} km/h vượt ngưỡng ${s.thresholds.speed}`;
  return `${what} ${ALERT_EVERY} lần liên tiếp (demo lại, không lưu).`;
};

export const makeDemoApi = (commit: (s: TrainingSession) => void): SimApi => {
  const done = async (s: TrainingSession) => {
    commit(s);
    return s;
  };

  const addReading = async (s: TrainingSession, sample: SimSample, _actor: Actor, asRecovery = false) => {
    const paused = s.status === 'PAUSED_PENDING_TRAINER';
    if (!isRunning(s) && !paused) throw new Error('Phiên demo không còn diễn ra.');
    const inRecovery = !!s.recoveryState || asRecovery;
    const total = s.totalDistanceM ?? DEFAULT_DISTANCE_M;
    const before = s.distanceCoveredM ?? 0;
    const moving = isRunning(s) && !inRecovery && before < total;
    const covered = moving ? Math.min(total, Math.round((before + (sample.speed * TICK_SECONDS) / 3.6) * 100) / 100) : before;
    const segmentNo = segmentNoAt(total, Math.min(before, total - 0.01));
    const bounds = segmentBounds(total, segmentNo);
    const base: Reading = {
      t: clockLabel(Date.now()), at: Date.now(), hr: sample.hr, speed: moving ? sample.speed : 0, simulated: true, distanceM: covered,
      segmentNo, segmentStartM: bounds.fromM, segmentEndM: bounds.toM, hrMin: minHrOf(s.thresholds), hrMax: s.thresholds.hr,
    };

    if (inRecovery) {
      const recovered = s.recoveryState === 'RECOVERED' || isRecoveredHr(s, sample.hr);
      const reading: Reading = { ...base, speed: 0, recovery: true, exceeded: !isRecoveredHr(s, sample.hr), alertReasons: [] };
      const justRecovered = recovered && s.recoveryState === 'RECOVERING';
      return done({
        ...s, readings: [...s.readings, reading], consecutiveExceedCount: 0, monitoringStatus: recovered ? 'RECOVERED' : 'EXCEEDED',
        ...(justRecovered ? { recoveryState: 'RECOVERED' as const, recoveryDurationSeconds: Math.max(1, Math.round((Date.now() - (s.recoveryStartedMs ?? Date.now())) / 1000)) } : {}),
      });
    }

    const exceeded = exceedsLimit(s, sample);
    const count = exceeded ? (s.consecutiveExceedCount ?? 0) + 1 : 0;
    const reading: Reading = { ...base, exceeded, alertReasons: exceeded ? reasonsOf(s, sample) : [] };
    const alerts = s.trainingAlerts ?? [];
    const raise = count > 0 && count % ALERT_EVERY === 0;
    const alert: TrainingAlert | null = raise ? { id: `AL-${alerts.length + 1}`, count, hr: sample.hr, speed: sample.speed, at: clockNow(), status: 'UNSEEN' } : null;
    const pause = raise && isRunning(s);
    return done({
      ...s, readings: [...s.readings, reading], distanceCoveredM: covered, segments: simSegments(total, covered), monitoringStatus: exceeded ? 'EXCEEDED' : 'NORMAL',
      consecutiveExceedCount: count, trainingAlerts: alert ? [...alerts, alert] : alerts,
      ...(pause ? {
        status: 'PAUSED_PENDING_TRAINER' as const, pausedAt: clockNow(), pausedAtMs: Date.now(), pausedReason: pauseReason(s, sample),
        alerts: [{ to: 'HLV trưởng', role: 'HLV trưởng', channel: 'cảnh báo', at: clockNow(), seen: false }],
      } : {}),
    });
  };

  return {
    addReading,
    async alertTrainer(s: TrainingSession, actor: Actor) {
      const held = heldReadingOf(s);
      if (!held) throw new Error('Ngựa không còn vượt ngưỡng, chưa cần báo HLV.');
      return addReading(s, { hr: held.hr, speed: held.speed }, actor);
    },
    async startRecovery(s: TrainingSession) {
      if (s.recoveryState) throw new Error('Ngựa đang trong giai đoạn hồi phục.');
      if (!isRunning(s) && s.status !== 'PAUSED_PENDING_TRAINER') throw new Error('Phiên demo không còn diễn ra.');
      return done({ ...s, recoveryState: 'RECOVERING', recoveryStartedMs: Date.now(), consecutiveExceedCount: 0 });
    },
    async resumeTraining(s: TrainingSession) {
      if (s.recoveryState !== 'RECOVERED') throw new Error('Ngựa chưa hồi phục về ngưỡng an toàn.');
      if (s.status === 'PAUSED_PENDING_TRAINER' || alertWasSent(s)) throw new Error('Đã báo HLV, chờ HLV quyết định.');
      return done({ ...s, recoveryState: null, recoveryStartedMs: null, consecutiveExceedCount: 0, monitoringStatus: 'NORMAL' });
    },
    async finish(s: TrainingSession) {
      if (s.status === 'PAUSED_PENDING_TRAINER' || s.recoveryState === 'RECOVERING') throw new Error('Phiên đang chờ HLV hoặc đang hồi phục, chưa kết thúc được.');
      if (!isRunning(s)) throw new Error('Phiên demo không ở trạng thái đang diễn ra.');
      if (!s.readings.some((r) => !r.recovery)) throw new Error('Chưa có số đo nào, chưa kết thúc được phiên.');
      if (lapUnfinished(s)) throw new Error(`${lapUnfinishedText(s)} Chạy đủ 1 vòng mới kết thúc được phiên.`);
      return done({ ...s, status: 'COMPLETED', recoveryState: null, summary: summarize(s) });
    },
  };
};
