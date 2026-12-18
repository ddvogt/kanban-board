import { expect, loadVault, test } from './harness';

const card = (page: import('@playwright/test').Page, file: string) => page.locator(`.card[data-file="${file}"]`);
const column = (page: import('@playwright/test').Page, state: string) => page.locator(`.column[data-state="${state}"]`);

const inDone = () => {
  const v = loadVault();
  v['Kanban/Tickets/0001 Write onboarding notes.md'] = v['Kanban/Tickets/0001 Write onboarding notes.md'].replace('state: backlog', 'state: done');
  return v;
};

test('the last column starts at one line per card, the others at full cards (US8-1)', async ({ page, h }) => {
  await h.openBoard(inDone());
  await expect(column(page, 'done')).toHaveClass(/\bl1\b/);
  await expect(card(page, '0001 Write onboarding notes.md').locator('.requester')).toHaveCount(0);
  await expect(card(page, '0001 Write onboarding notes.md')).toContainText('Write onboarding notes');
  await expect(column(page, 'backlog')).toHaveClass(/\bl0\b/);
  await expect(card(page, '0002 Fix login redirect.md').locator('.requester')).toContainText('Requester Ben');
  await expect(card(page, '0002 Fix login redirect.md').locator('.desc')).toContainText('blank page');
  await expect(card(page, '0002 Fix login redirect.md').locator('.desc blockquote')).toContainText('Reset, then click'); // formatted Markdown
  await expect(card(page, '0002 Fix login redirect.md').locator('.tags')).toContainText('web, bug'); // the footer names the tags
});

test('a column folds to one line, then to numbers, and unfolds back, writing nothing; it stays after a reload (US8-2)', async ({ page, h }) => {
  const v = loadVault();
  await h.openBoard(v);
  const c = card(page, '0003 Review budget.md'); // Doing, overdue
  await page.getByRole('button', { name: 'Fold Doing', exact: true }).click();
  await expect(c.locator('.requester')).toHaveCount(0);
  await expect(c.locator('.due.overdue')).toContainText('late'); // one line still shows it is late
  await expect(page.getByRole('button', { name: 'Fold Doing', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(column(page, 'doing')).toHaveClass(/\bl2\b/);
  await expect(c).toHaveText('#3');
  // the number is centred in the strip, not spilling out of a 0-wide card
  const [cb, sb] = [(await c.boundingBox())!, (await column(page, 'doing').boundingBox())!];
  expect(cb.width).toBeGreaterThan(10);
  expect(Math.abs(cb.x + cb.width / 2 - (sb.x + sb.width / 2))).toBeLessThan(3);
  await expect(c).toHaveClass(/\blate\b/);
  await expect(page.getByRole('button', { name: 'Fold Doing', exact: true })).toHaveCount(0); // fully folded
  await expect(page.locator('#ticket-form')).toBeHidden(); // folding does not open a ticket

  await h.reopen();
  await expect(column(page, 'doing')).toHaveClass(/\bl2\b/);
  await page.getByRole('button', { name: 'Unfold Doing', exact: true }).click();
  await page.getByRole('button', { name: 'Unfold Doing', exact: true }).click();
  await expect(c.locator('.requester')).toContainText('Requester Anna');
  expect(await h.readVault()).toEqual(v);
});

test('a number in a folded column opens its ticket', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'Fold Doing', exact: true }).click();
  await page.getByRole('button', { name: 'Fold Doing', exact: true }).click();
  await card(page, '0003 Review budget.md').click();
  await expect(page.locator('#ticket-form input[name="title"]')).toHaveValue('Review budget');
});

test('a column folded to numbers keeps its vertical name and count above the numbers', async ({ page, h }) => {
  await h.openBoard();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Fold Doing', exact: true }).click();
  const head = (await column(page, 'doing').locator('h2').boundingBox())!;
  const first = (await column(page, 'doing').locator('.card').first().boundingBox())!;
  expect(head.y + head.height).toBeLessThanOrEqual(first.y);
});
