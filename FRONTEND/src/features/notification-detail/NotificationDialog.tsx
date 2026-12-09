import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { notificationApi, type AppNotification } from '../../api/notificationApi';
import { invalidate } from '../../api/hybridAdapter';
import { Icon } from '../../components/ui/Icon';
import { Callout } from '../../components/ui/Ht';
import { MEDICAL_REFRESH_PURPOSES, notificationLink, notificationTime } from './notificationLink';

export const NotificationDialog: React.FC<{ id: number; onClose: () => void; onRead: (id: number) => void }> = ({ id, onClose, onRead }) => {
  const navigate = useNavigate();
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onReadRef = useRef(onRead);
  const onCloseRef = useRef(onClose);
  const [item, setItem] = useState<AppNotification | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { onReadRef.current = onRead; onCloseRef.current = onClose; });

  useEffect(() => {
    let cancelled = false;
    notificationApi.detail(id).then((n) => {
      if (cancelled) return;
      setItem(n);
      if (MEDICAL_REFRESH_PURPOSES.includes(n.purpose)) {
        invalidate('horses', 'vetCases', 'protocols', 'invoices', 'trainingPlans', 'trainingSessions');
      }
      if (!n.read) notificationApi.markRead(id).then(() => onReadRef.current(id), () => {});
    }, (e: Error) => { if (!cancelled) setError(e.message || 'Không mở được thông báo.'); });
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onCloseRef.current(); return; }
      if (e.key !== 'Tab') return;
      const focusable = Array.from(boxRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]') ?? []);
      if (!focusable.length) return;
      const at = focusable.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (at <= 0 ? focusable.length - 1 : at - 1) : (at + 1) % focusable.length;
      e.preventDefault();
      focusable[next].focus();
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, []);

  const link = item && notificationLink(item);

  return createPortal(
    <div className="ht ht-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ht-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid="notification-dialog" ref={boxRef} style={{ maxWidth: 560, maxHeight: '86vh', display: 'flex', flexDirection: 'column' }}>
        <div className="ht-dialog__head">
          <span className="ht-dialog__icon ht-tone-brand"><Icon name="bell" /></span>
          <div style={{ minWidth: 0 }}>
            <h2 id={titleId} style={{ overflowWrap: 'anywhere' }}>{item?.title ?? 'Thông báo'}</h2>
            {item?.createdAt && <p className="ht-mono">{notificationTime(item.createdAt)}</p>}
          </div>
        </div>
        <div className="ht-dialog__body" tabIndex={0} data-testid="notification-message" style={{ overflowY: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', minHeight: 0 }}>
          {error ? <Callout tone="danger">{error}</Callout> : item ? item.message : 'Đang tải…'}
        </div>
        <div className="ht-dialog__foot">
          <button type="button" ref={closeRef} className="ht-btn ht-btn--secondary" data-testid="notification-close" onClick={onClose}>Đóng</button>
          {link && <button type="button" className="ht-btn ht-btn--primary" data-testid="notification-open-link" onClick={() => { onClose(); navigate(link); }}>Xem trang liên quan</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
};
