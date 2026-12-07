import { DEMO_NOW, http } from '../../api/http';
import { USE_BACKEND, be } from '../../api/beClient';
import { invalidate } from '../../api/hybridAdapter';
import { addAudit, type Actor } from '../../api/managerApi';
import { groomApi } from '../../api/groomApi';
import { hrAlert, minHrOf } from '../../api/trainerApi/labels';
import type { Reading, TrainingAlert, TrainingPlan, TrainingSession } from '../../api/trainerApi/types';
import {
  ALERT_EVERY, TICK_SECONDS, alertWasSent, generateSample, clockLabel, exceedsLimit, isRecoveredHr, segmentBounds, segmentNoAt, simSegments, summarize, unseenAlerts, type SimSample,
} from './engine';

const DEFAULT_DISTANCE_M = 1200;
const running = (s: TrainingSession) => s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
const fresh = async (id: string) => {
  invalidate('trainingSessions', 'trainingPlans');
  return (await http.get<TrainingSession>(`/trainingSessions/${id}`)).data;
};
const save = async (id: string, patch: Partial<TrainingSession>) => (await http.patch<TrainingSession>(`/trainingSessions/${id}`, patch)).data;

const reasonsOf = (s: TrainingSession, sample: SimSample) => {
  const issue = hrAlert(sample.hr, s.thresholds.hr, minHrOf(s.thresholds));
  return [issue === 'Dưới ngưỡng' && 'HEART_RATE_LOW', issue === 'Vượt ngưỡng' && 'HEART_RATE_HIGH', sample.speed > s.thresholds.speed && 'SPEED_HIGH'].filter((x): x is string => !!x);
};

const pauseReason = (s: TrainingSession, sample: SimSample) => {
  const issue = hrAlert(sample.hr, s.thresholds.hr, minHrOf(s.thresholds));
  const what = issue === 'Dưới ngưỡng' ? `Nhịp tim ${sample.hr} bpm thấp hơn ngưỡng dưới ${minHrOf(s.thresholds)}` : issue ? `Nhịp tim ${sample.hr} bpm vượt ngưỡng ${s.thresholds.hr}` : `Tốc độ ${sample.speed} km/h vượt ngưỡng ${s.thresholds.speed}`;
  return `${what} ${ALERT_EVERY} lần liên tiếp (mô phỏng, BR_02).`;
};

