import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the trainer rewrites the guide of a running plan and can restore the default', async ({ page }) => {
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.goto('/trainer/plans');
  await page.getByTestId('edit-guide-KH-0013').click();
  await expect(page.getByTestId('plan-guide-steps')).toHaveValue(/(ba|từng) đoạn quãng đường/);
  await expect(page.getByTestId('plan-guide-steps')).not.toHaveValue(/phút/);
  await page.getByTestId('plan-guide-summary').fill('Giữ nhịp chạy đều và theo dõi ngựa.');
  await page.getByTestId('plan-guide-steps').fill(Array.from({ length: 16 }, (_, i) => `Bước ${i}`).join('\n'));
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('plan-guide-dialog')).toContainText('Tối đa 15 bước');
  await page.getByTestId('plan-guide-steps').fill('Khởi động nhẹ.\nĐo chỉ số ở từng đoạn đường.');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('Đã lưu hướng dẫn');
  await page.goto('/trainer/horses/h-bolt');
  await expect(page.getByTestId('horse-plan-guide')).toContainText('Giữ nhịp chạy đều');
  await expect(page.getByTestId('horse-plan-guide').locator('li')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Lịch sử y tế' })).toBeVisible();
  await expect(page.getByText('Lịch tiêm phòng')).toHaveCount(0);

  await page.getByTestId('edit-guide-KH-0013').click();
  await page.getByTestId('plan-guide-restore').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('horse-plan-guide').locator('li')).toHaveCount(5);
});
