import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the trainer edits a profile row in place while fixed rows stay locked', async ({ page }) => {
  await signIn(page, 'HeadTrainer');
  const links = page.getByTestId('sidebar').locator('a');
  await expect(links.last()).toHaveAttribute('data-testid', 'nav-my-profile');
  const boxes = await Promise.all([links.nth(-2).boundingBox(), links.last().boundingBox()]);
  expect(boxes[1]!.y - boxes[0]!.y).toBeLessThan(120);
  await page.getByTestId('nav-my-profile').click();

  for (const key of ['fullname', 'phone', 'license', 'experience']) await expect(page.getByTestId(`profile-edit-${key}`)).toBeVisible();
  await expect(page.locator('dd.is-locked')).toHaveCount(4);
  await expect(page.locator('dd.is-locked button, dd.is-locked input')).toHaveCount(0);

  await page.getByTestId('profile-edit-experience').click();
  await page.getByTestId('profile-experience').fill('99');
  await page.getByTestId('profile-save').click();
  await expect(page.getByTestId('profile-save-error')).toContainText('từ 0 đến 60');
  await page.getByTestId('profile-experience').fill('8');
  await page.getByTestId('profile-save').click();
  await expect(page.getByTestId('profile-row-experience')).toContainText('8 năm');

  await page.getByTestId('profile-edit-phone').click();
  await page.getByTestId('profile-phone').fill('0900');
  await page.getByTestId('profile-cancel').click();
  await expect(page.getByTestId('profile-row-phone')).not.toHaveText('0900');
});

test('a session unfinished 45 minutes after its start is reported late with its head trainer', async ({ page }) => {
  await signIn(page, 'HeadTrainer');
  await page.goto('/trainer/schedule');
  await expect(page.getByTestId('tt-late-s-S-0022')).toHaveText('Trễ 46 phút');
  await expect(page.getByTestId('tt-late-s-S-0021')).toHaveCount(0);
  await page.getByTestId('late-session-S-0022').click();
  const sheet = page.getByTestId('tt-detail-dialog');
  await expect(sheet.getByTestId('tt-session-trainer')).toHaveText('Trần Đức Hùng');
  await expect(sheet.getByTestId('session-late-badge')).toHaveText('Trễ 46 phút');
});

test('the groom sees the head trainer and the late label', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions');
  await expect(page.getByTestId('tt-late-s-S-0022')).toBeVisible();
  await expect(page.getByTestId('tt-late-s-S-0024')).toHaveCount(0);
  await page.getByTestId('tt-entry-s-S-0024').click();
  await expect(page.getByTestId('tt-session-trainer')).toHaveText('Lê Minh Tâm');
});

test('session metrics are a fixed mandatory list', async ({ page }) => {
  await signIn(page, 'HeadTrainer');
  await page.goto('/trainer/schedule');
  await page.getByRole('button', { name: /Phân công phiên tập/ }).click();
  const metrics = page.getByTestId('assign-metrics');
  await expect(metrics).toContainText('Chỉ số bắt buộc ghi nhận');
  await expect(metrics.getByRole('listitem')).toHaveCount(3);
  await expect(page.getByTestId('assign-session-dialog').getByRole('checkbox')).toHaveCount(0);
});

test('stock-in fills lot and voucher by itself while adjusting still needs a reason', async ({ page }) => {
  await signIn(page, 'WarehouseManager');
  const openMove = async () => page.getByRole('row').filter({ hasText: 'VT-0003' }).getByRole('button', { name: /Cập nhật tồn/ }).click();
  await openMove();
  await expect(page.getByTestId('stock-lot')).toHaveValue('LO-261003-1031');
  await expect(page.getByTestId('mv-note')).toHaveValue('Phiếu nhập PN-261003-1031');
  await page.getByTestId('stock-qty').fill('5');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('Firocoxib');
  await page.goto('/warehouse/log');
  await expect(page.getByText('lô LO-261003-1031')).toBeVisible();

  await page.goto('/warehouse');
  await openMove();
  await page.getByRole('dialog').getByRole('button', { name: /Điều chỉnh/ }).or(page.getByRole('dialog').getByRole('radio', { name: /Điều chỉnh/ })).first().click();
  await expect(page.locator('#mv-note')).toHaveValue('');
  await expect(page.getByTestId('stock-lot')).toHaveCount(0);
});

test('the warehouse bell shows a protocol sent by the vet and opens the dispensing list', async ({ page }) => {
  await signIn(page, 'WarehouseManager');
  await page.getByTestId('notifications-btn').click();
  await page.getByTestId('notification-4').click();
  await expect(page.getByTestId('notification-dialog')).toContainText('PD-0014');
  await page.getByTestId('notification-open-link').click();
  await expect(page).toHaveURL(/\/warehouse\/medical$/);
});

test('the manager sees the newest plans first with their head trainer', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.goto('/manager/training');
  const trainers = page.locator('[data-testid^="admin-plan-trainer-"]');
  await expect(trainers.first()).toHaveAttribute('data-testid', 'admin-plan-trainer-KH-0017');
  await expect(trainers.first()).toHaveText('Lê Minh Tâm');
  await expect(trainers.last()).toHaveAttribute('data-testid', 'admin-plan-trainer-KH-0009');
});
