import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('the feed unit stays inside the quantity box of a nutrition line', async ({ page }) => {
  await signIn(page, 'HeadTrainer', 'Trần Đức Hùng');
  await page.evaluate(async () => {
    const stylesheet = '/src/features/nutrition-plan/nutritionSpot.css';
    await import(/* @vite-ignore */ stylesheet);
    const row = document.createElement('div');
    row.className = 'ht';
    row.style.cssText = 'display:grid;grid-template-columns:96px minmax(0,1fr) 150px 36px;gap:8px;width:740px;padding:20px';
    row.innerHTML = '<select class="ht-select"><option>Sáng</option></select><select class="ht-select"><option>Amino Acid &amp; BCAA Recovery · còn 10 bucket_5kg</option></select>'
      + '<span class="ht-nutri-qty" data-unit="yes"><input class="ht-input" data-testid="qty" value="12.5"><span class="ht-nutri-qty__unit" data-testid="unit">bucket 5kg very long name</span></span>'
      + '<button class="ht-btn ht-btn--ghost ht-btn--sm" data-testid="remove">x</button>';
    document.body.prepend(row);
  });
  const box = (id: string) => page.getByTestId(id).evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
  const input = await box('qty');
  const unit = await box('unit');
  const remove = await box('remove');
  expect(unit.left).toBeGreaterThanOrEqual(input.left);
  expect(unit.right).toBeLessThanOrEqual(input.right);
  expect(unit.top).toBeGreaterThanOrEqual(input.top);
  expect(unit.bottom).toBeLessThanOrEqual(input.bottom);
  expect(remove.left).toBeGreaterThan(input.right);
  const typedEnd = await page.getByTestId('qty').evaluate((el) => {
    const css = getComputedStyle(el);
    return el.getBoundingClientRect().right - parseFloat(css.paddingRight);
  });
  expect(typedEnd).toBeLessThanOrEqual(unit.left);
});
