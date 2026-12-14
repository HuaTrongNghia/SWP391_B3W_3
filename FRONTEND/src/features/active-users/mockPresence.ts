import type { Presence } from './activeUsersApi';

const minutesAgo = (now: number, minutes: number) => new Date(now - minutes * 60_000).toISOString();

export const mockPresence = (): Presence => {
  const now = Date.now();
  return {
    onlineUsers: 2, onlineDevices: 3, totalUsers: 4, onlineWindowMinutes: 3, trackingSince: minutesAgo(now, 180),
    devices: [
      { username: 'quanly', fullName: 'Quản lý CLB', roleName: 'Club Manager', deviceType: 'DESKTOP', browser: 'Chrome', os: 'Windows', connectedAt: minutesAgo(now, 25), lastSeenAt: minutesAgo(now, 0) },
      { username: 'hlv', fullName: 'Lê Minh Tâm', roleName: 'Trainer', deviceType: 'MOBILE', browser: 'Safari', os: 'iOS', connectedAt: minutesAgo(now, 12), lastSeenAt: minutesAgo(now, 1) },
      { username: 'hlv', fullName: 'Lê Minh Tâm', roleName: 'Trainer', deviceType: 'DESKTOP', browser: 'Edge', os: 'Windows', connectedAt: minutesAgo(now, 90), lastSeenAt: minutesAgo(now, 2) },
    ],
    users: [
      { userId: 1, username: 'quanly', fullName: 'Quản lý CLB', roleName: 'Club Manager', onlineDevices: 1, lastActiveAt: minutesAgo(now, 0) },
      { userId: 2, username: 'hlv', fullName: 'Lê Minh Tâm', roleName: 'Trainer', onlineDevices: 2, lastActiveAt: minutesAgo(now, 1) },
      { userId: 3, username: 'groom', fullName: 'Ngô Văn Sơn', roleName: 'Groom', onlineDevices: 0, lastActiveAt: minutesAgo(now, 300) },
      { userId: 4, username: 'kho', fullName: 'Phạm Thị Kho', roleName: 'Warehouse Manager', onlineDevices: 0, lastActiveAt: null },
    ],
  };
};
