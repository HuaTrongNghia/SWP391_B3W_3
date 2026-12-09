import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the manager moves a horse to a clean empty stall and the old stall needs cleaning', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.getByTestId('nav-manager-stable').click();
  await page.getByTestId('stall-A-01').click();
  await page.getByTestId('stall-transfer-btn').click();
  await expect(page.getByTestId('stall-transfer-target').locator('option')).toHaveCount(2);
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('stall-transfer-dialog')).toContainText('Chọn chuồng đích');
  await page.getByTestId('stall-transfer-target').selectOption('B-06');
  await expect(page.getByTestId('stall-transfer-auto-groom')).toContainText('Ngô Văn Sơn');
  await page.getByTestId('stall-transfer-note').fill('Bàn giao sang khu B');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('từ A-01 sang B-06');
  await expect(page.getByTestId('stall-A-01')).toContainText('Cần dọn');
  await expect(page.getByTestId('manager-stall-detail')).toContainText('Galaxy');

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/stable');
  await page.getByRole('button', { name: /B-06/ }).click();
  await expect(page.getByTestId('care-history')).toBeVisible();
});

test('moving a horse gives the old zone groom a cleaning job for the empty stall', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.getByTestId('nav-manager-stable').click();
  await page.getByTestId('stall-A-01').click();
  await page.getByTestId('stall-transfer-btn').click();
  await expect(page.getByTestId('stall-transfer-dialog')).toContainText('Mã phu khu cũ được giao việc dọn');
  await page.getByTestId('stall-transfer-target').selectOption('B-06');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('stall-A-01')).toContainText('Cần dọn');

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'Groom', 'Phạm Văn Toàn');
  await expect(page.getByTestId('task-target-TK-0325')).toHaveText('— Chuồng A-01');
  await page.getByTestId('task-done-TK-0325').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('task-done-TK-0325')).toHaveAttribute('aria-checked', 'true');
  await page.goto('/groom/stable');
  await expect(page.getByRole('button', { name: /A-01/ })).toContainText('Sạch');
});
