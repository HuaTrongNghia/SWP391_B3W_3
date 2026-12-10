import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the vet switches the injury map between 2D and a 3D horse that can gallop', async ({ page }) => {
  await signIn(page, 'Veterinarian', 'Lê Thị Hương');
  await page.goto('/vet/horses/h-thunder');
  await expect(page.getByTestId('injury-view-2d')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ht-injury__canvas.is-editable')).toBeVisible();

  await page.getByTestId('injury-view-3d').click();
  const viewer = page.getByTestId('injury-3d-viewer');
  await expect(viewer).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('injury-3d-credit')).toContainText('Google Data Arts Team');
  await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { loaded?: boolean }).loaded === true), { timeout: 20000 }).toBe(true);

  await page.getByTestId('injury-3d-play').click();
  await expect(page.getByTestId('injury-3d-play')).toHaveText('Dừng chuyển động');
  const timeOf = () => viewer.evaluate((el) => (el as HTMLElement & { currentTime: number }).currentTime);
  const first = await timeOf();
  await expect.poll(timeOf).not.toBe(first);

  await page.reload();
  await expect(page.getByTestId('injury-view-3d')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('injury-view-2d').click();
  await expect(page.locator('.ht-injury__canvas.is-editable')).toBeVisible();
  await expect(page.getByTestId('injury-3d')).toHaveCount(0);
});
