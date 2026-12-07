import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('a plan has a lower and an upper heart rate limit and the lower one must stay below the upper one', async ({ page }) => {
  await signIn(page, 'HeadTrainer', 'Lê Minh Tâm');
  await page.goto('/trainer/plans/new?horse=h-arrow');
  await page.locator('#plan-name').fill('Giáo án ngưỡng nhịp tim');
  await page.getByTestId('plan-track-select').selectOption('TURF');
  await page.getByTestId('plan-end-input').fill('2026-10-20');
  await page.getByTestId('plan-speed-input').fill('25');
  await page.getByTestId('plan-distance-input').fill('1500');
  await expect(page.getByTestId('plan-hr-min-input')).toHaveValue('60');
  await page.getByTestId('plan-hr-min-input').fill('190');
  await page.getByTestId('plan-hr-input').fill('180');
  await page.getByTestId('plan-save').click();
  await expect(page.getByTestId('plan-load')).toContainText('Ngưỡng nhịp tim dưới phải lớn hơn 0 và nhỏ hơn ngưỡng trên');
  await page.getByTestId('plan-hr-input').fill('320');
  await expect(page.getByTestId('plan-load')).toContainText('Ngưỡng nhịp tim trên từ 60 đến 300 bpm');
});

test('the groom sees the safe range from the lower to the upper limit', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0024');
  await page.getByTestId('start-session-btn').click();
  await expect(page.getByText(/Dải an toàn: 55 – \d+ bpm \(Ngưỡng dưới 60 bpm/)).toBeVisible();
});
