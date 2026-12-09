import type { Protocol } from '../../api/vetApi/types';
import type { Tone } from '../../components/ui/Ht';

export type PhaseProgressStatus = 'PENDING' | 'WAITING_PAYMENT' | 'WAITING_DISPENSING' | 'READY_TO_START' | 'IN_PROGRESS' | 'COMPLETED' | 'STOPPED';
export type PhasePaymentStatus = 'UNPAID' | 'PAID';
export interface PhaseProgress { phaseNo: number; status: PhaseProgressStatus; reason?: string; canStart?: boolean; canFinish?: boolean; finishBlockedReason?: string | null }
export interface PhaseBilling { phaseNo: number; invoiceId: string | null; amount: number; status: PhasePaymentStatus; notice?: string; dueDate?: string }

export const PHASE_STATUS_LABEL: Record<PhaseProgressStatus, [string, Tone]> = {
  PENDING: ['Chưa đến lượt', 'neutral'],
  WAITING_PAYMENT: ['Chờ thanh toán', 'warning'],
  WAITING_DISPENSING: ['Đã thanh toán · chờ cấp thuốc', 'info'],
  READY_TO_START: ['Sẵn sàng bắt đầu', 'success'],
  IN_PROGRESS: ['Đang điều trị', 'brand'],
  COMPLETED: ['Đã hoàn thành', 'success'],
  STOPPED: ['Đã ngưng', 'danger'],
};

const completedFromProgress = (p: Protocol) => new Set(p.progress.flatMap((entry) => {
  const match = entry.text.match(/(?:Hoàn thành giai đoạn|Hoàn tất GĐ)\s*(\d+)/i);
  return match ? [Number(match[1])] : [];
}));

export const phaseProgressOf = (p: Protocol): PhaseProgress[] => {
  if (p.phaseProgress?.length) return p.phaseProgress;
  const completed = completedFromProgress(p);
  return p.phases.map((phase, index) => ({
    phaseNo: phase.no,
    status: completed.has(phase.no)
      ? 'COMPLETED'
      : p.state === 'IN_TREATMENT' && index === 0
        ? 'IN_PROGRESS'
        : index === 0
          ? 'WAITING_PAYMENT'
          : 'PENDING',
  }));
};

const invoicePaid = (status?: string | null) => {
  const s = (status ?? '').toUpperCase();
  return s === 'PAID' || s === 'SETTLED' || s === 'ACTIVE';
};

export const phaseBillingOf = (p: Protocol): PhaseBilling[] => {
  if (p.phaseBilling?.length) {
    return p.phaseBilling.map((b) => {
      const phase = p.phases.find((ph) => ph.no === b.phaseNo);
      if (b.status === 'PAID' || !phase) return b;
      return invoicePaid(phase.invoiceStatus) ? { ...b, status: 'PAID' as const } : b;
    });
  }
  return p.phases.map((phase) => ({
    phaseNo: phase.no,
    invoiceId: null,
    amount: phase.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0),
    status: invoicePaid(phase.invoiceStatus) ? 'PAID' : 'UNPAID',
    dueDate: phase.startDate,
  }));
};

export const currentPhaseOf = (p: Protocol) => {
  const list = phaseProgressOf(p);
  return list.find((phase) => phase.status === 'IN_PROGRESS')
    ?? list.find((phase) => !['COMPLETED', 'STOPPED', 'PENDING'].includes(phase.status))
    ?? list.find((phase) => !['COMPLETED', 'STOPPED'].includes(phase.status));
};

export const phaseIsPaid = (p: Protocol, phaseNo: number) => {
  const progress = phaseProgressOf(p).find((item) => item.phaseNo === phaseNo);
  if (progress && ['WAITING_DISPENSING', 'READY_TO_START', 'IN_PROGRESS', 'COMPLETED'].includes(progress.status) && !p.emergency) return true;
  if (phaseBillingOf(p).find((phase) => phase.phaseNo === phaseNo)?.status === 'PAID') return true;
  return invoicePaid(p.phases.find((ph) => ph.no === phaseNo)?.invoiceStatus);
};
export const phaseIsDispensed = (p: Protocol, phaseNo: number) => {
  const progress = phaseProgressOf(p).find((item) => item.phaseNo === phaseNo);
  if (progress && ['READY_TO_START', 'IN_PROGRESS', 'COMPLETED'].includes(progress.status)) return true;
  const phase = p.phases.find((item) => item.no === phaseNo);
  return !!phase && (phase.items.length === 0 || (p.dispensedPhases ?? []).includes(phaseNo));
};
export const phaseReadyToStart = (p: Protocol, phaseNo: number) => {
  const progress = phaseProgressOf(p).find((item) => item.phaseNo === phaseNo);
  if (progress?.canStart !== undefined) return progress.canStart;
  return (p.emergency || phaseIsPaid(p, phaseNo)) && phaseIsDispensed(p, phaseNo);
};
