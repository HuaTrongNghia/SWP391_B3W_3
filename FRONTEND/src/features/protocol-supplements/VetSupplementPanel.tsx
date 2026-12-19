import React, { useState } from 'react';
import type { Protocol, Supplement } from '../../api/vetApi/types';
import { Callout, Panel } from '../../components/ui/Ht';
import { ReviseSupplementDialog } from './ReviseSupplementDialog';
import { SupplementTable } from './SupplementTable';
import { hasSupplementShortage, supplementsOf } from './supplementState';

export const VetSupplementPanel: React.FC<{ protocol: Protocol; onDone: () => void }> = ({ protocol, onDone }) => {
  const [editing, setEditing] = useState<Supplement | null>(null);
  const rows = supplementsOf(protocol);
  if (!rows.length) return null;

  return (
    <Panel title="Thuốc bổ sung" sub="Chỉ lập hóa đơn sau khi kho giữ đủ thuốc và duyệt.">
      {hasSupplementShortage(protocol) && (
        <div className="ht-panel__body"><Callout tone="danger" icon="warn" testId="supplement-shortage-notice">Kho báo thiếu thuốc bổ sung. Điều chỉnh thuốc, số lượng hoặc chờ kho nhập thêm rồi duyệt lại.</Callout></div>
      )}
      <SupplementTable protocol={protocol} rows={rows} action={(s) => s.canRevise && s.phaseNo != null && (
        <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" data-testid={`supplement-revise-${s.holdId}`} onClick={() => setEditing(s)}>Điều chỉnh yêu cầu</button>
      )} />
      {editing && <ReviseSupplementDialog protocol={protocol} supplement={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); onDone(); }} />}
    </Panel>
  );
};
