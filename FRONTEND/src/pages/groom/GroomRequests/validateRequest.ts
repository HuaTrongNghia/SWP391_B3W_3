import { isDate } from '../../../api/vetApi/dates';

export const MAX_REQUEST_QTY = 10_000;

const dayKey = (date: string) => date.split('/').reverse().join('');

export interface RequestDraft { itemId: string; qty: string; reason: string; neededBy: string }

export const requestProblem = ({ itemId, qty, reason, neededBy }: RequestDraft, today: string): string | null => {
  if (!itemId) return 'Hãy chọn vật tư cần yêu cầu.';
  if (!/^\d+$/.test(qty.trim()) || Number(qty) < 1) return 'Số lượng phải là số nguyên ≥ 1.';
  if (Number(qty) > MAX_REQUEST_QTY) return `Số lượng mỗi yêu cầu tối đa ${MAX_REQUEST_QTY.toLocaleString('vi-VN')}.`;
  if (!isDate(neededBy.trim())) return 'Ngày cần không hợp lệ. Nhập theo dạng dd/mm/yyyy.';
  if (dayKey(neededBy.trim()) < dayKey(today)) return 'Ngày cần không được ở trong quá khứ.';
  if (!reason.trim()) return 'Hãy nhập lý do yêu cầu.';
  return null;
};
