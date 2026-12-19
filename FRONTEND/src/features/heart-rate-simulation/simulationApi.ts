import { DEMO_NOW, http } from '../../api/http';
import type { ApiResponse } from '../../api/beClient';
import { USE_BACKEND, be } from '../../api/beClient';
import { invalidate } from '../../api/hybridAdapter';
import { addAudit, type Actor } from '../../api/managerApi';
import { groomApi } from '../../api/groomApi';
import { nextId } from '../../api/groomApi/shared';
import { hrAlert, minHrOf } from '../../api/trainerApi/labels';
import type { Reading, TrainingAlert, TrainingPlan, TrainingSession } from '../../api/trainerApi/types';
import {
  ALERT_EVERY, TICK_SECONDS, alertWasSent, lapUnfinished, lapUnfinishedText, generateSample, clockLabel, exceedsLimit, groomMayStop, isRecoveredHr, reasonsOf, resolveAlerts, segmentBounds, segmentNoAt, simSegments, summarize, unseenAlerts, type SimSample,
} from './engine';
import { heldReadingOf } from './heldReading';
import { clearRunGate } from './runGate';

const DEFAULT_DISTANCE_M = 1200;
const TRAINER_WAIT_LABEL = '10 phút';
export type GroomStopSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
const running = (s: TrainingSession) => s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
const fresh = async (id: string) => {
  invalidate('trainingSessions', 'trainingPlans', 'tasks');
  return (await http.get<TrainingSession>(`/trainingSessions/${id}`)).data;
};
const save = async (id: string, patch: Partial<TrainingSession>) => (await http.patch<TrainingSession>(`/trainingSessions/${id}`, patch)).data;

const pauseReason = (s: TrainingSession, sample: SimSample) => {
  const issue = hrAlert(sample.hr, s.thresholds.hr, minHrOf(s.thresholds));
  const what = issue === 'Dưới ngưỡng' ? `Nhịp tim ${sample.hr} bpm thấp hơn ngưỡng dưới ${minHrOf(s.thresholds)}` : issue ? `Nhịp tim ${sample.hr} bpm vượt ngưỡng ${s.thresholds.hr}` : `Tốc độ ${sample.speed} km/h vượt ngưỡng ${s.thresholds.speed}`;
  return `${what} ${ALERT_EVERY} lần liên tiếp (mô phỏng).`;
};

export type SimApi = {
  addReading: (s: TrainingSession, sample: SimSample, actor: Actor, asRecovery?: boolean) => Promise<TrainingSession>;
  alertTrainer: (s: TrainingSession, actor: Actor) => Promise<TrainingSession>;
  startRecovery: (s: TrainingSession) => Promise<TrainingSession>;
  resumeTraining: (s: TrainingSession, actor: Actor) => Promise<TrainingSession>;
  finish: (s: TrainingSession, actor: Actor) => Promise<TrainingSession>;
};

