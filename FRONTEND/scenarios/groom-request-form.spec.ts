import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the groom cannot send a supply request with missing or invalid data', async ({ page }) => {
  await signIn(page, 'Groom');
  await page.goto('/groom/requests');
  const form = page.getByTestId('request-form');
  const error = page.getByTestId('request-error');
  const submit = page.getByTestId('request-submit');
  const rows = page.locator('table tbody tr');
  await expect(rows.first()).toBeVisible();
  const before = await rows.count();

  await submit.click();
  await expect(error).toContainText('chọn vật tư');

  await form.locator('#rq-item').selectOption({ index: 1 });
  for (const qty of ['0', '-5', '2.5', '1e3', 'abc']) {
    await form.locator('#rq-qty').fill(qty);
    await submit.click();
    await expect(error).toContainText('số nguyên ≥ 1');
  }
  await form.locator('#rq-qty').fill('99999999');
  await expect(page.getByTestId('request-over-stock')).toBeVisible();
  await submit.click();
  await expect(error).toContainText('tối đa 10.000');

  await form.locator('#rq-qty').fill('2');
  await form.locator('#rq-date').fill('32/13/2020');
  await submit.click();
  await expect(error).toContainText('Ngày cần không hợp lệ');
  await form.locator('#rq-date').fill('01/01/2020');
  await submit.click();
  await expect(error).toContainText('quá khứ');

  await form.locator('#rq-date').fill('04/10/2026');
  await form.locator('#rq-reason').fill('   ');
  await submit.click();
  await expect(error).toContainText('lý do');
  await expect(rows).toHaveCount(before);

  await form.locator('#rq-reason').fill('Cám Khu A sắp hết');
  await submit.click();
  await expect(page.getByTestId('toast')).toContainText('Đã gửi yêu cầu cho Quản lý kho');
  await expect(error).toHaveCount(0);
  await expect(rows).toHaveCount(before + 1);
});
