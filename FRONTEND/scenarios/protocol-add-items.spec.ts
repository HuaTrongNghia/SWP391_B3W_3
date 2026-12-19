import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('vet adds medicine to a stock-available protocol, creating the next version sent to stock check', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/protocols/PD-0012');
  const path = page.getByTestId('protocol-path');
  await expect(path).toContainText('Chờ kho kiểm tồn');
  await expect(path).toContainText('Hoàn tất');
  await expect(path).not.toContainText(/[A-Z]{3,}_[A-Z]/);
  await expect(page.getByText('Sửa phác đồ (phiên bản mới)')).toHaveCount(0);
  await page.getByTestId('add-items-btn').click();
  const dialog = page.getByTestId('add-items-dialog');
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('dialog-confirm')).toBeDisabled();

  const select = page.getByTestId('add-item-select');
  await expect(select.locator('option')).not.toHaveCount(1);
  await expect(select.locator('optgroup')).not.toHaveCount(0);
  await expect(page.getByTestId('add-item-line')).toBeDisabled();
  const firstItem = await select.locator('option').nth(1).getAttribute('value');
  await select.selectOption(firstItem!);
  await expect(page.getByTestId('dialog-confirm')).toBeEnabled();
  await expect(dialog.getByText('Chi phí thêm:')).toHaveCount(0);
  await page.getByTestId('add-item-qty').fill('0');
  await page.getByTestId('add-item-line').click();
  await expect(dialog.getByText('Số lượng phải là số nguyên ≥ 1.')).toBeVisible();
  await page.getByTestId('add-item-qty').fill('2');
  await page.getByTestId('add-item-line').click();
  await expect(page.getByTestId('add-item-list').locator('tbody tr')).toHaveCount(1);
  await expect(dialog.getByText('Chi phí thêm:')).toBeVisible();

  await page.getByTestId('dialog-confirm').click();
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/PD-0012$/);
  await expect(page.getByText('phiên bản 2')).toBeVisible();
});

test('a paid protocol is kept: the vet cannot replace it with a new version', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/protocols/PD-0012');
  await expect(page.getByTestId('add-items-btn')).toBeVisible();
  await page.evaluate(async () => {
    const { http } = await import(/* @vite-ignore */ '/src/api/http.ts' as string);
    await http.patch('/protocols/PD-0012', { phaseBilling: [{ phaseNo: 1, invoiceId: 'INV-TEST', amount: 1000, status: 'PAID' }] });
  });
  await page.reload();
  await expect(page.getByTestId('protocol-paid-no-replace')).toContainText('chỉ trả thêm phần mới');
  await expect(page.getByTestId('add-items-btn')).toHaveCount(0);
  await expect(page.getByTestId('cancel-protocol-btn')).toBeVisible();
  await page.evaluate(async () => {
    const { http } = await import(/* @vite-ignore */ '/src/api/http.ts' as string);
    await http.patch('/protocols/PD-0012', { state: 'ON_HOLD_PAYMENT', dispensedPhases: [1] });
  });
  await page.reload();
  await expect(page.getByTestId('protocol-paid-no-replace')).toBeVisible();
  await expect(page.getByTestId('cancel-protocol-btn')).toHaveCount(0);
});

