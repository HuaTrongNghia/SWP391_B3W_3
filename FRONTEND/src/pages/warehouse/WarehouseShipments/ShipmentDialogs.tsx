import React, { useState } from 'react';
import { DEMO_NOW } from '../../../api/http';
import { addDays } from '../../../api/vetApi';
import { ShipmentOrder, StockItem, warehouseApi } from '../../../api/warehouseApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { useFetch } from '../../../hooks/useFetch';
import { USE_BACKEND } from '../../../api/beClient';
import { suppliersApi } from '../../../features/suppliers/suppliersApi';
import { Icon } from '../../../components/ui/Icon';
import { Callout, Dialog, ReasonField } from '../../../components/ui/Ht';
import { MedicinePicker } from '../../../components/vet/MedicinePicker';
import './shipment-dialogs.css';

const DEMO_SUPPLIERS = ['Công ty Dược thú y Sài Gòn', 'Công ty Vật tư Thú y Phương Nam', 'Cửa hàng Yên cương Phú Thọ', 'Đại lý Thức ăn Chăn nuôi Bình Dương'];

const vnToday = () => {
  if (!USE_BACKEND) return DEMO_NOW.date;
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(new Date());
  const pick = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${pick('day')}/${pick('month')}/${pick('year')}`;
};

export interface Need { ref: string; label: string; itemId: string; qty: number; requiredBy: string }

export const CreateShipmentDialog: React.FC<{ items: StockItem[]; needs: Need[]; initialRef?: string; onClose: () => void; onDone: (s: ShipmentOrder) => void }> = ({ items, needs, initialRef, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const first = needs.filter((n) => n.ref === initialRef);
  const [forRef, setForRef] = useState(initialRef && first.length ? initialRef : '');
  const [supplier, setSupplier] = useState('');
  const [lines, setLines] = useState<{ itemId: string; qty: string }[]>(first.map((n) => ({ itemId: n.itemId, qty: String(n.qty) })));
  const [adding, setAdding] = useState('');
  const [addingQty, setAddingQty] = useState('1');
  const { data: liveSuppliers } = useFetch(() => (USE_BACKEND ? suppliersApi.list(true) : Promise.resolve(null)), []);
  const supplierNames = liveSuppliers ? liveSuppliers.map((s) => s.name) : DEMO_SUPPLIERS;
  const etaPreview = addDays(vnToday(), 3);
  const validSupplier = liveSuppliers
    ? liveSuppliers.some((s) => s.name.toLowerCase() === supplier.trim().toLowerCase())
    : supplier.trim().length >= 3;
  const validLines = lines.some((l) => Number.isInteger(Number(l.qty)) && Number(l.qty) > 0);
  const showEta = validSupplier && validLines;
  const inv = Object.fromEntries(items.map((i) => [i.id, i]));
  const refs = [...new Map(needs.map((n) => [n.ref, n])).values()];

  const link = (ref: string) => {
    setForRef(ref);
    const ns = needs.filter((n) => n.ref === ref);
    if (ns.length) setLines(ns.map((n) => ({ itemId: n.itemId, qty: String(n.qty) })));
  };
  const add = () => {
    if (adding && Number.isInteger(Number(addingQty)) && Number(addingQty) > 0 && !lines.some((l) => l.itemId === adding)) {
      setLines([...lines, { itemId: adding, qty: addingQty }]);
      setAdding('');
      setAddingQty('1');
    }
  };
  const save = async () => {
    let created: ShipmentOrder | null = null;
    const ok = await run(async () => {
      created = await warehouseApi.createShipment({ supplier, eta: etaPreview, forRef, requiredBy: needs.find((n) => n.ref === forRef)?.requiredBy, lines: lines.map((l) => ({ itemId: l.itemId, qty: Number(l.qty) })) }, actor);
    }, 'Đã tạo đơn nhập hàng.');
    if (ok && created) onDone(created);
  };

  return (
    <Dialog open onClose={onClose} icon="truck" tone="brand" width={680} busy={busy} busyLabel="Đang tạo…" title="Tạo đơn nhập hàng" testId="shipment-create-dialog"
      sub="Hàng chỉ được cộng vào tồn khi bạn xác nhận đã nhận thực tế." confirmLabel="Tạo đơn" onConfirm={save}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="sh-for">Liên kết nhu cầu đang thiếu</label>
          <select id="sh-for" className="ht-select" style={{ height: 40, width: '100%' }} value={forRef} onChange={(e) => link(e.target.value)}>
            <option value="">Bổ sung tồn (không liên kết)</option>
            {refs.map((n) => <option key={n.ref} value={n.ref}>{needs.filter((x) => x.ref === n.ref).map((x) => x.label).join(' · ')}</option>)}
          </select>
        </div>
        <div className={showEta ? 'ht-grid-2' : undefined}>
          <div className="ht-field" style={{ margin: 0 }}><label className="ht-label" htmlFor="sh-sup">Nhà cung cấp<span className="ht-req">*</span></label>
            <input id="sh-sup" className="ht-input" data-testid="shipment-supplier-input" list="sh-sups" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
            <datalist id="sh-sups">{supplierNames.map((n) => <option key={n} value={n} />)}</datalist>
            {liveSuppliers?.find((s) => s.name === supplier)?.address && <span className="ht-hint" data-testid="shipment-supplier-address">Địa chỉ: {liveSuppliers.find((s) => s.name === supplier)?.address}</span>}
          </div>
          {showEta && (
            <div className="ht-field" style={{ margin: 0 }} data-testid="shipment-eta-field"><label className="ht-label" htmlFor="sh-eta">Ngày dự kiến về</label>
              <input id="sh-eta" className="ht-input ht-mono" data-testid="shipment-eta-input" value={etaPreview} readOnly /></div>
          )}
        </div>
        <table className="ht-proto-items shipment-create-items">
          <colgroup><col /><col /><col /></colgroup>
          <thead><tr><th>Mặt hàng</th><th className="num">Số lượng</th><th className="num">Thao tác</th></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.itemId}>
                <td><b>{inv[l.itemId]?.name}</b> <span style={{ color: 'var(--muted)', fontSize: 12 }}>{inv[l.itemId]?.id}</span></td>
                <td className="num"><input className="ht-input" type="number" min={1} value={l.qty} aria-label={`Số lượng ${inv[l.itemId]?.name}`}
                  onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, qty: e.target.value } : x)))} /> {inv[l.itemId]?.unit}</td>
                <td className="num"><button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid={`shipment-remove-line-${l.itemId}`} aria-label={`Bỏ ${inv[l.itemId]?.name}`} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Icon name="x" /></button></td>
              </tr>
            ))}
            <tr className="shipment-create-add-row">
              <td><MedicinePicker items={items} value={adding} onChange={setAdding} label="Chọn mặt hàng" testId="shipment-add-item-select" /></td>
              <td className="num"><input className="ht-input shipment-create-add-qty" data-testid="shipment-add-qty-input" type="number" min={1} step={1} value={addingQty} aria-label="Số lượng mặt hàng cần thêm" onChange={(e) => setAddingQty(e.target.value)} /></td>
              <td className="num"><button type="button" className="ht-btn ht-btn--secondary ht-btn--sm shipment-create-add-button" data-testid="shipment-add-item-btn" onClick={add} disabled={!adding || !Number.isInteger(Number(addingQty)) || Number(addingQty) < 1 || lines.some((l) => l.itemId === adding)}><Icon name="check" />Thêm</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Dialog>
  );
};

export const ReceiveDialog: React.FC<{ shipment: ShipmentOrder; onClose: () => void; onDone: (notified: string[]) => void }> = ({ shipment: s, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const [rows, setRows] = useState(s.lines.map((l) => ({ itemId: l.itemId, received: String(l.qty) })));
  const set = (i: number, patch: Partial<(typeof rows)[number]>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const save = async () => {
    let notified: string[] = [];
    const ok = await run(async () => { notified = (await warehouseApi.receive(s, rows.map((r) => ({ ...r, received: Number(r.received) })), actor)).notified; }, `Đã nhận ${s.id} và nhập kho.`);
    if (ok) onDone(notified);
  };
  return (
    <Dialog open onClose={onClose} icon="box" tone="brand" width={680} busy={busy} busyLabel="Đang nhập kho…" testId="shipment-receive-dialog" title={`Nhận hàng · ${s.id}`}
      sub="Đối chiếu hàng thực nhận. Nếu lô hàng phục vụ phác đồ, hệ thống giữ hàng và báo bác sĩ rà soát lại trước khi cấp phát." confirmLabel="Xác nhận nhập kho" onConfirm={save}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <table className="ht-proto-items">
        <thead><tr><th>Mặt hàng</th><th className="num">Đặt</th><th className="num">Thực nhận</th></tr></thead>
        <tbody>
          {s.lines.map((l, i) => (
              <tr key={l.itemId}>
                <td><b>{l.name}</b></td><td className="num">{l.qty} {l.unit}</td>
                <td className="num"><input className="ht-input" type="number" min={0} value={rows[i].received} onChange={(e) => set(i, { received: e.target.value })} aria-label={`Thực nhận ${l.name}`} /></td>
              </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
};

export const ReasonDialog: React.FC<{ shipment: ShipmentOrder; kind: 'eta' | 'cancel'; onClose: () => void; onDone: (warned: string[]) => void }> = ({ shipment: s, kind, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const [eta, setEta] = useState(s.eta);
  const [reason, setReason] = useState('');
  const save = async () => {
    let warned: string[] = [];
    const ok = kind === 'eta'
      ? await run(async () => { warned = (await warehouseApi.updateEta(s, eta, reason, actor)).warned; }, `${s.id}: đã cập nhật ngày về.`)
      : await run(() => warehouseApi.cancelShipment(s, reason, actor), `Đã hủy ${s.id}.`);
    if (ok) onDone(warned);
  };
  return (
    <Dialog open onClose={onClose} icon={kind === 'eta' ? 'clock' : 'x'} tone={kind === 'eta' ? 'brand' : 'danger'} danger={kind === 'cancel'} busy={busy}
      title={kind === 'eta' ? `Cập nhật ngày về · ${s.id}` : `Hủy đơn ${s.id}?`}
      sub={kind === 'eta' ? `Ngày về hiện tại ${s.eta}${s.requiredBy ? ` · cần trước ${s.requiredBy}` : ''}. Kho chỉ cập nhật ngày giao — không tự đổi thuốc.` : 'Nhu cầu liên kết sẽ không còn ngày về từ đơn này.'}
      confirmLabel={kind === 'eta' ? 'Lưu ngày về' : 'Hủy đơn'} onConfirm={save}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <div style={{ display: 'grid', gap: 12 }}>
        {kind === 'eta' && <div className="ht-field" style={{ margin: 0 }}><label className="ht-label" htmlFor="sh-neweta">Ngày về mới</label><input id="sh-neweta" className="ht-input ht-mono" value={eta} onChange={(e) => setEta(e.target.value)} placeholder="dd/mm/yyyy" /></div>}
        <ReasonField id="sh-reason" label={kind === 'eta' ? 'Lý do / nguồn thông tin' : 'Lý do hủy'} value={reason} onChange={setReason} placeholder={kind === 'eta' ? 'VD: Nhà cung cấp báo xe giao trễ 3 ngày' : 'VD: Nhà cung cấp hết hàng, đặt nơi khác'} minHeight={56} />
      </div>
    </Dialog>
  );
};
