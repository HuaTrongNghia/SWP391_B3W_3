import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('dialog backdrop covers full viewport on short pages and manager screens reflect approved UI review', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, 'HeadTrainer');
  await page.goto('/trainer/schedule');
  await page.getByTestId('tt-entry-s-S-0021').click();
  await page.getByTestId('evaluate-session-S-0021').click();
  const scrim = page.locator('.ht-scrim').first();
  await expect(scrim).toBeVisible();
  const box = await scrim.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.round(box!.x)).toBe(0);
  expect(Math.round(box!.y)).toBe(0);
  expect(Math.abs(box!.width - 1440)).toBeLessThanOrEqual(4);
  expect(Math.abs(box!.height - 900)).toBeLessThanOrEqual(4);
  await page.getByTestId('dialog-cancel').click();

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'ClubManager');
  await expect(page.getByTestId('dashboard-open-invoices')).toBeVisible();
  await expect(page.getByTestId('dashboard-open-stable')).toBeVisible();

  await page.goto('/manager/registrations');
  await expect(page.locator('[data-testid^="registration-row-photo-"]').first()).toBeVisible();

  await page.goto('/manager/stable');
  await expect(page.getByTestId('manager-stable-zone')).toBeVisible();
  await expect(page.getByTestId('manager-stable-zone-all')).toBeVisible();
  await expect(page.getByTestId('manager-stable-zone-Khu A')).toBeVisible();
  await expect(page.getByTestId('manager-stall-detail')).not.toContainText('/tháng');

  await page.goto('/manager/invoices');
  await page.getByTestId('manager-invoice-row-INV-0055').getByTestId('cancel-invoice-btn').click();
  await expect(page.getByTestId('cancel-invoice-dialog')).toBeVisible();
  await page.locator('#cancel-invoice-reason').fill('Hủy hóa đơn nhập nhầm dịch vụ');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('Đã hủy hóa đơn');
});

test('vet exam conclusion can close a monitoring-only case without VetLock', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/cases');
  await page.getByTestId('exam-case-btn').click();
  await page.getByTestId('exam-continue-monitoring').click();
  await page.locator('#ex-sym').fill('Thở đều trở lại sau nghỉ ngơi');
  await page.locator('#ex-dx').fill('Mỏi cơ thoáng qua sau phiên tập');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('tiếp tục theo dõi');
  await page.getByTestId('case-summary-open-btn').click();
  await expect(page.getByTestId('medical-case-summary-dialog')).toContainText('Đã mở khóa huấn luyện');
  await page.getByTestId('dialog-confirm').click();

  await page.goto('/vet/horses/h-galaxy');
  await expect(page.getByRole('button', { name: /Khóa huấn luyện/ })).toBeVisible();
});

test('emergency medical treatment locks horse, dispenses directly from stock-available, holds VetLock on unpaid recovery, and unlocks after payment', async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/cases');
  await page.getByTestId('exam-case-btn').click();
  await expect(page.getByTestId('exam-requires-treatment')).toBeVisible();
  await page.locator('#ex-sym').fill('Sưng nóng cổ chân trước phải');
  await page.locator('#ex-dx').fill('Viêm khớp cấp cổ chân trước phải');
  await page.locator('#ex-plan').fill('Điều trị kháng viêm khẩn cấp');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('khóa huấn luyện');

  await page.getByTestId('create-protocol-btn').click();
  await page.getByTestId('protocol-emergency').check();
  await page.locator('#ph-name-0').fill('Kháng viêm cấp cứu');
  const picker = page.locator('.ht-proto-add select');
  const itemVal = await picker.locator('option').nth(1).getAttribute('value');
  await picker.selectOption(itemVal!);
  await page.getByRole('button', { name: 'Thêm thuốc' }).click();
  await page.getByTestId('protocol-send-btn').click();
  await expect(page).toHaveURL(/\/vet\/protocols\/PD-\d+$/);
  const protoId = page.url().split('/').pop()!;

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'WarehouseManager');
  await page.goto(`/warehouse/medical/${protoId}`);
  await expect(page.getByTestId('stock-check-submit')).toContainText('Đáp ứng kế hoạch');
  await page.getByTestId('stock-check-submit').click();
  await expect(page.getByTestId('dispense-submit-btn')).toBeVisible();
  await page.getByTestId('dispense-submit-btn').click();
  await expect(page.getByTestId('toast')).toContainText('đã cấp thuốc thực tế GĐ 1');

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'Veterinarian');
  await page.goto(`/vet/protocols/${protoId}`);
  await page.getByTestId('protocol-phase-done').click();
  await page.locator('#pd-text').fill('Hết sưng nóng, đáp ứng tốt với thuốc');
  await page.getByTestId('dialog-confirm').click();
  await page.getByRole('button', { name: 'Kết thúc điều trị' }).click();
  await page.locator('#pd-text').fill('Hoàn tất phác đồ cấp cứu, chuẩn bị xác nhận hồi phục');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('protocol-recover-case-btn')).toBeVisible();
  await page.getByTestId('protocol-recover-case-btn').click();
  await expect(page.getByTestId('recover-case-dialog')).toBeVisible();
  await page.locator('#cl-out').fill('Ngựa đi lại bình thường, lâm sàng hồi phục hoàn toàn');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('VetLock tiếp tục giữ');

  await page.getByTestId('protocol-case-summary-btn').click();
  const summary = page.getByTestId('medical-case-summary-dialog');
  await expect(summary).toContainText('Đã hồi phục · chờ tất toán chi phí ca');
  await expect(summary).toContainText('Đang khóa tập (VetLock)');
  await page.getByTestId('dialog-confirm').click();

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'HorseOwner', 'Hoàng Thị Lan');
  await page.goto('/owner/horses/h-galaxy');
  await page.getByRole('tab', { name: /Sức khỏe & điều trị/ }).click();
  await page.getByTestId(`protocol-owner-summary-${protoId}`).click();
  await expect(page.getByTestId('medical-case-summary-dialog')).toContainText('Đã hồi phục · chờ tất toán chi phí ca');
  const invCode = (await page.getByTestId('summary-invoices-table').locator('tbody tr td.ht-mono').first().textContent())!.trim();
  await page.getByTestId('dialog-confirm').click();

  await page.goto(`/owner/invoices/${invCode}`);
  await page.getByTestId('invoice-pay-btn').click();
  await page.getByRole('button', { name: 'Thành công' }).click();
  await page.getByRole('link', { name: new RegExp(`Về hóa đơn ${invCode}`) }).click();
  await page.getByRole('button', { name: /Mô phỏng IPN từ máy chủ/ }).click();
  await expect(page.getByTestId('toast')).toContainText('Máy chủ đã xác minh giao dịch');

  await page.goto('/owner/horses/h-galaxy');
  await page.getByRole('tab', { name: /Sức khỏe & điều trị/ }).click();
  await page.getByTestId(`protocol-owner-summary-${protoId}`).click();
  await expect(page.getByTestId('medical-case-summary-dialog')).toContainText('Đã mở khóa huấn luyện');
  await expect(page.getByTestId('medical-case-summary-dialog')).toContainText('Được phép tập luyện');
});
