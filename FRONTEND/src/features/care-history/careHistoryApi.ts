import { http } from '../../api/http';
import { be, beData, USE_BACKEND } from '../../api/beClient';
import type { CareTask } from '../../api/groomApi';

export interface CareHistoryItem {
  id: string; title: string; status: 'DONE' | 'SKIPPED'; date: string; time: string; groom: string; stall: string; detail: string[]; completedAt: string;
}
export interface CareHistoryPage { items: CareHistoryItem[]; total: number; totalPages: number }
export const PAGE_SIZE = 20;

interface BeTask {
  taskId: number; title?: string | null; taskType: string; status: 'DONE' | 'SKIPPED'; taskDate?: string | null; scheduledTime?: string | null;
  completedAt?: string | null; instructions?: string | null; warningNote?: string | null; dietNote?: string | null; groomName?: string | null; stallCode?: string | null;
}
const day = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');
const isText = (v?: string | null): v is string => !!v?.trim();

export const careHistoryApi = {
  async page(horseId: string, page: number): Promise<CareHistoryPage> {
    if (USE_BACKEND) {
      const p = await beData<{ content: BeTask[]; totalElements: number; totalPages: number }>(be.get(`/care-tasks/horses/${horseId}/history`, { params: { page, size: PAGE_SIZE } }));
      return {
        total: p.totalElements, totalPages: p.totalPages,
        items: p.content.map((t) => ({
          id: String(t.taskId), title: t.title || t.taskType, status: t.status, date: day(t.taskDate), time: t.scheduledTime?.slice(0, 5) ?? '—',
          groom: t.groomName ?? '—', stall: t.stallCode ?? '—', detail: [t.instructions, t.dietNote, t.warningNote].filter(isText),
          completedAt: t.completedAt ? `${t.completedAt.slice(11, 16)} ${day(t.completedAt)}` : '',
        })),
      };
    }
    const done = (await http.get<CareTask[]>('/tasks')).data.filter((t) => t.horseId === horseId && t.status === 'DONE');
    return {
      total: done.length, totalPages: Math.ceil(done.length / PAGE_SIZE),
      items: done.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((t) => ({
        id: t.id, title: t.title, status: 'DONE' as const, date: t.date, time: t.time, groom: t.groom, stall: t.stall ?? '—',
        detail: [...t.instructions, t.diet, t.note].filter(isText), completedAt: t.doneAt ? `${t.doneAt} ${t.date}` : '',
      })),
    };
  },
};
