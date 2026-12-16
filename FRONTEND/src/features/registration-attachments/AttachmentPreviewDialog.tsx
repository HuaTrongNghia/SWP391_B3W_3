import React, { useEffect, useState } from 'react';
import { managerApi } from '../../api/managerApi';
import type { ApiError } from '../../api/http';
import { Callout, Dialog } from '../../components/ui/Ht';
import { Icon } from '../../components/ui/Icon';

export interface PreviewAttachment {
  beId: number;
  name: string;
  file?: string;
  meta?: string;
}

const isImageFile = (mime: string, fileName?: string) =>
  mime.toLowerCase().startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(fileName ?? '');

const isPdfFile = (mime: string, fileName?: string) =>
  mime.toLowerCase().includes('pdf') || /\.pdf$/i.test(fileName ?? '');

export const AttachmentPreviewDialog: React.FC<{ item: PreviewAttachment | null; onClose: () => void }> = ({ item, onClose }) => {
  const [state, setState] = useState<{ id: number; url: string; mimeType: string; error: string } | null>(null);

  useEffect(() => {
    if (!item) return;
    let active = true;
    let createdUrl = '';
    managerApi.fetchAttachmentBlob(item.beId)
      .then(({ url, mimeType }) => {
        if (!active) { URL.revokeObjectURL(url); return; }
        createdUrl = url;
        setState({ id: item.beId, url, mimeType, error: '' });
      })
      .catch((e: unknown) => {
        if (!active) return;
        setState({ id: item.beId, url: '', mimeType: '', error: (e as ApiError).message ?? 'Không mở được tệp đính kèm.' });
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [item]);

  if (!item) return null;
  const loaded = state?.id === item.beId ? state : null;
  const loading = !loaded;
  const image = loaded?.url ? isImageFile(loaded.mimeType, item.file) : false;
  const pdf = loaded?.url ? !image && isPdfFile(loaded.mimeType, item.file) : false;

  return (
    <Dialog
      open
      width={880}
      icon="eye"
      tone="brand"
      testId="attachment-preview-dialog"
      title={item.name}
      sub={[item.file, item.meta].filter(Boolean).join(' · ') || undefined}
      confirmLabel="Đóng" viewOnly
      onConfirm={onClose}
      onClose={onClose}
    >
      {loading && <div className="ht-empty" data-testid="attachment-preview-loading">Đang tải tệp đính kèm…</div>}
      {loaded?.error && <Callout tone="danger" data-testid="attachment-preview-error">{loaded.error}</Callout>}
      {loaded?.url && (
        <div style={{ display: 'grid', gap: 12 }}>
          {image && (
            <div style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 12, padding: 12, display: 'flex', justifyContent: 'center' }}>
              <img
                src={loaded.url}
                alt={item.file || item.name}
                data-testid="attachment-preview-image"
                style={{ maxWidth: '100%', maxHeight: '66vh', objectFit: 'contain', borderRadius: 8, display: 'block' }}
              />
            </div>
          )}
          {pdf && (
            <iframe
              src={loaded.url}
              title={item.file || item.name}
              data-testid="attachment-preview-pdf"
              style={{ width: '100%', height: '66vh', border: '1px solid var(--border)', borderRadius: 12, background: '#ffffff' }}
            />
          )}
          {!image && !pdf && (
            <Callout tone="info">Định dạng tệp này không hỗ trợ xem trực tiếp trong hộp thoại. Bạn có thể tải tệp về máy bên dưới.</Callout>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <a className="ht-btn ht-btn--secondary ht-btn--sm" href={loaded.url} download={item.file || item.name} data-testid="attachment-preview-download">
              <Icon name="download" size={14} />Tải tệp về
            </a>
          </div>
        </div>
      )}
    </Dialog>
  );
};
