import { DEMO_NOW, http } from '../http';
import { addAudit, type Actor } from '../managerApi';
import type { Horse } from '../trainerApi';
import { dateKey, isOpenProtocol, type Protocol, type StockLine } from '../vetApi';
import { goTo, nextId, saveProtocol } from '../vetApi/shared';
import { phaseIsPaid, phaseProgressOf, type PhaseProgress } from '../../features/protocol-phases/phaseState';
import { available, nearestLot, OPEN_SHIPMENT } from './labels';
import { get, moveStock, now, posInt } from './shared';
import type { ShipmentOrder, StockItem } from './types';

const CHANGED_STATES: Protocol['state'][] = ['SUPERSEDED', 'CANCELLED'];
const sentToWarehouse = (p: Protocol) => p.path.length <= 1 || p.path.includes('WAITING_STOCK_CHECK');
export const WAREHOUSE_STATES: Protocol['state'][] = ['WAITING_STOCK_CHECK', 'STOCK_SHORTAGE', 'STOCK_AVAILABLE', 'WAITING_RESTOCK', 'REQUIRES_VET_REVIEW', 'READY_FOR_DISPENSING', 'IN_TREATMENT', 'ON_HOLD_PAYMENT', 'COMPLETED'];

export const needs = (p: Protocol, phaseNos?: number[]) => {
  const selected = phaseNos ? new Set(phaseNos) : null;
  const m = new Map<string, { itemId: string; phaseNo: number; name: string; unit: string; need: number }>();
  p.phases.filter((ph) => !selected || selected.has(ph.no)).forEach((ph) => ph.items.forEach((it) => {
    const key = `${ph.no}:${it.itemId}`;
    const cur = m.get(key) ?? { itemId: it.itemId, phaseNo: ph.no, name: it.name, unit: it.unit, need: 0 };
    cur.need += it.qty;
    m.set(key, cur);
  }));
  return [...m.values()];
};

export const previewStock = (p: Protocol, items: StockItem[], phaseNos?: number[]) => needs(p, phaseNos).map((n) => {
  const it = items.find((i) => i.id === n.itemId);
  const avail = it ? available(it) : 0;
  const held = Math.min(n.need, avail);
  const lot = it ? nearestLot(it) : undefined;
  return { ...n, available: avail, held, short: n.need - held, lot: lot?.lot ?? null, expiry: lot?.expiry ?? null };
});

export const aggregateStockPreview = (p: Protocol, items: StockItem[]) => {
  const m = new Map<string, { itemId: string; name: string; unit: string; need: number; phasesUsed: number[]; earliestStartDate: string }>();
  p.phases.forEach((ph) => ph.items.forEach((it) => {
    const cur = m.get(it.itemId);
    if (!cur) {
      m.set(it.itemId, { itemId: it.itemId, name: it.name, unit: it.unit, need: it.qty, phasesUsed: [ph.no], earliestStartDate: ph.startDate });
    } else {
      cur.need += it.qty;
      if (!cur.phasesUsed.includes(ph.no)) cur.phasesUsed.push(ph.no);
      if (dateKey(ph.startDate) < dateKey(cur.earliestStartDate)) cur.earliestStartDate = ph.startDate;
    }
  }));
  return [...m.values()].map((n) => {
    const it = items.find((i) => i.id === n.itemId);
    const avail = it ? available(it) : 0;
    const held = Math.min(n.need, avail);
    const lot = it ? nearestLot(it) : undefined;
    return { ...n, available: avail, held, short: n.need - held, lot: lot?.lot ?? null, expiry: lot?.expiry ?? null };
  });
};

export const poUnreceivedFor = (ship: ShipmentOrder, itemId: string) =>
  ship.lines.filter((l) => l.itemId === itemId).reduce((s, l) => s + Math.max(0, l.qty - (l.received ?? 0)), 0);

