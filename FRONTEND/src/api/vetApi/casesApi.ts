import { DEMO_NOW, http } from '../http';
import { USE_BACKEND, be, beData } from '../beClient';
import { invalidate, loadCaseSession } from '../hybridAdapter';
import { type Actor, addAudit } from '../managerApi';
import type { HealthStatus, Horse, TrainingPlan, TrainingSession } from '../trainerApi';
import type { Severity, CaseExam, VetCase, Protocol, VetHorse } from './types';
import { PROTOCOL_LABEL, isOpenProtocol } from './labels';
import { get, now, min, addHistory } from './shared';

interface CaseInvoiceRow {
  id: string;
  status: string;
  service?: string;
  lines?: { label: string; protocolId?: string }[];
}

const isNetInvoice = (status: string) => !['REFUNDED', 'REFUND_PENDING', 'CANCELLED'].includes(status.toUpperCase());
const isPaidInvoice = (status: string) => ['PAID', 'ACTIVE', 'SETTLED'].includes(status.toUpperCase());

export const casesApi = {
  async getCases() {
    const [cases, horses, protocols] = await Promise.all([
      get<VetCase[]>('/vetCases'), get<VetHorse[]>('/horses'), get<Protocol[]>('/protocols'),
    ]);
    return { cases, horses, protocols };
  },

  async getCaseSession(c: VetCase): Promise<TrainingSession | null> {
    if (!c.sessionId) return null;
    if (USE_BACKEND) return loadCaseSession(c);
    return (await get<TrainingSession[]>('/trainingSessions')).find((s) => s.id === c.sessionId) ?? null;
  },

  async examineCase(c: VetCase, input: { symptoms: string; diagnosis: string; severity: Severity; plan: string; health: HealthStatus; requiresTreatment?: boolean; review?: string }, actor: Actor) {
    if (c.status === 'CLOSED') throw new Error('Ca đã đóng.');
    const requiresTreatment = input.requiresTreatment ?? true;
    const exam: CaseExam = {
      symptoms: input.symptoms.trim(), diagnosis: min(input.diagnosis, 5, 'Chẩn đoán'), plan: input.plan.trim() || (requiresTreatment ? 'Lập phác đồ điều trị theo giai đoạn' : 'Tiếp tục theo dõi, không cần điều trị'),
      severity: input.severity, health: input.health, by: actor.name, at: now(),
    };
    if (!requiresTreatment) {
      const outcome = exam.plan || exam.diagnosis;
      const { data } = await http.patch<VetCase>(`/vetCases/${c.id}`, { exam, severity: input.severity, status: 'CLOSED', outcome, requiresTreatment: false });
      if (!USE_BACKEND) {
        const horse = await get<Horse>(`/horses/${c.horseId}`);
        await http.patch(`/horses/${horse.id}`, { health: input.health, pendingCase: horse.pendingCase === c.id ? null : horse.pendingCase });
        await addHistory(horse, `Kết luận theo dõi · #${c.id} — ${exam.diagnosis}`, 'success');
      }
      await addAudit(actor, { action: 'CONCLUDE_CASE_NO_TREATMENT', label: 'Kết luận tiếp tục theo dõi (đóng ca)', object: `${c.id} · ${c.horse}`, area: 'med', from: c.status, to: 'CLOSED', reason: outcome });
      return data;
    }

    const { data } = await http.patch<VetCase>(`/vetCases/${c.id}`, { exam, severity: input.severity, status: 'MONITORING', requiresTreatment: true });
    if (!USE_BACKEND) {
      const horse = await get<Horse & { clinicallyRecoveredAt?: string | null; recoveryCaseId?: string | null }>(`/horses/${c.horseId}`);
      const plans = await get<TrainingPlan[]>('/trainingPlans', { horseId: horse.id, status: 'ACTIVE' });
      await Promise.all(plans.map((p) => http.patch(`/trainingPlans/${p.id}`, { status: 'PAUSED', pausedReason: `Tạm dừng do BS ${actor.name} khóa huấn luyện — ${exam.diagnosis}` })));
      await http.patch(`/horses/${horse.id}`, {
        health: input.health,
        trainingLocked: true,
        clinicallyRecoveredAt: null,
        recoveryCaseId: null,
        lock: horse.lock ?? { by: actor.name, at: DEMO_NOW.date, reason: exam.diagnosis, review: input.review?.trim() || 'Hoàn tất phác đồ điều trị và xác nhận hồi phục' },
        pendingCase: horse.pendingCase === c.id ? null : horse.pendingCase,
      });
      await addHistory(horse, `Khám & bật khóa huấn luyện · #${c.id} — ${exam.diagnosis}`, 'danger');
    }
    await addAudit(actor, { action: 'RECORD_EXAM_TREATMENT', label: 'Khám & chỉ định điều trị (khóa huấn luyện)', object: `${c.id} · ${c.horse}`, area: 'med', from: c.status, to: 'MONITORING', reason: exam.diagnosis });
    return data;
  },

  async recoverCase(c: VetCase, outcome: string, actor: Actor) {
    if (c.status === 'CLOSED') throw new Error('Ca đã đóng.');
    const trimmed = outcome.trim();
    if (trimmed.length < 5 || trimmed.length > 1000) throw new Error('Kết luận hồi phục cần từ 5 đến 1000 ký tự.');
    const allProtocols = await get<Protocol[]>('/protocols');
    const caseKey = String(c.beId ?? '');
    const caseProtocols = allProtocols.filter((p) => p.caseId === c.id || (!!caseKey && p.caseId === caseKey));
    const open = caseProtocols.find(isOpenProtocol);
    if (open) throw new Error(`Phác đồ ${open.id} còn đang mở (${PROTOCOL_LABEL[open.state][0]}) — hoàn tất hoặc hủy trước khi xác nhận hồi phục.`);

    if (USE_BACKEND) {
      const ref = c.id || caseKey;
      const res = await beData<{ trainingLocked?: boolean; clearanceStatus?: string }>(be.put(`/medical/cases/${encodeURIComponent(ref)}/recover`, { outcome: trimmed }));
      invalidate('vetCases', 'horses', 'protocols', 'invoices', 'trainingPlans', 'trainingSessions');
      await addAudit(actor, { action: 'RECOVER_CASE', label: 'Xác nhận hồi phục ca y tế', object: `${c.id} · ${c.horse}`, area: 'med', from: c.status, to: 'CLOSED', reason: trimmed });
      return { trainingLocked: !!res?.trainingLocked, clearanceStatus: res?.clearanceStatus ?? (res?.trainingLocked ? 'WAITING_PAYMENT' : 'CLEARED') };
    }

    const [allCases, invoices, horse] = await Promise.all([
      get<VetCase[]>('/vetCases'),
      get<CaseInvoiceRow[]>('/invoices'),
      get<Horse>(`/horses/${c.horseId}`),
    ]);
    const protoIds = new Set(caseProtocols.map((p) => p.id));
    const caseInvoices = invoices.filter((inv) =>
      isNetInvoice(inv.status) && (
        (inv.lines ?? []).some((line) => (line.protocolId && protoIds.has(line.protocolId)) || [...protoIds].some((pid) => line.label.includes(pid)))
        || [...protoIds].some((pid) => (inv.service ?? '').includes(pid))
      ),
    );
    const unpaid = caseInvoices.filter((inv) => !isPaidInvoice(inv.status));
    const otherOpen = allCases.some((other) => other.horseId === c.horseId && other.id !== c.id && other.status !== 'CLOSED')
      || allProtocols.some((p) => p.horseId === c.horseId && !protoIds.has(p.id) && isOpenProtocol(p));

    const recoveredAt = now();
    await http.patch<VetCase>(`/vetCases/${c.id}`, { status: 'CLOSED', outcome: trimmed, clinicallyRecoveredAt: recoveredAt });
    const canUnlock = unpaid.length === 0 && !otherOpen;
    if (canUnlock) {
      await http.patch(`/horses/${c.horseId}`, { trainingLocked: false, lock: null, clinicallyRecoveredAt: recoveredAt, recoveryCaseId: c.id });
      await addHistory(horse, `Xác nhận hồi phục ca #${c.id} & mở khóa huấn luyện`, 'success');
      await addAudit(actor, { action: 'RECOVER_CASE_UNLOCKED', label: 'Xác nhận hồi phục & mở khóa huấn luyện', object: `${c.id} · ${c.horse}`, area: 'med', from: c.status, to: 'CLOSED · UNLOCKED', reason: trimmed });
      return { trainingLocked: false, clearanceStatus: 'CLEARED' };
    }

    const clearanceStatus = unpaid.length > 0 ? 'WAITING_PAYMENT' : 'WAITING_MEDICAL_CLEARANCE';
    await http.patch(`/horses/${c.horseId}`, { clinicallyRecoveredAt: recoveredAt, recoveryCaseId: c.id });
    await addHistory(horse, `Xác nhận hồi phục ca #${c.id} — chờ tất toán / ca mở khác trước khi mở khóa`, 'warning');
    await addAudit(actor, { action: 'RECOVER_CASE_AWAITING_CLEARANCE', label: 'Xác nhận hồi phục (giữ khóa huấn luyện chờ đủ điều kiện)', object: `${c.id} · ${c.horse}`, area: 'med', from: c.status, to: `CLOSED · ${clearanceStatus}`, reason: trimmed });
    return { trainingLocked: true, clearanceStatus };
  },

  async closeCase(c: VetCase, outcome: string, actor: Actor) {
    const res = await casesApi.recoverCase(c, outcome, actor);
    return { ...c, status: 'CLOSED' as const, outcome: outcome.trim(), trainingLocked: res.trainingLocked };
  },
};
