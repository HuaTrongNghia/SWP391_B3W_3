import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support';

const STORAGE_KEY = 'horsetrack_mockdb_v19';
const seed = JSON.parse(readFileSync(new URL('../db.json', import.meta.url), 'utf8')) as { protocols: { caseId: string; horseId: string }[] };

const monitorOnlyDb = async (page: Page) => {
  const db = { ...seed, protocols: seed.protocols.filter((p) => p.horseId !== 'h-star') };
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORAGE_KEY, JSON.stringify(db)] as const);
};

test('a case the vet is only monitoring cannot get a treatment protocol', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await monitorOnlyDb(page);
  await page.goto('/vet/cases?case=C-0013');
  const create = page.getByTestId('create-protocol-btn');
  await expect(create).toBeDisabled();
  await expect(create).toContainText('Đang theo dõi');
  await expect(page.getByTestId('create-protocol-blocked')).toContainText('ca khám mới');
  await expect(page.getByTestId('recover-case-btn')).toBeEnabled();
});

test('the protocol form refuses a monitor-only case even when opened by link', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await monitorOnlyDb(page);
  await page.goto('/vet/protocols/new?horse=h-star&case=C-0013');
  await page.getByTestId('protocol-send-btn').click();
  await expect(page.getByText(/chỉ đang được theo dõi/)).toBeVisible();
  await expect(page).toHaveURL(/\/vet\/protocols\/new/);
});

test('a new case must be examined as needing treatment before a protocol can be made', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/cases?case=C-0015');
  await expect(page.getByTestId('create-protocol-btn')).toBeDisabled();
  await expect(page.getByTestId('create-protocol-blocked')).toContainText('Cần điều trị');
  await page.getByTestId('exam-case-btn').click();
  await page.locator('#ex-dx').fill('Viêm khớp cấp cổ chân trước phải');
  await page.locator('#ex-plan').fill('Điều trị kháng viêm');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('khóa huấn luyện');
  await expect(page.getByTestId('create-protocol-btn')).toBeEnabled();
  await expect(page.getByTestId('create-protocol-blocked')).toHaveCount(0);
  await expect(page.getByTestId('recover-case-btn')).toBeDisabled();
  await expect(page.getByTestId('recover-case-blocked')).toContainText('Cần lập và hoàn thành phác đồ điều trị trước');
});

test('only a completed protocol of the same case opens the recovery button', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  const setProtocols = async (protocols: unknown[]) => {
    const db = { ...seed, protocols };
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORAGE_KEY, JSON.stringify(db)] as const);
    await page.goto('/vet/cases?case=C-0010');
  };
  const base = seed.protocols.find((p) => p.caseId === 'C-0010');
  const recover = page.getByTestId('recover-case-btn');
  const others = seed.protocols.filter((p) => p.caseId !== 'C-0010');
  await setProtocols(seed.protocols);
  await expect(recover).toBeDisabled();
  await expect(page.getByTestId('recover-case-blocked')).toContainText('Cần hoàn thành phác đồ PD-0009');
  await setProtocols([...others, { ...base, state: 'CANCELLED' }]);
  await expect(recover).toBeDisabled();
  await setProtocols([...others, { ...base, caseId: 'C-0001', state: 'COMPLETED' }]);
  await expect(recover).toBeDisabled();
  await setProtocols([...others, { ...base, state: 'COMPLETED' }]);
  await expect(recover).toBeEnabled();
  await expect(page.getByTestId('recover-case-blocked')).toHaveCount(0);
});
