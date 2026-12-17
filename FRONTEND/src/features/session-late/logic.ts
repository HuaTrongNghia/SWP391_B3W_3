import { vnClock } from '../../api/groomApi';
import type { SessionStatus } from '../../api/trainerApi';

export const LATE_AFTER_MINUTES = 45;
const UNFINISHED: SessionStatus[] = ['SCHEDULED', 'IN_PROGRESS', 'RESUMED', 'PAUSED_PENDING_TRAINER'];

const minuteOf = (date: string, time: string) => {
  const day = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const hour = time.match(/^(\d{2}):(\d{2})/);
  return day && hour ? Date.UTC(+day[3], +day[2] - 1, +day[1], +hour[1], +hour[2]) / 60_000 : null;
};

export const minutesLate = (date: string, time: string, clock = vnClock()) => {
  const start = minuteOf(date, time);
  const now = minuteOf(clock.date, clock.time);
  return start === null || now === null ? 0 : Math.max(0, now - start - LATE_AFTER_MINUTES);
};

export const lateLabel = (minutes: number) => {
  if (minutes <= 0) return '';
  if (minutes < 60) return `Trễ ${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return `Trễ ${Math.floor(hours / 24)} ngày`;
  return `Trễ ${hours} giờ${minutes % 60 ? ` ${minutes % 60} phút` : ''}`;
};

export const sessionLateText = (s: { date: string; time: string; status: SessionStatus }) =>
  (UNFINISHED.includes(s.status) ? lateLabel(minutesLate(s.date, s.time)) : '');
