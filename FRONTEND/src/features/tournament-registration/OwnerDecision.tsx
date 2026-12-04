import React, { useState } from 'react';
import { useActor } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { Callout, Dialog } from '../../components/ui/Ht';
import { Icon } from '../../components/ui/Icon';
import { OWNER_ACTION_LABEL, REJECT_CODE_LABEL } from './labels';
import { Deadline } from './parts';
import { tournamentApi } from './tournamentApi';
import type { OwnerAction, RaceEntry } from './types';

const ACTION_ICON: Record<OwnerAction, 'check' | 'refresh' | 'x'> = { KEEP: 'check', CHANGE: 'refresh', CANCEL: 'x' };

const ReplacementPicker: React.FC<{ entry: RaceEntry; value: string; onChange: (id: string) => void }> = ({ entry, value, onChange }) => {
  const actor = useActor();
  const { data, error, loading } = useFetch(() => tournamentApi.ownerTournaments(actor), [actor]);
  if (loading) return <p style={{ margin: 0 }}>Đang tải danh sách ngựa…</p>;
  if (error) return <Callout tone="danger">{error}</Callout>;
  const horses = (data?.find((x) => x.tournament.id === entry.tournamentId)?.horses ?? []).filter((h) => h.horseId !== entry.horseId);
  const eligible = horses.filter((h) => h.eligible);
  if (!eligible.length) return <Callout tone="info" testId="owner-change-empty">Bạn chưa có ngựa nào khác đủ điều kiện cho giải này.</Callout>;
  return (
    <div className="ht-field" style={{ margin: 0 }}>
      <label className="ht-label" htmlFor="owner-change-horse">Ngựa thay thế<span className="ht-req">*</span></label>
      <select id="owner-change-horse" data-testid="owner-change-horse" className="ht-select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— Chọn ngựa —</option>
        {eligible.map((h) => <option key={h.horseId} value={h.horseId}>{h.horseName}</option>)}
      </select>
      <span className="ht-hint">Chỉ hiện ngựa của bạn đủ điều kiện giải. Đề xuất mới nhận lại suất và chờ HLV xác nhận.</span>
    </div>
  );
};

export const OwnerDecision: React.FC<{ entry: RaceEntry; onDone: (next: RaceEntry | null) => void }> = ({ entry, onDone }) => {
  const actor = useActor();
  const act = useAction();
  const [action, setAction] = useState<OwnerAction | null>(null);
  const [horseId, setHorseId] = useState('');
  const actions = entry.ownerDecisionActions ?? [];
  const reason = entry.trainerDecision?.reasonCode ? REJECT_CODE_LABEL[entry.trainerDecision.reasonCode] : '';

  const confirm = async () => {
    if (!action) return;
    if (action === 'CHANGE' && !horseId) { act.setError('Chọn ngựa thay thế.'); return; }
    const done = action === 'KEEP' ? `Đã giữ ${entry.horseName}. Đề xuất chuyển sang chờ bác sĩ khám.` : action === 'CHANGE' ? 'Đã đổi ngựa. Đề xuất mới đang chờ HLV xác nhận.' : `Đã hủy đề xuất ${entry.id} và trả suất.`;
    let next: RaceEntry | null = null;
    const ok = await act.run(async () => { next = await tournamentApi.ownerDecide(entry, action, actor, horseId || undefined); }, done);
    if (ok) { setAction(null); setHorseId(''); onDone(next); }
  };

  return (
    <>
      <Callout tone="demo" title={`HLV từ chối${reason ? `: ${reason}` : ''}`} testId="owner-review">
        {entry.trainerDecision?.note && <div>{entry.trainerDecision.note}</div>}
        <div style={{ marginTop: 6 }}>Suất vẫn được giữ. Hạn quyết định: <Deadline entry={entry} testId="owner-review-deadline" /></div>
        {actions.length > 0 ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {actions.map((a) => (
              <button key={a} type="button" className={`ht-btn ht-btn--sm ${a === 'KEEP' ? 'ht-btn--primary' : 'ht-btn--secondary'}`} data-testid={`owner-decision-${a.toLowerCase()}`}
                onClick={() => { act.setError(''); setHorseId(''); setAction(a); }}><Icon name={ACTION_ICON[a]} size={16} />{OWNER_ACTION_LABEL[a]}</button>
            ))}
          </div>
        ) : <div style={{ marginTop: 6 }}>Không còn thao tác được.</div>}
      </Callout>
      <Dialog open={!!action} onClose={() => setAction(null)} busy={act.busy} icon={action ? ACTION_ICON[action] : 'check'} tone={action === 'CANCEL' ? 'danger' : 'brand'} danger={action === 'CANCEL'} testId="owner-decision-dialog"
        title={action ? `${OWNER_ACTION_LABEL[action]} · ${entry.horseName}` : ''}
        sub={action === 'KEEP' ? 'Ngựa đi tiếp sang bước bác sĩ khám dù HLV từ chối. Ý kiến của HLV vẫn được lưu.' : action === 'CANCEL' ? 'Suất được trả cho người đầu hàng chờ.' : 'Đề xuất cũ được đóng, ý kiến của HLV vẫn lưu trong lịch sử.'}
        confirmLabel={action ? OWNER_ACTION_LABEL[action] : ''} onConfirm={() => { void confirm(); }}>
        {act.error && <Callout tone="danger" style={{ marginBottom: 14 }}>{act.error}</Callout>}
        {action === 'CHANGE' && <ReplacementPicker entry={entry} value={horseId} onChange={(id) => { setHorseId(id); act.setError(''); }} />}
      </Dialog>
    </>
  );
};
