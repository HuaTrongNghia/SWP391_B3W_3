import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the registration list stays compact and an approved horse opens its own page', async ({ page }) => {
  await signIn(page, 'HorseOwner');
  await page.goto('/owner/registrations');
  const row = page.getByTestId('registration-row-REG-0014');
  await expect(row).toContainText('Spirit');
  await expect(row).toContainText('Đã duyệt');
  await expect(page.getByText('Danh mục kiểm tra')).toHaveCount(0);
  await expect(page.getByText('Diễn biến')).toHaveCount(0);
  await page.getByTestId('registration-detail-REG-0014').click();
  await expect(page).toHaveURL(/\/owner\/horses\/h-spirit$/);
  await expect(page.getByTestId('page-title')).toHaveText('Spirit');
  await page.getByRole('tab', { name: 'Hồ sơ đăng ký' }).click();
  await expect(page.getByTestId('registration-record')).toContainText('Giấy tờ sở hữu hợp lệ');
  await expect(page.getByTestId('registration-history')).toBeVisible();
});

test('a horse waiting for approval opens its registration details', async ({ page }) => {
  await signIn(page, 'HorseOwner');
  await page.goto('/owner/registrations');
  await page.getByTestId('registration-detail-REG-0019').click();
  await expect(page).toHaveURL(/\/owner\/registrations\/REG-0019$/);
  await expect(page.getByTestId('page-title')).toHaveText('Thunder Bay');
  await expect(page.getByTestId('registration-pending')).toBeVisible();
  await expect(page.getByTestId('registration-record')).toBeVisible();
  await expect(page.getByText('Chưa cấp chuồng')).toBeVisible();
  await page.getByTestId('back-btn').click();
  await expect(page).toHaveURL(/\/owner\/registrations$/);
});
