import { DEMO_NOW, http } from '../http';
import { type Actor, addAudit, type ProtocolState } from '../managerApi';
import type { Horse } from '../trainerApi';
import type { VetCase, InventoryItem, ProtoPhase, Protocol, Shipment, VetHorse } from './types';
import { isOpenProtocol } from './labels';
import { dateKey, isDate } from './dates';
import { get, nextId, now, min, addHistory, lastEta, phaseRequiredBy, stockShort, watchFields, saveProtocol, goTo, releaseHeld } from './shared';
import { ITEM_ADDABLE, withAddedItems, type ItemAddition } from './labels';
import { phaseIsPaid, phaseProgressOf, phaseReadyToStart, type PhaseProgress } from '../../features/protocol-phases/phaseState';
import { MONITOR_ONLY_TEXT, isMonitorOnly } from '../../features/case-protocol-gate';

export const protocolsApi = {
  async getProtocols() {
    const [protocols, horses, shipments] = await Promise.all([get<Protocol[]>('/protocols'), get<VetHorse[]>('/horses'), get<Shipment[]>('/shipments')]);
    return { protocols, horses, shipments };
  },

  async getProtocol(id: string) {
    const p = await get<Protocol>(`/protocols/${id}`);
    const [horse, vetCase, versions, shipments] = await Promise.all([
      get<VetHorse>(`/horses/${p.horseId}`), get<VetCase>(`/vetCases/${p.caseId}`).catch(() => null),
      get<Protocol[]>('/protocols', { caseId: p.caseId }), get<Shipment[]>('/shipments'),
    ]);
    return { protocol: p, horse, vetCase, versions: versions.sort((a, b) => b.version - a.version), shipments: shipments.filter((s) => s.forRef === p.id) };
  },

  async getPrescribableItems() {
    return (await get<InventoryItem[]>('/inventory')).filter((i) => i.category !== 'Thức ăn');
  },

  async getProtocolForm(opts: { horseId?: string; caseId?: string; replaceId?: string }) {
    const [horses, cases, inventory] = await Promise.all([get<VetHorse[]>('/horses'), get<VetCase[]>('/vetCases'), get<InventoryItem[]>('/inventory')]);
    const replacing = opts.replaceId ? await get<Protocol>(`/protocols/${opts.replaceId}`) : null;
    const allProtocols = !replacing ? await get<Protocol[]>('/protocols') : [];
    const caseKey = opts.caseId ? String(opts.caseId) : '';
    const blockedBy = caseKey
      ? allProtocols.find((p) => isOpenProtocol(p) && (p.caseId === caseKey || p.caseId === opts.caseId)) ?? null
      : null;
    const replacingCase = replacing
      ? cases.find((c) => String(c.id) === String(replacing.caseId))
        ?? await get<VetCase>(`/vetCases/${replacing.caseId}`).catch(() => null)
      : null;
    const visibleCases = cases.filter((c) => c.status !== 'CLOSED' || (replacing && String(c.id) === String(replacing.caseId)));
    if (replacingCase && !visibleCases.some((c) => String(c.id) === String(replacingCase.id))) visibleCases.push(replacingCase);
    return { horses, cases: visibleCases, inventory: inventory.filter((i) => i.category !== 'Thức ăn'), replacing, blockedBy };
  },

  async createProtocol(input: { horseId: string; caseId: string; diagnosis: string; requiredBy: string; phases: ProtoPhase[]; emergency?: boolean; replaces?: string | null }, send: boolean, actor: Actor) {
    const horse = await get<Horse>(`/horses/${input.horseId}`);
    const vetCase = await get<VetCase>(`/vetCases/${input.caseId}`).catch(() => { throw new Error('Chọn ca khám cho phác đồ.'); });
    if (vetCase.horseId !== horse.id) throw new Error('Ca khám không thuộc ngựa này.');
    if (vetCase.status === 'CLOSED') throw new Error('Ca khám đã đóng.');
    if (!input.replaces && isMonitorOnly(vetCase, horse)) throw new Error(MONITOR_ONLY_TEXT);
    const diagnosis = min(input.diagnosis, 5, 'Chẩn đoán');
    if (!input.phases.length) throw new Error('Phác đồ cần ít nhất 1 giai đoạn.');
    input.phases.forEach((ph, i) => {
      if (!ph.name.trim()) throw new Error(`Giai đoạn ${i + 1}: nhập tên giai đoạn.`);
      if (!isDate(ph.startDate)) throw new Error(`Giai đoạn ${i + 1}: ngày bắt đầu theo dạng dd/mm/yyyy.`);
      if (!Number.isInteger(ph.days) || ph.days < 1) throw new Error(`Giai đoạn ${i + 1}: thời lượng ít nhất 1 ngày.`);
      if (ph.items.some((it) => !Number.isInteger(it.qty) || it.qty < 1)) throw new Error(`Giai đoạn ${i + 1}: số lượng thuốc/vật tư phải là số nguyên ≥ 1.`);
    });
    if (!input.phases.some((ph) => ph.items.length)) throw new Error('Thêm ít nhất 1 thuốc/vật tư để gửi kiểm tồn.');
    if (input.requiredBy && !isDate(input.requiredBy)) throw new Error('Ngày cần thuốc theo dạng dd/mm/yyyy.');

    const all = await get<Protocol[]>('/protocols');
    if (!input.replaces && all.some((p) => p.caseId === input.caseId && isOpenProtocol(p))) throw new Error('Ca khám này đã có phác đồ mở. Chỉ tạo lại sau khi hủy phác đồ của ca.');
    const replaced = input.replaces ? all.find((p) => p.id === input.replaces) : undefined;
    if (input.replaces && (!replaced || !isOpenProtocol(replaced))) throw new Error('Phác đồ cũ không còn hiệu lực để thay thế.');
    const id = nextId(all.map((p) => p.id), 'PD-');
    const states: ProtocolState[] = send ? ['DRAFT', 'WAITING_STOCK_CHECK'] : ['DRAFT'];
    if (!horse.trainingLocked) {
      await http.patch(`/horses/${horse.id}`, {
        trainingLocked: true,
        clinicallyRecoveredAt: null,
        recoveryCaseId: null,
        lock: { by: actor.name, at: DEMO_NOW.date, reason: diagnosis, review: 'Hoàn tất phác đồ điều trị và xác nhận hồi phục' },
      });
    } else {
      await http.patch(`/horses/${horse.id}`, { clinicallyRecoveredAt: null, recoveryCaseId: null });
    }
    const draft: Protocol = {
      id, version: replaced ? replaced.version + 1 : 1, replaces: replaced?.id ?? null, supersededBy: null,
      horseId: horse.id, horse: horse.name, caseId: vetCase.id, diagnosis, vet: actor.name, createdAt: DEMO_NOW.date,
      requiredBy: input.requiredBy || input.phases[0].startDate,
      phases: input.phases.map((ph, i) => ({ ...ph, no: i + 1, name: ph.name.trim(), goal: ph.goal.trim() })),
      state: states[states.length - 1], path: states, stock: null, wait: null, delayed: false, progress: [], outcome: null,
      label: '', tone: 'neutral', cost: 0, open: true, materials: [], note: send ? 'Đã gửi kho kiểm tra tồn toàn phác đồ, chờ phản hồi.' : 'Bản nháp chưa gửi kho.',
      phaseProgress: input.phases.map((ph, idx) => ({
        phaseNo: ph.no,
        status: idx === 0 ? (input.emergency ? 'WAITING_DISPENSING' as const : 'WAITING_PAYMENT' as const) : 'PENDING' as const,
      })),
      emergency: !!input.emergency,
      paymentGate: input.emergency ? 'EMERGENCY' : 'CLEAR',
      medicalFrozen: false,
      phaseBilling: input.phases.map((ph) => ({
        phaseNo: ph.no,
        invoiceId: null,
        amount: ph.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0),
        status: ph.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0) === 0 ? 'PAID' as const : 'UNPAID' as const,
        dueDate: ph.startDate,
      })),
      log: [{ who: `BS ${actor.name}`, text: send ? `gửi kiểm tồn${replaced ? ` · thay thế ${replaced.id}` : ''}` : 'lưu bản nháp', at: now() }],
    };
    const { data } = await http.post<Protocol>('/protocols', { ...draft, ...watchFields(draft, true) });
    await http.patch(`/vetCases/${vetCase.id}`, { protocolId: data.id });
    if (send && replaced) await protocolsApi.supersede(replaced, data.id, actor);
    await addAudit(actor, { action: send ? 'SEND_STOCK_CHECK' : 'CREATE_PROTOCOL_DRAFT', label: send ? 'Gửi kiểm tra tồn kho' : 'Lưu phác đồ nháp', object: `${data.id} · ${horse.name}`, area: 'med', to: data.state, reason: replaced ? `Phiên bản ${data.version}, thay ${replaced.id}` : diagnosis });
    return data;
  },

  async sendStockCheck(p: Protocol, actor: Actor) {
    if (p.state !== 'DRAFT') throw new Error('Chỉ gửi kiểm tồn cho bản nháp.');
    const data = await saveProtocol(p, { ...goTo(p, 'WAITING_STOCK_CHECK'), note: 'Đã gửi kho kiểm tra tồn, chờ phản hồi.' }, { who: `BS ${actor.name}`, text: 'gửi kiểm tồn', at: now() });
    if (p.replaces) {
      const old = await get<Protocol>(`/protocols/${p.replaces}`);
      if (isOpenProtocol(old)) await protocolsApi.supersede(old, p.id, actor);
    }
    await addAudit(actor, { action: 'SEND_STOCK_CHECK', label: 'Gửi kiểm tra tồn kho', object: `${p.id} · ${p.horse}`, area: 'med', from: 'DRAFT', to: 'WAITING_STOCK_CHECK' });
    return data;
  },

  async addItemsDuringTreatment(p: Protocol, adds: ItemAddition[], reason: string, actor: Actor) {
    if (p.state !== 'IN_TREATMENT') throw new Error('Chỉ bổ sung thuốc khi phác đồ đang điều trị.');
    const why = min(reason, 5, 'Lý do bổ sung thuốc');
    const horse = await get<Horse>(`/horses/${p.horseId}`);
    const extraAmount = adds.reduce((s, a) => s + a.qty * a.unitPrice, 0);
    if (extraAmount > 0) {
      const invoices = await get<{ id: string }[]>('/invoices');
      const invoiceId = nextId(invoices.map((inv) => inv.id), 'INV-', 4);
      await http.post('/invoices', {
        id: invoiceId,
        horse: horse.name,
        owner: horse.owner,
        horseId: horse.id,
        period: DEMO_NOW.date.slice(3),
        dueDate: DEMO_NOW.date,
        amount: extraAmount,
        overdueDays: 0,
        status: 'UNPAID',
        issuedAt: DEMO_NOW.date,
        service: `Thuốc bổ sung phác đồ ${p.id}`,
        lines: adds.map((a) => ({
          label: `Thuốc bổ sung ${p.id} · ${a.name} × ${a.qty} ${a.unit}`,
          kind: 'MED',
          period: DEMO_NOW.date.slice(3),
          amount: a.qty * a.unitPrice,
          protocolId: p.id,
          phaseNo: a.phaseNo,
        })),
      });
    }
    const data = await saveProtocol(p, { phases: withAddedItems(p.phases, adds) }, { who: `BS ${actor.name}`, text: `bổ sung ${adds.length} thuốc: ${why}`, at: now() });
    await addAudit(actor, { action: 'ADD_PROTOCOL_ITEMS', label: 'Bổ sung thuốc khi điều trị', object: `${p.id} · ${p.horse}`, area: 'med', to: `${adds.length} dòng`, reason: why });
    return data;
  },

  async cancelDraft(p: Protocol, actor: Actor, reason = '') {
    if (p.state === 'DRAFT') {
      const data = await saveProtocol(p, { ...goTo(p, 'CANCELLED'), note: 'Bản nháp đã hủy.' }, { who: `BS ${actor.name}`, text: 'hủy bản nháp', at: now() });
      await addAudit(actor, { action: 'CANCEL_PROTOCOL_DRAFT', label: 'Hủy phác đồ nháp', object: `${p.id} · ${p.horse}`, area: 'med', from: 'DRAFT', to: 'CANCELLED' });
      return data;
    }
    if (!ITEM_ADDABLE.includes(p.state)) throw new Error('Chỉ hủy được phác đồ chưa cấp thuốc.');
    const why = reason.trim();
    await releaseHeld(p);
    const data = await saveProtocol(p, { ...goTo(p, 'CANCELLED'), note: `Hủy: ${why}` }, { who: `BS ${actor.name}`, text: `hủy phác đồ: ${why}`, at: now() });
    await addAudit(actor, { action: 'CANCEL_PROTOCOL', label: 'Hủy phác đồ', object: `${p.id} · ${p.horse}`, area: 'med', from: p.state, to: 'CANCELLED', reason: why });
    return data;
  },

  async supersede(old: Protocol, byId: string, actor: Actor) {
    await releaseHeld(old);
    await saveProtocol(old, { ...goTo(old, 'SUPERSEDED'), supersededBy: byId, note: `Đã bị thay bằng ${byId} — không cấp phát theo bản này.` },
      { who: `BS ${actor.name}`, text: `thay bằng ${byId}`, at: now() });
  },

  async waitRestock(p: Protocol, note: string, actor: Actor) {
    if (p.state !== 'REQUIRES_VET_REVIEW') throw new Error('Không thể chọn chờ hàng khi kho đã báo thiếu — hãy đổi thuốc bằng phiên bản mới.');
    const short = stockShort(p);
    if (!short.length) throw new Error('Kho không còn báo thiếu — xác nhận phác đồ thay vì chờ hàng.');
    const eta = lastEta(short);
    if (!eta) throw new Error('Kho chưa có ngày dự kiến hàng về — chưa thể chọn chờ.');
    const requiredBy = phaseRequiredBy(p, short.map((l) => l.itemId));
    const late = dateKey(eta) > dateKey(requiredBy);
    const why = note.trim();
    const data = await saveProtocol(p,
      { ...goTo(p, 'WAITING_RESTOCK'), wait: { eta, requiredBy, at: now(), note: why }, delayed: late,
        note: late ? `Chờ hàng về ${eta.slice(0, 5)} — trễ so với mốc cần thuốc ${requiredBy.slice(0, 5)}; BS đã đánh giá chờ vẫn an toàn.` : `Chờ hàng về ${eta.slice(0, 5)}, trước mốc cần thuốc ${requiredBy.slice(0, 5)}.` },
      { tone: 'warning', who: `BS ${actor.name}`, text: `chọn chờ hàng (ngày về ${eta.slice(0, 5)})`, at: now() });
    await addAudit(actor, { action: 'WAIT_RESTOCK', label: 'Chờ nhập hàng', object: `${p.id} · ${p.horse}`, area: 'med', from: p.state, to: 'WAITING_RESTOCK', reason: why });
    return data;
  },

  async confirmProtocol(p: Protocol, note: string, actor: Actor) {
    if (!['STOCK_AVAILABLE', 'REQUIRES_VET_REVIEW', 'WAITING_RESTOCK'].includes(p.state)) throw new Error('Phác đồ chưa ở bước xác nhận.');
    if (!p.stock) throw new Error('Kho chưa phản hồi tồn.');
    const short = stockShort(p);
    if (short.length) throw new Error(`Còn thiếu ${short.map((l) => `${l.name} ${l.short} ${l.unit}`).join(', ')} — chỉ xác nhận khi kho đủ khả năng cấp.`);
    const horse = await get<Horse>(`/horses/${p.horseId}`);
    const why = note.trim();
    const data = await saveProtocol(p, { ...goTo(p, 'VET_CONFIRMED', 'READY_FOR_DISPENSING'), delayed: false, note: 'BS đã xác nhận — kho chuẩn bị cấp phát.' },
      { tone: 'success', who: `BS ${actor.name}`, text: 'xác nhận phác đồ, chuyển kho cấp phát', at: now() });
    await addAudit(actor, { action: 'CONFIRM_PROTOCOL', label: 'Xác nhận phác đồ', object: `${p.id} · ${horse.name}`, area: 'med', from: p.state, to: 'READY_FOR_DISPENSING', reason: why });
    return data;
  },

  async addProgress(p: Protocol, text: string, actor: Actor) {
    if (p.state !== 'IN_TREATMENT') throw new Error('Chỉ ghi tiến triển khi đang điều trị.');
    const entry = { at: now(), by: actor.name, text: text.trim() };
    const data = await saveProtocol(p, { progress: [entry, ...p.progress] });
    await addAudit(actor, { action: 'TREATMENT_PROGRESS', label: 'Ghi tiến triển điều trị', object: `${p.id} · ${p.horse}`, area: 'med', reason: entry.text });
    return data;
  },

  async startPhase(p: Protocol, phaseNo: number, actor: Actor) {
    const progress = phaseProgressOf(p);
    const current = progress.find((item) => !['COMPLETED', 'STOPPED'].includes(item.status));
    if (!p.phases.some((item) => item.no === phaseNo) || !current || current.phaseNo !== phaseNo) throw new Error('Chỉ được bắt đầu giai đoạn kế tiếp theo thứ tự.');
    if (!phaseReadyToStart(p, phaseNo)) throw new Error(`Giai đoạn ${phaseNo} chưa đủ điều kiện bắt đầu: cần chủ ngựa thanh toán và kho cấp thuốc nếu giai đoạn có thuốc.`);
    const targetPhase = p.phases.find((ph) => ph.no === phaseNo);
    const startedEarly = !!targetPhase && dateKey(DEMO_NOW.date) < dateKey(targetPhase.startDate);
    const phases = startedEarly ? p.phases.map((ph) => (ph.no === phaseNo ? { ...ph, startDate: DEMO_NOW.date } : ph)) : p.phases;
    const billing = p.phaseBilling?.find((b) => b.phaseNo === phaseNo);
    if (startedEarly && billing?.invoiceId) {
      await http.patch(`/invoices/${billing.invoiceId}`, { dueDate: DEMO_NOW.date });
    }
    const phaseProgress: PhaseProgress[] = progress.map((item) => item.phaseNo === phaseNo ? { ...item, status: 'IN_PROGRESS' } : item);
    return saveProtocol(p, { phases, phaseProgress, note: `Bắt đầu giai đoạn ${phaseNo} sau khi đã thanh toán và nhận thuốc.` }, { tone: 'success', who: `BS ${actor.name}`, text: `bắt đầu giai đoạn ${phaseNo}`, at: now() });
  },

  async completePhase(p: Protocol, phaseNo: number, decision: 'CONTINUE' | 'STOP', reason: string, actor: Actor, startNext = false) {
    const progress = phaseProgressOf(p);
    const current = progress.find((item) => item.status === 'IN_PROGRESS');
    if (!current || current.phaseNo !== phaseNo) throw new Error('Chỉ được kết thúc giai đoạn đang điều trị.');
    if (p.state !== 'IN_TREATMENT' && !(p.dispensedPhases ?? []).includes(phaseNo)) throw new Error(`Giai đoạn ${phaseNo} chưa được kho cấp thuốc.`);
    if (p.state !== 'IN_TREATMENT' && !p.emergency && !phaseIsPaid(p, phaseNo)) throw new Error(`Giai đoạn ${phaseNo} chưa được chủ ngựa thanh toán.`);
    const why = reason.trim();
    const phaseProgress: PhaseProgress[] = progress.map((item) => item.phaseNo === phaseNo ? { ...item, status: decision === 'CONTINUE' ? 'COMPLETED' : 'STOPPED', reason: why } : item);
    const next = p.phases.find((item) => item.no > phaseNo && !phaseProgress.some((state) => state.phaseNo === item.no && ['COMPLETED', 'STOPPED'].includes(state.status)));
    let phaseBilling = p.phaseBilling ?? [];
    let paymentGate = p.paymentGate ?? (p.emergency ? 'EMERGENCY' : 'CLEAR');
    let medicalFrozen = !!p.medicalFrozen;
    let awaitingPaymentPhaseNo: number | null = null;
    let awaitingPaymentPhaseName: string | null = null;
    let awaitingPaymentInvoiceCode: string | null = null;

    if (decision === 'CONTINUE' && next) {
      const horse = await get<Horse>(`/horses/${p.horseId}`);
      const existingBilling = phaseBilling.find((b) => b.phaseNo === next.no);
      const amount = existingBilling?.amount ?? next.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
      let invoiceId = existingBilling?.invoiceId ?? null;
      const paidAlready = existingBilling?.status === 'PAID' || amount === 0;
      if (!invoiceId && amount > 0) {
        const invoices = await get<{ id: string }[]>('/invoices');
        invoiceId = nextId(invoices.map((inv) => inv.id), 'INV-', 4);
        await http.post('/invoices', {
          id: invoiceId,
          horse: horse.name,
          owner: horse.owner,
          horseId: horse.id,
          period: next.startDate.slice(3),
          dueDate: next.startDate,
          amount,
          overdueDays: 0,
          status: 'UNPAID',
          issuedAt: DEMO_NOW.date,
          service: `Phác đồ ${p.id} · giai đoạn ${next.no}`,
          lines: [{ label: `Phác đồ ${p.id} · ${next.name} · GĐ${next.no}`, kind: 'MED', period: next.startDate.slice(3), amount, protocolId: p.id, phaseNo: next.no }],
        });
      }
      phaseBilling = phaseBilling.some((b) => b.phaseNo === next.no)
        ? phaseBilling.map((b) => (b.phaseNo === next.no ? { ...b, invoiceId, status: paidAlready ? 'PAID' as const : 'UNPAID' as const, dueDate: next.startDate } : b))
        : [...phaseBilling, { phaseNo: next.no, invoiceId, amount, status: paidAlready ? 'PAID' as const : 'UNPAID' as const, dueDate: next.startDate }];
      if (!p.emergency && !paidAlready) {
        medicalFrozen = dateKey(DEMO_NOW.date) > dateKey(next.startDate);
        paymentGate = medicalFrozen ? 'MEDICAL_FREEZE' : 'WAITING_PAYMENT';
        awaitingPaymentPhaseNo = next.no;
        awaitingPaymentPhaseName = next.name;
        awaitingPaymentInvoiceCode = invoiceId;
      } else if (!p.emergency) {
        medicalFrozen = false;
        paymentGate = 'CLEAR';
      }
    }

    const updatedProto = { ...p, phaseBilling };
    const startNextNow = decision === 'CONTINUE' && startNext && !!next && phaseReadyToStart(updatedProto, next.no);
    const nextStatus = startNextNow
      ? 'IN_PROGRESS' as const
      : (p.emergency || (next && phaseIsPaid(updatedProto, next.no)))
        ? ((next && (p.dispensedPhases ?? []).includes(next.no)) ? 'READY_TO_START' as const : 'WAITING_DISPENSING' as const)
        : 'WAITING_PAYMENT' as const;
    const nextProgress = next && decision === 'CONTINUE' ? phaseProgress.map((item) => item.phaseNo === next.no ? { ...item, status: nextStatus } : item) : phaseProgress;
    return saveProtocol(p, {
      phaseBilling,
      phaseProgress: nextProgress,
      paymentGate,
      medicalFrozen,
      awaitingPaymentPhaseNo,
      awaitingPaymentPhaseName,
      awaitingPaymentInvoiceCode,
      outcome: decision === 'STOP' ? `Ngưng sau giai đoạn ${phaseNo}: ${why}` : p.outcome,
      note: decision === 'CONTINUE' && next ? (startNextNow ? `Đã hoàn thành giai đoạn ${phaseNo} và bắt đầu giai đoạn ${next.no}.` : `Đã hoàn thành giai đoạn ${phaseNo}. Giai đoạn ${next.no} chờ đủ điều kiện bắt đầu.`) : `Đã ngưng sau giai đoạn ${phaseNo}: ${why}`,
    }, { tone: decision === 'CONTINUE' ? 'success' : 'warning', who: `BS ${actor.name}`, text: decision === 'CONTINUE' ? (startNextNow ? `hoàn thành giai đoạn ${phaseNo}, bắt đầu giai đoạn ${next?.no ?? ''}` : `hoàn thành giai đoạn ${phaseNo}, tiếp tục điều trị`) : `ngưng sau giai đoạn ${phaseNo}: ${why}`, at: now() });
  },

  async completeProtocol(p: Protocol, outcome: string, actor: Actor) {
    if (p.state !== 'IN_TREATMENT') throw new Error('Chỉ kết thúc khi phác đồ đang điều trị.');
    const why = outcome.trim();
    const data = await saveProtocol(p, { ...goTo(p, 'COMPLETED'), outcome: why, note: `Hoàn tất: ${why}` }, { tone: 'success', who: `BS ${actor.name}`, text: 'kết thúc điều trị', at: now() });
    const horse = await get<Horse>(`/horses/${p.horseId}`);
    await addHistory(horse, `Hoàn tất phác đồ ${p.id} — ${why}`, 'success');
    await addAudit(actor, { action: 'COMPLETE_PROTOCOL', label: 'Kết thúc điều trị', object: `${p.id} · ${p.horse}`, area: 'med', from: 'IN_TREATMENT', to: 'COMPLETED', reason: why });
    return data;
  },

};
