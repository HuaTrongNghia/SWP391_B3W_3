import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support';

const record = async (page: Page, hr: string, speed: string) => {
  await page.getByTestId('segment-hr-input').fill(hr);
  await page.getByTestId('segment-speed-input').fill(speed);
  await page.getByTestId('segment-submit').click();
};

test('a session is measured over three segments and the trainer can continue it without a recovery reading', async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await page.getByTestId('start-session-btn').click();
  await expect(page.getByTestId('segment-current')).toHaveText('0 m – 400 m');
  await expect(page.locator('#rd-t')).toHaveCount(0);
  await expect(page.getByTestId('monitoring-status')).toHaveText('Chưa có số đo');
  await expect(page.getByTestId('complete-session-btn')).toBeDisabled();
  await record(page, '135', '25.5');
  await expect(page.getByTestId('segment-1')).toContainText('Đã đo');
  await expect(page.getByTestId('monitoring-status')).toHaveText('Trong ngưỡng');
  await record(page, '195', '30');
  await expect(page.getByTestId('monitoring-status')).toHaveText('Vượt ngưỡng');
  await expect(page.getByTestId('segment-reading-form')).toHaveCount(0);

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'HeadTrainer', 'Lê Minh Tâm');
  await page.goto('/trainer/sessions/S-0024');
  await page.getByTestId('decision-adjust').click();
  await page.getByTestId('decision-submit').click();
  await expect(page.getByText('Nhập nội dung điều chỉnh.')).toBeVisible();
  await page.locator('#decision-note').fill('Giảm cường độ, tiếp tục theo chỉ dẫn mới');
  await page.getByTestId('adjust-distance').fill('700');
  await page.getByTestId('decision-submit').click();
  await expect(page.getByText('lớn hơn 800 m')).toBeVisible();
  await page.getByTestId('adjust-distance').fill('1000');
  await page.getByTestId('adjust-speed').fill('20');
  await page.getByTestId('decision-submit').click();
  await expect(page.getByTestId('segment-3')).toContainText('800 m – 1.000 m');

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await expect(page.getByTestId('session-adjusted')).toContainText('cự ly 1000 m');
  await record(page, '130', '20');
  await expect(page.getByTestId('segment-reading-form')).toHaveCount(0);
  await page.getByTestId('complete-session-btn').click();
  await expect(page.getByText('Phiên đã hoàn thành')).toBeVisible();
});

test('a recovery reading changes the status but is not a segment', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await page.getByTestId('start-session-btn').click();
  await record(page, '195', '30');
  await expect(page.locator('#rc-t')).toHaveCount(0);
  await page.locator('#rc-hr').fill('110');
  await page.getByRole('button', { name: 'Lưu nhịp hồi phục' }).click();
  await expect(page.getByTestId('monitoring-status')).toHaveText('Hồi phục');
  await expect(page.getByTestId('segment-2')).toContainText('Chưa đo');
});

test('an older paused session keeps reading by time', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0022');
  await expect(page.locator('#rc-t')).toBeVisible();
  await expect(page.getByTestId('segment-track')).toHaveCount(0);
});
