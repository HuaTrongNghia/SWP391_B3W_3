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

test('the groom zone dialog lists each zone once as Khu X when stalls and grooms store bare letters', async ({ page }) => {
  await signIn(page, 'ClubManager');
  const raw = JSON.parse(readFileSync(new URL('../db.json', import.meta.url), 'utf8')) as { stalls: { zone: string }[]; grooms: { zones: string[] }[]; users: { zones?: string[] }[] };
  const bare = (z: string) => z.replace(/^Khu\s+/, '');
  const db = {
    ...raw,
    stalls: raw.stalls.map((s) => ({ ...s, zone: bare(s.zone) })),
    grooms: raw.grooms.map((g) => ({ ...g, zones: g.zones.map(bare) })),
    users: raw.users.map((u) => (u.zones ? { ...u, zones: u.zones.map(bare) } : u)),
  };
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORAGE_KEY, JSON.stringify(db)] as const);
  await page.goto('/manager/users');
  await page.getByTestId('assign-vantoan').click();
  const dialog = page.getByTestId('groom-zone-dialog');
  await expect(dialog.locator('input[type="radio"][data-testid^="groom-zone-Khu"]')).toHaveCount(3);
  await expect(page.getByTestId('groom-zone-Khu A')).toBeChecked();
  await expect(page.getByTestId('groom-zone-Khu B')).toBeDisabled();
  await expect(dialog.getByText(/^[A-C]$/)).toHaveCount(0);
});
