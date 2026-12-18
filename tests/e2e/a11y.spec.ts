import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, settled, test } from './harness';

// reduced motion in these tests: a check in the middle of a fade measures the wrong contrast
const serious = async (page: Page) =>
  (await settled(page), await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no serious or critical axe violations (${colorScheme})`, async ({ page, h }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await h.seed();
    await expect(page.locator('#screen-open')).toBeVisible();
    expect(await serious(page)).toEqual([]);
    await page.getByRole('button', { name: 'Select vault' }).click();
    await expect(page.locator('#screen-board')).toBeVisible();
    expect(await serious(page)).toEqual([]);
    // every fold level: Doing (with an overdue ticket) one line, then the strip of numbers (FR-031)
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Fold Doing', exact: true }).click();
      expect(await serious(page)).toEqual([]);
    }
    await page.getByRole('button', { name: 'Unfold Doing', exact: true }).click();
    await page.getByRole('button', { name: 'Unfold Doing', exact: true }).click();
    await page.getByRole('button', { name: 'New ticket' }).click();
    await expect(page.locator('#panel')).toHaveCSS('opacity', '1'); // check the panel once it has faded in
    expect(await serious(page)).toEqual([]);
    await page.getByRole('button', { name: 'Fold sidebar' }).click();
    expect(await serious(page)).toEqual([]);
    await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    expect(await serious(page)).toEqual([]); // FR-026, FR-040
  });
}

test('reduced motion: no transitions or animations (FR-026)', async ({ page, h }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await h.openBoard();
  const card = page.locator('.card').first();
  expect(await card.evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s');
  expect(await card.evaluate((e) => getComputedStyle(e).animationDuration)).toBe('0s');
});

test('overdue due date pulses, but not with reduced motion (FR-011)', async ({ page, h }) => {
  await h.openBoard();
  const due = page.locator('.due.overdue').first();
  expect(await due.evaluate((e) => getComputedStyle(e).animationName)).toBe('overdue-pulse');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await due.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
});
