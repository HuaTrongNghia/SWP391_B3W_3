import { DEMO_NOW, http } from '../http';
import { USE_BACKEND, be, type ApiResponse } from '../beClient';
import { invalidate } from '../hybridAdapter';
import { type Actor, addAudit } from '../managerApi';
import { mockSegments } from '../../features/session-segments/mockSegments';
import { allSegmentsRecorded, coveredDistance, isSegmented } from '../../features/session-segments/segments';
import { assertAlertsSeen, decisionPatch } from '../../features/heart-rate-simulation/engine';
import { INTENSITY_CODE, adjustmentText } from './labels';
import type { Adjustment, TrainingPlan, TrainingSession } from './types';
import { get, nextId, getMyHorse, getHorseChecked } from './shared';

export const sessionsApi = {
  async getSession(id: string, actor: Actor) {
    const session = await get<TrainingSession>(`/trainingSessions/${id}`);
    const [horse, plan, history] = await Promise.all([
      getMyHorse(session.horseId, actor),
      get<TrainingPlan>(`/trainingPlans/${session.planId}`),
      get<TrainingSession[]>('/trainingSessions', { horseId: session.horseId }),
    ]);
    const previousMax = history
      .filter((h) => h.id !== session.id && h.status === 'COMPLETED' && h.readings.length)
      .map((h) => Math.max(...h.readings.map((r) => r.hr)))[0] ?? null;
    return { session, horse, plan, previousMax };
  },

  async stopAndRequestVet(s: TrainingSession, note: string, actor: Actor) {
    if (USE_BACKEND) {
      const peak = s.readings[s.readings.length - 1];
      const res = await be.put<ApiResponse<{ status: string; caseCode?: string | null }>>(`/training-sessions/${s.id}/stop`, { reason: note.trim(), requestVet: true, severity: 'HIGH', heartRate: peak?.hr });
      const caseId = res.data.data?.caseCode ?? '';
      invalidate('trainingSessions', 'trainingPlans', 'vetCases');
      const fresh = await get<TrainingSession>(`/trainingSessions/${s.id}`);
      return { ...fresh, status: 'STOPPED' as const, decision: fresh.decision ?? { type: 'STOP_VET' as const, by: actor.name, at: '', note: note.trim(), caseId } };
    }
    await getMyHorse(s.horseId, actor);
    if (s.status !== 'PAUSED_PENDING_TRAINER') throw new Error('Phiên này không còn chờ quyết định.');
    assertAlertsSeen(s);
    const cases = await get<{ id: string }[]>('/vetCases');
    const caseId = nextId(cases.map((c) => c.id), 'C-');
    const peak = s.readings[s.readings.length - 1];
    await http.post('/vetCases', {
      id: caseId, horseId: s.horseId, horse: s.horseName, source: 'SESSION_STOP', sessionId: s.id, type: 'Nghi vấn sau phiên tập',
      severity: 'HIGH', status: 'NEW', sender: actor.name, at: DEMO_NOW.short,
      note: `Nhịp tim ${peak?.hr} bpm (ngưỡng ${s.thresholds.hr}). ${note.trim()}`,
    });
    await http.patch(`/horses/${s.horseId}`, { pendingCase: caseId });
    const { data } = await http.patch<TrainingSession>(`/trainingSessions/${s.id}`, {
      status: 'STOPPED', decision: { type: 'STOP_VET', by: actor.name, at: DEMO_NOW.time, caseId, note: note.trim() }, ...decisionPatch(s, 'STOP_VET'),
    });
    await addAudit(actor, { action: 'STOP_SESSION_REQUEST_VET', label: 'Dừng phiên, gửi ca khám', object: `${s.id} · ${s.horseName}`, area: 'train', from: 'PAUSED_PENDING_TRAINER', to: `STOPPED · tạo ${caseId}`, reason: note.trim() });
    return data;
  },

  async adjustAndContinue(s: TrainingSession, adj: Adjustment & { note: string }, actor: Actor) {
    if (s.status !== 'PAUSED_PENDING_TRAINER') throw new Error('Phiên này không còn chờ quyết định.');
    const { note: rawNote, ...changes } = adj;
    if (!rawNote.trim()) throw new Error('Nhập nội dung điều chỉnh.');
    if (adj.distanceM && isSegmented(s)) {
      if (allSegmentsRecorded(s)) throw new Error('Đã ghi đủ các đoạn, không đổi quãng đường phiên này nữa.');
      if (adj.distanceM <= coveredDistance(s)) throw new Error(`Quãng đường mới phải lớn hơn phần đã tập (${coveredDistance(s)} m).`);
    }
    if (adj.hrLimit && adj.hrLimit > s.thresholds.hr) throw new Error(`Ngưỡng nhịp tim trên mới không được cao hơn ${s.thresholds.hr} bpm.`);
    if (adj.hrMin && adj.hrMin >= (adj.hrLimit ?? s.thresholds.hr)) throw new Error('Ngưỡng nhịp tim dưới phải nhỏ hơn ngưỡng trên.');
    if (USE_BACKEND) {
      await be.put(`/training-sessions/${s.id}/resume`, { intensity: adj.intensity && INTENSITY_CODE[adj.intensity], distanceM: adj.distanceM, targetSpeedKmh: adj.targetSpeedKmh, minHeartRate: adj.hrMin, maxHeartRate: adj.hrLimit, note: adj.note.trim() });
      invalidate('trainingSessions', 'trainingPlans');
      return get<TrainingSession>(`/trainingSessions/${s.id}`);
    }
    await getHorseChecked(s.horseId, actor);
    assertAlertsSeen(s);
    const applied = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)) as Adjustment;
    const plan = await get<TrainingPlan>(`/trainingPlans/${s.planId}`);
    const phases = plan.phases.map((p) => (p.no === s.phaseNo ? { ...p, ...applied } : p));
    await http.patch(`/trainingPlans/${plan.id}`, { phases });
    const { data } = await http.patch<TrainingSession>(`/trainingSessions/${s.id}`, {
      status: 'RESUMED',
      thresholds: { ...s.thresholds, hr: adj.hrLimit ?? s.thresholds.hr, hrMin: adj.hrMin ?? s.thresholds.hrMin ?? null },
      ...(adj.targetSpeedKmh ? { targetSpeedKmh: adj.targetSpeedKmh } : {}),
      ...(adj.distanceM && isSegmented(s) ? { totalDistanceM: adj.distanceM, segments: mockSegments(adj.distanceM, s.readings) } : {}),
      decision: { type: 'ADJUST_CONTINUE', by: actor.name, at: DEMO_NOW.time, note: adj.note.trim(), adjustment: applied }, ...decisionPatch(s, 'ADJUST_CONTINUE', adj.distanceM),
    });
    await addAudit(actor, { action: 'ADJUST_AND_CONTINUE', label: 'Điều chỉnh & tiếp tục phiên', object: `${s.id} · ${s.horseName}`, area: 'train', from: 'PAUSED_PENDING_TRAINER', to: ['RESUMED', adjustmentText(applied)].filter(Boolean).join(' · '), reason: adj.note.trim() });
    return data;
  },

};
