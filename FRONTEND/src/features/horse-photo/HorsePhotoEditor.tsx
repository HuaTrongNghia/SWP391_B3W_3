import React, { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/Ht';
import { PHOTO_ACCEPT, PHOTO_RULE, uploadPhoto } from './horsePhotoApi';
import { HorsePhoto } from './HorsePhoto';
import type { PhotoHorse } from './initial';

export const HorsePhotoEditor: React.FC<{ horse: PhotoHorse; onChanged: () => void }> = ({ horse, onChanged }) => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      await uploadPhoto(horse.id, file);
      toast(`Đã cập nhật ảnh ngựa ${horse.name}.`);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
      <HorsePhoto horse={horse} size={88} testId="horse-photo-main" />
      <div style={{ display: 'grid', gap: 6, flex: 1, minWidth: 160, justifyItems: 'start' }}>
        <label className="ht-btn ht-btn--secondary ht-btn--sm" aria-busy={busy || undefined}>
          {busy ? 'Đang tải ảnh…' : horse.photoUrl ? 'Đổi ảnh ngựa' : 'Thêm ảnh ngựa'}
          <input data-testid="horse-photo-input" type="file" accept={PHOTO_ACCEPT} hidden disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <small style={{ color: 'var(--muted)' }}>{PHOTO_RULE}</small>
        {error && <div className="ht-error" role="alert" data-testid="horse-photo-error"><Icon name="alert" /><span>{error}</span></div>}
      </div>
    </div>
  );
};
