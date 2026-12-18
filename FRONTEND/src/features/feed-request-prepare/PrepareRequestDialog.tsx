import React, { useState } from 'react';
import { nutritionStockApi, type NutritionStockRequest } from '../../api/warehouseApi/nutritionApi';
import { Callout, Dialog, useToast } from '../../components/ui/Ht';
import { LoadState } from '../../components/trainer/TrainerParts';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { dmy, plusDaysIso, todayIso } from '../nutrition-plan/logic';
import { activePlanOptions, planIdProblem, requestOfDay } from './logic';

const OTHER = '__other__';

export const PrepareRequestDialog: React.FC<{ onClose: () => void; onDone: (row: NutritionStockRequest) => void }> = ({ onClose, onDone }) => {
  const toast = useToast();
  const { busy, error, setError, run } = useAction();
  const { data, loading, error: loadError, reload } = useFetch(() => nutritionStockApi.list('all'), []);
  const [pick, setPick] = useState('');
  const [typed, setTyped] = useState('');
  const [date, setDate] = useState(todayIso());

  const options = activePlanOptions(data ?? []);
  const selected = pick || (options[0] ? String(options[0].planId) : OTHER);
  const planText = selected === OTHER ? typed : selected;
  const existing = planIdProblem(planText) ? undefined : requestOfDay(data ?? [], Number(planText), date);

  const confirm = async () => {
    const problem = planIdProblem(planText);
    if (problem) { setError(problem); return; }
    let row: NutritionStockRequest | null = null;
    const ok = await run(async () => {
      row = await nutritionStockApi.prepare(Number(planText), date);
      toast(`Đã có phiếu thức ăn ngày ${dmy(date)} · thực đơn #${planText.trim()}.`);
    });
    if (ok && row) onDone(row);
  };

  return (
    <Dialog open onClose={onClose} icon="heart" tone="brand" width={560} busy={busy} busyLabel="Đang lập phiếu…" disabled={!data} testId="feed-prepare-dialog"
      title="Lập phiếu còn thiếu" sub="Tạo phiếu cho các bữa còn trong thời hạn. Chưa trừ kho, bạn vẫn cần bấm “Cấp phát” sau đó."
      confirmLabel={existing ? 'Mở phiếu hiện có' : 'Lập phiếu'} onConfirm={confirm}>
      {!data ? <LoadState loading={loading} error={loadError} onRetry={reload} /> : (
        <>
          {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="ht-field" style={{ margin: 0 }}>
              <label className="ht-label" htmlFor="feed-prepare-plan">Thực đơn đang áp dụng<span className="ht-req">*</span></label>
              <select id="feed-prepare-plan" data-testid="feed-prepare-plan" className="ht-select" style={{ height: 44, width: '100%' }} value={selected}
                onChange={(e) => { setError(''); setPick(e.target.value); }}>
                {options.map((o) => <option key={o.planId} value={o.planId}>{o.label}</option>)}
                <option value={OTHER}>Nhập mã thực đơn khác…</option>
              </select>
            </div>
            {selected === OTHER && (
              <div className="ht-field" style={{ margin: 0 }}>
                <label className="ht-label" htmlFor="feed-prepare-plan-id">Mã thực đơn<span className="ht-req">*</span></label>
                <input id="feed-prepare-plan-id" data-testid="feed-prepare-plan-id" className="ht-input" inputMode="numeric" placeholder="VD: 18" value={typed}
                  onChange={(e) => { setError(''); setTyped(e.target.value.replace(/\D/g, '')); }} />
              </div>
            )}
            <div className="ht-field" style={{ margin: 0 }}>
              <label className="ht-label" htmlFor="feed-prepare-date">Ngày sử dụng<span className="ht-req">*</span></label>
              <select id="feed-prepare-date" data-testid="feed-prepare-date" className="ht-select" style={{ height: 44, width: '100%' }} value={date}
                onChange={(e) => { setError(''); setDate(e.target.value); }}>
                <option value={todayIso()}>Hôm nay · {dmy(todayIso())}</option>
                <option value={plusDaysIso(1)}>Ngày mai · {dmy(plusDaysIso(1))}</option>
              </select>
            </div>
            {existing && <Callout tone="info" testId="feed-prepare-existing">Ngày này đã có phiếu {existing.status === 'ISSUED' ? 'đã cấp phát' : 'đang chờ cấp phát'}, hệ thống không tạo thêm.</Callout>}
          </div>
        </>
      )}
    </Dialog>
  );
};
