import React, { useState } from 'react';
import { authApi } from '../../../api/authApi';
import type { AuthUser } from '../../../api/mockData';
import { Icon } from '../../../components/ui/Icon';
import { Avatar, Badge, useToast } from '../../../components/ui/Ht';
import { ROLE_LABEL } from '../../../components/layout/nav';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 1048576;

export const AvatarCard: React.FC<{ user: AuthUser; onUpdated: (patch: Partial<AuthUser>) => void }> = ({ user, onUpdated }) => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (file?: File) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) { setError('Ảnh đại diện phải là tệp JPG, PNG hoặc WEBP.'); return; }
    if (file.size > MAX_BYTES) { setError(`Ảnh nặng ${(file.size / MAX_BYTES).toFixed(1)} MB, tối đa 1 MB.`); return; }
    setBusy(true);
    setError('');
    try {
      const next = await authApi.updateAvatar(file, user.userId);
      onUpdated({ avatarUrl: next.avatarUrl });
      toast('Đã đổi ảnh đại diện.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="ht-card ht-profile-hero" data-testid="profile-card">
      <Avatar name={user.fullname} src={user.avatarUrl} size={112} />
      <label className="ht-btn ht-btn--secondary ht-btn--sm" style={{ marginTop: 12 }} aria-busy={busy || undefined}>
        {busy ? 'Đang tải ảnh…' : 'Đổi ảnh đại diện'}
        <input data-testid="avatar-input" type="file" accept=".jpg,.jpeg,.png,.webp" hidden disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <small style={{ color: 'var(--muted)', display: 'block', marginTop: 6 }}>JPG, PNG hoặc WEBP · tối đa 1 MB</small>
      {error && <div className="ht-error" role="alert" data-testid="avatar-error"><Icon name="alert" /><span>{error}</span></div>}
      <h2>{user.fullname}</h2>
      <Badge tone="brand" plain>{ROLE_LABEL[user.role]}</Badge>
      <p className="ht-profile-username">@{user.username}</p>
      <span className="ht-profile-status"><i /> Tài khoản đang hoạt động</span>
    </section>
  );
};
