import React, { useState } from 'react';
import { useAction } from '../../hooks/useAction';
import { Callout, Dialog } from '../../components/ui/Ht';
import { REASON_MAX, reasonError } from './horseDeletionApi';

export const ReasonDialog: React.FC<{
  testId: string; title: string; sub?: React.ReactNode; label: string; confirmLabel: string; danger?: boolean; note?: React.ReactNode;
  successText: string; onSubmit: (reason: string) => Promise<unknown>; onClose: () => void; onDone: () => void;
}> = ({ testId, title, sub, label, confirmLabel, danger, note, successText, onSubmit, onClose, onDone }) => {
  const { busy, error, run } = useAction();
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const why = reasonError(reason);
  const save = async () => {
    setTried(true);
    if (why) return;
    if (await run(() => onSubmit(reason), successText)) onDone();
  };
  return (
    <Dialog open onClose={onClose} icon={danger ? 'alert' : 'check'} tone={danger ? 'danger' : 'brand'} width={560} busy={busy} busyLabel="Đang gửi…" testId={testId}
      title={title} sub={sub} confirmLabel={confirmLabel} danger={danger} onConfirm={save}>
      {error && <Callout tone="danger" testId={`${testId}-error`} style={{ marginBottom: 14 }}>{error}</Callout>}
      {note && <Callout tone="info" style={{ marginBottom: 14 }}>{note}</Callout>}
      <div className="ht-field" style={{ marginBottom: 0 }}>
        <label className="ht-label" htmlFor={`${testId}-reason`}>{label}<span className="ht-req">*</span></label>
        <textarea id={`${testId}-reason`} data-testid={`${testId}-reason`} className="ht-textarea" maxLength={REASON_MAX} value={reason}
          onChange={(e) => setReason(e.target.value)} aria-invalid={(tried && !!why) || undefined} placeholder="Từ 5 đến 1000 ký tự" />
        <span className="ht-hint">{reason.trim().length}/{REASON_MAX} ký tự</span>
        {tried && why && <div className="ht-error"><span>{why}</span></div>}
      </div>
    </Dialog>
  );
};
