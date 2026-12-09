import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('a notification opens in full, is marked read and only then leads to its page', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  const bell = page.getByTestId('notifications-btn');
  await expect(bell).toHaveAccessibleName('Thông báo (1 mới)');
  await bell.click();
  await page.getByTestId('notification-3').click();
  await expect(page).toHaveURL(/\/groom$/);
  const message = page.getByTestId('notification-message');
  await expect(message).toContainText('Dòng 30');
  await expect(message).toContainText('<b>Ghi chú của HLV</b>');
  await expect(message).toHaveCSS('white-space', 'pre-wrap');
  await expect(bell).toHaveAccessibleName('Thông báo');
  await expect(page.getByTestId('notification-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('notification-dialog')).toHaveCount(0);

  await bell.click();
  await page.getByTestId('notification-3').click();
  await page.getByTestId('notification-open-link').click();
  await expect(page).toHaveURL(/\/groom\/sessions$/);
});

test('a training result notification takes the owner to the trainer comments', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Hoàng Thị Lan');
  await page.getByTestId('notifications-btn').click();
  await page.getByTestId('notification-2').click();
  await page.getByTestId('notification-open-link').click();
  await expect(page).toHaveURL(/\/owner\/horses\/h-galaxy\?tab=TRAIN$/);
  const result = page.getByTestId('training-result-S-0018');
  await expect(result).toContainText('8/10');
  await expect(result).toContainText('Người đánh giá');
  await expect(result).toContainText('Thời điểm');
});
