import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { loadPhoto, onPhotoChange, photoVersion } from './horsePhotoApi';
import { initialOf, type PhotoHorse } from './initial';

export const HorsePhoto: React.FC<{ horse: PhotoHorse; className?: string; size?: number; testId?: string }> = ({ horse, className = 'ht-avatar', size, testId = 'horse-photo' }) => {
  const version = useSyncExternalStore(onPhotoChange, () => photoVersion(horse.id));
  const [loaded, setLoaded] = useState<{ key: string; src: string } | null>(null);
  const direct = horse.photoUrl?.startsWith('data:') ? horse.photoUrl : null;
  const remote = !!horse.photoUrl && !direct && /^\d+$/.test(horse.id);
  const key = `${horse.id}:${horse.photoUrl ?? ''}:${version}`;

  useEffect(() => {
    if (!remote) return;
    const ctl = new AbortController();
    let url = '';
    loadPhoto(horse.id, ctl.signal).then((src) => {
      if (ctl.signal.aborted) { URL.revokeObjectURL(src); return; }
      url = src;
      setLoaded({ key, src });
    }, () => undefined);
    return () => {
      ctl.abort();
      if (url) URL.revokeObjectURL(url);
      setLoaded(null);
    };
  }, [remote, horse.id, key]);

  const src = direct ?? (loaded?.key === key ? loaded.src : null);
  const box: React.CSSProperties = { overflow: 'hidden', flex: 'none', ...(size ? { width: size, height: size, fontSize: size / 2.4 } : {}) };
  return (
    <i className={className} style={box} data-testid={testId} data-photo={src ? 'image' : 'initial'}>
      {src ? <img src={src} alt={`Ảnh ngựa ${horse.name}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : initialOf(horse)}
    </i>
  );
};
