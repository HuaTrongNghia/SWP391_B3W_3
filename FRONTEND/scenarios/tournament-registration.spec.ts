import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('owner sees eligibility reasons, proposes one horse and holds a slot', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Đỗ Minh Quân');
  await page.getByTestId('nav-owner-tournaments').click();
  await expect(page.getByTestId('tournament-fit-GD-0003')).toContainText('Phù hợp');
  await expect(page.getByTestId('horse-reasons-GD-0003-h-arrow')).toContainText('Tuổi 3 nhỏ hơn tối thiểu 4');
  await expect(page.getByTestId('tournament-pick-GD-0003-h-arrow')).toBeDisabled();
  await expect(page.getByTestId('tournament-propose-GD-0001')).toHaveCount(0);
  await page.getByTestId('tournament-propose-GD-0003').click();
  await page.getByTestId('propose-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('tournament-propose-GD-0003')).toHaveCount(0);
  await page.getByTestId('tournament-my-entry-GD-0003').click();
  await expect(page.getByTestId('owner-entry-DK-0016')).toContainText('Chờ HLV xác nhận');
  await expect(page.getByTestId('owner-entry-deadline')).toContainText('05/10/2026 10:31');
  await expect(page.getByTestId('entry-cancel-btn')).toBeVisible();
});

