import type { DeviceType } from './activeUsersApi';

export const REFRESH_MS = 15_000;

export const ROLE_TEXT: Record<string, string> = {
  'Club Manager': 'Quản lý CLB', 'Head Trainer': 'HLV trưởng', Trainer: 'HLV trưởng', Veterinarian: 'Bác sĩ thú y',
  Groom: 'Người chăm ngựa', 'Horse Owner': 'Chủ ngựa', 'Warehouse Manager': 'Quản lý kho',
};

export const DEVICE_TEXT: Record<DeviceType, string> = { DESKTOP: 'Máy tính', MOBILE: 'Điện thoại', TABLET: 'Máy tính bảng', UNKNOWN: 'Không rõ' };

export const ago = (iso: string | null, now = Date.now()) => {
  if (!iso) return 'Chưa đăng nhập';
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} giờ trước`;
  return `${Math.floor(minutes / 1440)} ngày trước`;
};

export const stamp = (iso: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};
