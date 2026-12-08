import React, { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { horseDeletionApi } from './horseDeletionApi';
import { ReasonDialog } from './ReasonDialog';

export const RequestDeletionButton: React.FC<{ horse: { id: string; name: string }; onDone?: () => void }> = ({ horse, onDone }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="ht-btn ht-btn--secondary" data-testid="horse-delete-request-btn" onClick={() => setOpen(true)}>
        <Icon name="alert" size={16} />Yêu cầu xóa ngựa
      </button>
      {open && (
        <ReasonDialog testId="horse-delete-request-dialog" danger title={`Yêu cầu xóa ngựa · ${horse.name}`}
          sub="Quản lý CLB xem xét và duyệt hoặc từ chối yêu cầu."
          note="Không duyệt được khi ngựa còn giáo án/buổi tập chưa kết thúc, ca khám hoặc phác đồ đang mở, việc chăm sóc, khẩu phần đang hiệu lực, lịch tiêm, hồ sơ thi đấu hoặc khiếu nại đang xử lý, hay hóa đơn chưa thanh toán đủ."
          label="Lý do yêu cầu xóa" confirmLabel="Gửi yêu cầu" successText={`Đã gửi yêu cầu xóa ${horse.name}. Chờ Quản lý CLB duyệt.`}
          onSubmit={(reason) => horseDeletionApi.request(horse, reason)} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onDone?.(); }} />
      )}
    </>
  );
};
