import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the vet switches the injury map between 2D and a see-through 3D horse', async ({ page }) => {
  await signIn(page, 'Veterinarian', 'Lê Thị Hương');
  await page.goto('/vet/horses/h-thunder');
  await expect(page.getByTestId('injury-view-2d')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ht-injury__canvas.is-editable')).toBeVisible();

  await page.getByTestId('injury-view-3d').click();
  const viewer = page.getByTestId('injury-3d-viewer');
  await expect(viewer).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('injury-3d-credit')).toContainText('Poly by Google');
  await expect(viewer).toHaveAttribute('data-loaded', 'true', { timeout: 20000 });
  await expect(viewer.locator('canvas')).toBeVisible();
  await expect(viewer).toHaveAttribute('aria-label', /trong suốt/);

  await expect(page.getByTestId('injury-3d-play')).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId('injury-view-3d')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('injury-view-2d').click();
  await expect(page.locator('.ht-injury__canvas.is-editable')).toBeVisible();
  await expect(page.getByTestId('injury-3d')).toHaveCount(0);
});

test('the vet marks an injury on the 3D horse and the same spot shows on the 2D map', async ({ page }) => {
  test.setTimeout(90000);
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/horses/h-storm');
  await page.getByTestId('injury-view-3d').click();
  const viewer = page.getByTestId('injury-3d-viewer');
  await expect(viewer).toHaveAttribute('data-loaded', 'true', { timeout: 30000 });
  await expect(page.getByTestId('injury-3d-mark-INJ-01')).toBeAttached();
  await expect(page.getByTestId('injury-3d-mark-INJ-02')).toBeAttached();

  await page.getByTestId('injury-3d-mark-INJ-02').dispatchEvent('click');
  await expect(page.getByTestId('injury-3d-detail')).toContainText('Vai');

  await expect(page.getByTestId('injury-3d-pending')).toHaveCount(0);
  await viewer.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const box = await viewer.boundingBox();
  if (!box) throw new Error('viewer has no box');
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(page.getByTestId('injury-3d-pending')).toBeAttached();
  await expect(page.getByLabel('Bộ phận')).toHaveValue('Bụng');

  await page.getByTestId('injury-view-2d').click();
  const pending = page.locator('.ht-injury__mark--pending');
  await expect(pending).toBeVisible();
  const left = await pending.evaluate((el) => parseFloat((el as HTMLElement).style.left));
  const top = await pending.evaluate((el) => parseFloat((el as HTMLElement).style.top));
  expect(left).toBeGreaterThan(40);
  expect(left).toBeLessThan(70);
  expect(top).toBeGreaterThan(40);
  expect(top).toBeLessThan(65);
});

test('the horse owner can view the injury map in 2D and 3D but cannot mark injuries', async ({ page }) => {
  test.setTimeout(90000);
  await signIn(page, 'HorseOwner', 'Đỗ Minh Quân');
  await page.goto('/owner/horses/h-storm?tab=HEALTH');
  await expect(page.getByTestId('injury-view-switch')).toBeVisible();
  await expect(page.locator('.ht-injury__canvas')).toBeVisible();
  await expect(page.locator('.ht-injury__canvas.is-editable')).toHaveCount(0);

  await page.getByTestId('injury-view-3d').click();
  const viewer = page.getByTestId('injury-3d-viewer');
  await expect(viewer).toHaveAttribute('data-loaded', 'true', { timeout: 30000 });
  await expect(page.getByTestId('injury-3d-mark-INJ-01')).toBeAttached();
  await page.getByTestId('injury-3d-mark-INJ-02').dispatchEvent('click');
  await expect(page.getByTestId('injury-3d-detail')).toContainText('Vai');

  await viewer.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const box = await viewer.boundingBox();
  if (!box) throw new Error('viewer has no box');
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(page.getByTestId('injury-3d-pending')).toHaveCount(0);
});
