import React, { useState } from 'react';
import { guideOf, OPEN_PLAN, type TrainingPlan } from '../../api/trainerApi';
import { useActor } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { Icon } from '../../components/ui/Icon';
import { Callout, Dialog } from '../../components/ui/Ht';
import { currentGuide, guideProblem, isStandardType, planGuideApi, STEPS_MAX, STEP_MAX, SUMMARY_MAX, toSteps } from './planGuideApi';

const GuideDialog: React.FC<{ plan: TrainingPlan; onClose: () => void; onDone: () => void }> = ({ plan, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, setError, run } = useAction();
  const [summary, setSummary] = useState(() => currentGuide(plan).summary ?? '');
  const [steps, setSteps] = useState(() => currentGuide(plan).steps.join('\n'));
  const standard = isStandardType(plan.type);
  const list = toSteps(steps);

  const restore = () => {
    const base = guideOf(plan.type);
    setSummary(base?.summary ?? '');
    setSteps((base?.steps ?? []).join('\n'));
    setError('');
  };
  const save = async () => {
    const guide = { summary, steps: list };
    const problem = guideProblem(plan.type, guide);
    if (problem) { setError(problem); return; }
    if (await run(() => planGuideApi.update(plan, guide, actor), `Đã lưu hướng dẫn cho giáo án ${plan.id}.`)) onDone();
  };

  return (
    <Dialog open onClose={onClose} icon="file" tone="brand" width={680} busy={busy} busyLabel="Đang lưu…" testId="plan-guide-dialog"
      title={`Sửa hướng dẫn · ${plan.name}`} sub="Mã phu có buổi tập của giáo án này sẽ nhận thông báo." confirmLabel="Lưu hướng dẫn" onConfirm={save}>
      <div style={{ maxHeight: '60vh', overflowY: 'auto', display: 'grid', gap: 12, padding: 4 }}>
        {error && <Callout tone="danger">{error}</Callout>}
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="pg-summary">Mô tả chung{!standard && <span className="ht-req">*</span>}</label>
          <textarea id="pg-summary" data-testid="plan-guide-summary" className="ht-textarea" maxLength={SUMMARY_MAX} value={summary} onChange={(e) => setSummary(e.target.value)} />
          <span className="ht-hint">{summary.length}/{SUMMARY_MAX} ký tự</span>
        </div>
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="pg-steps">Các bước{!standard && <span className="ht-req">*</span>}</label>
          <textarea id="pg-steps" data-testid="plan-guide-steps" className="ht-textarea" style={{ minHeight: 180 }} value={steps} onChange={(e) => setSteps(e.target.value)} />
          <span className="ht-hint">Mỗi dòng là một bước · {list.length}/{STEPS_MAX} bước · mỗi bước tối đa {STEP_MAX} ký tự</span>
        </div>
        {standard && (
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="plan-guide-restore" onClick={restore}><Icon name="refresh" size={14} />Dùng hướng dẫn mặc định</button>
            <small style={{ color: 'var(--muted)' }}>Để trống ô nào, hệ thống dùng hướng dẫn mặc định cho ô đó.</small>
          </div>
        )}
      </div>
    </Dialog>
  );
};

export const EditGuideButton: React.FC<{ plan: TrainingPlan; onChanged: () => void }> = ({ plan, onChanged }) => {
  const [open, setOpen] = useState(false);
  if (!OPEN_PLAN.includes(plan.status)) return null;
  return (
    <>
      <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid={`edit-guide-${plan.id}`} onClick={() => setOpen(true)}><Icon name="file" size={14} />Sửa hướng dẫn</button>
      {open && <GuideDialog plan={plan} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onChanged(); }} />}
    </>
  );
};
