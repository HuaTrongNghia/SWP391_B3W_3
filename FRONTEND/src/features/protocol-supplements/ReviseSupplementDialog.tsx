import React, { useState } from 'react';
import { vetApi } from '../../api/vetApi';
import type { Protocol, Supplement } from '../../api/vetApi/types';
import { useActor } from '../../auth/AuthContext';
import { MedicinePicker } from '../../components/vet/MedicinePicker';
import { Callout, Dialog, ReasonField } from '../../components/ui/Ht';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { supplementPhaseText } from './supplementState';

export const ReviseSupplementDialog: React.FC<{ protocol: Protocol; supplement: Supplement; onClose: () => void; onDone: () => void }> = ({ protocol, supplement, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, setError, run } = useAction();
  const { data: catalog, loading } = useFetch(() => vetApi.getPrescribableItems(), []);
  const [itemId, setItemId] = useState(supplement.itemId);
  const [qty, setQty] = useState(String(supplement.need));
  const [dosage, setDosage] = useState(supplement.dosage ?? '');
  const [reason, setReason] = useState(supplement.reason ?? '');
  const reasonLength = reason.trim().length;

  const submit = async () => {
    const item = catalog?.find((i) => i.id === itemId);
    const n = Number(qty);
    if (!item) return setError('Chọn thuốc / vật tư.');
    if (!(n >= 0.01 && n <= 100000)) return setError('Số lượng từ 0,01 đến 100.000.');
    const change = { phaseNo: supplement.phaseNo ?? 0, itemId: item.id, name: item.name, unit: item.unit, unitPrice: item.unitPrice, qty: n, dosage: dosage.trim() || undefined };
    if (await run(() => vetApi.reviseSupplement(protocol, supplement, change, reason.trim(), actor), 'Đã điều chỉnh và gửi lại kho duyệt.')) onDone();
  };

  return (
    <Dialog open onClose={onClose} icon="box" tone="brand" testId="revise-supplement-dialog" busy={busy} busyLabel="Đang gửi…"
      title={`Điều chỉnh yêu cầu · ${protocol.id}`} sub={supplementPhaseText(protocol, supplement)}
      confirmLabel="Gửi lại kho duyệt" onConfirm={submit} disabled={loading || !itemId || reasonLength < 5 || reasonLength > 500}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      {supplement.reviewNote && <Callout tone="info" title="Kho phản hồi" style={{ marginBottom: 14 }}>{supplement.reviewNote}</Callout>}
      <div className="ht-field">
        <label className="ht-label" htmlFor="revise-item">Thuốc / vật tư</label>
        <MedicinePicker id="revise-item" testId="revise-supplement-item" items={catalog ?? []} value={itemId} onChange={setItemId} disabled={loading} showStock style={{ height: 44, width: '100%', fontSize: 14 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr)', gap: 10 }}>
        <div className="ht-field">
          <label className="ht-label" htmlFor="revise-qty">Tổng số lượng cần</label>
          <input id="revise-qty" data-testid="revise-supplement-qty" className="ht-input" type="number" min={0.01} max={100000} step="any" value={qty} onChange={(e) => setQty(e.target.value)} />
        </div>
        <div className="ht-field">
          <label className="ht-label" htmlFor="revise-dosage">Liều dùng</label>
          <input id="revise-dosage" data-testid="revise-supplement-dosage" className="ht-input" maxLength={100} value={dosage} onChange={(e) => setDosage(e.target.value)} placeholder="VD: 1 chai/ngày" />
        </div>
      </div>
      <ReasonField id="revise-reason" label="Lý do" value={reason} onChange={setReason} min={5} minHeight={60} />
    </Dialog>
  );
};
