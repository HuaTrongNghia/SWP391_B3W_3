import { expect, test, type Page } from '@playwright/test';
import { signIn, type Role } from './support';

const switchUser = async (page: Page, role: Role, name: string) => {
  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, role, name);
};

const startSimulation = async (page: Page) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await page.getByTestId('start-session-btn').click();
  await expect(page.getByTestId('sim-panel')).toBeVisible();
  await expect(page.getByTestId('sim-current-hr')).not.toHaveText('—', { timeout: 10_000 });
  await expect(page.getByTestId('segment-reading-form')).toHaveCount(0);
  await expect(page.getByTestId('complete-session-btn')).toHaveCount(0);
};

const exceedUntilStopped = async (page: Page) => {
  await page.getByTestId('sim-demo-exceed').click();
  await expect(page.getByTestId('sim-exceed-count')).toContainText(/[1-4]\/5/, { timeout: 20_000 });
  await expect(page.getByTestId('sim-needs-alert')).toHaveCount(0);
  await expect(page.getByTestId('sim-needs-alert')).toBeVisible({ timeout: 40_000 });
};

const reportToTrainer = async (page: Page) => {
  await exceedUntilStopped(page);
  await page.getByTestId('report-horse-btn').click();
  await expect(page.getByTestId('sim-countdown')).toBeVisible();
};

