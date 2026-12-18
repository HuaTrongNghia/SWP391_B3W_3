import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { signIn } from './support';

const seed = JSON.parse(readFileSync(new URL('../db.json', import.meta.url), 'utf8')) as { stalls: { id: string; zone: string }[] };
const STORAGE_KEY = 'horsetrack_mockdb_v19';

test('a stall whose zone is stored as a bare letter is still listed as Khu B', async ({ page }) => {
  await signIn(page, 'ClubManager');
  const bare = { ...seed, stalls: seed.stalls.map((s) => (s.zone === 'Khu B' ? { ...s, zone: 'B' } : s)) };
  await page.evaluate(([key, db]) => localStorage.setItem(key, db), [STORAGE_KEY, JSON.stringify(bare)] as const);
  await page.goto('/manager/stable');
  await page.getByTestId('stall-A-01').click();
  await page.getByTestId('stall-transfer-btn').click();
  const options = page.getByTestId('stall-transfer-target').locator('option');
  await expect(options.filter({ hasText: 'B-06' })).toHaveText('B-06 · Khu B');
  await expect(options.filter({ hasText: /·\s*[A-Z]$/ })).toHaveCount(0);
});

test('the stable map tabs and zone headers read Khu B when the zone is stored as B', async ({ page }) => {
  await signIn(page, 'ClubManager');
  const bare = { ...seed, stalls: seed.stalls.map((s) => (s.zone === 'Khu B' ? { ...s, zone: 'B' } : s)) };
  await page.evaluate(([key, db]) => localStorage.setItem(key, db), [STORAGE_KEY, JSON.stringify(bare)] as const);
  await page.goto('/manager/stable');
  await expect(page.getByTestId('manager-stable-zone-B')).toContainText('Khu B');
  await expect(page.getByTestId('manager-stable-zone').getByRole('tab').filter({ hasText: /^\s*[A-Z]\s*\d+\s*$/ })).toHaveCount(0);
  await expect(page.getByText('Khu B', { exact: true }).first()).toBeVisible();
});
