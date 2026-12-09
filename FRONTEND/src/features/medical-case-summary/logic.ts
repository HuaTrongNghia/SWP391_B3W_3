import { USE_BACKEND, be, beData } from '../../api/beClient';
import { dmy, dmyhm } from '../../api/beDomain';
import { DEMO_NOW, http } from '../../api/http';
import type { Horse } from '../../api/trainerApi';
import { dateKey, isOpenProtocol, PROTOCOL_LABEL, type Protocol, type VetCase } from '../../api/vetApi';
import type { ClearanceStatus, MedicalCaseSummary, SummaryInvoice, SummaryProtocol } from './state';

interface RawBeSummary {
  horseId: number | string;
  horseName?: string | null;
  caseId?: number | string | null;
  caseCode?: string | null;
  clinicallyRecoveredAt?: string | null;
  trainingLocked?: boolean | null;
  clearanceStatus?: string | null;
  outcome?: string | null;
  totalBilled?: number | string | null;
  totalPaid?: number | string | null;
  totalOutstanding?: number | string | null;
  protocols?: Record<string, unknown>[] | null;
  invoices?: Record<string, unknown>[] | null;
}

interface MockInvoice {
  id: string;
  horseId?: string | null;
  status: string;
  amount: number;
  dueDate?: string;
  service?: string;
  lines?: { label: string; amount: number; protocolId?: string; phaseNo?: number }[];
}

const num = (v: unknown) => Number(v ?? 0) || 0;
const excludedFromNet = (status: string) => ['REFUNDED', 'REFUND_PENDING', 'CANCELLED'].includes(status.toUpperCase());
const paidStatus = (status: string) => ['PAID', 'ACTIVE', 'SETTLED'].includes(status.toUpperCase());

const mapBeSummary = (raw: RawBeSummary, fallbackRef: string): MedicalCaseSummary => {
  const protocols: SummaryProtocol[] = (raw.protocols ?? []).map((p) => {
    const phases = ((p.phases as Record<string, unknown>[] | null) ?? []).map((ph) => ({
      phaseNo: num(ph.phaseNo ?? ph.no),
      phaseName: String(ph.phaseName ?? ph.name ?? `Giai đoạn ${num(ph.phaseNo ?? ph.no)}`),
      startDate: dmy(String(ph.startDate ?? '')),
      durationDays: num(ph.durationDays ?? ph.days),
      status: (ph.status as string | null) ?? null,
      invoiceStatus: (ph.invoiceStatus as string | null) ?? null,
      items: ((ph.items as Record<string, unknown>[] | null) ?? []).map((it) => ({
        itemCode: (it.itemCode as string | null) ?? (it.itemId as string | null) ?? null,
        itemName: String(it.itemName ?? it.name ?? '—'),
        unit: String(it.unit ?? ''),
        quantity: num(it.quantity ?? it.qty),
        unitPrice: it.unitPrice != null ? num(it.unitPrice) : null,
      })),
    }));
    const stockSource = ((p.stockAnswer ?? p.stockLines ?? (p.stock as { lines?: unknown[] } | null)?.lines) as Record<string, unknown>[] | null) ?? [];
    const notesSource = ((p.progressNotes ?? p.clinicalNotes ?? p.progress) as Record<string, unknown>[] | null) ?? [];
    const stateKey = String(p.state ?? '');
    return {
      protocolCode: String(p.protocolCode ?? p.id ?? '—'),
      versionNo: num(p.versionNo ?? p.version) || 1,
      diagnosis: String(p.diagnosis ?? '—'),
      state: PROTOCOL_LABEL[stateKey as Protocol['state']]?.[0] ?? stateKey,
      emergency: !!(p.emergency ?? p.isEmergency),
      totalCost: num(p.totalCost ?? p.cost),
      outcome: (p.outcome as string | null) ?? null,
      phases,
      stockLines: stockSource.map((s) => ({
        itemName: String(s.itemName ?? s.name ?? '—'),
        unit: String(s.unit ?? ''),
        qtyNeeded: num(s.qtyNeeded ?? s.need),
        qtyHeld: num(s.qtyHeld ?? s.held),
        qtyShort: num(s.qtyShort ?? s.short),
        status: (s.status as string | null) ?? null,
        eta: s.eta ? dmy(String(s.eta)) : null,
      })),
      clinicalNotes: notesSource.map((n) => ({
        at: n.writtenAt ? dmyhm(String(n.writtenAt)) : String(n.at ?? '—'),
        by: String(n.writtenByName ?? n.by ?? 'Bác sĩ'),
        content: String(n.content ?? n.text ?? ''),
      })),
    };
  });

  const invoices: SummaryInvoice[] = (raw.invoices ?? []).map((inv) => ({
    invoiceId: (inv.invoiceId as number | string | null) ?? (inv.invoiceCode as string | null) ?? null,
    invoiceCode: String(inv.invoiceCode ?? inv.id ?? '—'),
    status: String(inv.status ?? 'UNPAID').toUpperCase(),
    amount: num(inv.amount ?? inv.principal ?? inv.subtotal ?? inv.amountDue),
    dueDate: inv.dueDate ? dmy(String(inv.dueDate)) : null,
    service: (inv.service as string | null) ?? (inv.description as string | null) ?? null,
  }));

  const status = String(raw.clearanceStatus ?? 'AWAITING_RECOVERY').toUpperCase() as ClearanceStatus;
  return {
    horseId: String(raw.horseId ?? ''),
    horseName: raw.horseName ?? null,
    caseId: String(raw.caseId ?? fallbackRef),
    caseCode: String(raw.caseCode ?? fallbackRef),
    clinicallyRecoveredAt: raw.clinicallyRecoveredAt ? dmyhm(raw.clinicallyRecoveredAt) : null,
    trainingLocked: !!raw.trainingLocked,
    clearanceStatus: status,
    outcome: raw.outcome ?? null,
    totalBilled: num(raw.totalBilled),
    totalPaid: num(raw.totalPaid),
    totalOutstanding: num(raw.totalOutstanding),
    protocols,
    invoices,
  };
};

