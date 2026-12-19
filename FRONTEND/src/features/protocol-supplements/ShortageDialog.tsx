import React, { useState } from 'react';
import type { Protocol, Supplement } from '../../api/vetApi/types';
import { warehouseApi } from '../../api/warehouseApi';
import { useActor } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { Callout, Dialog, ReasonField } from '../../components/ui/Ht';

export const ShortageDialog: React.FC<{ protocol: Protocol; supplement: Supplement; onClose: () => void; onDone: () => void }> = ({ protocol, supplement, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const [note, setNote] = useState('');
  const length = note.trim().length;

  const submit = async () => {
    if (await run(() => warehouseApi.reportSupplementShortage(protocol, supplement, note.trim(), actor), `Đã báo bác sĩ: thiếu ${supplement.name}.`)) onDone();
  };

  return (
    <Dialog open onClose={onClose} icon="warn" tone="danger" testId="supplement-shortage-dialog" busy={busy} busyLabel="Đang gửi…"
      title={`Báo thiếu ${supplement.name}`} sub={`${protocol.id} · cần ${supplement.need} ${supplement.unit}`}
      confirmLabel="Báo thiếu cho bác sĩ" onConfirm={submit} disabled={length < 5 || length > 500}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <ReasonField id="supplement-shortage-note" label="Nội dung gửi bác sĩ" value={note} onChange={setNote} min={5} placeholder="VD: Kho chỉ còn 1 chai, đề nghị đổi thuốc hoặc giảm số lượng" />
      {length > 500 && <p style={{ margin: '8px 0 0', color: 'var(--danger-ink)', fontSize: 13 }}>Nội dung tối đa 500 ký tự (đang có {length}).</p>}
    </Dialog>
  );
};
