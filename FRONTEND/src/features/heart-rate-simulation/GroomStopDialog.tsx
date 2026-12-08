import React, { useState } from 'react';
import type { Actor } from '../../api/managerApi';
import type { TrainingSession } from '../../api/trainerApi/types';
import { useAction } from '../../hooks/useAction';
import { Callout, Dialog, useToast } from '../../components/ui/Ht';
import { simulationApi, type GroomStopSeverity } from './simulationApi';

const SEVERITIES: [GroomStopSeverity, string][] = [['MEDIUM', 'Trung bình'], ['HIGH', 'Cao'], ['CRITICAL', 'Nguy cấp'], ['LOW', 'Thấp']];

export const GroomStopDialog: React.FC<{ session: TrainingSession; actor: Actor; onClose: () => void; onDone: () => void; onRefresh: () => void }> = ({ session: s, actor, onClose, onDone, onRefresh }) => {
  const { busy, error, run } = useAction();
  const toast = useToast();
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<GroomStopSeverity>('HIGH');
  const tooShort = description.trim().length < 5;
  const submit = async () => {
    let caseCode: string | null = null;
    const ok = await run(async () => { caseCode = (await simulationApi.groomStop(s, { description, severity }, actor)).caseCode; });
    if (!ok) { onRefresh(); return; }
    toast(`Đã dừng phiên ${s.id} và gửi ${caseCode ? `ca ${caseCode}` : 'ca khám'} cho bác sĩ.`);
    onDone();
  };
  return (
    <Dialog open onClose={onClose} icon="alert" tone="danger" danger width={560} busy={busy} busyLabel="Đang gửi…" testId="groom-stop-dialog"
      title={`Dừng phiên ${s.id} và gửi bác sĩ`} sub={`${s.horseName} · HLV chưa xác nhận cảnh báo sau 10 phút`}
      disabled={tooShort} confirmLabel="Dừng phiên & gửi bác sĩ" onConfirm={submit}>
      {error && <Callout tone="danger" testId="groom-stop-error" style={{ marginBottom: 14 }}>{error}</Callout>}
      <Callout tone="info" style={{ marginBottom: 14 }}>Phiên kết thúc ngay. Hệ thống tạo ca cho bác sĩ thú y kèm nhịp tim, tốc độ lúc vượt ngưỡng và báo cho HLV trưởng.</Callout>
      <div className="ht-field">
        <label className="ht-label" htmlFor="groom-stop-severity">Mức độ</label>
        <select id="groom-stop-severity" data-testid="groom-stop-severity" className="ht-input" value={severity} onChange={(e) => setSeverity(e.target.value as GroomStopSeverity)}>
          {SEVERITIES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </div>
      <div className="ht-field" style={{ marginBottom: 0 }}>
        <label className="ht-label" htmlFor="groom-stop-description">Tình trạng ngựa<span className="ht-req">*</span></label>
        <textarea id="groom-stop-description" data-testid="groom-stop-description" className="ht-textarea" maxLength={1000} value={description}
          onChange={(e) => setDescription(e.target.value)} placeholder="VD: Ngựa thở gấp, đổ mồ hôi nhiều, đi khập khiễng chân trước trái" />
      </div>
    </Dialog>
  );
};