export const fetchMedicalCaseSummary = async (caseRef: string): Promise<MedicalCaseSummary> => {
  if (USE_BACKEND) {
    const raw = await beData<RawBeSummary>(be.get(`/medical/cases/${encodeURIComponent(caseRef)}/summary`));
    return mapBeSummary(raw, caseRef);
  }

  const [cases, protocols, invoices] = await Promise.all([
    http.get<VetCase[]>('/vetCases').then((r) => r.data),
    http.get<Protocol[]>('/protocols').then((r) => r.data),
    http.get<MockInvoice[]>('/invoices').then((r) => r.data),
  ]);
  const vetCase = cases.find((c) => c.id === caseRef || String(c.beId ?? '') === caseRef);
  if (!vetCase) throw new Error(`Không tìm thấy ca y tế ${caseRef}.`);
  const horse = (await http.get<Horse & { clinicallyRecoveredAt?: string | null; recoveryCaseId?: string | null }>(`/horses/${vetCase.horseId}`)).data;

  const caseProtocols = protocols
    .filter((p) => p.caseId === vetCase.id || (!!vetCase.beId && p.caseId === String(vetCase.beId)))
    .sort((a, b) => b.version - a.version);
  const protoIds = new Set(caseProtocols.map((p) => p.id));

  const caseInvoices = invoices.filter((inv) =>
    (inv.lines ?? []).some((line) => (line.protocolId && protoIds.has(line.protocolId)) || [...protoIds].some((pid) => line.label.includes(pid)))
    || [...protoIds].some((pid) => (inv.service ?? '').includes(pid)),
  );

  const netInvoices = caseInvoices.filter((inv) => !excludedFromNet(inv.status));
  const totalBilled = netInvoices.reduce((s, inv) => s + inv.amount, 0);
  const totalPaid = netInvoices.filter((inv) => paidStatus(inv.status)).reduce((s, inv) => s + inv.amount, 0);
  const totalOutstanding = Math.max(0, totalBilled - totalPaid);

  const recoveredAt = vetCase.clinicallyRecoveredAt ?? (horse.recoveryCaseId === vetCase.id ? horse.clinicallyRecoveredAt ?? null : null) ?? (vetCase.status === 'CLOSED' && vetCase.outcome ? vetCase.at : null);
  const overdueFreeze = netInvoices.some((inv) => !paidStatus(inv.status) && inv.dueDate && dateKey(DEMO_NOW.date) > dateKey(inv.dueDate));
  const otherOpen = cases.some((c) => c.horseId === horse.id && c.id !== vetCase.id && c.status !== 'CLOSED')
    || protocols.some((p) => p.horseId === horse.id && !protoIds.has(p.id) && isOpenProtocol(p));

  const clearanceStatus: ClearanceStatus = !horse.trainingLocked && recoveredAt
    ? 'CLEARED'
    : overdueFreeze
      ? 'MEDICAL_FREEZE'
      : !recoveredAt || caseProtocols.some(isOpenProtocol)
        ? 'AWAITING_RECOVERY'
        : totalOutstanding > 0
          ? 'WAITING_PAYMENT'
          : otherOpen
            ? 'WAITING_MEDICAL_CLEARANCE'
            : horse.trainingLocked
              ? 'AWAITING_RECOVERY'
              : 'CLEARED';

  return {
    horseId: horse.id,
    horseName: horse.name,
    caseId: vetCase.id,
    caseCode: vetCase.id,
    clinicallyRecoveredAt: recoveredAt,
    trainingLocked: !!horse.trainingLocked,
    clearanceStatus,
    outcome: vetCase.outcome ?? null,
    totalBilled,
    totalPaid,
    totalOutstanding,
    protocols: caseProtocols.map((p) => ({
      protocolCode: p.id,
      versionNo: p.version,
      diagnosis: p.diagnosis,
      state: PROTOCOL_LABEL[p.state]?.[0] ?? p.state,
      emergency: !!p.emergency,
      totalCost: p.cost,
      outcome: p.outcome,
      phases: p.phases.map((ph) => ({
        phaseNo: ph.no,
        phaseName: ph.name,
        startDate: ph.startDate,
        durationDays: ph.days,
        status: p.phaseProgress?.find((x) => x.phaseNo === ph.no)?.status ?? null,
        invoiceStatus: p.phaseBilling?.find((x) => x.phaseNo === ph.no)?.status ?? ph.invoiceStatus ?? null,
        items: ph.items.map((it) => ({
          itemCode: it.itemId,
          itemName: it.name,
          unit: it.unit,
          quantity: it.qty,
          unitPrice: it.unitPrice,
        })),
      })),
      stockLines: (p.stock?.lines ?? []).map((l) => ({
        itemName: l.name,
        unit: l.unit,
        qtyNeeded: l.need,
        qtyHeld: l.held,
        qtyShort: l.short,
        status: l.status ?? (l.issued ? 'ISSUED' : l.short > 0 ? 'SHORT' : 'HELD'),
        eta: l.eta,
      })),
      clinicalNotes: p.progress.map((n) => ({ at: n.at, by: n.by, content: n.text })),
    })),
    invoices: caseInvoices.map((inv) => ({
      invoiceId: inv.id,
      invoiceCode: inv.id,
      status: inv.status.toUpperCase(),
      amount: inv.amount,
      dueDate: inv.dueDate ?? null,
      service: inv.service ?? null,
    })),
  };
};
