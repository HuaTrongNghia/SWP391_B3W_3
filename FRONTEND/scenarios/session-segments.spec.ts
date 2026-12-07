import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('an older paused session keeps reading by time', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0022');
  await expect(page.locator('#rc-t')).toBeVisible();
  await expect(page.getByTestId('segment-track')).toHaveCount(0);
  await expect(page.getByTestId('live-hr-chart')).toBeVisible();
});
