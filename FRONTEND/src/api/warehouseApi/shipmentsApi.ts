import { DEMO_NOW, http } from '../http';
import { addAudit, type Actor } from '../managerApi';
import { addDays, dateKey, isDate, type Protocol, type StockLine } from '../vetApi';
import { goTo, saveProtocol } from '../vetApi/shared';
import { available, OPEN_SHIPMENT, tracksLots } from './labels';
import { get, min, moveStock, nextId, now, posInt } from './shared';
import type { HistoryLine, Requisition, ShipmentOrder, StockItem } from './types';

const summary = (lines: ShipmentOrder['lines']) => lines.map((l) => `${l.name} · ${l.qty} ${l.unit}`).join(', ');
const push = (s: ShipmentOrder, line: HistoryLine) => [line, ...s.history];
const late = (eta: string, requiredBy?: string) => !!requiredBy && dateKey(eta) > dateKey(requiredBy);

const linkedProtocols = async (s: ShipmentOrder) => {
  const ps = await get<Protocol[]>('/protocols');
  const ids = new Set(s.lines.map((l) => l.itemId));
  return ps.filter((p) => ['STOCK_SHORTAGE', 'WAITING_RESTOCK', 'REQUIRES_VET_REVIEW'].includes(p.state) &&
    (p.id === s.forRef || (p.stock?.lines ?? []).some((l) => l.short > 0 && (l.shipment === s.id || (!l.shipment && ids.has(l.itemId))))));
};

