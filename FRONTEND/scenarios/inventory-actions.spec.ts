import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('stock actions are green outlined pills that do not look like the status badge', async ({ page }) => {
  await signIn(page, 'WarehouseManager');
  await page.goto('/warehouse');
  const actions = page.locator('[data-testid^="item-actions-"]').first();
  await expect(actions).toBeVisible();
  const buttons = actions.locator('button');
  await expect(buttons.first()).toHaveText('Cập nhật tồn');
  await expect(buttons.nth(1)).toHaveText('Ngưỡng');
  const looks = await buttons.evaluateAll((els) => els.map((el) => {
    const css = getComputedStyle(el);
    return { radius: parseFloat(css.borderTopLeftRadius), height: el.getBoundingClientRect().height, width: parseFloat(css.borderTopWidth), border: css.borderTopColor, color: css.color };
  }));
  for (const look of looks) {
    expect(look.width).toBeGreaterThanOrEqual(1);
    expect(look.radius).toBeGreaterThanOrEqual(look.height / 2 - 1);
    expect(look.border).toBe(look.color);
  }
  const badgeBorder = await page.locator('.ht-badge--success').first().evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth));
  expect(badgeBorder).toBeLessThan(looks[0].width);
  await page.getByTestId(await buttons.first().getAttribute('data-testid') ?? '').click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('receiving an unrealistic quantity is refused', async ({ page }) => {
  await signIn(page, 'WarehouseManager');
  await page.goto('/warehouse');
  await page.locator('[data-testid^="item-actions-"]').first().locator('button').first().click();
  const dialog = page.getByRole('dialog');
  await page.getByTestId('stock-qty').fill('1000000000');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toContainText('tối đa 100.000');
});

test('a registration that cannot be loaded shows an error with a retry button', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.goto('/manager/registrations/REG-9999');
  await expect(page.getByText('Không tải được dữ liệu')).toBeVisible();
  await page.getByTestId('load-retry-btn').click();
  await expect(page.getByText('Không tải được dữ liệu')).toBeVisible();
});
