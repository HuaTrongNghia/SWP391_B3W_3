import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support';

const trainerRejectsFlash = async (page: Page) => {
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.getByTestId('nav-trainer-race-confirmations').click();
  await page.getByTestId('trainer-reject-DK-0001').click();
  await page.getByTestId('trainer-reason-code').selectOption('POOR_FORM');
  await page.getByTestId('trainer-reason-note').fill('Flash chạy chưa ổn định tuần này.');
  await page.getByTestId('trainer-decision-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('trainer-approve-DK-0001')).toHaveCount(0);
  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'HorseOwner', 'Đỗ Minh Quân');
  await page.getByTestId('nav-owner-race-entries').click();
  await page.getByTestId('owner-entry-DK-0001').click();
  await expect(page.getByTestId('owner-entry-DK-0001')).toContainText('Chờ chủ ngựa quyết định');
  await expect(page.getByTestId('owner-review')).toContainText('Flash chạy chưa ổn định tuần này.');
  await expect(page.getByTestId('entry-complain-btn')).toHaveCount(0);
};

test('owner keeps the horse after the trainer says no and the entry goes to the vet', async ({ page }) => {
  await trainerRejectsFlash(page);
  await page.getByTestId('owner-decision-keep').click();
  await page.getByTestId('owner-decision-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('owner-entry-DK-0001')).toContainText('Chờ bác sĩ khám');
  await expect(page.getByTestId('owner-review')).toHaveCount(0);
});

test('owner swaps in another eligible horse and the new entry links back to the old one', async ({ page }) => {
  await trainerRejectsFlash(page);
  await page.getByTestId('owner-decision-change').click();
  const dialog = page.getByTestId('owner-decision-dialog');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toContainText('Chọn ngựa thay thế');
  await expect(page.getByTestId('owner-change-horse').locator('option')).toHaveText(['— Chọn ngựa —', 'Arrow']);
  await page.getByTestId('owner-change-horse').selectOption({ label: 'Arrow' });
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('owner-entry-DK-0016')).toContainText('Chờ HLV xác nhận');
  await expect(page.getByTestId('owner-entry-replaces')).toContainText('DK-0001');
  await expect(page.getByTestId('owner-entry-DK-0001')).toContainText('Đã hủy');
  await page.getByTestId('owner-entry-replaces-link').click();
  await expect(page.getByTestId('owner-entry-replaced-by')).toContainText('Arrow');
});

test('owner cancels after the trainer says no and the waitlist head gets the slot', async ({ page }) => {
  await trainerRejectsFlash(page);
  await page.getByTestId('owner-decision-cancel').click();
  await page.getByTestId('owner-decision-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('owner-entry-DK-0001')).toContainText('Đã hủy');
  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'ClubManager');
  await page.goto('/manager/tournaments/GD-0001');
  await expect(page.getByTestId('entry-row-DK-0005')).toContainText('Chờ HLV xác nhận');
});
