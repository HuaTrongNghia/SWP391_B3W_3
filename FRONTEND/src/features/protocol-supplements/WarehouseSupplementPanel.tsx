import React, { useState } from 'react';
import type { Protocol, Supplement } from '../../api/vetApi/types';
import { warehouseApi } from '../../api/warehouseApi';
import { useActor } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { Callout, Panel } from '../../components/ui/Ht';
import { ShortageDialog } from './ShortageDialog';
import { SupplementTable } from './SupplementTable';
import { isReviewable, supplementsOf } from './supplementState';

export const WarehouseSupplementPanel: React.FC<{ protocol: Protocol; onDone: () => void }> = ({ protocol, onDone }) => {
  const actor = useActor();
  const { busy, error, setError, run } = useAction(onDone);
  const [shortage, setShortage] = useState<Supplement | null>(null);
  const rows = supplementsOf(protocol);
  const treating = protocol.state === 'IN_TREATMENT';
  const review = treating && rows.some(isReviewable);
  const dispense = treating && rows.some((s) => s.status === 'HELD') && !rows.some((s) => s.status === 'SHORT');
  if (!rows.length) return null;

  return (
    <Panel title="Thuốc bổ sung" sub="Duyệt khi kho đủ toàn bộ: hệ thống giữ hàng và lập hóa đơn. Chủ ngựa thanh toán xong thì cấp thuốc. Thiếu thì báo bác sĩ điều chỉnh.">
      <SupplementTable protocol={protocol} rows={rows} action={(s) => treating && isReviewable(s) && (
        <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" data-testid={`supplement-shortage-${s.holdId}`} disabled={busy} onClick={() => setShortage(s)}>Báo thiếu</button>
      )} />
      {(error || review || dispense) && (
        <div className="ht-panel__body" style={{ display: 'grid', gap: 10, paddingTop: 16 }}>
          {error && <Callout tone="danger" testId="supplement-error">{error}</Callout>}
          {review && (
            <button type="button" className="ht-btn ht-btn--primary" data-testid="warehouse-review-supplement" disabled={busy}
              onClick={() => { void run(() => warehouseApi.reviewSupplements(protocol, actor), `${protocol.id}: đã duyệt, giữ đủ thuốc bổ sung.`); }}>
              Duyệt toàn bộ thuốc bổ sung
            </button>
          )}
          {dispense && (
            <button type="button" className={`ht-btn ${review ? 'ht-btn--secondary' : 'ht-btn--primary'}`} data-testid="warehouse-dispense-supplement" disabled={busy}
              onClick={() => { void run(() => warehouseApi.dispenseSupplement(protocol, actor), `${protocol.id}: đã cấp thuốc bổ sung.`); }}>
              Cấp thuốc bổ sung
            </button>
          )}
        </div>
      )}
      {shortage && <ShortageDialog protocol={protocol} supplement={shortage} onClose={() => setShortage(null)} onDone={() => { setShortage(null); setError(''); onDone(); }} />}
    </Panel>
  );
};