test('trainer rejection needs a reason and keeps the slot while the owner decides', async ({ page }) => {
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.getByTestId('nav-trainer-race-confirmations').click();
  await page.getByTestId('trainer-reject-DK-0001').click();
  await page.getByTestId('trainer-decision-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('trainer-decision-dialog')).toContainText('Chọn lý do từ chối');
  await page.getByTestId('trainer-reason-code').selectOption('TRAINING_PLAN');
  await page.getByTestId('trainer-decision-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('trainer-decision-dialog')).toContainText('Nhập giải thích cho chủ ngựa');
  await page.getByTestId('trainer-reason-note').fill('Trùng giai đoạn tăng tốc quan trọng của Flash.');
  await page.getByTestId('trainer-decision-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('trainer-approve-DK-0001')).toHaveCount(0);

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'ClubManager');
  await page.goto('/manager/tournaments/GD-0001');
  await expect(page.getByTestId('entry-row-DK-0001')).toContainText('Chờ chủ ngựa quyết định');
  await expect(page.getByTestId('held-table')).toContainText('Flash');
  await expect(page.getByTestId('waitlist-table')).toContainText('Blaze');
});

test('vet pass issues the entry fee invoice for the owner', async ({ page }) => {
  await signIn(page, 'Veterinarian');
  await page.getByTestId('nav-vet-race-exams').click();
  await expect(page.getByTestId('vet-entry-deadline-DK-0002')).toContainText('04/10/2026 08:30');
  await page.getByTestId('vet-exam-DK-0002').click();
  await page.getByTestId('vet-exam-note').fill('Tim phổi bình thường, dáng đi đều.');
  await page.getByTestId('vet-exam-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('vet-exam-DK-0002')).toHaveCount(0);

  await page.getByTestId('user-menu-btn').click();
  await page.getByTestId('logout-btn').click();
  await signIn(page, 'HorseOwner', 'Hoàng Thị Lan');
  await page.getByTestId('nav-owner-race-entries').click();
  await page.getByTestId('owner-entry-DK-0002').click();
  await expect(page.getByTestId('owner-entry-DK-0002')).toContainText('Chờ nộp lệ phí');
  await expect(page.getByTestId('entry-pay-btn')).toHaveAttribute('href', /\/owner\/invoices\/INV-/);
});

test('manager records results with prize money and has no race-complaints menu', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await expect(page.getByTestId('nav-manager-race-complaints')).toHaveCount(0);
  await page.goto('/manager/tournaments');
  await expect(page.getByTestId('tournament-row-GD-0005')).toContainText('Chờ nhập kết quả');
  await page.goto('/manager/tournaments/GD-0005');
  await page.getByTestId('tournament-results-btn').click();
  for (const [id, rank, time] of [['DK-0011', '2', '1:12:80'], ['DK-0012', '1', '1:12:10'], ['DK-0013', '3', '1:13:05']]) {
    await page.getByTestId(`result-rank-${id}`).fill(rank);
    await page.getByTestId(`result-time-${id}`).fill(time);
  }
  const dialog = page.getByTestId('tournament-results-dialog');
  await page.getByTestId('result-rank-DK-0013').fill('99');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toContainText('lớn hơn số suất tối đa của giải (4)');
  await page.getByTestId('result-rank-DK-0013').fill('3');
  await page.getByTestId('result-time-DK-0013').fill('1:73:05');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toContainText('m:ss:cc');
  await page.getByTestId('result-time-DK-0013').fill('1:13.05.');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toContainText('ví dụ 1:35:78');
  await page.getByTestId('result-time-DK-0013').fill('1:13:05');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('entry-row-DK-0012')).toContainText('20.000.000 ₫');
  await expect(page.getByTestId('entry-row-DK-0012')).toContainText('1:12:10');
  await expect(page.getByTestId('tournament-results-btn')).toHaveCount(0);
});

test('manager imports an external tournament with complete data, VND fee and date rules, then publishes it', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.getByTestId('nav-manager-tournaments').click();
  await expect(page.getByTestId('tournament-row-GD-0001')).toBeVisible();
  await expect(page.getByTestId('tournament-edit-GD-0001')).toHaveCount(0);
  await page.getByTestId('tournament-create-btn').click();
  const dialog = page.getByTestId('tournament-form-dialog');
  await expect(dialog).toContainText('Nhập giải đấu');
  await dialog.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('tournament-form-missing')).toBeVisible();
  await expect(dialog).toContainText('Nhập tuổi tối thiểu');
  await expect(dialog).toContainText('Nhập cân nặng tối đa');
  await expect(dialog).toContainText('Chọn ít nhất một giống');

  await page.getByTestId('tournament-name').fill('Giải 00whdf');
  await page.getByTestId('tournament-organizer').fill('999');
  await page.getByTestId('tournament-location').fill('2026');
  await page.getByTestId('tournament-slots').fill('2');
  await page.getByTestId('tournament-prize-amount-0').fill('1000000');
  await page.getByTestId('tournament-prize-amount-1').fill('1000000');
  await page.getByTestId('tournament-prize-amount-2').fill('1000000');
  await expect(dialog).toContainText('Tên giải không có từ bắt đầu bằng số dính liền chữ');
  await expect(dialog).toContainText('Ban tổ chức phải có chữ, không chỉ gồm số');
  await expect(dialog).toContainText('Địa điểm phải có chữ, không chỉ gồm số');
  await expect(dialog).toContainText('Số suất tối đa từ 3 đến 500');
  await expect(dialog).toContainText('Số hạng thưởng không vượt số suất tối đa (2)');
  await page.getByTestId('tournament-minSlots').fill('4');
  await page.getByTestId('tournament-slots').fill('3');
  await expect(dialog).toContainText('Số suất tối đa phải lớn hơn hoặc bằng số suất tối thiểu');
  await page.getByTestId('tournament-slots').fill('10');
  await expect(dialog).toContainText('Hạng sau phải có tiền thưởng thấp hơn hạng trước');
  await page.getByTestId('tournament-name').fill('Giải thử nghiệm mùa đông');
  await page.getByTestId('tournament-organizer').fill('CLB Đua ngựa HCM');
  await page.getByTestId('tournament-location').fill('Trường đua Đại Nam');
  await page.getByTestId('tournament-raceDate').fill('2026-10-06');
  await expect(dialog).toContainText('Ngày thi đấu phải sau hôm nay ít nhất 5 ngày');
  await page.getByTestId('tournament-raceDate').fill('2026-12-20');
  await page.getByTestId('tournament-registrationDeadline').fill('2026-12-18');
  await expect(dialog).toContainText('Hạn đăng ký phải trước ngày thi đấu ít nhất 3 ngày');
  await page.getByTestId('tournament-registrationDeadline').fill('2026-12-10');

  const fee = page.getByTestId('tournament-entryFee');
  await fee.fill('2.000.000');
  await expect(fee).toHaveValue('2.000.000');
  await fee.dblclick();
  expect(await fee.evaluate((el: HTMLInputElement) => el.selectionEnd! - el.selectionStart!)).toBe('2.000.000'.length);

  await page.getByTestId('tournament-minAgeYears').fill('3');
  await page.getByTestId('tournament-maxAgeYears').fill('8');
  await page.getByTestId('tournament-minWeightKg').fill('420');
  await page.getByTestId('tournament-maxWeightKg').fill('560');
  await page.getByTestId('tournament-breed-all').click();
  await page.getByTestId('tournament-prize-amount-0').fill('50000000');
  await expect(page.getByTestId('tournament-prize-amount-0')).toHaveValue('50.000.000');
  await expect(page.getByTestId('tournament-prize-rank-2')).toHaveText('Hạng 3');
  await page.getByTestId('tournament-prize-amount-1').fill('30000000');
  await page.getByTestId('tournament-prize-amount-2').fill('9000000');
  await expect(dialog).toContainText('Mỗi khoản thưởng ít nhất gấp 5 lần lệ phí (10.000.000 VND)');
  await page.getByTestId('tournament-prize-amount-2').fill('15000000');
  await page.getByTestId('tournament-prize-add').click();
  await page.getByTestId('tournament-prize-add').click();
  await expect(page.getByTestId('tournament-prize-add')).toHaveCount(0);
  await page.getByTestId('tournament-prize-remove-4').click();
  await page.getByTestId('tournament-prize-amount-3').fill('12000000');
  await expect(page.getByTestId('tournament-prize-remove-2')).toHaveCount(0);
  await dialog.getByTestId('dialog-confirm').click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('tab', { name: /Bản nháp/ }).click();
  await expect(page.getByTestId('tournament-row-GD-0006')).toContainText('Giải thử nghiệm mùa đông');
  await page.getByTestId('tournament-publish-GD-0006').click();
  await page.getByTestId('tournament-publish-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('tournament-row-GD-0006')).toHaveCount(0);
});

