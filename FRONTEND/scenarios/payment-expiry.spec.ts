import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the payment page shows when the transaction expires', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Đỗ Minh Quân');
  await page.goto('/owner/invoices');
  await page.locator('a[href^="/owner/invoices/INV-"]').first().click();
  await page.getByTestId('invoice-pay-btn').click();
  await expect(page.getByTestId('payment-expiry')).toContainText('Hết hạn thanh toán lúc');
});

test('receiving goods has no expiry column', async ({ page }) => {
  await signIn(page, 'WarehouseManager');
  await page.goto('/warehouse/shipments');
  await page.getByRole('button', { name: /Nhận hàng|Xác nhận nhận/ }).first().click();
  await expect(page.getByTestId('shipment-receive-dialog')).toBeVisible();
  await expect(page.getByTestId('shipment-receive-dialog')).not.toContainText('HSD');
});
