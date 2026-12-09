import { expect, test } from '@playwright/test';
import { signIn } from './support';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const photo = { name: 'ngua.png', mimeType: 'image/png', buffer: PNG };

test('registration offers an optional photo with preview, checks it, and accepts another breed', async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, 'HorseOwner');
  await page.goto('/owner/registrations/new');
  await expect(page.getByTestId('rg-docs-notice')).toContainText('phải còn hạn');
  await expect(page.getByTestId('rg-after-submit')).toContainText('Nếu từ chối sẽ đính kèm nguyên nhân');
  await page.getByTestId('rg-name-input').fill('Ánh Dương');
  await expect(page.getByTestId('rg-photo-preview')).toHaveText('Á');
  await page.getByTestId('rg-photo-input').setInputFiles({ name: 'gia.png', mimeType: 'image/png', buffer: Buffer.alloc(64, 65) });
  await expect(page.getByTestId('rg-photo-error')).toContainText('không phải JPG/PNG thật');
  await page.getByTestId('rg-photo-input').setInputFiles({ name: 'to.png', mimeType: 'image/png', buffer: Buffer.alloc(3 * 1024 * 1024, 65) });
  await expect(page.getByTestId('rg-photo-error')).toContainText('tối đa 2 MB');
  await page.getByTestId('rg-photo-input').setInputFiles(photo);
  await expect(page.getByTestId('rg-photo-preview')).toHaveAttribute('data-photo', 'image');

  await page.getByTestId('rg-breed-input').fill('Lusitano');
  await page.getByTestId('rg-breed-option').filter({ hasText: 'Khác' }).click();
  await page.getByTestId('rg-color-input').fill('Nâu');
  await page.getByTestId('registration-submit').click();
  await expect(page.getByText('Giống khác: nhập tên giống')).toBeVisible();
  await page.getByTestId('rg-breed-other-input').fill('Lusitano');
  await page.getByTestId('rg-height-input').fill('165');
  await page.getByTestId('rg-weight-input').fill('480');
  const pdf = (text: string) => Buffer.from(`%PDF-1.4\n${text}\n%%EOF`);
  await page.getByTestId('doc-own-input').setInputFiles({ name: 'so-huu.pdf', mimeType: 'application/pdf', buffer: pdf('so huu'.repeat(2000)) });
  await page.getByTestId('doc-health-input').setInputFiles({ name: 'suc-khoe.pdf', mimeType: 'application/pdf', buffer: pdf('suc khoe'.repeat(2000)) });
  await page.getByTestId('registration-submit').click();
  await expect(page).toHaveURL(/\/owner\/registrations$/);
  await expect(page.getByText('Ánh Dương').first()).toBeVisible();

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'ClubManager');
  await page.goto('/manager/registrations');
  await page.locator('tr', { hasText: 'Ánh Dương' }).getByRole('button').click();
  await expect(page.getByTestId('registration-photo')).toHaveAttribute('data-photo', 'image');
  await expect(page.getByText('Lusitano').first()).toBeVisible();
});

test('the owner sees the coat colour, one initial letter, and can change the horse photo', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Đỗ Minh Quân');
  await page.goto('/owner');
  await expect(page.getByTestId('horse-photo').first()).toHaveText(/^.$/u);
  await page.locator('.ht-horse-card').first().click();
  await expect(page.getByTestId('horse-color')).toHaveText('Chưa cập nhật');
  await expect(page.getByTestId('horse-photo-main')).toHaveAttribute('data-photo', 'initial');
  await page.getByTestId('horse-photo-input').setInputFiles(photo);
  await expect(page.getByTestId('toast')).toContainText('Đã cập nhật ảnh ngựa');
  await expect(page.getByTestId('horse-photo-main')).toHaveAttribute('data-photo', 'image');
});

test('a user changes their profile picture', async ({ page }) => {
  await signIn(page, 'Groom');
  await page.goto('/my-profile');
  await page.getByTestId('avatar-input').setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: PNG });
  await expect(page.getByTestId('avatar-error')).toContainText('JPG, PNG hoặc WEBP');
  await page.getByTestId('avatar-input').setInputFiles(photo);
  await expect(page.getByTestId('toast')).toContainText('Đã đổi ảnh đại diện');
  await expect(page.getByTestId('profile-card').locator('img')).toBeVisible();
});
