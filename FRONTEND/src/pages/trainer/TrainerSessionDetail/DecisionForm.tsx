import React, { useState } from 'react';
import { Horse, Intensity, PlanPhase, trainerApi, minHrOf, trainingBlock, TrainingSession } from '../../../api/trainerApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Icon } from '../../../components/ui/Icon';
import { allSegmentsRecorded, coveredDistance } from '../../../features/session-segments';
import { Busy, Callout, Panel, ReasonField, Rules, useToast } from '../../../components/ui/Ht';

type Choice = 'stop' | 'adjust';
const INTENSITIES: Intensity[] = ['Nhẹ', 'Vừa', 'Cao'];

export const DecisionForm: React.FC<{ session: TrainingSession; horse: Horse; phase: PlanPhase; onDone: () => void }> = ({ session: s, horse, phase, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const { busy, error, setError, run } = useAction(onDone);
  const [choice, setChoice] = useState<Choice>('stop');
  const [note, setNote] = useState('');
  const [adj, setAdj] = useState({ intensity: '' as Intensity | '', distanceM: '', targetSpeedKmh: '', hrMin: '', hrLimit: '' });

  const distanceDone = allSegmentsRecorded(s);
  const covered = coveredDistance(s);
  const lock = trainingBlock(horse);
  const canContinue = !lock;
  const num = (v: string) => (v.trim() ? Number(v.replace(',', '.')) : undefined);
  const problem = () => {
    const distance = num(adj.distanceM);
    const speed = num(adj.targetSpeedKmh);
    const hr = num(adj.hrLimit);
    const hrMin = num(adj.hrMin);
    if (!note.trim()) return choice === 'stop' ? 'Mô tả dấu hiệu cho Bác sĩ.' : 'Nhập nội dung điều chỉnh.';
    if (s.simulated && note.trim().length < 5) return 'Lý do tối thiểu 5 ký tự.';
    if (note.trim().length > 500) return 'Ghi chú tối đa 500 ký tự.';
    if (choice === 'stop') return '';
    if (distance !== undefined && !(Number.isInteger(distance) && distance > covered && distance <= 20000)) return `Quãng đường là số nguyên, lớn hơn ${covered} m và không quá 20000 m.`;
    if (speed !== undefined && !(speed >= 0.01 && speed <= 100)) return 'Tốc độ mục tiêu phải lớn hơn 0 và không quá 100 km/h.';
    if (hr !== undefined && !(Number.isInteger(hr) && hr >= 60 && hr <= s.thresholds.hr)) return `Ngưỡng nhịp tim trên từ 60 đến ${s.thresholds.hr} bpm.`;
    if (hrMin !== undefined && !(Number.isInteger(hrMin) && hrMin > 0 && hrMin < (hr ?? s.thresholds.hr))) return `Ngưỡng nhịp tim dưới phải lớn hơn 0 và nhỏ hơn ${hr ?? s.thresholds.hr} bpm.`;
    return '';
  };
  const pick = (c: Choice) => { setChoice(c); setError(''); };

  const submit = async () => {
    const issue = problem();
    if (issue) { setError(issue); return; }
    const ok = choice === 'stop'
      ? await run(async () => { const r = await trainerApi.stopAndRequestVet(s, note, actor); toast(`Đã dừng ${s.id} và gửi bác sĩ${r.decision?.caseId ? ` — ca ${r.decision.caseId}` : ''}.`); })
      : await run(() => trainerApi.adjustAndContinue(s, { intensity: adj.intensity || undefined, distanceM: distanceDone ? undefined : num(adj.distanceM), targetSpeedKmh: num(adj.targetSpeedKmh), hrMin: num(adj.hrMin), hrLimit: num(adj.hrLimit), note }, actor), s.simulated ? `Đã gửi điều chỉnh phiên ${s.id} cho Mã phu xác nhận.` : `Đã điều chỉnh giáo án và cho ${s.horseName} tiếp tục phiên ${s.id}.`);
    if (ok) setNote('');
  };

  return (
    <Panel title="Hành động tiếp theo" sub="Chọn một hướng xử lý. Quyết định được lưu vào lịch sử phiên tập và nhật ký hệ thống.">
      <div className="ht-panel__body" style={{ display: 'grid', gap: 16 }}>
        <div className="ht-choices" role="group" aria-label="Hướng xử lý">
          <button type="button" className="ht-choice" data-testid="decision-stop" aria-pressed={choice === 'stop'} onClick={() => pick('stop')}>
            <b><Icon name="heart" />Dừng phiên & gửi ca khám cho Bác sĩ</b>
            <small>Tạo ca mới trong hộp thư Bác sĩ thú y, tạm dừng giáo án đến khi có kết luận.</small>
          </button>
          <button type="button" className="ht-choice" data-testid="decision-adjust" aria-pressed={choice === 'adjust'} disabled={!canContinue} onClick={() => pick('adjust')}>
            <b><Icon name="calendar" />Điều chỉnh giáo án & tiếp tục</b>
            <small>{lock ?? 'Sửa thông số cần đổi rồi cho phép Mã phu tiếp tục. Ô để trống giữ nguyên.'}</small>
          </button>
        </div>

        <Rules items={[
          { ok: !lock, label: <>Ngựa không bị khóa y tế <span className="ht-mono" style={{ fontSize: 12 }}>(BR_01)</span></> },
        ]} />

        {choice === 'adjust' && canContinue && (
          <div className="ht-grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <div className="ht-field" style={{ margin: 0 }}>
              <label className="ht-label" htmlFor="adj-i">Cường độ mới</label>
              <select id="adj-i" data-testid="adjust-intensity" className="ht-select" style={{ height: 44 }} value={adj.intensity} onChange={(e) => setAdj({ ...adj, intensity: e.target.value as Intensity | '' })}>
                <option value="">Giữ nguyên</option>
                {INTENSITIES.map((x) => <option key={x}>{x}</option>)}
              </select>
              <span className="ht-hint">Đang: {phase.estimated ? 'chưa có trên server' : phase.intensity}</span>
            </div>
            <div className="ht-field" style={{ margin: 0 }}>
              <label className="ht-label" htmlFor="adj-d">Quãng đường (m)</label>
              <input id="adj-d" data-testid="adjust-distance" inputMode="numeric" className="ht-input" disabled={distanceDone} value={adj.distanceM} onChange={(e) => setAdj({ ...adj, distanceM: e.target.value })} placeholder="Giữ nguyên" />
              <span className="ht-hint">{distanceDone ? 'Đã đo đủ các đoạn, không đổi được nữa' : `Đang: ${s.totalDistanceM ?? phase.distanceM ?? 'chưa có'} m${covered ? ` · đã tập ${covered} m` : ''}`}</span>
            </div>
            <div className="ht-field" style={{ margin: 0 }}>
              <label className="ht-label" htmlFor="adj-s">Tốc độ mục tiêu (km/h)</label>
              <input id="adj-s" data-testid="adjust-speed" inputMode="decimal" className="ht-input" value={adj.targetSpeedKmh} onChange={(e) => setAdj({ ...adj, targetSpeedKmh: e.target.value })} placeholder="Giữ nguyên" />
              <span className="ht-hint">Đang: {s.targetSpeedKmh ?? phase.targetSpeedKmh ?? 'chưa có'}</span>
            </div>
            <div className="ht-field" style={{ margin: 0 }}>
              <label className="ht-label" htmlFor="adj-hmin">Ngưỡng nhịp tim dưới (bpm)</label>
              <input id="adj-hmin" data-testid="adjust-hr-min" inputMode="numeric" className="ht-input" value={adj.hrMin} onChange={(e) => setAdj({ ...adj, hrMin: e.target.value })} placeholder="Giữ nguyên" />
              <span className="ht-hint">Đang: {minHrOf(s.thresholds)}</span>
            </div>
            <div className="ht-field" style={{ margin: 0 }}>
              <label className="ht-label" htmlFor="adj-h">Ngưỡng nhịp tim trên (bpm)</label>
              <input id="adj-h" data-testid="adjust-hr" inputMode="numeric" className="ht-input" value={adj.hrLimit} onChange={(e) => setAdj({ ...adj, hrLimit: e.target.value })} placeholder="Giữ nguyên" />
              <span className="ht-hint">Không vượt {s.thresholds.hr}</span>
            </div>
          </div>
        )}

        <ReasonField id="decision-note" label={choice === 'stop' ? 'Mô tả dấu hiệu cho Bác sĩ' : 'Nội dung điều chỉnh'} value={note}
          onChange={(v) => { setNote(v); setError(''); }}
          placeholder={choice === 'stop' ? 'VD: Thở gấp sau vòng 3, bước chân trước phải hơi ngắn.' : 'VD: Giảm cường độ, chạy nhẹ phần đường còn lại, theo dõi nhịp tim ở từng đoạn.'} />
        {error && <Callout tone="danger">{error}</Callout>}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderTop: '1px solid var(--border)', paddingTop: 16, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--muted)', display: 'inline-flex', gap: 6, alignItems: 'center' }}><Icon name="info" size={14} />{s.simulated ? 'Mã phu phải xác nhận điều chỉnh của bạn rồi mới cho ngựa tập tiếp.' : 'Mã phu chỉ tiếp tục khi bạn đã điều chỉnh và hệ thống cho phép.'}</span>
          <button type="button" className={`ht-btn ${choice === 'stop' ? 'ht-btn--danger' : 'ht-btn--primary'}`} data-testid="decision-submit" onClick={submit}
            disabled={busy || (choice === 'adjust' && !canContinue)} aria-busy={busy || undefined}>
            <Busy busy={busy} label="Đang lưu…"><Icon name="send" />{choice === 'stop' ? 'Dừng phiên & gửi Bác sĩ' : 'Điều chỉnh & cho tiếp tục'}</Busy>
          </button>
        </div>
      </div>
    </Panel>
  );
};
