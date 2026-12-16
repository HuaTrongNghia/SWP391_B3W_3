import { DEMO_NOW, http } from '../http';
import { USE_BACKEND, be, beData } from '../beClient';
import { invalidate } from '../hybridAdapter';
import { addAudit, type Actor } from '../managerApi';
import type { Horse, TrainingSession } from '../trainerApi';
import { isIncident, minHrOf } from '../trainerApi/labels';
import { isTrainerOverdue } from '../../features/heart-rate-simulation/engine';
import type { Severity, VetCase } from '../vetApi';
import type { Requisition, StockItem } from '../warehouseApi';
import { get, me, min, nextId, now } from './shared';

const PRESCRIPTION_ONLY = ['Thuốc', 'Vaccine'];
export const CANCELLABLE: Requisition['status'][] = ['SUBMITTED', 'CHECKING_STOCK', 'WAITING_RESTOCK'];

export interface IncidentRouting { recipientRole: 'Trainer' | 'Veterinarian'; trainingSessionId: number | string | null; submitLabel: string }
export interface IncidentResult { recipientRole: IncidentRouting['recipientRole']; trainingSessionId: number | string | null; vetCase?: { id: string } }

const todaySession = async (horseId: string) => (await get<TrainingSession[]>('/trainingSessions', { horseId }))
  .find((s) => s.date === DEMO_NOW.date && ['IN_PROGRESS', 'RESUMED', 'PAUSED_PENDING_TRAINER'].includes(s.status));
const runningSession = async (horseId: string) => {
  const s = await todaySession(horseId);
  return s && !isTrainerOverdue(s) ? s : undefined;
};
const overdueNote = (s: TrainingSession) => {
  const peak = [...s.readings].reverse().find((r) => r.exceeded && !r.recovery) ?? s.readings[s.readings.length - 1];
  return ` HLV chưa phản hồi phiên ${s.id}. Lúc vượt ngưỡng: ${peak?.hr ?? '—'} bpm, ${peak?.speed ?? '—'} km/h (ngưỡng ${minHrOf(s.thresholds)}–${s.thresholds.hr} bpm).`;
};

