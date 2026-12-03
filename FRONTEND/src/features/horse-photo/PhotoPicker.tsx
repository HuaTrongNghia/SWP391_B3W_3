import React, { useEffect, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { PHOTO_ACCEPT, PHOTO_RULE, checkPhoto } from './horsePhotoApi';
import { initialOf } from './initial';

export const PhotoPicker: React.FC<{ name: string; value: File | null; onChange: (f: File | null) => void }> = ({ name, value, onChange }) => {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!value) return;
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => { URL.revokeObjectURL(url); setPreview(''); };
  }, [value]);
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      await checkPhoto(file);
      setError('');
      onChange(file);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
      <i className="ht-avatar" style={{ width: 88, height: 88, fontSize: 34, overflow: 'hidden', flex: 'none' }} data-testid="rg-photo-preview" data-photo={preview ? 'image' : 'initial'}>
        {preview ? <img src={preview} alt="Ảnh ngựa đã chọn" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initialOf({ name })}
      </i>
      <div style={{ display: 'grid', gap: 6, flex: 1, minWidth: 200 }}>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className="ht-btn ht-btn--secondary ht-btn--sm" htmlFor="rg-photo">{value ? 'Đổi ảnh' : 'Chọn ảnh ngựa'}</label>
          {value && <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="rg-photo-clear" onClick={() => onChange(null)}><Icon name="x" size={14} />Bỏ ảnh</button>}
        </span>
        <small style={{ color: 'var(--muted)' }}>{PHOTO_RULE}. Không bắt buộc.</small>
        {error && <div className="ht-error" role="alert" data-testid="rg-photo-error"><Icon name="alert" /><span>{error}</span></div>}
        <input id="rg-photo" data-testid="rg-photo-input" type="file" accept={PHOTO_ACCEPT} hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
    </div>
  );
};