test('trainer cannot plan HIGH intensity within 7 days before a registered race', async ({ page }) => {
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.goto('/trainer/plans/new?horse=h-galaxy');
  await expect(page.getByTestId('plan-race-rest-block')).toHaveCount(0);
  await page.getByTestId('plan-intensity-select').selectOption('Cao');
  await expect(page.getByTestId('plan-race-rest-block')).toContainText('08/10/2026');
});

test('manager finishes a tournament: unfinished proposals close, registered horses wait for results', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.goto('/manager/tournaments/GD-0002');
  await page.getByTestId('tournament-finish-btn').click();
  await expect(page.getByTestId('tournament-finish-summary')).toContainText('1 đề xuất chưa hoàn tất');
  await expect(page.getByTestId('tournament-finish-summary')).toContainText('2 ngựa đã đăng ký');
  await page.getByTestId('tournament-finish-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('tournament-finish-btn')).toHaveCount(0);
  await expect(page.getByText('Chờ nhập kết quả').first()).toBeVisible();
  await expect(page.getByTestId('entry-row-DK-0008')).toContainText('Hết suất');
  await expect(page.getByTestId('tournament-results-btn')).toBeVisible();
});

test('owner sees the latest closed proposal and may propose another horse', async ({ page }) => {
  await signIn(page, 'HorseOwner', 'Vũ Thị Mai');
  await page.getByTestId('nav-owner-tournaments').click();
  const last = page.getByTestId('tournament-last-entry-GD-0003');
  await expect(last).toContainText('Lightning');
  await expect(last).toContainText('HLV từ chối');
  await expect(last).toContainText('Chưa chạy đủ giáo án sức bền');
  await expect(last).toContainText('có thể đề xuất ngựa khác');
});

test('manager records results before race day: the tournament ends and unfinished proposals are cancelled', async ({ page }) => {
  await signIn(page, 'ClubManager');
  await page.goto('/manager/tournaments/GD-0002');
  await page.getByTestId('tournament-results-btn').click();
  await expect(page.getByTestId('tournament-results-warning')).toContainText('Lưu kết quả sẽ kết thúc giải; 1 đề xuất chưa hoàn tất sẽ bị hủy');
  await page.getByTestId('result-rank-DK-0006').fill('1');
  await page.getByTestId('result-time-DK-0006').fill('1:24.10');
  await page.getByTestId('result-rank-DK-0007').fill('2');
  await page.getByTestId('result-time-DK-0007').fill('1:24.90');
  await page.getByTestId('tournament-results-dialog').getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('entry-row-DK-0006')).toContainText('40.000.000 ₫');
  await expect(page.getByTestId('entry-row-DK-0006')).toContainText('1:24:10');
  await expect(page.getByTestId('entry-row-DK-0008')).toContainText('Hết suất');
  await expect(page.getByTestId('tournament-results-btn')).toHaveCount(0);
  await expect(page.getByTestId('tournament-finish-btn')).toHaveCount(0);
});

