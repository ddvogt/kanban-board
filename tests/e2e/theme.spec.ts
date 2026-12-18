import { expect, test } from './harness';

const bg = (page: import('@playwright/test').Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test('Light / Dark / Auto switch overrides the device and is remembered', async ({ page, h }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await h.openBoard();
  await expect(page.getByRole('radio', { name: 'Auto' })).toBeChecked();
  const tops = await page.locator('.theme-stop').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1); // one row
  const light = await bg(page);
  await page.getByTitle('Dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const dark = await bg(page);
  expect(dark).not.toBe(light);
  await page.reload();
  expect(await bg(page)).toBe(dark); // set before first paint, from storage
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('#screen-board')).toBeVisible(); // reopened by itself
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await page.getByTitle('Light').click();
  expect(await bg(page)).toBe(light);
  await page.getByTitle('Auto').click();
  expect(await bg(page)).toBe(dark); // Auto follows the (now dark) device
});
