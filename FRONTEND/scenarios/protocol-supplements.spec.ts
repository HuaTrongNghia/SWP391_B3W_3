import { expect, test, type Page } from '@playwright/test';
import { signIn, type Role } from './support';

const switchTo = async (page: Page, role: Role, path: string) => {
  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, role);
  await page.goto(path);
};

const invoicesOf = (page: Page) => page.evaluate(async () => {
  const { http } = await import(/* @vite-ignore */ '/src/api/http.ts' as string);
  const { data } = await http.get('/invoices');
  return (data as { id: string; amount: number; service?: string }[]).filter((i) => i.service === 'Thuốc bổ sung phác đồ PD-0009');
});

test('supplement medicine: shortage, revision, full approval, payment, then dispensing', async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, 'Veterinarian');
  await page.evaluate(async () => {
    const { http } = await import(/* @vite-ignore */ '/src/api/http.ts' as string);
    await http.patch('/protocols/PD-0009', { dispensedPhases: [1, 2], phaseProgress: [{ phaseNo: 1, status: 'COMPLETED' }, { phaseNo: 2, status: 'IN_PROGRESS' }] });
  });
  await page.goto('/vet/protocols/PD-0009');
  await page.getByTestId('add-items-btn').click();
  for (const [item, qty] of [['VT-0029', '5'], ['VT-0008', '2']]) {
    await page.getByTestId('add-item-select').selectOption(item);
    await page.getByTestId('add-item-qty').fill(qty);
    await page.getByTestId('add-item-dosage').fill('1 lần/ngày');
    await page.getByTestId('add-item-line').click();
  }
  await page.locator('#add-item-reason').fill('Vết thương chậm lành');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('Chưa phát sinh hóa đơn');
  await expect(page.getByTestId('supplement-row-1')).toContainText('Chờ kho duyệt');
  await expect(page.getByTestId('supplement-row-1')).toContainText('1 lần/ngày');

  await switchTo(page, 'WarehouseManager', '/warehouse/medical');
  await expect(page.getByRole('row', { name: /PD-0009/ })).toContainText('Duyệt thuốc bổ sung');
  await page.goto('/warehouse/medical/PD-0009');
  await page.getByTestId('warehouse-review-supplement').click();
  await expect(page.getByTestId('supplement-error')).toContainText('Kho không đủ Butorphanol');
  await expect(page.getByTestId('supplement-row-2')).toContainText('Chờ kho duyệt');
  expect(await invoicesOf(page)).toHaveLength(0);

  await page.getByTestId('supplement-shortage-2').click();
  await page.locator('#supplement-shortage-note').fill('Kho báo nhầm');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('supplement-shortage-dialog')).toContainText('Kho hiện đã đủ thuốc');
  await page.getByTestId('dialog-cancel').click();
  await page.getByTestId('supplement-shortage-1').click();
  await page.locator('#supplement-shortage-note').fill('Kho chỉ còn 3');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('supplement-row-1')).toContainText('Kho báo thiếu');

  await switchTo(page, 'Veterinarian', '/vet/protocols/PD-0009');
  await expect(page.getByTestId('supplement-shortage-notice')).toBeVisible();
  await expect(page.getByTestId('supplement-row-1')).toContainText('Kho chỉ còn 3');
  await page.getByTestId('supplement-revise-1').click();
  await page.getByTestId('revise-supplement-qty').fill('2');
  await page.locator('#revise-reason').fill('Giảm liều theo tồn kho');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('supplement-row-1')).toContainText('Đã thay bằng yêu cầu khác');
  await expect(page.getByTestId('supplement-revise-1')).toHaveCount(0);
  await expect(page.getByTestId('supplement-row-3')).toContainText('Chờ kho duyệt');

  await switchTo(page, 'WarehouseManager', '/warehouse/medical/PD-0009');
  await page.getByTestId('warehouse-review-supplement').click();
  await expect(page.getByTestId('supplement-row-3')).toContainText('Đã duyệt · chờ cấp');
  const invoices = await invoicesOf(page);
  expect(invoices.map((i) => i.amount)).toEqual([2 * 850_000 + 2 * 65_000]);
  await page.getByTestId('warehouse-dispense-supplement').click();
  await expect(page.getByTestId('supplement-error')).toContainText('chưa thanh toán');

  await page.evaluate(async (id) => {
    const { http } = await import(/* @vite-ignore */ '/src/api/http.ts' as string);
    await http.patch(`/invoices/${id}`, { status: 'PAID' });
  }, invoices[0].id);
  await page.getByTestId('warehouse-dispense-supplement').click();
  await expect(page.getByTestId('supplement-row-3')).toContainText('Đã cấp thuốc');
  await expect(page.getByTestId('warehouse-dispense-supplement')).toHaveCount(0);
});
