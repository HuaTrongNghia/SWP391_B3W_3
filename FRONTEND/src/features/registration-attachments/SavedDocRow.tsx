import React, { useState } from 'react';
import { useAction } from '../../hooks/useAction';
import { Icon } from '../../components/ui/Icon';
import { AttachmentPreviewDialog, type PreviewAttachment } from './AttachmentPreviewDialog';
import { downloadAttachment } from './attachmentApi';
import type { SavedDoc } from './savedDocs';

export const SavedDocRow: React.FC<{ doc: SavedDoc; replaced: boolean; testId: string }> = ({ doc, replaced, testId }) => {
  const { busy, error, run } = useAction();
  const [preview, setPreview] = useState<PreviewAttachment | null>(null);
  const { beId } = doc;
  return (
    <div data-testid={testId} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
      <Icon name={replaced ? 'refresh' : 'check'} size={15} />
      <span style={{ flex: 1, minWidth: 160, overflowWrap: 'anywhere' }}>
        <b>{replaced ? 'Tệp đã lưu sẽ được thay: ' : 'Đã có tệp lưu: '}</b>{doc.file || doc.name}
        <small style={{ display: 'block', color: 'var(--muted)' }}>{doc.meta}</small>
      </span>
      {beId && (
        <>
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid={`${testId}-view`} disabled={busy} onClick={() => setPreview({ beId, name: doc.name, file: doc.file, meta: doc.meta })}>Xem</button>
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid={`${testId}-download`} disabled={busy} onClick={() => run(() => downloadAttachment(beId, doc.file || doc.name))}>Tải về</button>
        </>
      )}
      {error && <span style={{ color: 'var(--danger-ink)', width: '100%' }}>{error}</span>}
      <AttachmentPreviewDialog item={preview} onClose={() => setPreview(null)} />
    </div>
  );
};
