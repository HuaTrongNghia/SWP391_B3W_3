import { DEMO_NOW, http } from '../../api/http';
import { be, beData, USE_BACKEND } from '../../api/beClient';
import { invalidate } from '../../api/hybridAdapter';
import { addAudit, type Actor } from '../../api/managerApi';
import type { Stall } from '../../api/trainerApi';
import { zoneLabel } from '../zone-label';

export type StallRow = Stall & { beId?: number; beZone?: string; monthlyFee?: number | null };
export interface ZoneGroom { id: string; beId?: number; name: string; zones: string[]; emailConfirmed?: boolean }
export interface TransferInput { stallId: string; groomId: string; note: string }
export interface TransferResult { oldStallCode: string; newStallCode: string; transferredTaskCount: number }
export const NOTE_MAX = 500;

interface MockHorse { id: string; stall: string }
interface MockTask { id: string; horseId: string | null; status: string; type?: string; date?: string }

export const cleanerFor = (grooms: ZoneGroom[], stall: StallRow) =>
  grooms.filter((g) => g.emailConfirmed !== false && g.zones.includes(stall.zone)).sort((a, b) => Number(a.beId ?? a.id) - Number(b.beId ?? b.id))[0];

export const eligibleGrooms = (grooms: ZoneGroom[], target?: StallRow) =>
  (target ? grooms.filter((g) => g.emailConfirmed !== false && g.zones.includes(target.zone)) : []);

export const freeStalls = (stalls: StallRow[], current: StallRow) =>
  stalls.filter((s) => s.id !== current.id && !s.horseId && s.status === 'CLEAN');

export const transferProblem = (input: TransferInput, target: StallRow | undefined, grooms: ZoneGroom[]) => {
  if (!target) return 'Chọn chuồng đích.';
  if (!grooms.length) return `${zoneLabel(target.zone)} chưa có Mã phu đang hoạt động và đã xác nhận tài khoản.`;
  if (grooms.length > 1 && !input.groomId) return `${zoneLabel(target.zone)} có nhiều Mã phu, hãy chọn người tiếp nhận.`;
  if (input.note.trim().length > NOTE_MAX) return `Ghi chú tối đa ${NOTE_MAX} ký tự.`;
  return '';
};

export const transferApi = {
  async load() {
    const [stalls, grooms] = await Promise.all([http.get<StallRow[]>('/stalls'), http.get<ZoneGroom[]>('/grooms')]);
    return { stalls: stalls.data, grooms: grooms.data };
  },

  async transfer(current: StallRow, input: TransferInput, all: { stalls: StallRow[]; grooms: ZoneGroom[] }, actor: Actor): Promise<TransferResult> {
    const target = freeStalls(all.stalls, current).find((s) => s.id === input.stallId);
    const eligible = eligibleGrooms(all.grooms, target);
    const problem = transferProblem(input, target, eligible);
    if (problem || !target || !current.horseId) throw new Error(problem || 'Chuồng này không có ngựa để chuyển.');
    const groom = eligible.find((g) => g.id === input.groomId) ?? eligible[0];
    const note = input.note.trim();
    if (USE_BACKEND) {
      const result = await beData<TransferResult>(be.put(`/horses/${current.horseId}/stall`, {
        stallId: target.beId, groomId: input.groomId ? Number(groom.beId ?? groom.id) : undefined, note: note || undefined,
      }));
      invalidate('stalls', 'horses', 'tasks', 'registrations');
      return result;
    }
    const cleaner = cleanerFor(all.grooms, current);
    if (!cleaner) throw new Error(`${zoneLabel(current.zone)} chưa có Mã phu để dọn chuồng ${current.id}. Phân công Mã phu cho khu này trước khi chuyển ngựa.`);
    const allTasks = (await http.get<MockTask[]>('/tasks')).data;
    const open = allTasks.filter((t) => t.horseId === current.horseId && t.status === 'TODO');
    const tasks = open.filter((t) => t.type !== 'CLEAN');
    for (const t of open.filter((x) => x.type === 'CLEAN')) await http.patch(`/tasks/${t.id}`, { status: 'SKIPPED' });
    await http.patch<MockHorse>(`/horses/${current.horseId}`, { stall: target.id });
    await http.patch(`/stalls/${current.id}`, { horseId: null, horse: null, status: 'NEEDS_CLEANING' });
    await http.patch(`/stalls/${target.id}`, { horseId: current.horseId, horse: current.horse });
    for (const t of tasks) await http.patch(`/tasks/${t.id}`, { groom: groom.name, stall: target.id, zone: target.zone });
    const taskNo = allTasks.reduce((m, x) => Math.max(m, Number(x.id.replace(/\D/g, '')) || 0), 0) + 1;
    await http.post('/tasks', {
      id: `TK-${String(taskNo).padStart(4, '0')}`, date: DEMO_NOW.date, groom: cleaner.name, zone: current.zone, type: 'CLEAN', title: 'Dọn chuồng',
      horseId: null, horse: null, stall: current.id, time: DEMO_NOW.time, sla: DEMO_NOW.time, status: 'TODO', doneAt: null, note: '', photo: null,
      instructions: [`Dọn chuồng ${current.id} sau khi ${current.horse} chuyển sang ${target.id}.`],
    });
    await addAudit(actor, { action: 'TRANSFER_HORSE_STALL', label: 'Chuyển chuồng', object: `${current.horse} · ${groom.name}`, area: 'reg', from: current.id, to: target.id, reason: note || undefined });
    return { oldStallCode: current.id, newStallCode: target.id, transferredTaskCount: tasks.length };
  },
};
