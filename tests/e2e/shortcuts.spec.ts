import { expect, loadVault, T, test, M } from './harness';

const ONE = '0001 Write onboarding notes.md';
const card = (page: import('@playwright/test').Page, f: string) => page.locator(`.card[data-file="${f}"]`);

test('? and the help icon open the full-screen overlay; Esc closes it and focus returns', async ({ page, h }) => {
  await h.openBoard();
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await page.keyboard.press('?');
  await expect(help).toBeVisible();
  await expect(help).toContainText('New ticket');
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();

  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
  await expect(help).toBeVisible();
  await help.getByRole('button', { name: 'Close' }).click();
  await expect(help).toBeHidden();
  await expect(page.getByRole('button', { name: 'Keyboard shortcuts' })).toBeFocused();
});

test('vim keys and arrows move focus between cards and columns', async ({ page, h }) => {
  await h.openBoard();
  await page.keyboard.press('g');
  await expect(card(page, ONE)).toBeFocused();
  await page.keyboard.press('j');
  await expect(card(page, 'Call plumber.md')).toBeFocused();
  await page.keyboard.press('l');
  await expect(card(page, '0003 Review budget.md')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(card(page, '0002 Fix login redirect.md')).toBeFocused();
  await page.keyboard.press('h');
  await expect(card(page, ONE)).toBeFocused();
  expect(await h.readVault()).toEqual(loadVault());
});

test('1/2/3 set the priority and Shift+L moves the card; focus follows', async ({ page, h }) => {
  await h.openBoard();
  await card(page, ONE).focus();
  await page.keyboard.press('1');
  await expect.poll(async () => (await h.readVault())[`${T}/${ONE}`]).toContain('  - priority/p0');
  await expect(card(page, ONE)).toBeFocused();
  await page.keyboard.press('Shift+L');
  await expect.poll(async () => (await h.readVault())[`${T}/${ONE}`]).toContain('state: doing');
  await expect(card(page, ONE)).toBeFocused();
});

test('F folds the focused card\'s column a step, Shift+F unfolds it, writing nothing', async ({ page, h }) => {
  await h.openBoard();
  await card(page, 'Call plumber.md').focus();
  await page.keyboard.press('f');
  await expect(page.locator('.column[data-state="backlog"]')).toHaveClass(/\bl1\b/);
  await expect(card(page, 'Call plumber.md')).toBeFocused();
  await page.keyboard.press('Shift+F');
  await expect(page.locator('.column[data-state="backlog"]')).toHaveClass(/\bl0\b/);
  expect(await h.readVault()).toEqual(loadVault());
});

test('D asks before deleting; Cmd/Ctrl+Z undoes the delete', async ({ page, h }) => {
  await h.openBoard();
  await card(page, ONE).focus();
  await page.keyboard.press('d');
  await page.getByRole('dialog', { name: 'Delete ticket?' }).getByRole('button', { name: 'Delete' }).click();
  await expect(card(page, ONE)).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(card(page, ONE)).toHaveCount(1);
  expect(await h.readVault()).toEqual(loadVault());
});

test('N opens a new ticket; letters type text there; Cmd/Ctrl+Enter saves', async ({ page, h }) => {
  await h.openBoard();
  await page.keyboard.press('n');
  await expect(page.locator('#panel-title')).toHaveText('New ticket');
  await page.keyboard.type('Fix dns');
  await expect(page.locator('input[name="title"]')).toHaveValue('Fix dns');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeHidden();
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.locator('#panel')).not.toHaveClass(/open/);
  expect(Object.keys(await h.readVault())).toContain(`${T}/${M}/0004 Fix dns.md`);
});

test('/ focuses search, Esc clears it; Shift+1 filters P0, X clears', async ({ page, h }) => {
  await h.openBoard();
  await page.keyboard.press('/');
  await expect(page.locator('#search')).toBeFocused();
  await page.keyboard.type('budget');
  await expect(page.locator('.card')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#search')).toHaveValue('');
  await expect(card(page, ONE)).toBeFocused();
  await page.keyboard.press('Shift+Digit1');
  await expect(page.locator('#filter-priority input').first()).toBeChecked();
  await page.keyboard.press('x');
  await expect(page.locator('#filter-priority input').first()).not.toBeChecked();
});
