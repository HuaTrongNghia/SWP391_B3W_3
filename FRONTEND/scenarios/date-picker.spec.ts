import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('date fields open one shared month calendar: past days are blocked, months can be changed and a day is picked', async ({ page }) => {
  await signIn(page, 'HeadTrainer');
  await page.goto('/trainer/schedule');
  await page.getByRole('button', { name: 'Phân công phiên tập' }).click();
  const dialog = page.getByTestId('assign-session-dialog');
  const input = dialog.getByTestId('assign-date-input');
  await expect(input).toHaveValue('03/10/2026');

  await input.click();
  const panel = page.getByTestId('assign-date-input-panel');
  await expect(panel).toBeVisible();
  await expect(page.getByTestId('assign-date-input-month')).toHaveText('Tháng 10, 2026');
  await expect(panel.getByRole('columnheader')).toHaveText(['Cn', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']);
  await expect(page.getByTestId('assign-date-input-day-2026-10-03')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('assign-date-input-day-2026-10-02')).toBeDisabled();

  await page.getByTestId('assign-date-input-next').click();
  await expect(page.getByTestId('assign-date-input-month')).toHaveText('Tháng 11, 2026');
  await page.getByTestId('assign-date-input-day-2026-11-05').click();
  await expect(panel).toHaveCount(0);
  await expect(input).toHaveValue('05/11/2026');
  await expect(dialog.getByText('T5')).toBeVisible();

  await input.fill('24/12/2026');
  await expect(input).toHaveAttribute('data-value', '2026-12-24');
  await page.getByTestId('assign-date-input-toggle').click();
  await expect(page.getByTestId('assign-date-input-month')).toHaveText('Tháng 12, 2026');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(dialog).toBeVisible();
});

