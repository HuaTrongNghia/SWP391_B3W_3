import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support';

const readReplay = async (page: Page, sessionId: string, horse: string) => {
  await page.getByTestId(`replay-session-${sessionId}`).click();
  const dialog = page.getByTestId('training-replay-dialog');
  await expect(dialog).toContainText(`Quá trình tập · ${horse}`);
  await expect(dialog.getByTestId('lap-canvas').locator('canvas')).toBeAttached({ timeout: 30_000 });
  await expect(dialog.getByTestId('lap-progress')).toContainText('9/9 điểm');
  await expect(dialog.getByTestId(`session-summary-${sessionId}`)).toContainText('Nhịp tim TB / max');
  await expect(dialog.getByTestId('readings-table')).toBeVisible();
  await expect(dialog.getByTestId('lap-start')).toHaveText('Chạy lại vòng');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toHaveCount(0);
};

test.beforeEach(() => { test.setTimeout(90_000); });

test('the manager replays a finished session and not a planned one', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.goto('/manager/training');
  await page.getByTestId('admin-plan-sessions-KH-0015').click();
  await expect(page.getByTestId('admin-session-S-0025')).toBeVisible();
  await expect(page.getByTestId('replay-session-S-0025')).toHaveCount(0);
  await page.getByTestId('admin-plan-sessions-KH-0012').click();
  await readReplay(page, 'S-0018', 'Galaxy');
});

test('the owner replays a session of their own horse', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Hoàng Thị Lan');
  await page.goto('/owner/horses/h-galaxy?tab=TRAIN');
  await readReplay(page, 'S-0018', 'Galaxy');
});

test('the vet replays the session that led to a case', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/cases');
  await page.getByText('Galaxy').first().click();
  await readReplay(page, 'S-0023', 'Galaxy');
});

test('the trainer sees the latest replay on the horse page and opens a session with the button', async ({ page }) => {
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.goto('/trainer/horses/h-galaxy');
  const replay = page.getByTestId('latest-replay-S-0023');
  await expect(replay.getByTestId('lap-canvas').locator('canvas')).toBeAttached({ timeout: 30_000 });
  await expect(replay.getByTestId('live-hr-chart')).toBeVisible();
  await page.getByTestId('session-detail-S-0018').click();
  await expect(page).toHaveURL(/\/trainer\/sessions\/S-0018$/);
  await expect(page.getByTestId('lap-stage')).toBeVisible();
});
