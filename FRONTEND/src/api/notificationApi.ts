import { be, beData, USE_BACKEND, type ApiResponse } from './beClient';
import { mockNotifications } from '../features/notification-detail/mockNotifications';

export interface AppNotification {
  id: number;
  purpose: string;
  title: string;
  message: string;
  link?: string | null;
  read: boolean;
  createdAt?: string | null;
}

interface Page<T> {
  content: T[];
  totalElements: number;
  number: number;
  size: number;
}

export const notificationApi = {
  list: (page = 0, size = 20) =>
    USE_BACKEND
      ? beData(be.get<ApiResponse<Page<AppNotification>>>('/notifications', { params: { page, size } }))
      : Promise.resolve({ content: mockNotifications.list(), totalElements: mockNotifications.list().length, number: 0, size }),

  detail: async (id: number) =>
    USE_BACKEND
      ? beData(be.get<ApiResponse<AppNotification>>(`/notifications/${id}`))
      : mockNotifications.detail(id),

  unreadCount: () =>
    USE_BACKEND
      ? beData(be.get<ApiResponse<{ count: number }>>('/notifications/unread-count')).then((d) => d?.count ?? 0)
      : Promise.resolve(mockNotifications.unread()),

  markRead: async (id: number): Promise<void> => {
    if (USE_BACKEND) await be.put(`/notifications/${id}/read`);
    else mockNotifications.markRead(id);
  },

  markAllRead: async (): Promise<void> => {
    if (USE_BACKEND) await be.put('/notifications/read-all');
    else mockNotifications.markAllRead();
  },
};
