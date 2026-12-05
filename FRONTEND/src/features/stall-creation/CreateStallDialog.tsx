import React, { useState } from 'react';
import { useActor } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { Callout, Dialog, useToast } from '../../components/ui/Ht';
import type { StallRow } from '../stall-transfer/transferApi';
import { CODE_MAX, ZONE_MAX, stallCreateApi, stallProblem, zoneOptions, type StallDraft } from './stallCreateApi';

const NEW_ZONE = '__new__';

export const CreateStallDialog: React.FC<{ stalls: StallRow[]; onClose: () => void; onDone: (stallCode: string) => void }> = ({ stalls, onClose, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const { busy, error, setError, run } = useAction();
  const zones = zoneOptions(stalls);
  const [zonePick, setZonePick] = useState(zones[0]?.value ?? NEW_ZONE);
  const [draft, setDraft] = useState<StallDraft>({ code: '', zone: zones[0]?.value ?? '', fee: '' });
  const newZone = zonePick === NEW_ZONE;
  const edit = (patch: Partial<StallDraft>) => { setError(''); setDraft({ ...draft, ...patch }); };

  const confirm = async () => {
    const problem = stallProblem(draft, stalls);
    if (problem) { setError(problem); return; }
    let code = '';
    const ok = await run(async () => {
      const created = await stallCreateApi.create(draft, stalls, actor);
      code = created.stallCode;
      toast(`Đã tạo chuồng ${created.stallCode} ở ${created.barnZone}. Chuồng mới trống và sạch.`);
    });
    if (ok) onDone(code);
  };

  return (
    <Dialog open onClose={onClose} icon="stable" tone="brand" width={560} busy={busy} busyLabel="Đang tạo…" testId="stall-create-dialog"
      title="Tạo chuồng" sub="Chuồng mới luôn trống, sạch và chứa 1 ngựa. Khu mới chưa có Mã phu thì cần phân công trước khi dùng cho chăm sóc và chuyển chuồng."
      confirmLabel="Tạo chuồng" onConfirm={confirm}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="stall-create-code">Mã chuồng<span className="ht-req">*</span></label>
          <input id="stall-create-code" data-testid="stall-create-code" className="ht-input" maxLength={CODE_MAX + 10} placeholder="VD: A-05" value={draft.code} onChange={(e) => edit({ code: e.target.value })} />
        </div>
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="stall-create-zone">Khu chuồng<span className="ht-req">*</span></label>
          <select id="stall-create-zone" data-testid="stall-create-zone" className="ht-select" style={{ height: 44, width: '100%' }} value={zonePick}
            onChange={(e) => { setZonePick(e.target.value); edit({ zone: e.target.value === NEW_ZONE ? '' : e.target.value }); }}>
            {zones.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
            <option value={NEW_ZONE}>+ Khu mới…</option>
          </select>
        </div>
        {newZone && (
          <div className="ht-field" style={{ margin: 0 }}>
            <label className="ht-label" htmlFor="stall-create-new-zone">Tên khu mới<span className="ht-req">*</span></label>
            <input id="stall-create-new-zone" data-testid="stall-create-new-zone" className="ht-input" maxLength={ZONE_MAX + 10} placeholder="VD: Khu D" value={draft.zone} onChange={(e) => edit({ zone: e.target.value })} />
          </div>
        )}
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="stall-create-fee">Phí lưu chuồng / tháng (₫)</label>
          <input id="stall-create-fee" data-testid="stall-create-fee" className="ht-input" inputMode="decimal" placeholder="Bỏ trống = 0" value={draft.fee} onChange={(e) => edit({ fee: e.target.value.replace(/[^\d.]/g, '') })} />
        </div>
      </div>
    </Dialog>
  );
};
