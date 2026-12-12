import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('club manager sees who is using the system and on which device', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.getByTestId('nav-manager-active-users').click();
  await expect(page.getByTestId('page-title')).toHaveText('Đang truy cập');

  await expect(page.getByTestId('active-users-online')).toHaveText('2');
  await expect(page.getByTestId('active-users-devices')).toHaveText('3');
  await expect(page.getByTestId('active-devices-table').locator('tbody tr')).toHaveCount(3);
  await expect(page.getByTestId('active-devices-table')).toContainText('Điện thoại');

  await expect(page.getByTestId('user-activity-hlv')).toContainText('2 thiết bị');
  await expect(page.getByTestId('user-activity-groom')).toContainText('5 giờ trước');
  await expect(page.getByTestId('user-activity-kho')).toContainText('Chưa đăng nhập');

  await page.getByTestId('active-users-refresh').click();
  await expect(page.getByTestId('active-users-online')).toHaveText('2');
});

test('only the club manager can open the active users page', async ({ page }) => {
  await signIn(page, 'Groom');
  await expect(page.getByTestId('nav-manager-active-users')).toHaveCount(0);
  await page.goto('/manager/active-users');
  await expect(page.getByTestId('active-users-stats')).toHaveCount(0);
});
