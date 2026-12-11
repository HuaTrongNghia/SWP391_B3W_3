import React, { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { StallFeeDialog } from './StallFeeDialog';

export const BillingActions: React.FC<{ onChanged: () => void }> = ({ onChanged: _onChanged }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="ht-btn ht-btn--secondary" data-testid="stall-fee-btn" onClick={() => setOpen(true)}><Icon name="stable" />Phí lưu chuồng</button>
      {open && <StallFeeDialog onClose={() => setOpen(false)} onDone={() => setOpen(false)} />}
    </>
  );
};
