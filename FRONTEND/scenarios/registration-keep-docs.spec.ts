import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('resubmitting keeps the two saved files without choosing them again', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Đỗ Minh Quân');
  await page.goto('/owner/registrations/new?from=REG-0015');
  await expect(page.getByTestId('saved-doc-own')).toContainText('Đã có tệp lưu');
  await expect(page.getByTestId('saved-doc-health')).toContainText('Đã có tệp lưu');
  await page.getByTestId('doc-health-input').setInputFiles({ name: 'suc-khoe-moi.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(8 * 1024, 65)]) });
  await expect(page.getByTestId('saved-doc-health')).toContainText('sẽ được thay');
  await page.getByTestId('registration-submit').click();
  await expect(page.getByTestId('toast')).toContainText('Đã nộp lại hồ sơ');
  await expect(page).toHaveURL(/\/owner\/registrations$/);
});