export const simulationApi = {
  async start(s: TrainingSession, actor: Actor) {
    const started = await groomApi.start(s, actor);
    if (USE_BACKEND) {
      const first = generateSample(started, 'normal', undefined);
      await be.post(`/training-sessions/${s.id}/readings`, { heartRate: first.hr, speedKmh: first.speed, simulated: true });
      return fresh(s.id);
    }
    const total = started.totalDistanceM ?? DEFAULT_DISTANCE_M;
    return save(s.id, {
      simulated: true, totalDistanceM: total, distanceCoveredM: 0, segments: simSegments(total, 0), monitoringStatus: 'NO_READINGS',
      consecutiveExceedCount: 0, trainingAlerts: [], recoveryState: null, adjustmentCount: 0, summary: null,
    });
  },

  async addReading(s: TrainingSession, sample: SimSample, actor: Actor, asRecovery = false) {
    const paused = s.status === 'PAUSED_PENDING_TRAINER';
    if (!running(s) && !paused) throw new Error('Phiên không còn diễn ra.');
    const inRecovery = !!s.recoveryState || asRecovery;
    if (USE_BACKEND) {
      if (inRecovery) await be.post(`/training-sessions/${s.id}/recovery`, { heartRate: sample.hr, simulated: true });
      else await be.post(`/training-sessions/${s.id}/readings`, { heartRate: sample.hr, speedKmh: sample.speed, simulated: true });
      return fresh(s.id);
    }
    const total = s.totalDistanceM ?? DEFAULT_DISTANCE_M;
    const before = s.distanceCoveredM ?? 0;
    const moving = running(s) && !inRecovery && before < total;
    const covered = moving ? Math.min(total, Math.round((before + (sample.speed * TICK_SECONDS) / 3.6) * 100) / 100) : before;
    const segmentNo = segmentNoAt(total, Math.min(before, total - 0.01));
    const bounds = segmentBounds(total, segmentNo);
    const base: Reading = {
      t: clockLabel(Date.now()), hr: sample.hr, speed: sample.speed, simulated: true, distanceM: covered,
      segmentNo, segmentStartM: bounds.fromM, segmentEndM: bounds.toM, hrMin: minHrOf(s.thresholds), hrMax: s.thresholds.hr,
    };

    if (inRecovery) {
      const recovered = s.recoveryState === 'RECOVERED' || isRecoveredHr(s, sample.hr);
      const reading: Reading = { ...base, speed: sample.speed, recovery: true, exceeded: !isRecoveredHr(s, sample.hr), alertReasons: [] };
      const justRecovered = recovered && s.recoveryState === 'RECOVERING';
      return save(s.id, {
        readings: [...s.readings, reading], consecutiveExceedCount: 0, monitoringStatus: recovered ? 'RECOVERED' : 'EXCEEDED',
        ...(justRecovered ? { recoveryState: 'RECOVERED' as const, recoveryDurationSeconds: Math.max(1, Math.round((Date.now() - (s.recoveryStartedMs ?? Date.now())) / 1000)) } : {}),
      });
    }

    const exceeded = exceedsLimit(s, sample);
    const count = exceeded ? (s.consecutiveExceedCount ?? 0) + 1 : 0;
    const reading: Reading = { ...base, exceeded, alertReasons: exceeded ? reasonsOf(s, sample) : [] };
    const alerts = s.trainingAlerts ?? [];
    const raise = count > 0 && count % ALERT_EVERY === 0;
    const alert: TrainingAlert | null = raise ? { id: `AL-${alerts.length + 1}`, count, hr: sample.hr, speed: sample.speed, at: DEMO_NOW.time, status: 'UNSEEN' } : null;
    const pause = raise && running(s);
    const plan = pause ? await http.get<TrainingPlan>(`/trainingPlans/${s.planId}`).then((r) => r.data) : null;
    const data = await save(s.id, {
      readings: [...s.readings, reading], distanceCoveredM: covered, segments: simSegments(total, covered), monitoringStatus: exceeded ? 'EXCEEDED' : 'NORMAL',
      consecutiveExceedCount: count, trainingAlerts: alert ? [...alerts, alert] : alerts,
      ...(pause ? {
        status: 'PAUSED_PENDING_TRAINER' as const, pausedAt: DEMO_NOW.time, pausedAtMs: Date.now(), pausedReason: pauseReason(s, sample),
        alerts: [{ to: plan?.createdBy ?? 'HLV trưởng', role: 'HLV trưởng', channel: 'cảnh báo', at: DEMO_NOW.time, seen: false }],
      } : {}),
    });
    if (alert) await addAudit(actor, { action: pause ? 'SESSION_AUTO_PAUSED' : 'TRAINING_ALERT', label: pause ? 'Phiên tự tạm dừng (vượt ngưỡng 5 lần)' : `Cảnh báo lặp lại lần ${count}`, object: `${s.id} · ${s.horseName}`, area: 'train', from: s.status, to: data.status, reason: pauseReason(s, sample) });
    return data;
  },

  async startRecovery(s: TrainingSession) {
    if (s.recoveryState) throw new Error('Ngựa đang trong giai đoạn hồi phục.');
    if (!running(s) && s.status !== 'PAUSED_PENDING_TRAINER') throw new Error('Phiên không còn diễn ra.');
    if (USE_BACKEND) return s;
    return save(s.id, { recoveryState: 'RECOVERING', recoveryStartedMs: Date.now(), consecutiveExceedCount: 0 });
  },

  async resumeTraining(s: TrainingSession, actor: Actor) {
    if (s.recoveryState !== 'RECOVERED') throw new Error('Ngựa chưa hồi phục về ngưỡng an toàn.');
    if (s.status === 'PAUSED_PENDING_TRAINER' || alertWasSent(s)) throw new Error('Đã báo HLV, chờ HLV quyết định.');
    if (USE_BACKEND) {
      await be.put(`/training-sessions/${s.id}/resume-training`);
      return fresh(s.id);
    }
    const data = await save(s.id, { recoveryState: null, recoveryStartedMs: null, consecutiveExceedCount: 0, monitoringStatus: 'NORMAL' });
    await addAudit(actor, { action: 'RESUME_AFTER_RECOVERY', label: 'Tiếp tục tập sau hồi phục', object: `${s.id} · ${s.horseName}`, area: 'train', to: s.status });
    return data;
  },

  async finish(s: TrainingSession, actor: Actor) {
    if (s.status === 'PAUSED_PENDING_TRAINER' || s.recoveryState === 'RECOVERING') throw new Error('Phiên đang chờ HLV hoặc đang hồi phục, chưa kết thúc được.');
    if (!running(s)) throw new Error('Phiên không ở trạng thái đang diễn ra.');
    if (!s.readings.some((r) => !r.recovery)) throw new Error('Chưa có số đo nào, chưa kết thúc được phiên.');
    if (USE_BACKEND) {
      await http.patch(`/trainingSessions/${s.id}`, { status: 'COMPLETED', completedAt: DEMO_NOW.time });
      return fresh(s.id);
    }
    const summary = summarize(s);
    const data = await save(s.id, { status: 'COMPLETED', completedAt: DEMO_NOW.time, recoveryState: null, summary } as Partial<TrainingSession>);
    await addAudit(actor, { action: 'COMPLETE_SESSION', label: 'Hoàn thành phiên tập (mô phỏng)', object: `${s.id} · ${s.horseName}`, area: 'train', from: s.status, to: 'COMPLETED', reason: `TB ${summary.avgHeartRate} bpm · max ${summary.maxHeartRate} bpm` });
    return data;
  },

  async acknowledge(s: TrainingSession, actor: Actor) {
    if (!unseenAlerts(s).length) throw new Error('Không có cảnh báo mới cần xác nhận.');
    if (USE_BACKEND) {
      await be.put(`/training-sessions/${s.id}/acknowledge-alert`);
      return fresh(s.id);
    }
    const data = await save(s.id, {
      trainingAlerts: (s.trainingAlerts ?? []).map((a) => (a.status === 'UNSEEN' ? { ...a, status: 'ACKNOWLEDGED' as const } : a)),
      alerts: (s.alerts ?? []).map((a) => ({ ...a, seen: true })),
    });
    await addAudit(actor, { action: 'ACKNOWLEDGE_ALERT', label: 'HLV xác nhận đã nhận cảnh báo', object: `${s.id} · ${s.horseName}`, area: 'train', to: 'ACKNOWLEDGED' });
    return data;
  },
};
