import React, { useState } from 'react';
import { useActor } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { Callout, Dialog, useToast } from '../../components/ui/Ht';
import type { StallRow } from '../stall-transfer/transferApi';
import { stallCreateApi } from './stallCreateApi';
import { zoneLabel } from '../zone-label';

export const DeleteStallDialog: React.FC<{ stalls: StallRow[]; current?: StallRow; onClose: () => void; onDone: () => void }> = ({ stalls, current, onClose, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const { busy, error, setError, run } = useAction();
  const [stallId, setStallId] = useState((current && !current.horseId ? current : stalls.find((s) => !s.horseId))?.id ?? '');
  const selected = stalls.find((s) => s.id === stallId);
  const hasHorse = !!selected?.horseId;

  const confirm = async () => {
    if (!selected) { setError('Không có chuồng để xóa.'); return; }
    if (selected.horseId) { setError(`Không thể xóa vì có ngựa trong chuồng (${selected.horse ?? selected.horseId}).`); return; }
    const ok = await run(async () => {
      await stallCreateApi.remove(selected, actor);
      toast(`Đã xóa chuồng ${selected.id}.`);
    });
    if (ok) onDone();
  };

  return (
    <Dialog open onClose={onClose} icon="stable" tone="danger" danger width={520} busy={busy} busyLabel="Đang xóa…" testId="stall-delete-dialog"
      title="Xóa chuồng" sub="Chỉ xóa được chuồng trống ngựa. Nếu chuồng đang có ngựa, hãy chuyển ngựa sang chuồng khác trước."
      confirmLabel="Xóa chuồng" onConfirm={confirm} disabled={!selected || hasHorse}>
      {error && <Callout tone="danger" testId="stall-delete-error" style={{ marginBottom: 14 }}>{error}</Callout>}
      {!error && hasHorse && (
        <Callout tone="danger" testId="stall-delete-occupied" style={{ marginBottom: 14 }}>
          Không thể xóa vì có ngựa trong chuồng ({selected.horse}).
        </Callout>
      )}
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="stall-delete-select">Chọn chuồng cần xóa<span className="ht-req">*</span></label>
          <select id="stall-delete-select" data-testid="stall-delete-select" className="ht-select" style={{ height: 44, width: '100%' }} value={selected?.id ?? ''}
            onChange={(e) => { setError(''); setStallId(e.target.value); }}>
            {!selected && <option value="">Không có chuồng trống</option>}
            {stalls.map((s) => (
              <option key={s.id} value={s.id} disabled={!!s.horseId}>
                {s.id} · {zoneLabel(s.zone)} · {s.horseId ? `Đang có ngựa: ${s.horse}` : 'Trống'}
              </option>
            ))}
          </select>
        </div>
        {selected && (
          <dl className="ht-kv">
            <dt>Mã chuồng</dt><dd className="ht-mono">{selected.id}</dd>
            <dt>Khu</dt><dd>{zoneLabel(selected.zone)}</dd>
            <dt>Tình trạng ngựa</dt><dd>{selected.horse ? `Đang có ngựa: ${selected.horse}` : 'Trống'}</dd>
          </dl>
        )}
      </div>
    </Dialog>
  );
};
