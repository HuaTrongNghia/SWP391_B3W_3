import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('an incident outside a session goes to the vet', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/incidents');
  await page.getByTestId('incident-horse-select').selectOption('h-wind');
  await expect(page.getByTestId('incident-submit')).toHaveText('Gửi cho bác sĩ thú y');
  await page.getByRole('button', { name: 'Đi khập khiễng' }).click();
  await page.locator('#ic-note').fill('Khập khiễng chân trước bên trái.');
  await page.getByTestId('incident-submit').click();
  await expect(page.getByTestId('toast')).toContainText('Đã gửi cho Bác sĩ thú y — ca C-');
});

test('an incident during a session goes to the trainer only, who sees the reason', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/incidents');
  await page.getByTestId('incident-horse-select').selectOption('h-wind');
  await page.getByTestId('incident-horse-select').selectOption('h-flash');
  await expect(page.getByTestId('incident-submit')).toHaveText('Gửi cho HLV trưởng');
  await page.getByRole('button', { name: 'Đi khập khiễng' }).click();
  await page.locator('#ic-note').fill('Khập khiễng trong lúc tập.');
  await page.getByTestId('incident-submit').click();
  await expect(page.getByTestId('toast')).toContainText('Đã gửi sự cố cho HLV trưởng');
  await expect(page.getByTestId('incident-waiting-trainer')).toContainText('Khập khiễng trong lúc tập');

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.goto('/trainer/sessions/S-0022');
  await expect(page.getByTestId('session-paused-reason')).toContainText('Mã phu báo sự cố');
  await expect(page.getByText(/phiên tập tạm dừng|tự tiếp tục/i)).toHaveCount(0);
});

test('a heart rate below the safe range is flagged like one above it', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await page.getByTestId('start-session-btn').click();
  await page.locator('#rd-hr').fill('55');
  await page.locator('#rd-sp').fill('20');
  await page.getByRole('button', { name: 'Ghi chỉ số' }).click();
  await expect(page.locator('td', { hasText: '55 bpm' })).toBeVisible();
  await expect(page.getByText('Nhịp tim thấp', { exact: true })).toHaveCount(0);
  await page.locator('#rd-hr').fill('54');
  await page.locator('#rd-sp').fill('20');
  await page.getByRole('button', { name: 'Ghi chỉ số' }).click();
  await expect(page.getByText('Nhịp tim thấp', { exact: true }).first()).toBeVisible();
  await expect(page.getByTestId('session-paused-reason')).toContainText('thấp hơn ngưỡng dưới 60');
});
