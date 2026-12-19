import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the trainer replays one virtual lap on the race track and reads all nine flag checkpoints', async ({ page }) => {
  test.setTimeout(90000);
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.goto('/trainer/sessions/S-0023');
  const stage = page.getByTestId('lap-stage');
  await expect(stage).toBeVisible();
  await expect(stage.locator('canvas')).toBeAttached({ timeout: 30000 });
  await expect(page.getByTestId('lap-zoom-in')).toBeEnabled({ timeout: 30000 });
  await page.getByTestId('lap-zoom-in').click();
  await page.getByTestId('lap-zoom-out').click();
  await expect(page.getByTestId('lap-flag-1')).toBeVisible();
  await expect(page.getByTestId('lap-flag-9')).toBeVisible();
  await expect(page.getByTestId('lap-summary')).toBeVisible();
  await expect(page.getByText('Kết thúc 1 vòng huấn luyện · Bảng chỉ số')).toBeVisible();
  await expect(page.getByTestId('lap-summary')).toContainText('Điểm vượt ngưỡng');
  await expect(page.getByTestId('lap-summary').getByTestId('readings-table')).toBeVisible();
  await expect(page.getByTestId('lap-summary').getByTestId('readings-table')).toContainText('Vượt ngưỡng');
  const lapPanel = page.locator('section, div').filter({ has: page.getByTestId('lap-stage') }).filter({ has: page.getByTestId('live-hr-chart') }).last();
  await expect(lapPanel).toBeVisible();
  const stageBox = await page.getByTestId('lap-stage').boundingBox();
  const tableBox = await page.getByTestId('readings-table').boundingBox();
  expect(stageBox && tableBox && tableBox.x > stageBox.x + stageBox.width).toBeTruthy();

  const canvasHost = page.getByTestId('lap-canvas');
  await expect(canvasHost).toHaveAttribute('data-animated', 'true', { timeout: 30000 });
  await page.getByTestId('lap-start').click();
  await page.getByTestId('lap-pause').click();
  await expect(page.getByTestId('lap-summary')).toBeVisible();
  await expect(page.getByTestId('lap-flag-9')).toHaveAttribute('data-state', 'pending');
  await expect(page.getByTestId('lap-progress')).toContainText('0/9 điểm');
  await expect(page.getByTestId('lap-point-0')).toBeVisible();
  await expect(page.getByTestId('lap-point-1')).toHaveCount(0);
  await expect(page.getByTestId('lap-hr')).toHaveText('0 bpm');
  await expect(page.getByTestId('lap-speed')).toHaveText('0 km/h');
  await page.getByTestId('lap-flag-9').dispatchEvent('mouseover');
  await expect(page.getByTestId('lap-flag-tooltip')).toContainText('Ngựa chưa chạy qua điểm này.');
  await expect(page.getByTestId('lap-flag-tooltip')).not.toContainText('bpm');
  await page.getByTestId('lap-flag-9').dispatchEvent('mouseout');
  await page.getByTestId('lap-pause').click();
  await expect(canvasHost).toHaveAttribute('data-gait', /\d/);
  const firstGait = await canvasHost.getAttribute('data-gait');
  await expect.poll(() => canvasHost.getAttribute('data-gait')).not.toBe(firstGait);
  await expect(page.getByTestId('lap-flag-1')).toHaveAttribute('data-state', 'passed', { timeout: 15000 });
  await expect(page.getByTestId('lap-point-1')).toBeVisible();
  await page.getByTestId('lap-pause').click();
  await expect(page.getByTestId('lap-start')).toHaveText('Đang tạm dừng');
  const progress = page.getByTestId('lap-progress');
  const frozen = await progress.innerText();
  await page.waitForTimeout(1000);
  await expect(progress).toHaveText(frozen);
  const passedFlags = stage.locator('[data-testid^="lap-flag-"]:not([data-state="pending"])');
  await expect(page.locator('[data-testid^="lap-point-"]')).toHaveCount((await passedFlags.count()) + 1);
  await page.getByTestId('lap-pause').click();

  await expect(page.getByTestId('lap-progress')).toContainText('9/9 điểm', { timeout: 45000 });
  await expect(page.getByTestId('lap-flag-9')).toHaveAttribute('data-state', 'warning');
  await expect(page.getByTestId('lap-start')).toHaveText('Chạy lại vòng');
  await expect(page.locator('[data-testid^="lap-point-"]')).toHaveCount(10);

  await page.getByTestId('lap-flag-9').dispatchEvent('mouseover');
  const tip = page.getByTestId('lap-flag-tooltip');
  await expect(tip).toContainText('Điểm 9');
  await expect(tip).toContainText('bpm');
  await expect(tip).toContainText('km/h');
  await expect(tip).toContainText('Đoạn đường');
  const fromFlag = await tip.innerText();
  await page.getByTestId('lap-flag-9').dispatchEvent('mouseout');
  await page.getByTestId('lap-point-9').locator('text').hover();
  await expect(page.getByTestId('live-hr-tooltip')).toHaveText(fromFlag, { useInnerText: true });
  await expect(page.getByTestId('lap-flag-9')).toHaveAttribute('data-focus', 'true');
});