export const medicalApi = {
  async getRequests() {
    const [protocols, items, shipments] = await Promise.all([get<Protocol[]>('/protocols'), get<StockItem[]>('/inventory'), get<ShipmentOrder[]>('/shipments')]);
    return { protocols: protocols.filter((p) => WAREHOUSE_STATES.includes(p.state) || (CHANGED_STATES.includes(p.state) && sentToWarehouse(p))), items, shipments };
  },

  async getRequest(id: string) {
    const p = await get<Protocol>(`/protocols/${id}`);
    const [horse, items, shipments, previous] = await Promise.all([
      get<Horse>(`/horses/${p.horseId}`), get<StockItem[]>('/inventory'), get<ShipmentOrder[]>('/shipments'),
      p.replaces ? get<Protocol>(`/protocols/${p.replaces}`).catch(() => null) : Promise.resolve(null),
    ]);
    return { protocol: p, horse, items, shipments, previous, openShipments: shipments.filter((s) => OPEN_SHIPMENT.includes(s.status)) };
  },

  async respondStock(p: Protocol, etaFor: Record<string, string | null>, actor: Actor) {
    if (p.state !== 'WAITING_STOCK_CHECK') throw new Error('Phác đồ này không còn chờ kho kiểm tồn.');
    const [items, shipments, horse] = await Promise.all([get<StockItem[]>('/inventory'), get<ShipmentOrder[]>('/shipments'), get<Horse>(`/horses/${p.horseId}`)]);
    const preview = aggregateStockPreview(p, items);
    const lines: StockLine[] = preview.map((l) => {
      const etaId = etaFor[l.itemId] ?? Object.entries(etaFor).find(([key]) => key.endsWith(`:${l.itemId}`))?.[1] ?? null;
      const ship = l.short > 0 && etaId ? shipments.find((s) => s.id === etaId) : undefined;
      return {
        itemId: l.itemId, phasesUsed: l.phasesUsed, earliestStartDate: l.earliestStartDate, name: l.name, unit: l.unit,
        need: l.need, available: l.available, held: l.held, short: l.short,
        status: l.short > 0 ? 'SHORT' : 'HELD',
        eta: ship?.eta ?? null, lot: l.held > 0 ? l.lot : null, expiry: l.held > 0 ? l.expiry : null, ...(ship ? { shipment: ship.id } : {}),
      };
    });

    const uncovered = lines.filter((l) => {
      if (l.short <= 0) return false;
      if (!l.shipment || !l.eta) return true;
      const ship = shipments.find((s) => s.id === l.shipment);
      if (!ship || !OPEN_SHIPMENT.includes(ship.status)) return true;
      const remaining = poUnreceivedFor(ship, l.itemId);
      const due = l.earliestStartDate || p.requiredBy;
      return remaining < l.short || dateKey(ship.eta) > dateKey(due);
    });

    for (const l of lines.filter((x) => x.held > 0)) {
      const it = items.find((i) => i.id === l.itemId) as StockItem;
      await moveStock(it, 'HOLD', l.held, { ref: p.id, note: l.short ? `Giữ thực tế ${l.held}/${l.need}, chờ nhập ${l.short} ${l.unit}` : `Giữ cho phác đồ ${p.id}` }, actor);
    }

    const planApproved = uncovered.length === 0;
    const state = planApproved ? 'STOCK_AVAILABLE' : 'REQUIRES_VET_REVIEW';
    const short = lines.filter((l) => l.short > 0);

    let phaseBilling = p.phaseBilling ?? [];
    let paymentGate = p.paymentGate ?? (p.emergency ? 'EMERGENCY' : 'CLEAR');
    let medicalFrozen = false;
    let awaitingPaymentPhaseNo = p.awaitingPaymentPhaseNo ?? null;
    let awaitingPaymentPhaseName = p.awaitingPaymentPhaseName ?? null;
    let awaitingPaymentInvoiceCode = p.awaitingPaymentInvoiceCode ?? null;

    if (planApproved && p.phases.length > 0) {
      const phase1 = p.phases[0];
      const existing1 = phaseBilling.find((b) => b.phaseNo === phase1.no);
      const amount1 = existing1?.amount ?? phase1.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
      let invoiceId = existing1?.invoiceId ?? null;
      const paid1 = existing1?.status === 'PAID' || amount1 === 0;
      if (!invoiceId && amount1 > 0) {
        const allInvoices = await get<{ id: string }[]>('/invoices');
        invoiceId = nextId(allInvoices.map((inv) => inv.id), 'INV-', 4);
        await http.post('/invoices', {
          id: invoiceId,
          horse: horse.name,
          owner: horse.owner,
          horseId: horse.id,
          period: phase1.startDate.slice(3),
          dueDate: phase1.startDate,
          amount: amount1,
          overdueDays: 0,
          status: 'UNPAID',
          issuedAt: DEMO_NOW.date,
          service: `Phác đồ ${p.id} · giai đoạn ${phase1.no}`,
          lines: [{ label: `Phác đồ ${p.id} · ${phase1.name} · GĐ${phase1.no}`, kind: 'MED', period: phase1.startDate.slice(3), amount: amount1, protocolId: p.id, phaseNo: phase1.no }],
        });
      }
      phaseBilling = phaseBilling.some((b) => b.phaseNo === phase1.no)
        ? phaseBilling.map((b) => (b.phaseNo === phase1.no ? { ...b, invoiceId, status: paid1 ? 'PAID' as const : 'UNPAID' as const, dueDate: phase1.startDate } : b))
        : [{ phaseNo: phase1.no, invoiceId, amount: amount1, status: paid1 ? 'PAID' as const : 'UNPAID' as const, dueDate: phase1.startDate }, ...phaseBilling];
      if (!p.emergency && !paid1) {
        medicalFrozen = dateKey(DEMO_NOW.date) > dateKey(phase1.startDate);
        paymentGate = medicalFrozen ? 'MEDICAL_FREEZE' : 'WAITING_PAYMENT';
        awaitingPaymentPhaseNo = phase1.no;
        awaitingPaymentPhaseName = phase1.name;
        awaitingPaymentInvoiceCode = invoiceId;
      } else if (p.emergency) {
        paymentGate = 'EMERGENCY';
      }
    }

    const text = !planApproved
      ? `trả lại bác sĩ — thiếu hoặc đơn nhập về trễ: ${uncovered.map((l) => `${l.name} thiếu ${l.short} ${l.unit}${l.eta ? ` (ngày về ${l.eta.slice(0, 5)})` : ' (chưa có đơn nhập)'}`).join('; ')}`
      : short.length
        ? `duyệt kế hoạch toàn phác đồ (giữ thực tế phần sẵn có, liên kết PO bù thiếu đúng hạn)`
        : 'duyệt kế hoạch toàn phác đồ, đã giữ đủ thuốc thực tế';

    const approvedPhases = planApproved ? p.phases.map((ph) => ph.no) : [];
    const data = await saveProtocol(p, {
      ...goTo(p, state),
      stock: { at: now(), by: actor.name, lines },
      approvedPhases,
      phaseBilling,
      paymentGate,
      medicalFrozen,
      awaitingPaymentPhaseNo,
      awaitingPaymentPhaseName,
      awaitingPaymentInvoiceCode,
      note: planApproved
        ? (p.emergency ? 'Kho đã duyệt kế hoạch — ca cấp cứu được cấp thuốc ngay không chờ thanh toán.' : `Kho đã duyệt kế hoạch toàn phác đồ${awaitingPaymentInvoiceCode ? ` · đã phát hành hóa đơn ${awaitingPaymentInvoiceCode} cho GĐ 1` : ''}.`)
        : 'Kho báo thiếu hoặc đơn nhập về sau ngày bắt đầu giai đoạn — chờ Bác sĩ điều chỉnh đơn.',
    }, { tone: planApproved ? 'success' : 'danger', who: actor.name, text, at: now() });
    await addAudit(actor, { action: 'STOCK_CHECK_RESPONSE', label: 'Thẩm định thuốc toàn phác đồ', object: `${p.id} · ${p.horse}`, area: 'med', from: 'WAITING_STOCK_CHECK', to: state, reason: text });
    return data;
  },

  async reviewSupplements(p: Protocol, _actor: Actor) {
    if (p.state !== 'IN_TREATMENT') throw new Error('Chỉ duyệt thuốc bổ sung khi phác đồ đang điều trị.');
    return p;
  },

  async dispenseSupplement(p: Protocol, _actor: Actor) {
    if (p.state !== 'IN_TREATMENT') throw new Error('Chỉ cấp thuốc bổ sung khi phác đồ đang điều trị.');
    return p;
  },

  async dispense(p: Protocol, input: { phaseNos?: number[]; lines: { itemId: string; phaseNo?: number; qty: number; lot: string }[] }, actor: Actor) {
    const allowedStates: Protocol['state'][] = ['STOCK_AVAILABLE', 'VET_CONFIRMED', 'READY_FOR_DISPENSING', 'ON_HOLD_PAYMENT', 'IN_TREATMENT'];
    if (!allowedStates.includes(p.state)) throw new Error('Phác đồ chưa ở bước được phép cấp thuốc.');
    if (!isOpenProtocol(p)) throw new Error('Phác đồ đã đóng hoặc bị thay thế — không cấp phát.');
    if (p.medicalFrozen && !p.emergency) throw new Error('Phác đồ đang bị tạm ngưng do quá hạn thanh toán.');

    const phaseNos = (input.phaseNos ?? []).slice().sort((a, b) => a - b);
    if (!phaseNos.length) throw new Error('Chọn giai đoạn cần cấp thuốc.');

    const alreadyDispensed = new Set(p.dispensedPhases ?? []);
    const progress = phaseProgressOf(p);
    for (const no of phaseNos) {
      const prev = p.phases.filter((ph) => ph.no < no);
      const outOfOrder = prev.some((ph) => !alreadyDispensed.has(ph.no) && !phaseNos.includes(ph.no));
      if (outOfOrder) throw new Error(`Phải cấp thuốc theo đúng thứ tự giai đoạn — giai đoạn trước GĐ ${no} chưa được cấp.`);
      const pState = progress.find((x) => x.phaseNo === no);
      if (pState?.status === 'PENDING' && !prev.every((ph) => p.progress.some((g) => g.text.includes(`giai đoạn ${ph.no}`)) || progress.find((x) => x.phaseNo === ph.no)?.status === 'COMPLETED')) {
        throw new Error(`Giai đoạn ${no} chưa đến lượt điều trị.`);
      }
      if (!p.emergency && !phaseIsPaid(p, no)) {
        throw new Error(`Giai đoạn ${no} chưa được chủ ngựa thanh toán — chưa thể cấp thuốc thực tế.`);
      }
    }

    const items = await get<StockItem[]>('/inventory');
    const out: string[] = [];
    for (const l of input.lines) {
      const it = items.find((i) => i.id === l.itemId);
      if (!it) continue;
      const qty = posInt(l.qty, `Số lượng ${it.name}`);
      const stockLine = p.stock?.lines.find((s) => s.itemId === l.itemId && (s.phaseNo == null || s.phaseNo === l.phaseNo));
      const heldAvail = stockLine?.held ?? 0;
      if (qty > heldAvail + available(it)) {
        throw new Error(`${it.name}: chưa đủ hàng thực tế trong kho để cấp (${heldAvail + available(it)}/${qty} ${it.unit}).`);
      }
      await moveStock(it, 'ISSUE', qty, { ref: p.id, lot: l.lot || undefined, fromHeld: Math.min(heldAvail, qty), note: `Cấp giai đoạn ${l.phaseNo ?? phaseNos.join(',')} cho ${p.horse}` }, actor);
      out.push(`${it.name} ${qty} ${it.unit}`);
    }

    const dispensedPhases = [...new Set([...(p.dispensedPhases ?? []), ...phaseNos])];
    const nextProgress: PhaseProgress[] = progress.map((item) => {
      if (!phaseNos.includes(item.phaseNo)) return item;
      if (item.status === 'IN_PROGRESS' || item.status === 'COMPLETED') return item;
      return { ...item, status: item.phaseNo === 1 && p.state !== 'IN_TREATMENT' ? 'IN_PROGRESS' : 'READY_TO_START' };
    });
    const updatedStockLines = (p.stock?.lines ?? []).map((s) => {
      const issuedQty = input.lines.filter((l) => l.itemId === s.itemId).reduce((sum, l) => sum + l.qty, 0);
      if (!issuedQty) return s;
      const allPhasesDone = p.phases.every((ph) => dispensedPhases.includes(ph.no) || !ph.items.some((it) => it.itemId === s.itemId));
      return { ...s, held: Math.max(0, s.held - issuedQty), issued: allPhasesDone, status: allPhasesDone ? 'ISSUED' : s.status };
    });

    const data = await saveProtocol(p, {
      ...goTo(p, 'IN_TREATMENT'),
      dispensedPhases,
      phaseProgress: nextProgress,
      ...(p.stock ? { stock: { ...p.stock, lines: updatedStockLines } } : {}),
      note: `Đã cấp thuốc GĐ ${phaseNos.join(', ')} — sẵn sàng/đang điều trị.`,
    }, { tone: 'success', who: actor.name, text: `cấp thuốc GĐ ${phaseNos.join(', ')}: ${out.join(', ')}`, at: now() });
    await addAudit(actor, { action: 'DISPENSE_PROTOCOL', label: 'Cấp thuốc theo giai đoạn phác đồ', object: `${p.id} · ${p.horse}`, area: 'med', from: p.state, to: 'IN_TREATMENT', reason: `GĐ ${phaseNos.join(', ')} · ${out.join(', ')}` });
    return data;
  },
};