test('during treatment the vet adds medicine with a reason instead of creating a new version', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/protocols/PD-0013');
  await expect(page.getByTestId('add-items-btn')).toBeVisible();
  await page.goto('/vet/protocols/PD-0009');
  await expect(page.getByTestId('cancel-protocol-btn')).toHaveCount(0);
  await page.getByTestId('add-items-btn').click();
  await expect(page.getByTestId('add-item-no-phase')).toBeVisible();
  await expect(page.getByTestId('dialog-confirm')).toBeDisabled();
  await page.evaluate(async () => {
    const { http } = await import(/* @vite-ignore */ '/src/api/http.ts' as string);
    await http.patch('/protocols/PD-0009', { dispensedPhases: [1, 2], phaseProgress: [{ phaseNo: 1, status: 'COMPLETED' }, { phaseNo: 2, status: 'IN_PROGRESS' }] });
  });
  await page.reload();
  await page.getByTestId('add-items-btn').click();
  await expect(page.getByTestId('add-item-no-phase')).toHaveCount(0);
  await expect(page.getByTestId('add-items-dialog')).toContainText('Bổ sung thuốc khi điều trị');
  const select = page.getByTestId('add-item-select');
  await select.selectOption((await select.locator('option').nth(1).getAttribute('value'))!);
  await page.getByTestId('add-item-line').click();
  await expect(page.getByTestId('dialog-confirm')).toBeDisabled();
  await page.locator('#add-item-reason').fill('Vết thương chậm lành');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('add-items-dialog')).toBeHidden();
  await expect(page).toHaveURL(/PD-0009$/);
});

test('vet cancels a protocol waiting for stock check, giving a reason', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/protocols/PD-0014');
  await page.getByTestId('cancel-protocol-btn').click();
  await page.locator('#pd-text').fill('ngắn');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('cancel-protocol-btn')).toHaveCount(0);
  await expect(page.getByText('Phác đồ đã đóng.')).toBeVisible();
});

test('vet cannot create another protocol for an exam case that already has an open protocol', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/protocols/new?horse=h-bolt&case=C-0009');
  await expect(page).toHaveURL(/\/vet\/protocols\/PD-0012$/);
  await page.goto('/vet/protocols/new?horse=h-bolt&case=C-0014');
  await expect(page).toHaveURL(/\/vet\/protocols\/PD-0014$/);
  await expect(page.getByTestId('cancel-protocol-btn')).toBeVisible();
});

test('vet can open a new protocol form after an old protocol is closed', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/protocols/new?horse=h-flash&case=C-0006');
  await expect(page).toHaveURL(/\/vet\/protocols\/new\?horse=h-flash&case=C-0006$/);
  await expect(page.getByText(/Tạo phác đồ điều trị/)).toBeVisible();
});

test('vet can mark a protocol as emergency', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/protocols/new?horse=h-flash&case=C-0006');
  const emergency = page.getByTestId('protocol-emergency');
  await expect(emergency).not.toBeChecked();
  await emergency.check();
  await expect(emergency).toBeChecked();
});

test('vet cannot complete a phase before its medicine is dispensed and paid', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.goto('/vet/protocols/PD-0009');
  await expect(page.getByTestId('protocol-phase-start')).toBeDisabled();
  await expect(page.getByTestId('protocol-phase-done')).toHaveCount(0);
  await expect(page.getByText(/chủ ngựa thanh toán và kho cấp thuốc/i)).toBeVisible();
});

test('owner sees the phase payment notice and invoice', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Vũ Thị Mai');
  await page.goto('/owner/horses/h-wind');
  await page.getByRole('tab', { name: /Sức khỏe & điều trị/ }).click();
  await expect(page.getByTestId('phase-payment-notice')).toContainText('Giai đoạn 2');
  await expect(page.getByTestId('phase-payment-notice')).toContainText('INV-0054');
});

test('warehouse sees replaced protocols and what changed between versions', async ({ page }) => {
  await signIn(page, 'WarehouseManager');
  await page.goto('/warehouse/medical');
  await page.getByRole('tab', { name: /Bác sĩ đã đổi \/ hủy/ }).click();
  await expect(page.locator('td.id', { hasText: 'PD-0010' })).toBeVisible();
  await expect(page.getByText(/Đã thay bằng PD-0011/)).toBeVisible();
  await page.goto('/warehouse/medical/PD-0010');
  await expect(page.getByTestId('protocol-superseded')).toBeVisible();
  await page.goto('/warehouse/medical/PD-0011');
  await expect(page.getByText('Thay đổi so với PD-0010')).toBeVisible();
});
