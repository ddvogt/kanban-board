import { cardsIn, expect, files, gapPoint, mouseDrag, sectionCards, T, test } from './harness';

test('search narrows the board as you type and counts show matches of total (US9-1)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByLabel('Search tickets').fill('LOGIN');
  expect(await files(page.locator('#board .card'))).toEqual(['0002 Fix login redirect.md']);
  await expect(page.locator('.column[data-state="doing"] > h2 .count')).toHaveText('1 of 2');
  await page.getByLabel('Search tickets').fill('#3');
  expect(await files(page.locator('#board .card'))).toEqual(['0003 Review budget.md']);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('#board .card')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeHidden();
});

test('priority and requester filters combine (US9-2)', async ({ page, h }) => {
  await h.openBoard();
  const sidebar = page.locator('#sidebar');
  await sidebar.getByLabel('P0 · Urgent').check();
  await sidebar.getByLabel('P2 · Normal').check();
  expect((await files(page.locator('#board .card'))).sort()).toEqual(['0002 Fix login redirect.md', '0003 Review budget.md', 'Call plumber.md']);
  await sidebar.getByLabel('Ben').check();
  expect(await files(page.locator('#board .card'))).toEqual(['0002 Fix login redirect.md']);
  await expect(sidebar.locator('label', { hasText: 'Anna' }).locator('.count')).toHaveText('2');
});

test('moves still work while filtering, hidden cards keep their places (US9-3)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByLabel('Search tickets').fill('onboarding');
  await mouseDrag(page, '0001 Write onboarding notes.md', await gapPoint(page, 'Doing', 1, 0));
  await expect.poll(() => files(sectionCards(page, 'Doing', 1))).toEqual(['0001 Write onboarding notes.md']);
  expect((await h.readVault())[`${T}/0001 Write onboarding notes.md`]).toContain('state: doing');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(cardsIn(page, 'Doing')).toHaveCount(3);
});

test('the sidebar folds with « and unfolds with », remembered after a reload (US9-4)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'Fold sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Unfold sidebar' })).toHaveText('»');
  await expect(page.locator('#filter-priority')).toBeHidden();
  await expect(page.getByLabel('Search tickets')).toBeVisible(); // search lives in the header
  await h.reopen();
  await expect(page.getByRole('button', { name: 'Unfold sidebar' })).toBeVisible();
  await page.getByRole('button', { name: 'Unfold sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Fold sidebar' })).toHaveText('«');
  await expect(page.locator('#filter-priority')).toBeVisible();
});