export const reportsApi = {
  async getReports(actor: Actor) {
    const g = await me(actor);
    const [cases, sessions, horses, stalls] = await Promise.all([get<VetCase[]>('/vetCases'), get<TrainingSession[]>('/trainingSessions'), get<Horse[]>('/horses'), get<{ id: string; zone: string; horseId: string | null }[]>('/stalls')]);
    const mineHorses = horses.filter((h) => stalls.some((s) => s.horseId === h.id && g.zones.includes(s.zone)));
    const waiting = sessions.filter((s) => s.status === 'PAUSED_PENDING_TRAINER' && isIncident(s.pausedReason) && mineHorses.some((h) => h.id === s.horseId));
    return { groom: g, waiting, cases: cases.filter((c) => c.sender === g.name).sort((a, b) => b.id.localeCompare(a.id)), horses: mineHorses };
  },

  async getIncidentRouting(horseId: string): Promise<IncidentRouting> {
    if (USE_BACKEND) return beData<IncidentRouting>(be.get(`/medical/incident-routing/${horseId}`));
    const today = await todaySession(horseId);
    if (today && isTrainerOverdue(today)) return { recipientRole: 'Veterinarian', trainingSessionId: today.id, submitLabel: 'HLV chưa phản hồi, gửi cho bác sĩ thú y' };
    return today
      ? { recipientRole: 'Trainer', trainingSessionId: today.id, submitLabel: 'Gửi cho HLV trưởng' }
      : { recipientRole: 'Veterinarian', trainingSessionId: null, submitLabel: 'Gửi cho bác sĩ thú y' };
  },

  async reportIncident(input: { horseId: string; type: string; severity: Severity; note: string }, actor: Actor): Promise<IncidentResult> {
    const type = min(input.type, 3, 'Loại sự cố');
    const note = input.note.trim();
    if (USE_BACKEND) {
      const res = await beData<{ id?: number | null; caseId?: string | null; recipientRole: IncidentRouting['recipientRole']; trainingSessionId?: number | null }>(
        be.post('/medical/cases', { horseId: Number(input.horseId), caseType: type, severity: input.severity, description: note }),
      );
      invalidate('vetCases', 'trainingSessions', 'trainingPlans', 'horses');
      return {
        recipientRole: res.recipientRole, trainingSessionId: res.trainingSessionId ?? null,
        ...(res.recipientRole === 'Veterinarian' && res.caseId ? { vetCase: { id: res.caseId } } : {}),
      };
    }
    const horse = await get<Horse>(`/horses/${input.horseId}`);
    const running = await runningSession(horse.id);
    if (running) {
      await http.patch(`/trainingSessions/${running.id}`, {
        status: 'PAUSED_PENDING_TRAINER', pausedAt: DEMO_NOW.time, pausedReason: `Mã phu báo sự cố: ${type} — ${note}.`, recovery: running.recovery ?? [],
        alerts: [{ to: 'HLV trưởng', role: 'HLV trưởng', channel: 'cảnh báo trên màn hình', at: DEMO_NOW.time, seen: false }],
      });
      await addAudit(actor, { action: 'GROOM_INCIDENT_REPORT', label: 'Báo sự cố trong phiên', object: `${running.id} · ${horse.name}`, area: 'train', to: 'PAUSED_PENDING_TRAINER', reason: `${type}: ${note}` });
      return { recipientRole: 'Trainer', trainingSessionId: running.id };
    }
    const overdue = await todaySession(horse.id);
    const cases = await get<VetCase[]>('/vetCases');
    const { data } = await http.post<VetCase>('/vetCases', {
      id: nextId(cases.map((x) => x.id), 'C-'), horseId: horse.id, horse: horse.name, source: overdue ? 'TRAINER_OVERDUE' : 'GROOM_REPORT', type, severity: input.severity, status: 'NEW',
      sender: actor.name, at: now(), note: overdue ? `${note}${overdueNote(overdue)}` : note, photo: null, exam: null, protocolId: null,
      ...(overdue ? { sessionId: overdue.id } : {}),
    });
    await http.patch(`/horses/${horse.id}`, { pendingCase: data.id });
    await addAudit(actor, { action: 'GROOM_INCIDENT_REPORT', label: 'Báo cáo sự cố', object: `${data.id} · ${horse.name}`, area: 'med', to: 'NEW', reason: `${type}: ${note}` });
    return { recipientRole: 'Veterinarian', trainingSessionId: null, vetCase: { id: data.id } };
  },

  async getRequisitions(actor: Actor) {
    const g = await me(actor);
    const [reqs, items] = await Promise.all([get<Requisition[]>('/requisitions'), get<StockItem[]>('/inventory')]);
    return { groom: g, requisitions: reqs.filter((r) => r.by === g.name).sort((a, b) => b.id.localeCompare(a.id)), items: items.filter((i) => !PRESCRIPTION_ONLY.includes(i.category)) };
  },

  async createRequisition(input: { itemId: string; qty: number; reason: string; neededBy: string }, actor: Actor) {
    const g = await me(actor);
    const item = await get<StockItem>(`/inventory/${input.itemId}`).catch(() => { throw new Error('Chọn vật tư.'); });
    if (!Number.isInteger(input.qty) || input.qty < 1) throw new Error('Số lượng phải là số nguyên ≥ 1.');
    const reason = input.reason.trim();
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(input.neededBy)) throw new Error('Ngày cần theo dạng dd/mm/yyyy.');
    const all = await get<Requisition[]>('/requisitions');
    const r: Requisition = {
      id: nextId(all.map((x) => x.id), 'RQ-'), by: g.name, zone: g.zones.join(', '), itemId: item.id, item: item.name, unit: item.unit, qty: input.qty, reason,
      at: now(), neededBy: input.neededBy, status: 'SUBMITTED', history: [{ at: now(), who: g.name, text: 'gửi yêu cầu' }],
    };
    const { data } = await http.post<Requisition>('/requisitions', r);
    await addAudit(actor, { action: 'CREATE_REQUISITION', label: 'Yêu cầu vật tư', object: `${data.id} · ${item.name}`, area: 'med', to: 'SUBMITTED', reason: `${input.qty} ${item.unit} — ${reason}` });
    return data;
  },

  async cancelRequisition(r: Requisition, actor: Actor) {
    if (!CANCELLABLE.includes(r.status)) throw new Error('Chỉ hủy được yêu cầu kho chưa xử lý xong.');
    const { data } = await http.patch<Requisition>(`/requisitions/${r.id}`, { status: 'CLOSED', history: [{ at: now(), who: actor.name, text: 'hủy yêu cầu' }, ...r.history] });
    await addAudit(actor, { action: 'CANCEL_REQUISITION', label: 'Hủy yêu cầu vật tư', object: `${r.id} · ${r.item}`, area: 'med', from: r.status, to: 'CLOSED' });
    return data;
  },

  async confirmReceived(r: Requisition, actor: Actor) {
    if (r.status !== 'ISSUED') throw new Error('Chỉ xác nhận khi kho đã cấp phát.');
    const { data } = await http.patch<Requisition>(`/requisitions/${r.id}`, { status: 'CLOSED', history: [{ at: now(), who: actor.name, text: 'xác nhận đã nhận vật tư', tone: 'success' }, ...r.history] });
    await addAudit(actor, { action: 'CLOSE_REQUISITION', label: 'Xác nhận nhận vật tư', object: `${r.id} · ${r.item}`, area: 'med', from: 'ISSUED', to: 'CLOSED' });
    return data;
  },
};
