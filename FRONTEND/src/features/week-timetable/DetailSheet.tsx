import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '../../components/ui/Icon';

interface Props {
  title: React.ReactNode;
  sub?: React.ReactNode;
  icon?: IconName;
  onClose: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const DetailSheet: React.FC<Props> = ({ title, sub, icon = 'calendar', onClose, actions, children }) => {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="ht ht-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ht-dialog" data-testid="tt-detail-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} style={{ maxWidth: 620 }}>
        <div className="ht-dialog__head">
          <span className="ht-dialog__icon ht-tone-brand"><Icon name={icon} /></span>
          <div><h2 id={titleId}>{title}</h2>{sub && <p>{sub}</p>}</div>
        </div>
        <div className="ht-dialog__body ht-tt-detail">{children}</div>
        <div className="ht-dialog__foot ht-tt-detail__foot">
          <button type="button" className="ht-btn ht-btn--secondary" data-testid="tt-detail-close" onClick={onClose}>Đóng</button>
          {actions}
        </div>
      </div>
    </div>,
    document.body,
  );
};
