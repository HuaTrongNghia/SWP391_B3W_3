import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the trainer replays one virtual lap on the race track and reads all nine flag checkpoints', async ({ page }) => {
  test.setTimeout(90000);
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.goto('/trainer/sessions/S-0023');
  const stage = page.getByTestId('lap-stage');
  await expect(stage).toBeVisible();
  await expect(stage.locator('canvas')).toBeAttached({ timeout: 30000 });
  await expect(page.getByTestId('lap-zoom-in')).toBeEnabled({ timeout: 30000 });
  await page.getByTestId('lap-zoom-in').click();
  await page.getByTestId('lap-zoom-out').click();
  await expect(page.getByTestId('lap-flag-1')).toBeVisible();
  await expect(page.getByTestId('lap-flag-9')).toBeVisible();
  await expect(page.getByTestId('lap-summary')).toBeVisible();
  await expect(page.getByTestId('lap-summary-9')).toContainText('Vượt ngưỡng');

  await page.getByTestId('lap-start').click();
  await expect(page.getByTestId('lap-summary')).toHaveCount(0);
  await expect(page.getByTestId('lap-flag-9')).toHaveAttribute('data-state', 'pending');
  await expect(page.getByTestId('lap-progress')).toContainText('0 / 9 điểm');
  await page.getByTestId('lap-flag-9').dispatchEvent('mouseover');
  await expect(page.getByTestId('lap-flag-tooltip')).toContainText('Ngựa chưa chạy qua điểm này.');
  await expect(page.getByTestId('lap-flag-tooltip')).not.toContainText('bpm');
  await page.getByTestId('lap-flag-9').dispatchEvent('mouseout');
  await expect(page.getByTestId('lap-flag-1')).toHaveAttribute('data-state', 'passed', { timeout: 15000 });

  await expect(page.getByTestId('lap-summary')).toBeVisible({ timeout: 40000 });
  await expect(page.getByTestId('lap-progress')).toContainText('9 / 9 điểm');
  await expect(page.getByTestId('lap-flag-9')).toHaveAttribute('data-state', 'warning');
  await expect(page.getByTestId('lap-start')).toHaveText('Chạy lại vòng');

  await page.getByTestId('lap-flag-9').dispatchEvent('mouseover');
  const tip = page.getByTestId('lap-flag-tooltip');
  await expect(tip).toContainText('Điểm 9');
  await expect(tip).toContainText('bpm');
  await expect(tip).toContainText('km/h');
  await expect(tip).toContainText('Đoạn đường');
});
