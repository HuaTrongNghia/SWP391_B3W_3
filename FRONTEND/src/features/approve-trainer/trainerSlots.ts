import { be, USE_BACKEND } from '../../api/beClient';
import { http } from '../../api/http';
import { invalidate } from '../../api/hybridAdapter';
import { MAX_TRAINER_HORSES, addAudit, managerApi, type Actor, type Registration } from '../../api/managerApi';

export interface TrainerSlot { id: string; name: string; assigned: number; limit: number; confirmed: boolean }

const mockAssigned = async () => {
  const [horses, regs] = await Promise.all([
    http.get<{ trainerId?: string }[]>('/horses'),
    http.get<(Registration & { trainerId?: string })[]>('/registrations'),
  ]);
  const ids = [...horses.data, ...regs.data.filter((r) => r.status === 'Approved')].map((x) => x.trainerId);
  return (trainerId: string) => ids.filter((id) => id === trainerId).length;
};

export const loadTrainerSlots = async (): Promise<TrainerSlot[]> => {
  if (USE_BACKEND) invalidate('users');
  const [users, countOf] = await Promise.all([managerApi.getUsers(), USE_BACKEND ? Promise.resolve(null) : mockAssigned()]);
  return users.filter((u) => u.role === 'HeadTrainer' && u.status !== 'LOCKED')
    .map((u) => ({ id: u.id, name: u.fullName, assigned: countOf ? countOf(u.id) : u.horsesAssigned ?? 0, limit: u.horseLimit ?? MAX_TRAINER_HORSES, confirmed: u.emailConfirmed !== false }))
    .sort((a, b) => a.assigned - b.assigned || a.name.localeCompare(b.name, 'vi'));
};

export const trainerProblem = (t: TrainerSlot) => {
  if (t.assigned >= t.limit) return `Không thể phân công: HLV ${t.name} đã được phân công đủ ${t.assigned}/${t.limit} con ngựa. Hãy chọn HLV khác.`;
  if (!t.confirmed) return `Không thể phân công: HLV ${t.name} chưa xác nhận tài khoản qua email. Hãy chọn HLV khác.`;
  return null;
};

export const ensureTrainerFree = async (trainerId: string) => {
  const fresh = (await loadTrainerSlots()).find((t) => t.id === trainerId);
  if (!fresh) throw new Error('HLV vừa chọn không còn nhận ngựa được. Đóng hộp này, mở lại rồi chọn HLV khác.');
  const problem = trainerProblem(fresh);
  if (problem) throw new Error(problem);
};

export const assignApprovedHorse = async (reg: Registration, trainer: TrainerSlot, actor: Actor) => {
  if (USE_BACKEND) {
    try {
      await be.put(`/horses/${reg.beId}/assign-trainer`, { trainerId: Number(trainer.id) });
    } finally {
      invalidate('horses', 'users', 'registrations', 'auditLogs');
    }
    return;
  }
  await http.patch(`/registrations/${reg.id}`, { trainerId: trainer.id });
  await addAudit(actor, { action: 'ASSIGN_TRAINER_HORSES', label: 'Phân công ngựa cho HLV trưởng', object: trainer.name, area: 'acct', from: `${trainer.assigned} ngựa`, to: `${trainer.assigned + 1} ngựa`, reason: `Phân công ${reg.horse.name} khi phê duyệt hồ sơ` });
};
