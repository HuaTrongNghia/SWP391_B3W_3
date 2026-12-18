import { expect, test } from '@playwright/test';
import { ACTION_LABEL, actionLabel } from '../src/features/audit-labels';

test('audit actions from the server are shown in Vietnamese', () => {
  expect(actionLabel('REFUND_CONFIRMED')).toBe('Xác nhận đã hoàn tiền');
  expect(actionLabel('ISSUE_NUTRITION_STOCK')).toBe('Xuất kho thức ăn theo thực đơn');
  expect(actionLabel('CREATE_NUTRITION_PLAN')).toBe('Tạo thực đơn dinh dưỡng');
  expect(actionLabel('FINISH_TOURNAMENT')).toBe('Kết thúc giải đấu');
  expect(actionLabel('LOCK_ACCOUNT')).toBe('Khóa tài khoản');
  for (const [code, label] of Object.entries(ACTION_LABEL)) {
    expect(label, code).not.toMatch(/_/);
    expect(label, code).not.toBe(code);
  }
});

test('an unknown audit action still reads in Vietnamese word by word', () => {
  expect(actionLabel('CANCEL_PAYMENT')).toBe('Hủy thanh toán');
  expect(actionLabel('DELETE_SESSION')).toBe('Xóa buổi tập');
  expect(actionLabel('')).toBe('—');
});
