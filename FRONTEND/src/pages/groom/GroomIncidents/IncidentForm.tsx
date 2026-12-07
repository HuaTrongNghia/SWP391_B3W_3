import React, { useState } from 'react';
import { groomApi } from '../../../api/groomApi';
import type { Horse } from '../../../api/trainerApi';
import type { Severity } from '../../../api/vetApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Icon } from '../../../components/ui/Icon';
import { useIncidentRouting } from './useIncidentRouting';
import { Callout, ReasonField, Segmented, useToast } from '../../../components/ui/Ht';

const TYPES = ['Mất ăn', 'Đau bụng', 'Sốt', 'Đi khập khiễng', 'Vết thương ngoài da', 'Móng chân'];

export const IncidentForm: React.FC<{ horses: Horse[]; initialHorse: string; onDone: () => void }> = ({ horses, initialHorse, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const { busy, error, run } = useAction(onDone);
  const [horseId, setHorseId] = useState(initialHorse);
  const [type, setType] = useState('');
  const [severity, setSeverity] = useState<Severity>('MEDIUM');
  const [note, setNote] = useState('');
  const route = useIncidentRouting(horseId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    let msg = '';
    const ok = await run(async () => {
      if (!horseId) throw new Error('Chọn ngựa gặp sự cố.');
      const r = await groomApi.reportIncident({ horseId, type, severity, note }, actor);
      msg = r.recipientRole === 'Trainer'
        ? `Đã gửi sự cố cho HLV trưởng${r.trainingSessionId ? ` · phiên #${r.trainingSessionId} chờ HLV quyết định` : ''}.`
        : `Đã gửi cho Bác sĩ thú y${r.vetCase ? ` — ca ${r.vetCase.id}` : ''}.`;
    });
    if (ok) { toast(msg); setType(''); setNote(''); }
    route.refresh();
  };

  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
      {error && <Callout tone="danger">{error}</Callout>}
      <div className="ht-field" style={{ margin: 0 }}>
        <label className="ht-label" htmlFor="ic-horse">Ngựa<span className="ht-req">*</span></label>
        <select id="ic-horse" data-testid="incident-horse-select" className="ht-input" value={horseId} onChange={(e) => setHorseId(e.target.value)}>
          <option value="">— Chọn ngựa trong khu của bạn —</option>
          {horses.map((h) => <option key={h.id} value={h.id}>{h.name} · {h.stall}</option>)}
        </select>
      </div>
      <div className="ht-field" style={{ margin: 0 }}>
        <label className="ht-label" htmlFor="ic-type">Loại sự cố<span className="ht-req">*</span></label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {TYPES.map((t) => <button key={t} type="button" className="ht-chip" aria-pressed={type === t} onClick={() => setType(t)}>{t}</button>)}
        </div>
        <input id="ic-type" className="ht-input" value={type} onChange={(e) => setType(e.target.value)} placeholder="Hoặc nhập loại khác" />
      </div>
      <div className="ht-field" style={{ margin: 0 }}>
        <span className="ht-label">Mức độ</span>
        <Segmented<Severity> label="Mức độ" value={severity} onChange={setSeverity} items={[{ value: 'LOW', label: 'Thấp' }, { value: 'MEDIUM', label: 'Trung bình' }, { value: 'HIGH', label: 'Cao' }]} />
      </div>
      <ReasonField id="ic-note" label="Mô tả dấu hiệu" value={note} onChange={setNote} placeholder="VD: Bỏ ăn sáng, nằm lăn nhiều lần, toát mồ hôi vùng cổ." minHeight={80} />
      {route.routing && (
        <Callout tone="info" testId="incident-routing">
          {route.routing.recipientRole === 'Trainer'
            ? <>Ngựa đang trong phiên <span className="ht-mono">#{route.routing.trainingSessionId}</span>. Báo cáo gửi cho HLV trưởng và phiên tạm dừng chờ HLV quyết định.</>
            : 'Ngựa không trong phiên tập. Báo cáo gửi thẳng cho bác sĩ thú y.'}
        </Callout>
      )}
      {route.error && (
        <Callout tone="danger" testId="incident-routing-error">
          {route.error} <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="incident-routing-retry" onClick={route.refresh}>Thử lại</button>
        </Callout>
      )}
      <button type="submit" className="ht-btn ht-btn--primary" data-testid="incident-submit" disabled={busy || route.loading}><Icon name="send" size={16} />{busy ? 'Đang gửi…' : route.loading ? 'Đang kiểm tra nơi nhận…' : route.routing?.submitLabel ?? 'Gửi báo cáo'}</button>
    </form>
  );
};
