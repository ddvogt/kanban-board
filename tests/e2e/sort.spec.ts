// The Backlog's sort by due date (FR-044): a view only, per priority section, remembered.
import { expect, files, gapPoint, loadVault, mouseDrag, sectionCards, T, test } from './harness';

const LATE = `${T}/0010 Late.md`;
const EARLY = `${T}/0011 Early.md`;
const vault = {
  ...loadVault(),
  [LATE]: '---\ntitle: Late\nstate: backlog\ndue: 2027-03-01\norder: 1000\n---\n',
  [EARLY]: '---\ntitle: Early\nstate: backlog\ndue: 2027-01-01\norder: 2000\n---\n',
};

test('the Backlog sorts each priority section by due date, up then down then back, writing nothing', async ({ page, h }) => {
  await h.openBoard(vault);
  const p2 = () => files(sectionCards(page, 'Backlog', 2));
  const sort = page.getByRole('button', { name: /^Sort Backlog by due date/ });
  await expect(sort).toHaveAccessibleName('Sort Backlog by due date: board order');
  expect(await p2()).toEqual(['0010 Late.md', '0011 Early.md', 'Call plumber.md']);

  await sort.click();
  await expect(sort).toHaveAccessibleName('Sort Backlog by due date: earliest due first');
  expect(await p2()).toEqual(['0011 Early.md', '0010 Late.md', 'Call plumber.md']); // no due date last

  await sort.click();
  await expect(sort).toHaveAccessibleName('Sort Backlog by due date: latest due first');
  expect(await p2()).toEqual(['0010 Late.md', '0011 Early.md', 'Call plumber.md']);
  await expect(sort).toBeFocused();

  await h.reopen(); // remembered
  await expect(page.getByRole('button', { name: 'Sort Backlog by due date: latest due first' })).toBeVisible();
  await page.getByRole('button', { name: /^Sort Backlog by due date/ }).click();
  await expect(page.getByRole('button', { name: 'Sort Backlog by due date: board order' })).toBeVisible();
  expect(await p2()).toEqual(['0010 Late.md', '0011 Early.md', 'Call plumber.md']);
  expect(await h.readVault()).toEqual(vault);
  // only the Backlog has it
  await expect(page.locator('.sort-col')).toHaveCount(1);
});

test('while sorted, a drop into a Backlog section highlights the section, lands in due-date order, and a drop in place writes nothing (SC-004)', async ({ page, h }) => {
  await h.openBoard(vault);
  await page.getByRole('button', { name: /^Sort Backlog by due date/ }).click(); // earliest first
  const p2 = () => files(sectionCards(page, 'Backlog', 2));
  // a ticket from Doing (P2, overdue) dropped anywhere in Backlog P2 takes its due-date place there
  await mouseDrag(page, '0003 Review budget.md', await gapPoint(page, 'Backlog', 2, 0), false, false);
  await expect(page.locator('.drop-line')).toHaveCount(0);
  await expect(page.locator('.column[data-state="backlog"] .section.p2')).toHaveClass(/drop-target/);
  await page.mouse.up();
  await expect.poll(p2).toEqual(['0003 Review budget.md', '0011 Early.md', '0010 Late.md', 'Call plumber.md']);
  // dropped back into its own sorted section: nothing to change, nothing written
  const before = await h.readVault();
  await mouseDrag(page, '0010 Late.md', await gapPoint(page, 'Backlog', 2, 0, '0010 Late.md'), true, false);
  await page.waitForTimeout(300);
  expect(await h.readVault()).toEqual(before);
});

test('while sorted, the keyboard move steps between Backlog sections, not positions (SC-004)', async ({ page, h }) => {
  await h.openBoard(vault);
  await page.getByRole('button', { name: /^Sort Backlog by due date/ }).click();
  await page.locator('.card[data-file="0011 Early.md"]').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#announce, [aria-live]').filter({ hasText: 'sorted by due date' }).first()).toBeAttached();
  await page.keyboard.press('ArrowUp'); // straight to P1, no positions inside a sorted section
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await h.readVault())[EARLY]).toContain('priority/p1');
  expect((await h.readVault())[LATE]).toBe(vault[LATE]);
});

test('the sort shows folded once and sorts the rail, but not on the narrow strip (FR-044)', async ({ page, h }) => {
  await h.openBoard(vault);
  await page.getByRole('button', { name: 'Fold Backlog', exact: true }).click();
  await page.getByRole('button', { name: /^Sort Backlog by due date/ }).click();
  expect(await files(sectionCards(page, 'Backlog', 2))).toEqual(['0011 Early.md', '0010 Late.md', 'Call plumber.md']);
  await page.getByRole('button', { name: 'Fold Backlog', exact: true }).click();
  await expect(page.locator('.sort-col')).toHaveCount(0);
});

test('"N overdue" under reduced motion: a steady red ring, no blinking (FR-045)', async ({ page, h }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await h.openBoard();
  await page.getByRole('button', { name: 'Highlight 1 overdue in Doing' }).click();
  const late = page.locator('.card[data-file="0003 Review budget.md"]');
  await expect(late).toHaveClass(/\bflash\b/);
  expect(await late.evaluate((e) => [getComputedStyle(e).animationName, getComputedStyle(e).boxShadow.includes('179, 38, 30')])).toEqual(['none', true]);
});
