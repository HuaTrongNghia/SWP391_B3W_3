import React, { useState } from 'react';
import { useActor } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { Callout, Dialog, useToast } from '../../components/ui/Ht';
import { NOTE_MAX, eligibleGrooms, freeStalls, transferApi, transferProblem, type StallRow, type TransferInput, type ZoneGroom } from './transferApi';
import { zoneLabel } from '../zone-label';

const selectStyle: React.CSSProperties = { height: 44, width: '100%', fontSize: 14 };

export const TransferDialog: React.FC<{ current: StallRow; stalls: StallRow[]; grooms: ZoneGroom[]; onClose: () => void; onDone: (stallId: string) => void }> = ({ current, stalls, grooms, onClose, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const { busy, error, setError, run } = useAction();
  const [input, setInput] = useState<TransferInput>({ stallId: '', groomId: '', note: '' });
  const options = freeStalls(stalls, current);
  const target = options.find((s) => s.id === input.stallId);
  const eligible = eligibleGrooms(grooms, target);
  const problem = transferProblem(input, target, eligible);

  const confirm = async () => {
    if (problem) { setError(problem); return; }
    let moved = '';
    const ok = await run(async () => {
      const r = await transferApi.transfer(current, input, { stalls, grooms }, actor);
      moved = r.newStallCode;
      toast(`Đã chuyển ${current.horse} từ ${r.oldStallCode} sang ${r.newStallCode}, bàn giao ${r.transferredTaskCount} việc chăm sóc.`);
    });
    if (ok) onDone(moved);
  };

  return (
    <Dialog open onClose={onClose} icon="stable" tone="brand" width={560} busy={busy} busyLabel="Đang chuyển…" testId="stall-transfer-dialog"
      title={`Chuyển chuồng · ${current.horse}`} sub={`Đang ở ${current.id} (${zoneLabel(current.zone)}). Chuồng cũ chuyển sang “Cần dọn” và Mã phu khu cũ được giao việc dọn. Việc chăm sóc chưa xong được giao cho Mã phu tiếp nhận.`}
      confirmLabel="Chuyển chuồng" onConfirm={confirm}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="st-target">Chuồng đích<span className="ht-req">*</span></label>
          <select id="st-target" data-testid="stall-transfer-target" className="ht-select" style={selectStyle} value={input.stallId} onChange={(e) => { setError(''); setInput({ ...input, stallId: e.target.value, groomId: '' }); }}>
            <option value="">{options.length ? '— Chọn chuồng trống và sạch —' : 'Không còn chuồng trống và sạch'}</option>
            {options.map((s) => <option key={s.id} value={s.id}>{s.id} · {zoneLabel(s.zone)}</option>)}
          </select>
        </div>
        {target && eligible.length > 1 && (
          <div className="ht-field" style={{ margin: 0 }}>
            <label className="ht-label" htmlFor="st-groom">Mã phu tiếp nhận<span className="ht-req">*</span></label>
            <select id="st-groom" data-testid="stall-transfer-groom" className="ht-select" style={selectStyle} value={input.groomId} onChange={(e) => { setError(''); setInput({ ...input, groomId: e.target.value }); }}>
              <option value="">— Chọn Mã phu —</option>
              {eligible.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
        )}
        {target && eligible.length === 1 && <Callout tone="info" testId="stall-transfer-auto-groom">Mã phu tiếp nhận: {eligible[0].name} (người duy nhất phụ trách {zoneLabel(target.zone)}).</Callout>}
        {target && eligible.length === 0 && <Callout tone="danger" testId="stall-transfer-no-groom">{problem}</Callout>}
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="st-note">Ghi chú</label>
          <textarea id="st-note" data-testid="stall-transfer-note" className="ht-textarea" style={{ minHeight: 72 }} maxLength={NOTE_MAX} value={input.note} onChange={(e) => setInput({ ...input, note: e.target.value })} placeholder="VD: Bàn giao sang khu B" />
        </div>
        <small style={{ color: 'var(--muted)' }}>Người thực hiện các phiên tập không tự đổi theo chuồng.</small>
      </div>
    </Dialog>
  );
};
