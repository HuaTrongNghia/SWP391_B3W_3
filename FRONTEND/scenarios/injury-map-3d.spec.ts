import { expect, test, type Page } from '@playwright/test';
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

const openVetMap = async (page: Page, view: '2d' | '3d') => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/horses/h-storm');
  await page.getByTestId(`injury-view-${view}`).click();
  if (view === '2d') return;
  const viewer = page.getByTestId('injury-3d-viewer');
  await expect(viewer).toHaveAttribute('data-loaded', 'true', { timeout: 30000 });
  await viewer.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
};
const clickHorse = async (page: Page, across: number, down: number) => {
  await page.waitForTimeout(400);
  const box = await page.getByTestId('injury-3d-viewer').boundingBox();
  if (!box) throw new Error('viewer has no box');
  const at = { x: box.x + box.width * across, y: box.y + box.height * down };
  await page.mouse.click(at.x, at.y);
  return at;
};
const expectPendingAt = async (page: Page, at: { x: number; y: number }) => {
  await page.waitForTimeout(400);
  const dot = await page.getByTestId('injury-3d-pending').boundingBox();
  if (!dot) throw new Error('pending mark has no box');
  expect(Math.abs(dot.x + dot.width / 2 - at.x)).toBeLessThan(10);
  expect(Math.abs(dot.y + dot.height / 2 - at.y)).toBeLessThan(10);
  await expect(page.getByTestId('injury-3d-pending')).toHaveAttribute('data-front', 'true');
};

const CLICKS = [
  { from: 'left', across: 0.5, down: 0.5, label: /bên trái/ },
  { from: 'right', across: 0.5, down: 0.5, label: /bên phải/ },
  { from: 'front', across: 0.5, down: 0.5, label: /phía trước|bên (trái|phải)/ },
  { from: 'back', across: 0.46, down: 0.45, label: /bên (trái|phải)|phía sau/ },
  { from: 'top', across: 0.5, down: 0.5, label: /phía trên|bên (trái|phải)/ },
  { from: 'bottom', across: 0.5, down: 0.5, label: /phía dưới|bên (trái|phải)/ },
];
for (const c of CLICKS) {
  test(`a spot clicked on the 3D horse seen from ${c.from} stays exactly where the vet clicked`, async ({ page }) => {
    test.setTimeout(90000);
    await openVetMap(page, '3d');
    await page.getByTestId(`injury-look-${c.from}`).click();
    const at = await clickHorse(page, c.across, c.down);
    await expect(page.getByTestId('injury-picked')).toContainText(c.label);
    await expectPendingAt(page, at);
  });
}

test('an injury marked on the right side is saved and shown on the right in 2D and 3D', async ({ page }) => {
  test.setTimeout(90000);
  await openVetMap(page, '3d');
  await page.getByTestId('injury-look-right').click();
  await clickHorse(page, 0.5, 0.5);
  await expect(page.getByTestId('injury-picked')).toContainText('Bụng (bên phải)');
  await page.getByRole('button', { name: 'Thêm', exact: true }).click();
  await expect(page.getByTestId('injury-3d-list')).toContainText('Bụng (bên phải)');
  const mark = page.getByTitle(/^Bụng \(bên phải\)/);
  await expect(mark).toHaveAttribute('data-front', 'true');
  await page.getByTestId('injury-look-left').click();
  await expect(mark).toHaveAttribute('data-front', 'false');

  await page.getByTestId('injury-view-2d').click();
  await expect(page.getByTestId('injury-side-left')).toHaveAttribute('aria-pressed', 'true');
  await expect(mark).toHaveCount(0);
  await page.getByTestId('injury-side-right').click();
  await expect(mark).toBeVisible();
  await page.getByTestId('injury-side-left').click();
  await page.getByRole('cell', { name: 'Bụng (bên phải)' }).getByRole('button').click();
  await expect(page.getByTestId('injury-side-right')).toHaveAttribute('aria-pressed', 'true');
  await expect(mark).toBeVisible();
  await page.getByTestId('injury-side-left').click();
  await expect(page.getByTestId('injury-side-left')).toHaveAttribute('aria-pressed', 'true');
});

test('the 2D map marks either side and names the matching leg', async ({ page }) => {
  await openVetMap(page, '2d');
  await page.getByTestId('injury-side-right').click();
  const canvas = page.locator('.ht-injury__canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('map has no box');
  await canvas.click({ position: { x: box.width * 0.61, y: box.height * 0.66 } });
  await expect(page.getByTestId('injury-picked')).toContainText('Chân trước phải');
  await page.getByLabel('Bộ phận').selectOption('Bụng');
  await expect(page.getByTestId('injury-picked')).toContainText('Bụng (bên phải)');
  await page.getByTestId('injury-side-left').click();
  await expect(page.getByTestId('injury-picked')).toContainText('Bụng (bên trái)');
  await page.getByLabel('Bộ phận').selectOption('Chân sau phải');
  await expect(page.getByTestId('injury-side-right')).toHaveAttribute('aria-pressed', 'true');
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
