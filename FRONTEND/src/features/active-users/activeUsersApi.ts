import { USE_BACKEND, be, beData } from '../../api/beClient';
import { mockPresence } from './mockPresence';

export type DeviceType = 'DESKTOP' | 'MOBILE' | 'TABLET' | 'UNKNOWN';
export interface OnlineDevice { username: string; fullName: string; roleName: string; deviceType: DeviceType; browser: string; os: string; connectedAt: string; lastSeenAt: string }
export interface UserActivity { userId: number; username: string; fullName: string; roleName: string; onlineDevices: number; lastActiveAt: string | null }
export interface Presence {
  onlineUsers: number; onlineDevices: number; totalUsers: number; onlineWindowMinutes: number; trackingSince: string;
  devices: OnlineDevice[]; users: UserActivity[];
}

export const activeUsersApi = {
  current: (): Promise<Presence> => (USE_BACKEND ? beData<Presence>(be.get('/presence')) : Promise.resolve(mockPresence())),
};