export const shipmentsApi = {
  async getShipments() {
    const [shipments, items, protocols, requisitions] = await Promise.all([
      get<ShipmentOrder[]>('/shipments'), get<StockItem[]>('/inventory'), get<Protocol[]>('/protocols'), get<Requisition[]>('/requisitions'),
    ]);
    const free = new Map(items.map((i) => [i.id, available(i)]));
    const missingOf = (r: Requisition) => {
      const left = free.get(r.itemId) ?? 0;
      free.set(r.itemId, Math.max(0, left - r.qty));
      return Math.max(0, r.qty - left);
    };
    const needs = [
      ...protocols.filter((p) => ['STOCK_SHORTAGE', 'WAITING_RESTOCK', 'REQUIRES_VET_REVIEW'].includes(p.state))
        .flatMap((p) => (p.stock?.lines ?? []).filter((l) => l.short > 0 && !l.shipment).map((l) => ({ ref: p.id, label: `${p.id} · ${p.horse} · ${l.name} thiếu ${l.short} ${l.unit}`, itemId: l.itemId, qty: l.short, requiredBy: p.requiredBy, isShort: true }))),
      ...requisitions.filter((r) => (r.status === 'CHECKING_STOCK' || r.status === 'SUBMITTED') && !r.shipmentId)
        .map((r) => ({ r, missing: missingOf(r) }))
        .map(({ r, missing }) => ({ ref: r.id, label: `${r.id} · ${r.by} · ${r.item} ${missing ? `thiếu ${missing}` : r.qty} ${r.unit}`, itemId: r.itemId, qty: missing || r.qty, requiredBy: r.neededBy, isShort: missing > 0 })),
    ];
    return { shipments: [...shipments].sort((a, b) => b.id.localeCompare(a.id)), items, needs };
  },

  async createShipment(input: { supplier: string; eta?: string; lines: { itemId: string; qty: number }[]; forRef: string; requiredBy?: string }, actor: Actor) {
    const supplier = min(input.supplier, 3, 'Nhà cung cấp');
    const eta = input.eta && isDate(input.eta) ? input.eta : addDays(DEMO_NOW.date, 3);
    if (!input.lines.length) throw new Error('Thêm ít nhất 1 mặt hàng.');
    const [all, items] = await Promise.all([get<ShipmentOrder[]>('/shipments'), get<StockItem[]>('/inventory')]);
    const lines = input.lines.map((l) => {
      const it = items.find((i) => i.id === l.itemId);
      if (!it) throw new Error('Mặt hàng không có trong danh mục.');
      return { itemId: it.id, name: it.name, unit: it.unit, qty: posInt(l.qty, `Số lượng ${it.name}`), received: null, lot: null, expiry: null };
    });
    const forRef = input.forRef || 'bổ sung tồn';
    const s: ShipmentOrder = {
      id: nextId(all.map((x) => x.id), 'SHIP-'), supplier, orderedAt: DEMO_NOW.date, status: 'ORDERED', eta, forRef,
      requiredBy: input.requiredBy || undefined, item: summary(lines), lines,
      history: [{ at: now(), who: actor.name, text: `tạo đơn nhập${forRef !== 'bổ sung tồn' ? ` · liên kết ${forRef}` : ''}` }],
    };
    const { data } = await http.post<ShipmentOrder>('/shipments', s);

    if (forRef.startsWith('RQ-')) {
      const r = await get<Requisition>(`/requisitions/${forRef}`);
      await http.patch(`/requisitions/${r.id}`, { status: 'WAITING_RESTOCK', shipmentId: data.id, history: [{ at: now(), who: actor.name, text: `chờ đơn nhập ${data.id} (ngày về ${data.eta.slice(0, 5)})`, tone: 'warning' }, ...r.history] });
    }
    if (forRef.startsWith('PD-')) {
      const p = await get<Protocol>(`/protocols/${forRef}`);
      if (p.stock) {
        const ids = new Set(lines.map((l) => l.itemId));
        const stockLines = p.stock.lines.map((l) => (l.short > 0 && ids.has(l.itemId) ? { ...l, eta: data.eta, shipment: data.id } : l));
        await saveProtocol(p, { stock: { ...p.stock, lines: stockLines } }, { who: actor.name, text: `đặt hàng ${data.id} · ngày về ${data.eta.slice(0, 5)}`, at: now() });
      }
    }
    await addAudit(actor, { action: 'CREATE_SHIPMENT', label: 'Tạo đơn nhập hàng', object: `${data.id} · ${supplier}`, area: 'med', to: `ORDERED · ngày về ${data.eta}`, reason: data.item });
    return data;
  },

  async markInTransit(s: ShipmentOrder, actor: Actor) {
    if (s.status !== 'ORDERED') throw new Error('Chỉ đơn “Đã đặt” mới chuyển sang “Đang giao”.');
    const { data } = await http.patch<ShipmentOrder>(`/shipments/${s.id}`, { status: 'IN_TRANSIT', history: push(s, { at: now(), who: actor.name, text: 'nhà cung cấp đã xuất hàng · đang giao', tone: 'info' }) });
    await addAudit(actor, { action: 'SHIPMENT_IN_TRANSIT', label: 'Cập nhật lô hàng', object: s.id, area: 'med', from: s.status, to: 'IN_TRANSIT' });
    return data;
  },

  async updateEta(s: ShipmentOrder, eta: string, reason: string, actor: Actor) {
    if (!OPEN_SHIPMENT.includes(s.status)) throw new Error('Lô hàng đã đóng.');
    if (!isDate(eta)) throw new Error('Ngày về mới theo dạng dd/mm/yyyy.');
    const why = reason.trim();
    const delayed = dateKey(eta) > dateKey(s.eta);
    const history = push(s, { at: now(), who: actor.name, text: `cập nhật ngày về ${s.eta.slice(0, 5)} → ${eta.slice(0, 5)}: ${why}`, tone: delayed ? 'warning' : 'info' });
    const { data } = await http.patch<ShipmentOrder>(`/shipments/${s.id}`, { eta, etaOld: s.eta, status: delayed ? 'DELAYED' : s.status, history });

    const warned: string[] = [];
    for (const p of await linkedProtocols(s)) {
      if (!p.stock) continue;
      const ids = new Set(s.lines.map((l) => l.itemId));
      const lines = p.stock.lines.map((l) => (l.short > 0 && ids.has(l.itemId) ? { ...l, eta, shipment: s.id } : l));
      const isLate = late(eta, p.requiredBy);
      const toReview = isLate && p.state !== 'REQUIRES_VET_REVIEW';
      await saveProtocol(p, { stock: { ...p.stock, lines }, ...(toReview ? goTo(p, 'REQUIRES_VET_REVIEW') : {}), delayed: isLate || p.delayed, wait: p.wait ? { ...p.wait, eta } : p.wait },
        { tone: isLate ? 'danger' : 'warning', who: isLate ? 'Hệ thống' : actor.name, text: isLate ? `báo thuốc về trễ · ngày về ${eta.slice(0, 5)} sau mốc cần thuốc ${p.requiredBy.slice(0, 5)} · báo BS ${p.vet}` : `Ngày về mới ${eta.slice(0, 5)}`, at: now() });
      if (isLate) warned.push(p.id);
    }
    if (warned.length) await http.patch(`/shipments/${s.id}`, { history: [{ at: now(), who: 'Hệ thống', text: `báo thuốc về trễ · báo bác sĩ (${warned.join(', ')})`, tone: 'danger' }, ...data.history] });
    await addAudit(actor, { action: 'UPDATE_SHIPMENT_ETA', label: 'Cập nhật ngày về lô hàng', object: s.id, area: 'med', from: s.eta, to: eta, reason: why });
    return { shipment: data, warned };
  },

  async cancelShipment(s: ShipmentOrder, reason: string, actor: Actor) {
    if (!OPEN_SHIPMENT.includes(s.status)) throw new Error('Lô hàng đã đóng.');
    const why = reason.trim();
    const { data } = await http.patch<ShipmentOrder>(`/shipments/${s.id}`, { status: 'CANCELLED', cancelReason: why, history: push(s, { at: now(), who: actor.name, text: `hủy đơn: ${why}`, tone: 'danger' }) });
    await addAudit(actor, { action: 'CANCEL_SHIPMENT', label: 'Hủy đơn nhập', object: s.id, area: 'med', from: s.status, to: 'CANCELLED', reason: why });
    return data;
  },

  async receive(s: ShipmentOrder, input: { itemId: string; received: number }[], actor: Actor) {
    if (!OPEN_SHIPMENT.includes(s.status)) throw new Error('Lô hàng đã đóng.');
    let items = await get<StockItem[]>('/inventory');
    const lines = s.lines.map((l) => {
      const r = input.find((x) => x.itemId === l.itemId);
      const qty = r?.received ?? 0;
      if (!Number.isInteger(qty) || qty < 0) throw new Error(`${l.name}: số lượng nhận phải là số nguyên ≥ 0.`);
      return { ...l, received: qty, lot: null, expiry: null };
    });
    if (lines.every((l) => !l.received)) throw new Error('Chưa nhập số lượng thực nhận.');
    for (const l of lines.filter((x) => x.received)) {
      const it = items.find((i) => i.id === l.itemId) as StockItem;
      await moveStock(it, 'RECEIVE', l.received as number, { ref: s.id, note: `Nhận từ ${s.supplier}${l.received !== l.qty ? ` (đặt ${l.qty}, nhận ${l.received})` : ''}` }, actor);
    }
    const partial = lines.some((l) => (l.received ?? 0) < l.qty);
    const actualDate = DEMO_NOW.date;
    const isLate = late(actualDate, s.requiredBy);
    const history = push(s, { at: now(), who: actor.name, text: `nhận hàng: ${lines.map((l) => `${l.name} ${l.received}/${l.qty}`).join(', ')}${partial ? ' · thiếu so với đơn' : ''}`, tone: partial ? 'warning' : 'success' });
    const { data } = await http.patch<ShipmentOrder>(`/shipments/${s.id}`, { status: 'RECEIVED', receivedAt: now(), eta: actualDate, ...(s.eta !== actualDate ? { etaOld: s.eta } : {}), lines, history });

    const notified: string[] = [];
    items = await get<StockItem[]>('/inventory');
    for (const p of await linkedProtocols(s)) {
      if (!p.stock) continue;
      const stockLines: StockLine[] = [];
      for (const l of p.stock.lines) {
        const it = items.find((i) => i.id === l.itemId);
        if (l.short > 0 && it && lines.some((x) => x.itemId === l.itemId)) {
          const add = Math.min(l.short, available(it));
          if (add > 0) {
            const upd = await moveStock(it, 'HOLD', add, { ref: p.id, note: `Giữ hàng mới về (${s.id}) cho phác đồ ${p.id}` }, actor);
            items = items.map((i) => (i.id === upd.id ? upd : i));
          }
          stockLines.push({ ...l, held: l.held + add, available: l.available + add, short: l.short - add, eta: l.short - add > 0 ? l.eta : null });
        } else stockLines.push(l);
      }
      const done = stockLines.every((l) => l.short === 0);
      const approvedPhases = [...new Set([...(p.approvedPhases ?? []), ...p.phases.filter((ph) => {
        const phaseLines = stockLines.filter((l) => l.phaseNo === ph.no);
        return phaseLines.length > 0 && phaseLines.every((l) => l.short === 0);
      }).map((ph) => ph.no)])];
      await saveProtocol(p, { stock: { ...p.stock, lines: stockLines }, ...(done ? goTo(p, 'STOCK_AVAILABLE') : {}), approvedPhases,
        note: done ? `Hàng đã về (${s.id}) — kho đủ hàng, chờ bác sĩ xác nhận để cấp phát.` : p.note },
      { who: actor.name, text: `hàng về ${s.id}${isLate ? ' (trễ so với mốc cần thuốc)' : ''} · ${done ? 'đủ hàng, báo BS xác nhận' : `còn thiếu ${stockLines.filter((l) => l.short > 0).length} mặt hàng`}`, at: now() });
      notified.push(p.id);
    }
    const reqs = (await get<Requisition[]>('/requisitions')).filter((r) => r.status === 'WAITING_RESTOCK' && (r.shipmentId === s.id || r.id === s.forRef));
    for (const r of reqs) {
      await http.patch(`/requisitions/${r.id}`, { status: 'APPROVED_FOR_ISSUE', history: [{ at: now(), who: actor.name, text: `hàng về (${s.id}) · báo ${r.by} đến nhận`, tone: 'success' }, ...r.history] });
      notified.push(r.id);
    }
    await addAudit(actor, { action: 'RECEIVE_SHIPMENT', label: 'Nhận hàng nhập kho', object: `${s.id} · ${s.supplier}`, area: 'med', from: s.status, to: 'RECEIVED', reason: lines.map((l) => `${l.name} ${l.received}`).join(', ') });
    return { shipment: data, notified };
  },
};
