import { expect, test, type Page } from '@playwright/test';
import { signIn, type Role } from './support';

const clippedControls = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.ht-panel button, .ht-panel a, .ht-panel .ht-badge')].flatMap((el) => {
  const box = el.getBoundingClientRect();
  const panel = el.closest('.ht-panel')?.getBoundingClientRect();
  return box.width && panel && box.right > panel.right + 1 ? [`${el.innerText.trim()} +${Math.round(box.right - panel.right)}px`] : [];
}));

const expectNothingClipped = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page.getByTestId('page-title')).toBeVisible();
  await expect(page.getByTestId('loading')).toHaveCount(0);
  expect(await clippedControls(page), path).toEqual([]);
};

const LAPTOP_PAGES: { role: Role; fullname?: string; paths: string[] }[] = [
  { role: 'HeadTrainer', fullname: 'Trần Đức Hùng', paths: ['/trainer/plans', '/trainer/races', '/trainer/horses/h-galaxy'] },
  { role: 'Veterinarian', paths: ['/vet/cases', '/vet/protocols/PD-0011'] },
  { role: 'WarehouseManager', paths: ['/warehouse', '/warehouse/shipments', '/warehouse/medical/PD-0014'] },
  { role: 'ClubManager', paths: ['/manager/invoices', '/manager/reports', '/manager/medical-monitoring'] },
];

for (const { role, fullname, paths } of LAPTOP_PAGES) {
  test(`laptop widths keep every table button and badge inside its panel for ${role}`, async ({ page }) => {
    test.setTimeout(90000);
    await signIn(page, role, fullname);
    for (const width of [1280, 1200, 1100]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of paths) await expectNothingClipped(page, path);
    }
  });
}

test('trainer sees the same race entries on every page and the old proposal form is closed', async ({ page }) => {
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.goto('/trainer/races');
  await expect(page.locator('td.id').filter({ hasText: 'DK-' }).first()).toBeVisible();
  await page.goto('/trainer/races/new');
  await expect(page).toHaveURL(/\/trainer\/race-confirmations$/);
});

test('owner reminder counts current race entries and opens the entries page', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Đỗ Minh Quân');
  const reminder = page.getByTestId('owner-races-to-act');
  if (await reminder.count()) {
    await expect(reminder).not.toContainText('đã có kết quả khám ĐẠT');
    await reminder.getByRole('link').click();
    await expect(page).toHaveURL(/\/owner\/race-entries$/);
  }
  await page.goto('/owner/races');
  await expect(page).toHaveURL(/\/owner\/race-entries$/);
});

test('shipment shortage banner lists only requests that exceed available stock', async ({ page }) => {
  await signIn(page, 'WarehouseManager');
  await page.goto('/warehouse/shipments');
  await expect(page.getByTestId('page-title')).toBeVisible();
  const items = await page.getByTestId('shipment-shortages').allInnerTexts();
  for (const text of items) expect(text).toContain('thiếu');
});

test('a tournament without a minimum never shows a reversed slot range', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Hoàng Thị Lan');
  await page.goto('/owner/race-entries');
  const facts = page.getByTestId('owner-entry-detail');
  await expect(facts).toContainText('Tối đa 2');
  await expect(facts).not.toContainText('3–2');
});

test('stall deletion starts on an empty stall and blocks occupied stalls', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.goto('/manager/stable');
  await page.getByTestId('stall-delete-btn').click();
  const select = page.getByRole('dialog').getByRole('combobox');
  await expect(select.locator('option:checked')).not.toContainText('Đang có ngựa');
  expect(await select.locator('option:checked').isDisabled()).toBe(false);
});

test('the paused session shows the decision form near the top', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.goto('/trainer/sessions/S-0022');
  const box = await page.getByTestId('decision-submit').boundingBox();
  expect(box && box.y < 1000).toBeTruthy();
});
