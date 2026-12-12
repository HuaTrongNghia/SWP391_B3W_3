import { expect, test, type Page } from '@playwright/test';
import { signIn, type Role } from './support';

const switchUser = async (page: Page, role: Role, name: string) => {
  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, role, name);
};

test('groom sees 30-minute early start window, unlocks within 30 minutes, locks earlier same-day and clamps 00:15 next-day to 00:00', async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions');
  await page.getByTestId('groom-view-list').click();
  await expect(page.getByTestId('session-window-S-0024')).toHaveText('Được bắt đầu từ 10:30');

  await page.goto('/groom/sessions/S-0024');
  await expect(page.getByTestId('session-start-window')).toHaveText('Được bắt đầu từ 10:30');
  await expect(page.getByTestId('start-session-btn')).toBeEnabled();

  await switchUser(page, 'HeadTrainer', 'Lê Minh Tâm');
  await page.goto('/trainer/schedule');

  await page.getByRole('button', { name: 'Phân công phiên tập' }).click();
  const dialog = page.getByTestId('assign-session-dialog');
  await dialog.getByTestId('assign-zone-select').selectOption('Khu B');
  await dialog.getByTestId('assign-horse-select').selectOption('h-thunder');
  await dialog.getByTestId('assign-track-select').selectOption({ index: 1 });
  const groomSelect = dialog.getByTestId('assign-groom-select');
  if (!(await groomSelect.inputValue())) {
    await groomSelect.selectOption({ label: 'Ngô Văn Sơn · Khu B' });
  }
  await dialog.getByTestId('assign-date-input').fill('2026-10-03');
  await dialog.getByTestId('assign-time-input').fill('15:00');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Phân công phiên tập' }).click();
  await dialog.getByTestId('assign-zone-select').selectOption('Khu B');
  await dialog.getByTestId('assign-horse-select').selectOption('h-thunder');
  await dialog.getByTestId('assign-track-select').selectOption({ index: 1 });
  if (!(await groomSelect.inputValue())) {
    await groomSelect.selectOption({ label: 'Ngô Văn Sơn · Khu B' });
  }
  await dialog.getByTestId('assign-date-input').fill('2026-10-04');
  await dialog.getByTestId('assign-time-input').fill('00:15');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toBeHidden();

  await switchUser(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions');
  await page.getByTestId('groom-view-list').click();

  const afternoonRow = page.locator('tbody tr', { hasText: '15:00' });
  await expect(afternoonRow).toContainText('Được bắt đầu từ 14:30');
  await expect(afternoonRow.locator('a.ht-more')).toContainText('Xem');
  await afternoonRow.locator('a.ht-more').click();
  await expect(page.getByTestId('session-start-window')).toHaveText('Được bắt đầu từ 14:30');
  await expect(page.getByTestId('start-session-btn')).toBeDisabled();

  await page.goto('/groom/sessions');
  await page.getByTestId('groom-view-list').click();
  await page.getByRole('tab', { name: /Sắp tới/ }).click();
  const earlyMorningRow = page.locator('tbody tr', { hasText: '00:15' });
  await expect(earlyMorningRow).toContainText('Được bắt đầu từ 00:00');
  await earlyMorningRow.locator('a.ht-more').click();
  await expect(page.getByTestId('session-start-window')).toHaveText('Được bắt đầu từ 00:00 ngày 04/10/2026 — chỉ bắt đầu đúng ngày.');
  await expect(page.getByTestId('start-session-btn')).toBeDisabled();
});
