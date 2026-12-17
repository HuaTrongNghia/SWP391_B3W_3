import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('approving a horse can assign a trainer, but not one who already has five horses', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.goto('/manager/registrations/REG-0017');
  await expect(page.getByTestId('approve-registration-btn')).toBeVisible();
  for (const button of await page.getByRole('button', { name: 'Đạt', exact: true }).all()) await button.click();
  await page.getByTestId('approve-registration-btn').click();
  const dialog = page.getByTestId('approve-registration-dialog');
  const trainer = page.getByTestId('approve-trainer-select');
  await expect(trainer.locator('option')).toHaveCount(3);

  await trainer.selectOption('11');
  await expect(page.getByTestId('approve-trainer-full')).toContainText('Không thể phân công: HLV Lê Minh Tâm đã được phân công đủ');
  await expect(dialog.getByTestId('dialog-confirm')).toBeDisabled();

  await trainer.selectOption('2');
  await expect(page.getByTestId('approve-trainer-full')).toHaveCount(0);
  await expect(page.getByTestId('approve-trainer-ok')).toContainText('4/5');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('toast')).toContainText('phân công cho HLV Trần Đức Hùng');
  await expect(page.getByText('phân công HLV Trần Đức Hùng')).toBeVisible();
});

test('the trainer is optional when approving a horse', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.goto('/manager/registrations/REG-0017');
  await expect(page.getByTestId('approve-registration-btn')).toBeVisible();
  for (const button of await page.getByRole('button', { name: 'Đạt', exact: true }).all()) await button.click();
  await page.getByTestId('approve-registration-btn').click();
  const dialog = page.getByTestId('approve-registration-dialog');
  await expect(page.getByTestId('approve-trainer-select')).toHaveValue('');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('toast')).toContainText('Đã phê duyệt REG-0017');
});
