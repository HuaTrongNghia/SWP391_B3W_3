import { be, beData, USE_BACKEND, type ApiResponse } from '../../api/beClient';
import { invalidate } from '../../api/hybridAdapter';

export type DeletionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type DeletionFilter = DeletionStatus | 'ALL';

export interface DeletionRequest {
  requestId: number; horseId: number; horseName: string; ownerId: number; reason: string; status: DeletionStatus;
  requestedAt?: string | null; decidedBy?: string | number | null; decidedAt?: string | null; decisionNote?: string | null;
}

export interface DeletionPage { content: DeletionRequest[]; number: number; size: number; totalElements: number; totalPages: number }

export const REASON_MIN = 5;
export const REASON_MAX = 1000;
export const DELETION_STATUS_LABEL: Record<DeletionStatus, [string, 'warning' | 'success' | 'danger']> = {
  PENDING: ['Chờ duyệt', 'warning'], APPROVED: ['Đã duyệt xóa', 'success'], REJECTED: ['Bị từ chối', 'danger'],
};

export const reasonError = (reason: string) => {
  const n = reason.trim().length;
  return n < REASON_MIN ? `Lý do ít nhất ${REASON_MIN} ký tự.` : n > REASON_MAX ? `Lý do tối đa ${REASON_MAX} ký tự.` : '';
};

const mockRows: DeletionRequest[] = [];
const mockPage = (status: DeletionFilter, page: number, size: number): DeletionPage => {
  const rows = mockRows.filter((r) => status === 'ALL' || r.status === status).sort((a, b) => b.requestId - a.requestId);
  return { content: rows.slice(page * size, page * size + size), number: page, size, totalElements: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / size)) };
};
const mockDecide = (requestId: number, status: DeletionStatus, reason: string) => {
  const row = mockRows.find((r) => r.requestId === requestId);
  if (!row) throw new Error('Không tìm thấy yêu cầu.');
  if (row.status !== 'PENDING') throw new Error('Yêu cầu đã được xử lý.');
  Object.assign(row, { status, decisionNote: reason.trim(), decidedAt: new Date().toISOString() });
  return { ...row };
};

const guard = (reason: string) => {
  const why = reasonError(reason);
  if (why) throw new Error(why);
};

export const horseDeletionApi = {
  async list(status: DeletionFilter, page = 0, size = 10): Promise<DeletionPage> {
    if (!USE_BACKEND) return mockPage(status, page, size);
    const params = { page, size, ...(status === 'ALL' ? {} : { status }) };
    return beData(be.get<ApiResponse<DeletionPage>>('/horses/deletion-requests', { params }));
  },

  async request(horse: { id: string; name: string }, reason: string): Promise<DeletionRequest> {
    guard(reason);
    if (!USE_BACKEND) {
      if (mockRows.some((r) => String(r.horseId) === horse.id && r.status === 'PENDING')) throw new Error('Ngựa này đã có yêu cầu xóa đang chờ duyệt.');
      const row: DeletionRequest = { requestId: mockRows.length + 1, horseId: Number(horse.id) || mockRows.length + 1, horseName: horse.name, ownerId: 0, reason: reason.trim(), status: 'PENDING', requestedAt: new Date().toISOString() };
      mockRows.push(row);
      return { ...row };
    }
    const data = await beData(be.post<ApiResponse<DeletionRequest>>(`/horses/${horse.id}/deletion-requests`, { reason: reason.trim() }));
    invalidate('horses');
    return data;
  },

  async approve(requestId: number, reason: string): Promise<DeletionRequest> {
    guard(reason);
    if (!USE_BACKEND) return mockDecide(requestId, 'APPROVED', reason);
    const data = await beData(be.put<ApiResponse<DeletionRequest>>(`/horses/deletion-requests/${requestId}/approve`, { reason: reason.trim() }));
    invalidate('horses', 'stalls', 'trainingPlans', 'trainingSessions', 'tasks');
    return data;
  },

  async reject(requestId: number, reason: string): Promise<DeletionRequest> {
    guard(reason);
    if (!USE_BACKEND) return mockDecide(requestId, 'REJECTED', reason);
    const data = await beData(be.put<ApiResponse<DeletionRequest>>(`/horses/deletion-requests/${requestId}/reject`, { reason: reason.trim() }));
    invalidate('horses');
    return data;
  },
};

export const stamp = (iso?: string | null) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : iso ?? '—';
};
