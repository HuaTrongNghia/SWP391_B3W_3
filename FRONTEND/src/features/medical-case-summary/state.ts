import type { Tone } from '../../components/ui/Ht';

export type ClearanceStatus =
  | 'CLEARED'
  | 'AWAITING_RECOVERY'
  | 'WAITING_PAYMENT'
  | 'MEDICAL_FREEZE'
  | 'WAITING_MEDICAL_CLEARANCE';

export interface SummaryMedicine {
  itemCode?: string | null;
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice?: number | null;
}

export interface SummaryPhase {
  phaseNo: number;
  phaseName: string;
  startDate: string;
  durationDays: number;
  status?: string | null;
  invoiceStatus?: string | null;
  items: SummaryMedicine[];
}

export interface SummaryStockLine {
  itemName: string;
  unit: string;
  qtyNeeded: number;
  qtyHeld: number;
  qtyShort: number;
  status?: string | null;
  eta?: string | null;
}

export interface SummaryProtocol {
  protocolCode: string;
  versionNo: number;
  diagnosis: string;
  state: string;
  emergency: boolean;
  totalCost: number;
  outcome?: string | null;
  phases: SummaryPhase[];
  stockLines: SummaryStockLine[];
  clinicalNotes: { at: string; by: string; content: string }[];
}

export interface SummaryInvoice {
  invoiceId?: string | number | null;
  invoiceCode: string;
  status: string;
  amount: number;
  dueDate?: string | null;
  service?: string | null;
}

export interface MedicalCaseSummary {
  horseId: string;
  horseName?: string | null;
  caseId: string;
  caseCode: string;
  clinicallyRecoveredAt: string | null;
  trainingLocked: boolean;
  clearanceStatus: ClearanceStatus;
  outcome: string | null;
  totalBilled: number;
  totalPaid: number;
  totalOutstanding: number;
  protocols: SummaryProtocol[];
  invoices: SummaryInvoice[];
}

export const CLEARANCE_LABEL: Record<ClearanceStatus, [string, Tone]> = {
  CLEARED: ['Đã mở khóa huấn luyện', 'success'],
  AWAITING_RECOVERY: ['Chờ bác sĩ xác nhận hồi phục', 'info'],
  WAITING_PAYMENT: ['Đã hồi phục · chờ tất toán chi phí ca', 'warning'],
  MEDICAL_FREEZE: ['Đóng băng y tế (quá hạn thanh toán)', 'danger'],
  WAITING_MEDICAL_CLEARANCE: ['Chờ đóng các ca y tế khác của ngựa', 'warning'],
};

export const SUMMARY_INVOICE_LABEL: Record<string, [string, Tone]> = {
  PAID: ['Đã thanh toán', 'success'],
  ACTIVE: ['Đã thanh toán', 'success'],
  UNPAID: ['Chờ thanh toán', 'warning'],
  OVERDUE: ['Quá hạn', 'danger'],
  SUSPENDED: ['Đình chỉ', 'danger'],
  REFUND_PENDING: ['Đang xử lý hoàn tiền', 'info'],
  REFUNDED: ['Đã hoàn tiền', 'neutral'],
  CANCELLED: ['Đã hủy', 'neutral'],
};
