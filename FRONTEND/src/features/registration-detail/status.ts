import type { Registration } from '../../api/managerApi';
import { PATH, toPath } from '../../routers/routerPath';

export type OwnerRegistration = Registration & { horseId?: string };

export const REGISTRATION_STATUS: Record<Registration['status'], [string, 'warning' | 'success' | 'danger']> = {
  Pending: ['Chờ duyệt', 'warning'], Approved: ['Đã duyệt', 'success'], Rejected: ['Bị từ chối', 'danger'],
};

export const canResubmit = (r: Registration) => r.status === 'Rejected' && r.decidedNote === 'Cho phép nộp lại';

export const rejectReason = (r: Registration) => r.history.find((h) => h.tone === 'danger')?.text.replace(/^từ chối( · cho phép nộp lại)?: /, '') ?? r.firstIssue;

export const registrationSummary = (r: Registration) => `${r.horse.breed} · ${r.horse.sex === '♂' ? 'Đực' : 'Cái'} · ${r.horse.age} tuổi`;

export const registrationDetailPath = (r: OwnerRegistration) => (r.status === 'Approved' && r.horseId
  ? toPath(PATH.owner.horse, { id: r.horseId })
  : toPath(PATH.owner.registration, { id: r.id }));
