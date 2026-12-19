import { DEMO_NOW, http } from '../../api/http';
import { addAudit, type Actor } from '../../api/managerApi';
import type { Horse } from '../../api/trainerApi';
import { withAddedItems, type ItemAddition } from '../../api/vetApi/labels';
import { get, min, nextId, now, saveProtocol } from '../../api/vetApi/shared';
import type { Protocol, Supplement } from '../../api/vetApi/types';
import { available } from '../../api/warehouseApi/labels';
import { moveStock } from '../../api/warehouseApi/shared';
import type { StockItem } from '../../api/warehouseApi/types';
import { isReviewable, supplementsOf } from './supplementState';

const treating = (p: Protocol) => { if (p.state !== 'IN_TREATMENT') throw new Error('Phác đồ không còn đang điều trị.'); };
const stockItem = (id: string) => get<StockItem>(`/inventory/${id}`);
const nextHoldId = (rows: Supplement[]) => rows.reduce((max, s) => Math.max(max, s.holdId), 0) + 1;
const toSupplement = (a: ItemAddition, holdId: number, reason: string): Supplement => ({
  holdId, itemId: a.itemId, name: a.name, unit: a.unit, need: a.qty, held: 0, status: 'PENDING_REVIEW', phaseNo: a.phaseNo,
  canRevise: true, reason, dosage: a.dosage, unitPrice: a.unitPrice,
});

export const vetSupplementMock = {
  async addItemsDuringTreatment(p: Protocol, adds: ItemAddition[], reason: string, actor: Actor, _onSent?: (sent: ItemAddition) => void) {
    treating(p);
    const why = min(reason, 5, 'Lý do bổ sung thuốc');
    const rows = supplementsOf(p);
    const first = nextHoldId(rows);
    const data = await saveProtocol(p, {
      phases: withAddedItems(p.phases, adds), supplements: [...rows, ...adds.map((a, i) => toSupplement(a, first + i, why))],
    }, { who: `BS ${actor.name}`, text: `bổ sung ${adds.length} thuốc: ${why}`, at: now() });
    await addAudit(actor, { action: 'ADD_PROTOCOL_ITEMS', label: 'Bổ sung thuốc khi điều trị', object: `${p.id} · ${p.horse}`, area: 'med', to: `${adds.length} dòng`, reason: why });
    return data;
  },

  async reviseSupplement(p: Protocol, old: Supplement, change: ItemAddition, reason: string, actor: Actor) {
    treating(p);
    if (!isReviewable(old)) throw new Error('Chỉ sửa được yêu cầu bổ sung chưa duyệt.');
    const why = min(reason, 5, 'Lý do');
    const rows = supplementsOf(p);
    const phases = p.phases.map((ph) => (ph.no !== old.phaseNo ? ph : {
      ...ph, items: ph.items.map((it) => (it.itemId === old.itemId ? { ...it, qty: it.qty - old.need } : it)).filter((it) => it.qty > 0),
    }));
    return saveProtocol(p, {
      phases: withAddedItems(phases, [change]),
      supplements: [...rows.map((s) => (s.holdId === old.holdId ? { ...s, status: 'RELEASED', canRevise: false } : s)), toSupplement(change, nextHoldId(rows), why)],
    }, { who: `BS ${actor.name}`, text: `điều chỉnh thuốc bổ sung: ${why}`, at: now() });
  },
};

