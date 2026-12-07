import React, { useState } from 'react';
import { USE_BACKEND } from '../../api/beClient';
import { resetMockDb } from '../../api/mockServer';
import { Icon } from '../../components/ui/Icon';
import { Dialog, useToast } from '../../components/ui/Ht';

export const DemoResetButton: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  if (USE_BACKEND) return null;
  const confirm = () => {
    resetMockDb();
    setOpen(false);
    toast('Đã làm mới dữ liệu demo về ban đầu.');
    onDone();
  };
  return (
    <>
      <button type="button" className="ht-btn ht-btn--ghost" data-testid="demo-reset-btn" onClick={() => setOpen(true)}>
        <Icon name="refresh" size={16} />Làm mới demo
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} icon="refresh" tone="brand" testId="demo-reset-dialog" title="Làm mới demo?"
        sub="Đưa toàn bộ dữ liệu mẫu về như ban đầu để chạy lại từ đầu." confirmLabel="Làm mới" onConfirm={confirm}>
        <p style={{ margin: 0 }}>Mọi thay đổi đã làm trên dữ liệu mẫu (phiên tập, cảnh báo, ca bác sĩ…) sẽ bị xóa. Chỉ áp dụng cho dữ liệu mẫu, không ảnh hưởng máy chủ thật.</p>
      </Dialog>
    </>
  );
};
