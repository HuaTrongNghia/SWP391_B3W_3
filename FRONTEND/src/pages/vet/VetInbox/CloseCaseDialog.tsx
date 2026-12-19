import React, { useState } from 'react';
import { VetCase, vetApi } from '../../../api/vetApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Callout, Dialog, useToast } from '../../../components/ui/Ht';

export const CloseCaseDialog: React.FC<{ vetCase: VetCase; onClose: () => void; onDone: () => void; onFailed: () => void }> = ({ vetCase, onClose, onDone, onFailed }) => {
  const actor = useActor();
  const toast = useToast();
  const { busy, error, run } = useAction();
  const [outcome, setOutcome] = useState('');
  const trimmedLen = outcome.trim().length;
  const confirm = async () => {
    let unlocked = false;
    const ok = await run(async () => {
      const res = await vetApi.recoverCase(vetCase, outcome, actor);
      unlocked = !res.trainingLocked;
    });
    if (ok) {
      toast(
        unlocked
          ? `Đã xác nhận hồi phục ca ${vetCase.id} và mở khóa huấn luyện cho ${vetCase.horse}.`
          : `Đã xác nhận hồi phục lâm sàng ca ${vetCase.id} — khóa huấn luyện tiếp tục giữ cho đến khi tất toán đủ hóa đơn của ca và không còn ca mở khác.`,
      );
      onDone();
    } else onFailed();
  };
  return (
    <Dialog open onClose={onClose} icon="check" tone="brand" busy={busy} busyLabel="Đang xác nhận…" testId="recover-case-dialog"
      disabled={trimmedLen < 5 || trimmedLen > 1000}
      title={`Xác nhận hồi phục · ${vetCase.id}`}
      sub="Ghi nhận kết luận hồi phục lâm sàng để đóng ca và kiểm tra điều kiện mở khóa huấn luyện (hóa đơn thuộc ca & các ca mở khác)."
      confirmLabel="Xác nhận hồi phục" onConfirm={confirm}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <div className="ht-field" style={{ margin: 0 }}>
        <div className="ht-field__top">
          <label className="ht-label" htmlFor="cl-out">Kết luận hồi phục lâm sàng<span className="ht-req">*</span></label>
          <span className="ht-counter" data-ok={trimmedLen >= 5 && trimmedLen <= 1000}>{trimmedLen}/1000</span>
        </div>
        <textarea id="cl-out" data-testid="recover-outcome-input" className="ht-textarea" maxLength={1000} value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="VD: Ngựa đã hồi phục hoàn toàn theo đánh giá lâm sàng của bác sĩ, đủ điều kiện tập lại." />
      </div>
      <Callout tone="info" style={{ marginTop: 12 }}>
        Nếu ca còn hóa đơn phác đồ hoặc thuốc bổ sung chưa thanh toán, hệ thống vẫn lưu xác nhận hồi phục và sẽ tự động mở khóa huấn luyện ngay khi chủ ngựa tất toán.
      </Callout>
    </Dialog>
  );
};