test('the groom replays a finished lap from the start with the panel button', async ({ page }) => {
  test.setTimeout(90000);
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0020');
  const progress = page.getByTestId('lap-progress');
  await expect(progress).toContainText('9/9 điểm');
  await expect(page.getByTestId('lap-stage').getByTestId('live-hr-chart')).toBeVisible();
  await page.getByTestId('lap-start').click();
  await expect(progress).toContainText('0/9 điểm');
  await expect(progress).toContainText('2/9 điểm', { timeout: 20000 });
});

test('demo again restarts the session from zero and the exceed and recovery demos work again', async ({ page }) => {
  test.setTimeout(120000);
  await signIn(page, 'Groom', 'Ngô Văn Sơn');
  await page.goto('/groom/sessions/S-0020');
  const progress = page.getByTestId('lap-progress');
  await expect(progress).toContainText('9/9 điểm');
  const again = page.getByTestId('lap-demo-again');
  await again.click();
  await expect(page.getByTestId('demo-rerun-note')).toBeVisible();
  await expect(progress).toContainText('0/9 điểm');
  await expect(page.getByTestId('sim-panel')).toBeVisible();
  await expect(page.getByTestId('sim-current-hr')).toHaveText(/^\d+$/, { timeout: 15000 });
  await page.getByTestId('sim-demo-exceed').click();
  await expect(page.getByTestId('sim-needs-alert')).toBeVisible({ timeout: 30000 });
  await page.getByTestId('sim-send-alert').click();
  await expect(page.getByTestId('sim-trainer-wait')).toBeVisible();
  await expect(page.getByTestId('sim-demo-exceed')).toBeDisabled();

  await again.click();
  await expect(progress).toContainText('0/9 điểm');
  await expect(page.getByTestId('sim-trainer-wait')).toHaveCount(0);
  await expect(page.getByTestId('sim-exceed-count')).toContainText('0/');
  await expect(page.getByTestId('sim-demo-exceed')).toBeEnabled();
  await page.getByTestId('sim-demo-recovery').click();
  await expect(page.getByTestId('sim-recovering').or(page.getByTestId('sim-recovered'))).toBeVisible();
  await expect(page.getByTestId('sim-recovered')).toBeVisible({ timeout: 30000 });

  await page.getByTestId('demo-rerun-exit').click();
  await expect(page.getByTestId('demo-rerun-note')).toHaveCount(0);
  await expect(progress).toContainText('9/9 điểm');
});

for (const width of [1526, 1366, 390]) {
  test(`the chart keeps its size while the distance counts up at ${width}px`, async ({ page }) => {
    test.setTimeout(90000);
    await signIn(page, 'Groom', 'Ngô Văn Sơn');
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/groom/sessions/S-0020');
    const progress = page.getByTestId('lap-progress');
    await expect(progress).toContainText('9/9 điểm');
    await page.evaluate(() => document.fonts.ready);
    await page.getByTestId('lap-start').click();
    await expect(progress).toContainText('0/9 điểm');
    const sizes = await page.evaluate(async () => {
      const seen = new Set<string>();
      const until = performance.now() + 40000;
      const passed = () => Number(document.querySelector('[data-testid="lap-progress"]')?.textContent?.charAt(0));
      while (performance.now() < until && passed() < 7) {
        const chart = document.querySelector('[data-testid="live-hr-chart"]') as SVGSVGElement;
        const board = document.querySelector('[data-testid="live-hr-section"]') as HTMLElement;
        const a = chart.getBoundingClientRect(), b = board.getBoundingClientRect();
        seen.add([a.width, a.height, a.left - b.left, a.top - b.top, b.height].map((v) => Math.round(v * 10) / 10).join(' '));
        await new Promise(requestAnimationFrame);
      }
      return [...seen];
    });
    await expect(progress).toContainText(/[789]\/9 điểm/);
    expect(sizes).toHaveLength(1);
  });
}
