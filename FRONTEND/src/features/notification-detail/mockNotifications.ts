import type { AppNotification } from '../../api/notificationApi';

const LONG_NOTE = Array.from({ length: 30 }, (_, i) => `Dòng ${i + 1}: theo dõi ngựa trong suốt buổi tập và báo lại nếu có dấu hiệu bất thường.`).join('\n');

const SEED: Record<string, AppNotification[]> = {
  ClubManager: [
    { id: 1, purpose: 'HORSE_REGISTRATION', title: 'Hồ sơ đăng ký ngựa mới', message: 'Hồ sơ REG-0019 đang chờ duyệt.', link: '/manager/registrations/REG-0019', read: false, createdAt: '2026-10-03T10:00:00' },
  ],
  HorseOwner: [
    { id: 2, purpose: 'TRAINING_SESSION_EVALUATED', title: 'Buổi tập đã được đánh giá', message: 'Buổi tập S-0018 của ngựa Galaxy đã được đánh giá. Điểm 8/10.', link: '/owner/horses/h-galaxy', read: false, createdAt: '2026-10-03T09:30:00' },
  ],
  Groom: [
    { id: 3, purpose: 'TRAINING_PLAN_GUIDE_UPDATED', title: 'Hướng dẫn giáo án đã được cập nhật', message: `<b>Ghi chú của HLV</b>\n${LONG_NOTE}`, link: '/groom/sessions', read: false, createdAt: '2026-10-03T09:00:00' },
  ],
  WarehouseManager: [
    { id: 4, purpose: 'PROTOCOL_STOCK', title: 'Cần kiểm thuốc phác đồ PD-0014', message: 'Bác sĩ Lê Thị Hương gửi phác đồ PD-0014 cho ngựa Bolt. Chẩn đoán: Đau bụng co thắt nhẹ. Vui lòng kiểm kho và phản hồi.', link: '/warehouse', read: false, createdAt: '2026-10-03T10:15:00' },
  ],
};

const readIds = new Set<number>();

const currentRole = () => {
  try {
    return (JSON.parse(localStorage.getItem('horsetrack_user') ?? 'null') as { role?: string } | null)?.role ?? '';
  } catch {
    return '';
  }
};

const rows = () => (SEED[currentRole()] ?? []).map((n) => ({ ...n, read: n.read || readIds.has(n.id) }));

export const mockNotifications = {
  list: () => rows(),
  unread: () => rows().filter((n) => !n.read).length,
  detail: (id: number) => {
    const found = rows().find((n) => n.id === id);
    if (!found) throw new Error(`Không tìm thấy thông báo #${id}`);
    return found;
  },
  markRead: (id: number) => { readIds.add(id); },
  markAllRead: () => rows().forEach((n) => readIds.add(n.id)),
};
