import { expect, test } from '@playwright/test';
import type { NutritionStockRequest } from '../src/api/warehouseApi/nutritionApi';
import { activePlanOptions, planIdProblem, requestOfDay } from '../src/features/feed-request-prepare/logic';
import { daySupplyStatus, plannedMeals } from '../src/features/nutrition-plan/feedSupply';
import type { MealType } from '../src/features/nutrition-plan/logic';
import { signIn } from './support';

const TODAY = '2026-12-18';
const ALL: MealType[] = ['MORNING', 'NOON', 'EVENING'];
const statuses = (time: string, titles: string[] = [], day = TODAY) =>
  plannedMeals(ALL, titles, day, { dayIso: TODAY, time }).map((m) => `${m.meal}:${m.status}`);

test('bữa quá 90 phút là hết thời hạn, bữa còn hạn mới chờ kho', () => {
  expect(statuses('17:20')).toEqual(['MORNING:EXPIRED', 'NOON:EXPIRED', 'EVENING:WAITING']);
  expect(statuses('18:30')).toEqual(['MORNING:EXPIRED', 'NOON:EXPIRED', 'EVENING:WAITING']);
  expect(statuses('18:31')).toEqual(['MORNING:EXPIRED', 'NOON:EXPIRED', 'EVENING:EXPIRED']);
  expect(statuses('18:31', [], '2026-12-19')).toEqual(['MORNING:WAITING', 'NOON:WAITING', 'EVENING:WAITING']);
  expect(statuses('06:00', [], '2026-12-17').every((s) => s.endsWith('EXPIRED'))).toBe(true);
});

test('bữa đã có việc thật thì không lặp lại ở danh sách dự kiến', () => {
  expect(statuses('08:00', ['Cho ăn bữa sáng - O Long', 'Cho ăn bữa tối - O Long'])).toEqual(['NOON:WAITING']);
});

test('trạng thái cấp phát hôm nay tách khỏi ngày mai', () => {
  const none = { waitingToday: false, issuedToday: false, issuedTomorrow: false, appliesTomorrow: true };
  expect(daySupplyStatus({ ...none, waitingToday: true, issuedTomorrow: true })).toBe('WAITING');
  expect(daySupplyStatus({ ...none, issuedToday: true })).toBe('ISSUED');
  expect(daySupplyStatus({ ...none, issuedTomorrow: true })).toBe('ISSUED_TOMORROW');
  expect(daySupplyStatus(none)).toBe('WAITING_TOMORROW');
  expect(daySupplyStatus({ ...none, appliesTomorrow: false })).toBe('EXPIRED');
});

test('kho chọn thực đơn đang áp dụng và so phiếu theo mã thực đơn cùng ngày sử dụng', () => {
  const row = (planId: number, date: string, status: string, planStatus = 'ACTIVE'): NutritionStockRequest =>
    ({ planId, date, status, planStatus, horseName: 'O Long', stallCode: 'B-03', lines: [] });
  const rows = [row(16, '2026-12-19', 'ISSUED'), row(17, '2026-12-19', 'CANCELLED', 'CANCELLED'), row(18, TODAY, 'CANCELLED'), row(18, '2026-12-19', 'PENDING')];
  expect(activePlanOptions(rows).map((o) => o.planId)).toEqual([18, 16]);
  expect(requestOfDay(rows, 16, TODAY)).toBeUndefined();
  expect(requestOfDay(rows, 18, TODAY)).toBeUndefined();
  expect(requestOfDay(rows, 16, '2026-12-19')?.status).toBe('ISSUED');
  expect(planIdProblem('')).not.toBe('');
  expect(planIdProblem('18')).toBe('');
});

test('kho mở hộp lập phiếu còn thiếu, thiếu mã thực đơn thì báo lỗi', async ({ page }) => {
  await signIn(page, 'WarehouseManager');
  await page.getByTestId('nav-warehouse-nutrition').click();
  await page.getByTestId('feed-prepare-btn').click();
  const dialog = page.getByTestId('feed-prepare-dialog');
  await expect(dialog.getByTestId('feed-prepare-plan-id')).toBeVisible();
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toContainText('Nhập mã thực đơn là số');
});
