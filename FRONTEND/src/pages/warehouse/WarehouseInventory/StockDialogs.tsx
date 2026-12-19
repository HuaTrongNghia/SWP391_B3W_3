import React, { useState } from 'react';
import { available, MoveKind, StockItem, tracksLots, warehouseApi } from '../../../api/warehouseApi';
import { autoReceipt } from '../../../api/warehouseApi/inventoryApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Callout, Dialog, ReasonField, Segmented } from '../../../components/ui/Ht';

const KIND_LABEL: Record<MoveKind, string> = { RECEIVE: 'Nhập kho', ISSUE: 'Xuất kho', ADJUST: 'Điều chỉnh' };

const MAX_MOVE = 100_000;

export const StockMoveDialog: React.FC<{ item: StockItem; onClose: () => void; onDone: () => void }> = ({ item, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const [kind, setKind] = useState<MoveKind>('RECEIVE');
  const [qty, setQty] = useState('');
  const [auto] = useState(() => autoReceipt());
  const [lot, setLot] = useState(auto.lot);
  const [expiry, setExpiry] = useState('');
  const [note, setNote] = useState(auto.voucher);
  const pickKind = (next: MoveKind) => {
    if (next !== kind) setNote(next === 'RECEIVE' ? auto.voucher : '');
    setKind(next);
  };
  const lots = tracksLots(item);
  const withLot = kind === 'RECEIVE' && lots;
  const save = async () => {
    if (await run(async () => {
      if (Math.abs(Number(qty)) > MAX_MOVE) throw new Error(`Mỗi lần nhập, xuất hoặc điều chỉnh tối đa ${MAX_MOVE.toLocaleString('vi-VN')} ${item.unit}. Hãy kiểm tra lại số lượng.`);
      return warehouseApi.moveStock(item, { kind, qty: Number(qty), lot: withLot ? lot : '', expiry: withLot ? expiry : '', note }, actor);
    }, `${KIND_LABEL[kind]} ${item.name} · đã ghi nhật ký kho.`)) onDone();
  };
  return (
    <Dialog open onClose={onClose} icon="box" tone="brand" width={560} busy={busy} busyLabel="Đang lưu…"
      title={`Cập nhật tồn · ${item.name}`} sub={`Tồn thực tế ${item.onHand} · đã giữ ${item.held} · khả dụng ${available(item)} ${item.unit}. Mọi thay đổi được ghi nhật ký kho.`}
      confirmLabel={KIND_LABEL[kind]} onConfirm={save}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <div style={{ display: 'grid', gap: 14 }}>
        <Segmented<MoveKind> label="Loại giao dịch" value={kind} onChange={pickKind}
          items={[{ value: 'RECEIVE', label: 'Nhập kho' }, { value: 'ISSUE', label: 'Xuất kho' }, { value: 'ADJUST', label: 'Điều chỉnh' }]} />
        <div className="ht-grid-2" style={{ rowGap: 14 }}>
          <div className="ht-field" style={{ margin: 0 }}>
            <label className="ht-label" htmlFor="mv-qty">{kind === 'ADJUST' ? `Chênh lệch (${item.unit}, âm = giảm)` : `Số lượng (${item.unit})`}<span className="ht-req">*</span></label>
            <input id="mv-qty" data-testid="stock-qty" className="ht-input" type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          {withLot && (
            <>
              <div className="ht-field" style={{ margin: 0 }}><label className="ht-label" htmlFor="mv-lot">Số lô</label><input id="mv-lot" data-testid="stock-lot" className="ht-input ht-mono" value={lot} onChange={(e) => setLot(e.target.value)} /></div>
              <div className="ht-field" style={{ margin: 0 }}><label className="ht-label" htmlFor="mv-exp">Hạn dùng</label><input id="mv-exp" data-testid="stock-expiry" className="ht-input ht-mono" value={expiry} placeholder="mm/yyyy" onChange={(e) => setExpiry(e.target.value)} /></div>
            </>
          )}
        </div>
        {kind === 'ISSUE' && <Callout tone="info">Xuất theo phác đồ hoặc yêu cầu của Mã phu nên làm ở trang tương ứng để liên kết chứng từ. Ở đây chỉ dùng cho xuất khác (hư hỏng, mẫu thử…).</Callout>}
        {kind === 'RECEIVE' ? (
          <>
            <div className="ht-field" style={{ margin: 0 }}>
              <label className="ht-label" htmlFor="mv-note">Ghi chú / chứng từ</label>
              <input id="mv-note" data-testid="mv-note" className="ht-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Hóa đơn NCC số 0457" />
            </div>
            <small style={{ color: 'var(--muted)' }} data-testid="stock-auto-hint">{lots ? 'Số lô và số chứng từ' : 'Số chứng từ'} tự điền theo ngày giờ nhập, bạn sửa được.{lots ? ' Hạn dùng ghi theo bao bì, chưa rõ thì để trống.' : ''}</small>
          </>
        ) : (
          <ReasonField id="mv-note" label="Lý do" value={note} onChange={setNote} placeholder={kind === 'ADJUST' ? 'VD: Kiểm tra phát hiện 2 lọ vỡ nắp' : 'VD: Hủy 1 chai do nhiễm bẩn'} minHeight={56} />
        )}
      </div>
    </Dialog>
  );
};

export const SafetyDialog: React.FC<{ item: StockItem; onClose: () => void; onDone: () => void }> = ({ item, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const [safety, setSafety] = useState(String(item.safety));
  const save = async () => { if (await run(() => warehouseApi.setSafety(item, Number(safety), actor), `Đã đặt ngưỡng an toàn ${item.name}: ${safety} ${item.unit}.`)) onDone(); };
  return (
    <Dialog open onClose={onClose} icon="warn" tone="brand" busy={busy} title={`Ngưỡng an toàn · ${item.name}`}
      sub={`Cảnh báo khi số khả dụng (hiện ${available(item)} ${item.unit}) xuống dưới ngưỡng. Cảnh báo không có nghĩa là từ chối yêu cầu y tế.`}
      confirmLabel="Lưu ngưỡng" onConfirm={save}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <div className="ht-field" style={{ margin: 0 }}>
        <label className="ht-label" htmlFor="sf-qty">Tồn tối thiểu ({item.unit})</label>
        <input id="sf-qty" className="ht-input" type="number" min={0} value={safety} onChange={(e) => setSafety(e.target.value)} />
      </div>
    </Dialog>
  );
};
