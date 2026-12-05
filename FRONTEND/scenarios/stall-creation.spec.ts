import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the manager creates an empty clean stall in an existing zone', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.getByTestId('nav-manager-stable').click();
  await page.getByTestId('stall-create-btn').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('stall-create-dialog')).toContainText('Nhập mã chuồng');

  await page.getByTestId('stall-create-code').fill('  a-01 ');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('stall-create-dialog')).toContainText('Mã chuồng A-01 đã tồn tại');

  await page.getByTestId('stall-create-code').fill('a-09');
  await page.getByTestId('stall-create-zone').selectOption('Khu A');
  await page.getByTestId('stall-create-fee').fill('1000000.555');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('stall-create-dialog')).toContainText('tối đa 2 chữ số thập phân');

  await page.getByTestId('stall-create-fee').fill('1000000');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('Đã tạo chuồng A-09 ở Khu A');
  await expect(page.getByTestId('stall-create-dialog')).toHaveCount(0);
  await expect(page.getByTestId('stall-A-09')).toContainText('Trống');
  await expect(page.getByTestId('stall-A-09')).toContainText('Sạch');
  await expect(page.getByTestId('manager-stall-detail')).toContainText('Khu A');
  await expect(page.getByTestId('manager-stall-fee')).toContainText('1.000.000');
});

test('a new zone typed with different case reuses the existing zone name', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.getByTestId('nav-manager-stable').click();
  await page.getByTestId('stall-create-btn').click();
  await page.getByTestId('stall-create-code').fill('D-01');
  await page.getByTestId('stall-create-zone').selectOption('__new__');
  await page.getByTestId('stall-create-new-zone').fill('  khu b ');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('Đã tạo chuồng D-01 ở Khu B');

  await page.getByTestId('stall-create-btn').click();
  await page.getByTestId('stall-create-code').fill('E-01');
  await page.getByTestId('stall-create-zone').selectOption('__new__');
  await page.getByTestId('stall-create-new-zone').fill('Khu E');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('Đã tạo chuồng E-01 ở Khu E');
  await expect(page.getByTestId('manager-stable-zone').locator('option')).toContainText(['Khu E']);
});
