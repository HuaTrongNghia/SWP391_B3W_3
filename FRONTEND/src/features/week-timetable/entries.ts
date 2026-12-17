import type { CareTask } from '../../api/groomApi/types';
import { SESSION_LABEL, type TrainingSession } from '../../api/trainerApi';
import { sessionLateText } from '../session-late';
import type { TimetableEntry } from './types';

const TASK_TITLE: Record<CareTask['type'], string> = { FEED: 'Cho ăn', CLEAN: 'Dọn chuồng', GROOM: 'Chải lông', COOL: 'Chườm lạnh', OTHER: 'Việc khác' };

export const sessionEntry = (s: TrainingSession, who: 'groom' | 'trainer'): TimetableEntry => ({
  key: `s-${s.id}`,
  date: s.date,
  time: s.time,
  kind: 'session',
  title: s.horseName,
  lines: [s.label, s.track, who === 'trainer' ? `Mã phu ${s.groom || '—'}` : ''].filter(Boolean),
  status: { label: SESSION_LABEL[s.status][0], tone: SESSION_LABEL[s.status][1] },
  late: sessionLateText(s),
  alert: s.status === 'PAUSED_PENDING_TRAINER' || !!sessionLateText(s),
});

export const taskEntry = (t: CareTask, target: string): TimetableEntry => ({
  key: `t-${t.id}`,
  date: t.date,
  time: t.time,
  kind: 'task',
  title: t.title || TASK_TITLE[t.type],
  lines: [target],
  status: t.status === 'DONE' ? { label: 'Đã xong', tone: 'success' } : { label: 'Chưa làm', tone: 'neutral' },
  alert: !!t.warning && t.status !== 'DONE',
});