export const warehouseSupplementMock = {
  async reviewSupplements(p: Protocol, actor: Actor) {
    treating(p);
    const rows = supplementsOf(p);
    const pending = rows.filter(isReviewable);
    if (!pending.length) throw new Error('Không có thuốc bổ sung đang chờ kho duyệt.');
    const need = new Map<string, number>();
    pending.forEach((s) => need.set(s.itemId, (need.get(s.itemId) ?? 0) + s.need));
    const stock = await Promise.all([...need].map(async ([id, qty]) => ({ item: await stockItem(id), qty })));
    const short = stock.find(({ item, qty }) => available(item) < qty);
    if (short) throw new Error(`Kho không đủ ${short.item.name}: cần giữ thêm ${short.qty}, khả dụng ${available(short.item)}. Chưa duyệt và chưa lập hóa đơn. Hãy báo thiếu cho bác sĩ hoặc nhập đủ thuốc.`);
    for (const { item, qty } of stock) await moveStock(item, 'HOLD', qty, { ref: p.id, note: `Giữ thuốc bổ sung ${p.id}` }, actor);

    const lines = pending.filter((s) => (s.unitPrice ?? 0) > 0).map((s) => ({
      label: `Thuốc bổ sung ${p.id} · ${s.name} × ${s.need} ${s.unit}`, kind: 'MED', period: DEMO_NOW.date.slice(3), amount: s.need * (s.unitPrice ?? 0), protocolId: p.id, phaseNo: s.phaseNo,
    }));
    let invoiceId: string | undefined;
    if (lines.length) {
      const horse = await get<Horse>(`/horses/${p.horseId}`);
      invoiceId = nextId((await get<{ id: string }[]>('/invoices')).map((i) => i.id), 'INV-', 4);
      await http.post('/invoices', {
        id: invoiceId, horse: horse.name, owner: horse.owner, horseId: horse.id, period: DEMO_NOW.date.slice(3), dueDate: DEMO_NOW.date, issuedAt: DEMO_NOW.date,
        amount: lines.reduce((sum, l) => sum + l.amount, 0), overdueDays: 0, status: 'UNPAID', service: `Thuốc bổ sung phác đồ ${p.id}`, lines,
      });
    }
    return saveProtocol(p, {
      supplements: rows.map((s) => (isReviewable(s) ? { ...s, status: 'HELD', held: s.need, canRevise: false, invoiceId } : s)),
    }, { tone: 'success', who: actor.name, text: 'duyệt và giữ đủ thuốc bổ sung', at: now() });
  },

  async reportSupplementShortage(p: Protocol, target: Supplement, note: string, actor: Actor) {
    treating(p);
    const why = min(note, 5, 'Nội dung báo thiếu');
    const rows = supplementsOf(p);
    const need = rows.filter((s) => isReviewable(s) && s.itemId === target.itemId).reduce((sum, s) => sum + s.need, 0);
    if (available(await stockItem(target.itemId)) >= need) throw new Error('Kho hiện đã đủ thuốc cho các yêu cầu bổ sung này; vui lòng kiểm tra và duyệt lại.');
    return saveProtocol(p, {
      supplements: rows.map((s) => (s.holdId === target.holdId ? { ...s, status: 'SHORT', reviewNote: why } : s)),
    }, { tone: 'danger', who: actor.name, text: `báo thiếu ${target.name}: ${why}`, at: now() });
  },

  async dispenseSupplement(p: Protocol, actor: Actor) {
    treating(p);
    const rows = supplementsOf(p);
    const held = rows.filter((s) => s.status === 'HELD');
    if (!held.length) throw new Error('Không có thuốc bổ sung chờ cấp.');
    if (!p.emergency) {
      const invoices = await get<{ id: string; status: string }[]>('/invoices');
      const unpaid = invoices.find((i) => held.some((s) => s.invoiceId === i.id) && i.status !== 'PAID');
      if (unpaid) throw new Error(`Chủ ngựa chưa thanh toán hóa đơn thuốc bổ sung ${unpaid.id}, chưa thể cấp thuốc bổ sung.`);
    }
    for (const s of held) await moveStock(await stockItem(s.itemId), 'ISSUE', s.need, { ref: p.id, fromHeld: s.need, note: `Cấp thuốc bổ sung ${p.id}` }, actor);
    return saveProtocol(p, {
      supplements: rows.map((s) => (s.status === 'HELD' ? { ...s, status: 'ISSUED', held: 0 } : s)),
    }, { tone: 'success', who: actor.name, text: 'cấp thuốc bổ sung', at: now() });
  },
};
