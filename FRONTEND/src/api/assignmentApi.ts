import { be, beData, USE_BACKEND, type ApiResponse } from './beClient';

export interface AssignmentRequest {
  requestId: number;
  requestType: string;
  targetUserId: number;
  targetName?: string | null;
  horseId?: number | null;
  horseName?: string | null;
  previousName?: string | null;
  barnZone?: string | null;
  previousZone?: string | null;
}

const onlyGroomZones = (rows: AssignmentRequest[] | null) => (rows ?? []).filter((r) => r.requestType === 'GROOM_ZONE');

export const assignmentApi = {
  mine: () => (USE_BACKEND ? beData(be.get<ApiResponse<AssignmentRequest[]>>('/assignments/mine')).then(onlyGroomZones) : Promise.resolve([] as AssignmentRequest[])),
  pending: () => beData(be.get<ApiResponse<AssignmentRequest[]>>('/assignments/pending')).then(onlyGroomZones).catch(() => [] as AssignmentRequest[]),
  accept: (id: number) => be.put(`/assignments/${id}/accept`),
  reject: (id: number, reason: string) => be.put(`/assignments/${id}/reject`, { reason }),
};

export const assignmentText = (r: AssignmentRequest) => {
  if (r.barnZone) return `Nhận khu ${r.barnZone}${r.previousZone ? ` (hiện tại: ${r.previousZone})` : ''}.`;
  return `Bỏ khu chăm sóc${r.previousZone ? ` ${r.previousZone}` : ''}.`;
};