test('an exceeding horse stops but the trainer hears nothing until the groom reports it', async ({ page }) => {
  test.setTimeout(90_000);
  await startSimulation(page);
  await exceedUntilStopped(page);
  await expect(page.getByTestId('sim-exceed-count')).toContainText('5/5');
  await expect(page.getByTestId('readings-table').getByText('Nhịp tim cao')).toHaveCount(5);
  await page.waitForTimeout(5_000);
  await page.reload();
  await expect(page.getByTestId('sim-needs-alert')).toContainText('5 lần liên tiếp');
  await expect(page.getByTestId('readings-table').getByText('Nhịp tim cao')).toHaveCount(5);
  await expect(page.getByText('Tạm dừng — chờ HLV')).toHaveCount(0);
  await expect(page.getByTestId('lap-start')).toBeDisabled();
  await expect(page.getByTestId('sim-end')).toBeDisabled();

  await switchUser(page, 'HeadTrainer', 'Lê Minh Tâm');
  await page.goto('/trainer/sessions/S-0024');
  await expect(page.getByTestId('lap-stage')).toBeVisible();
  await expect(page.getByTestId('alert-panel')).toHaveCount(0);

  await switchUser(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await page.getByTestId('sim-send-alert').click();
  await expect(page.getByText('Tạm dừng — chờ HLV').first()).toBeVisible();
  await expect(page.getByTestId('readings-table').getByText('Nhịp tim cao').first()).toBeVisible();
});

test('the groom reports an exceeding horse, confirms the trainer adjustment and restarts the lap, and the owner sees the simulated summary', async ({ page }) => {
  test.setTimeout(150_000);
  await startSimulation(page);
  await reportToTrainer(page);
  await expect(page.getByText('Tạm dừng — chờ HLV').first()).toBeVisible();
  await expect(page.getByTestId('session-paused-reason')).toContainText('5 lần liên tiếp');
  await expect(page.getByTestId('sim-end')).toBeDisabled();
  await page.getByTestId('sim-demo-recovery').click();
  await expect(page.getByTestId('sim-recovered')).toContainText('chờ HLV quyết định', { timeout: 30_000 });
  await expect(page.getByTestId('sim-resume')).toHaveCount(0);

  await switchUser(page, 'HeadTrainer', 'Lê Minh Tâm');
  await page.goto('/trainer/sessions/S-0024');
  await expect(page.getByTestId('alert-AL-1')).toContainText('Chưa xem');
  await expect(page.getByTestId('decision-adjust')).toHaveCount(0);
  await page.getByTestId('alert-acknowledge').click();
  await expect(page.getByTestId('alert-AL-1')).toContainText('Đã nhận');
  await page.getByTestId('decision-adjust').click();
  await page.locator('#decision-note').fill('Ok');
  await page.getByTestId('decision-submit').click();
  await expect(page.getByText('Lý do tối thiểu 5 ký tự.')).toBeVisible();
  await page.locator('#decision-note').fill('Giảm tốc độ, theo dõi sát nhịp tim');
  await page.getByTestId('adjust-speed').fill('20');
  await page.getByTestId('decision-submit').click();
  await expect(page.getByTestId('alert-AL-1')).toContainText('Đã xử lý');

  await switchUser(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await expect(page.getByTestId('session-adjusted')).toBeVisible();
  await expect(page.getByTestId('sim-exceed-count')).toContainText('0/5');
  const frozen = await page.getByTestId('sim-distance').innerText();
  await expect(page.getByTestId('lap-start')).toBeDisabled();
  await page.waitForTimeout(4_000);
  await expect(page.getByTestId('sim-distance')).toHaveText(frozen);
  await page.getByTestId('sim-confirm-adjustment').click();
  await expect(page.getByTestId('lap-start')).toHaveText('Bắt đầu vòng chạy');
  await page.waitForTimeout(4_000);
  await expect(page.getByTestId('sim-distance')).toHaveText(frozen);
  await page.getByTestId('lap-start').click();
  await expect(page.getByTestId('lap-start')).toHaveText('Đang chạy trực tiếp');
  await expect(page.getByTestId('sim-distance')).not.toHaveText(frozen, { timeout: 10_000 });
  await expect(page.getByTestId('sim-end')).toBeDisabled();
  await expect(page.getByTestId('sim-end-blocked')).toContainText('chưa chạy xong 1 vòng');
  await expect(page.getByTestId('sim-distance-done')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId('segment-track')).toHaveCount(0);
  await expect(page.getByTestId('readings-table')).toBeVisible();
  await page.getByTestId('sim-end').click();
  const summary = page.getByTestId('session-summary-S-0024');
  await expect(summary).toContainText('Mô phỏng');
  await expect(summary).toContainText('Số lần cảnh báo1');
  await expect(summary).toContainText('Số lần điều chỉnh giáo án1');

  await switchUser(page, 'HorseOwner', 'Hoàng Thị Lan');
  await page.goto('/owner/horses/h-thunder?tab=TRAIN');
  await expect(page.getByTestId('training-result-S-0024')).toContainText('Mô phỏng');
});

test('a horse that recovers before the fifth exceeded reading continues without the trainer', async ({ page }) => {
  test.setTimeout(90_000);
  await startSimulation(page);
  await page.getByTestId('sim-demo-exceed').click();
  await expect(page.getByTestId('sim-exceed-count')).toContainText('2/5', { timeout: 10_000 });
  await page.getByTestId('sim-demo-recovery').click();
  await expect(page.getByTestId('sim-exceed-count')).toContainText('0/5');
  await expect(page.getByTestId('sim-end')).toBeDisabled();
  await expect(page.getByTestId('sim-recovered')).toContainText('tập tiếp', { timeout: 30_000 });
  await page.getByTestId('sim-resume').click();
  await expect(page.getByTestId('sim-recovered')).toHaveCount(0);
  await expect(page.getByText('Tạm dừng — chờ HLV')).toHaveCount(0);
  await expect(page.getByTestId('sim-end')).toBeDisabled();
  await expect(page.getByTestId('sim-end-blocked')).toContainText('chưa chạy xong 1 vòng');
  await page.getByTestId('demo-reset-btn').click();
  await page.getByTestId('demo-reset-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('start-session-btn')).toBeVisible();
  await expect(page.getByTestId('sim-panel')).toHaveCount(0);
});

test('when the trainer does not acknowledge in ten minutes the groom stops the session and sends it to the vet', async ({ page }) => {
  test.setTimeout(90_000);
  await startSimulation(page);
  await reportToTrainer(page);
  await page.clock.install();
  await expect(page.getByTestId('sim-groom-stop')).toHaveCount(0);
  await page.clock.fastForward('10:05');
  await expect(page.getByTestId('sim-trainer-wait')).toContainText('HLV chưa phản hồi');
  await page.getByTestId('sim-groom-stop').click();
  const dialog = page.getByTestId('groom-stop-dialog');
  await expect(dialog.getByTestId('dialog-confirm')).toBeDisabled();
  await dialog.getByTestId('groom-stop-description').fill('Ngựa thở gấp, nhịp tim cao kéo dài.');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('Đã dừng phiên S-0024');
  await expect(page.getByTestId('session-groom-stopped')).toBeVisible();
  await expect(page.getByTestId('sim-panel')).toHaveCount(0);

  await switchUser(page, 'HeadTrainer', 'Lê Minh Tâm');
  await page.goto('/trainer/sessions/S-0024');
  await expect(page.getByTestId('session-groom-stopped')).toContainText('C-');
  await expect(page.getByTestId('alert-acknowledge')).toHaveCount(0);
});

test('once the trainer acknowledges the alert the groom can no longer stop the session', async ({ page }) => {
  test.setTimeout(90_000);
  await startSimulation(page);
  await reportToTrainer(page);
  await page.clock.install();
  await expect(page.getByTestId('sim-panel')).toContainText('Ngựa đang đứng');

  await switchUser(page, 'HeadTrainer', 'Lê Minh Tâm');
  await page.goto('/trainer/sessions/S-0024');
  await page.getByTestId('alert-acknowledge').click();
  await expect(page.getByTestId('alert-AL-1')).toContainText('Đã nhận');

  await switchUser(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await page.clock.fastForward('10:05');
  await expect(page.getByTestId('sim-trainer-acknowledged')).toBeVisible();
  await expect(page.getByTestId('sim-groom-stop')).toHaveCount(0);
});

test('a non-simulated paused session can enable simulation and demo controls', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0022');
  await expect(page.getByTestId('enable-sim-btn')).toBeVisible();
  await page.getByTestId('enable-sim-btn').click();
  await expect(page.getByTestId('sim-panel')).toBeVisible();
  await expect(page.getByTestId('sim-demo-exceed')).toBeVisible();
  await expect(page.getByTestId('sim-demo-recovery')).toBeVisible();
});
