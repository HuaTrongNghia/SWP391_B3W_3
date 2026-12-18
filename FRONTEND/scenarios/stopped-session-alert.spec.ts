import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { signIn } from './support';

const seed = JSON.parse(readFileSync(new URL('../db.json', import.meta.url), 'utf8')) as { vetCases: { id: string; status: string }[] };
const STORAGE_KEY = 'horsetrack_mockdb_v19';

test('the groom stops seeing the red stopped-session alert once the vet has closed the case', async ({ page }) => {
  await signIn(page, 'Groom', 'Phạm Văn Toàn');
  const alert = page.getByRole('alert').filter({ hasText: 'S-0023' });
  await expect(alert).toContainText('chờ Bác sĩ');

  const closed = { ...seed, vetCases: seed.vetCases.map((c) => (c.id === 'C-0015' ? { ...c, status: 'CLOSED' } : c)) };
  await page.evaluate(([key, db]) => localStorage.setItem(key, db), [STORAGE_KEY, JSON.stringify(closed)] as const);
  await page.reload();
  await expect(page.getByTestId('page-title')).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'S-0023' })).toHaveCount(0);
});