export const simulationApi = {
  async start(s: TrainingSession, actor: Actor) {
    const started = await groomApi.start(s, actor);
    clearRunGate(s.id);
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

  async enable(s: TrainingSession) {
    const paused = s.status === 'PAUSED_PENDING_TRAINER';
    if (!running(s) && !paused) throw new Error('Chỉ bật mô phỏng khi phiên đang diễn ra hoặc đang tạm dừng.');
    clearRunGate(s.id);
    if (USE_BACKEND) {
      const sample = generateSample(s, paused ? 'standing' : 'normal', s.readings[s.readings.length - 1]);
      if (paused && s.totalDistanceM == null) {
        await be.post(`/training-sessions/${s.id}/recovery`, { heartRate: sample.hr, simulated: true });
      } else {
        await be.post(`/training-sessions/${s.id}/readings`, { heartRate: sample.hr, speedKmh: paused ? 0 : sample.speed, simulated: true });
      }
      return fresh(s.id);
    }
    const total = s.totalDistanceM ?? DEFAULT_DISTANCE_M;
    const covered = s.distanceCoveredM ?? 0;
    return save(s.id, {
      simulated: true, totalDistanceM: total, distanceCoveredM: covered, segments: simSegments(total, covered),
      monitoringStatus: s.monitoringStatus ?? 'NO_READINGS', consecutiveExceedCount: s.consecutiveExceedCount ?? 0,
      trainingAlerts: s.trainingAlerts ?? [], recoveryState: s.recoveryState ?? null, adjustmentCount: s.adjustmentCount ?? 0, summary: null,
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
      t: clockLabel(Date.now()), hr: sample.hr, speed: moving ? sample.speed : 0, simulated: true, distanceM: covered,
      segmentNo, segmentStartM: bounds.fromM, segmentEndM: bounds.toM, hrMin: minHrOf(s.thresholds), hrMax: s.thresholds.hr,
    };

    if (inRecovery) {
      const recovered = s.recoveryState === 'RECOVERED' || isRecoveredHr(s, sample.hr);
      const reading: Reading = { ...base, speed: 0, recovery: true, exceeded: !isRecoveredHr(s, sample.hr), alertReasons: [] };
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
      consecutiveExceedCount: count, ...(alert ? { trainingAlerts: [...alerts, alert] } : {}),
      ...(pause ? {
        status: 'PAUSED_PENDING_TRAINER' as const, pausedAt: DEMO_NOW.time, pausedAtMs: Date.now(), pausedReason: pauseReason(s, sample),
        alerts: [{ to: plan?.createdBy ?? 'HLV trưởng', role: 'HLV trưởng', channel: 'cảnh báo', at: DEMO_NOW.time, seen: false }],
      } : {}),
    });
    if (alert) await addAudit(actor, { action: pause ? 'SESSION_AUTO_PAUSED' : 'TRAINING_ALERT', label: pause ? 'Mã phu báo HLV vượt ngưỡng, phiên tạm dừng' : `Cảnh báo lặp lại lần ${count}`, object: `${s.id} · ${s.horseName}`, area: 'train', from: s.status, to: data.status, reason: pauseReason(s, sample) });
    return data;
  },

  async alertTrainer(s: TrainingSession, actor: Actor) {
    const held = heldReadingOf(s);
    if (!held) throw new Error('Ngựa không còn vượt ngưỡng, chưa cần báo HLV.');
    const data = await simulationApi.addReading(s, { hr: held.hr, speed: held.speed }, actor);
    if (data.status !== 'PAUSED_PENDING_TRAINER') throw new Error('Cảnh báo chưa gửi được cho HLV trưởng, hãy thử lại.');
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
    if (lapUnfinished(s)) throw new Error(`${lapUnfinishedText(s)} Chạy đủ 1 vòng mới kết thúc được phiên.`);
    if (USE_BACKEND) {
      await http.patch(`/trainingSessions/${s.id}`, { status: 'COMPLETED', completedAt: DEMO_NOW.time });
      return fresh(s.id);
    }
    const summary = summarize(s);
    const data = await save(s.id, { status: 'COMPLETED', completedAt: DEMO_NOW.time, recoveryState: null, summary } as Partial<TrainingSession>);
    await addAudit(actor, { action: 'COMPLETE_SESSION', label: 'Hoàn thành phiên tập (mô phỏng)', object: `${s.id} · ${s.horseName}`, area: 'train', from: s.status, to: 'COMPLETED', reason: `TB ${summary.avgHeartRate} bpm · max ${summary.maxHeartRate} bpm` });
    return data;
  },

  async groomStop(s: TrainingSession, input: { description: string; severity: GroomStopSeverity }, actor: Actor) {
    const description = input.description.trim();
    if (description.length < 5) throw new Error('Mô tả tình trạng ngựa ít nhất 5 ký tự.');
    if (USE_BACKEND) {
      const res = await be.put<ApiResponse<{ caseCode?: string | null }>>(`/training-sessions/${s.id}/groom-stop`, { description, severity: input.severity });
      const caseCode = res.data.data?.caseCode ?? null;
      invalidate('trainingSessions', 'trainingPlans', 'vetCases');
      return { session: await fresh(s.id), caseCode };
    }
    if (!groomMayStop(s)) throw new Error(`Chỉ dừng được khi HLV chưa xác nhận cảnh báo sau ${TRAINER_WAIT_LABEL}.`);
    const cases = (await http.get<{ id: string }[]>('/vetCases')).data;
    const caseCode = nextId(cases.map((c) => c.id), 'C-');
    const alert = unseenAlerts(s).slice(-1)[0];
    await http.post('/vetCases', {
      id: caseCode, horseId: s.horseId, horse: s.horseName, source: 'GROOM_REPORT', sessionId: s.id, type: 'Vượt ngưỡng khi tập',
      severity: input.severity, status: 'NEW', sender: actor.name, at: DEMO_NOW.short,
      note: `${description} | HLV chưa phản hồi sau ${TRAINER_WAIT_LABEL}${alert ? ` (nhịp tim ${alert.hr} bpm, tốc độ ${alert.speed} km/h lúc vượt ngưỡng)` : ''}`,
    });
    await http.patch(`/horses/${s.horseId}`, { pendingCase: caseCode });
    const session = await save(s.id, {
      status: 'STOPPED', stoppedBy: 'GROOM', stopCaseCode: caseCode, canGroomStop: false,
      trainingAlerts: resolveAlerts(s.trainingAlerts), recoveryState: null, recoveryStartedMs: null, consecutiveExceedCount: 0,
      decision: { type: 'STOP_VET', by: 'Mã phu', at: DEMO_NOW.time, caseId: caseCode, note: description },
    });
    await addAudit(actor, { action: 'GROOM_STOP_SESSION', label: 'Mã phu dừng phiên, gửi bác sĩ (HLV không phản hồi)', object: `${s.id} · ${s.horseName}`, area: 'train', from: 'PAUSED_PENDING_TRAINER', to: `STOPPED · tạo ${caseCode}`, reason: description });
    return { session, caseCode };
  },

  async acknowledge(s: TrainingSession, actor: Actor) {
    if (s.stoppedBy === 'GROOM') throw new Error(`Phiên đã được Mã phu dừng và gửi bác sĩ (ca ${s.stopCaseCode ?? ''}).`);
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
