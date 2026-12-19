import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the head trainer reads the week timetable by slot, opens a session and assigns from an empty slot', async ({ page }) => {
  await signIn(page, 'HeadTrainer', 'Lê Minh Tâm');
  await expect(page.getByRole('heading', { name: 'Đang khóa huấn luyện' })).toBeVisible();
  await expect(page.getByText('Lịch tiêm phòng 7 ngày tới')).toHaveCount(0);
  await page.goto('/trainer/schedule');
  const grid = page.getByTestId('week-timetable');
  await expect(grid).toBeVisible();
  await expect(grid.locator('thead th')).toHaveCount(8);
  await expect(page.getByTestId('tt-day-03-10-2026')).toContainText('Thứ 7');
  await expect(grid.locator('tbody th').first()).toContainText('05:00–07:00');
  await expect(page.getByTestId('tt-entry-s-S-0020')).toContainText('Hoàn thành');

  await expect(page.getByRole('heading', { name: 'Chờ đánh giá phong độ' })).toBeVisible();
  await expect(page.getByText('Lịch tiêm 7 ngày tới')).toHaveCount(0);

  await page.getByTestId('tt-entry-s-S-0024').click();
  const sheet = page.getByTestId('tt-detail-dialog');
  await expect(sheet).toContainText('Thunder');
  await expect(sheet.getByTestId('tt-session-info')).toContainText('Ngoài khung giờ');
  await expect(sheet.getByTestId('tt-open-session')).toHaveAttribute('href', '/trainer/sessions/S-0024');
  await sheet.getByTestId('tt-detail-close').click();
  await expect(sheet).toHaveCount(0);

  await page.getByTestId('tt-next-week').click();
  await expect(page.getByTestId('tt-entry-s-S-0024')).toHaveCount(0);
  await page.getByTestId('tt-this-week').click();
  await expect(page.getByTestId('tt-entry-s-S-0024')).toBeVisible();

  await page.getByTestId('tt-add-04-10-2026-5').click();
  const dialog = page.getByTestId('assign-session-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('assign-date-input')).toHaveValue('04/10/2026');
  await expect(dialog.getByTestId('assign-time-input')).toHaveValue('15:00');
});

test('a groom sees training sessions and non-feeding care tasks in one weekly timetable and opens their details', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions');
  await expect(page.getByTestId('week-timetable')).toBeVisible();
  await expect(page.getByTestId('tt-entry-t-TK-0313')).toBeVisible();
  await expect(page.getByTestId('tt-entry-t-TK-0312')).toBeVisible();
  await expect(page.getByTestId('tt-entry-t-TK-0311')).toHaveCount(0);
  await expect(page.getByTestId('tt-entry-t-TK-0314')).toHaveCount(0);
  await expect(page.getByTestId('week-timetable')).not.toContainText('Cho ăn');
  await expect(page.getByTestId('tt-entry-s-S-0020')).toBeVisible();
  await expect(page.getByTestId('tt-entry-s-S-0020')).not.toContainText('S-0020');

  await page.getByTestId('tt-entry-s-S-0024').click();
  const sheet = page.getByTestId('tt-detail-dialog');
  await expect(sheet.getByTestId('tt-session-window')).toContainText('Được bắt đầu từ 10:30');
  await expect(sheet).not.toContainText('Cho ăn');
  await expect(sheet.getByTestId('tt-open-session')).toHaveText(/Bắt đầu/);
  await sheet.getByTestId('tt-detail-close').click();

  await page.getByTestId('tt-entry-t-TK-0313').click();
  await expect(sheet.getByTestId('tt-task-info')).toContainText('Dọn chuồng');
  await expect(sheet.getByTestId('tt-open-task')).toHaveAttribute('href', '/groom');
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  await page.getByTestId('groom-view-list').click();
  await expect(page.getByTestId('session-window-S-0024')).toBeVisible();
});

test('feeding tasks stay only on the groom today page, not in the training sessions timetable', async ({ page }) => {
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom');
  await expect(page.getByTestId('task-TK-0311')).toBeVisible();
  await page.goto('/groom/sessions');
  await expect(page.getByTestId('tt-entry-s-S-0020')).toBeVisible();
  await expect(page.getByTestId('tt-entry-t-TK-0311')).toHaveCount(0);
  await expect(page.getByTestId('week-timetable')).not.toContainText('Cho ăn');
});
