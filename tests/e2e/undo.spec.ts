import { expect, loadVault, T, test } from './harness';

const ONE = '0001 Write onboarding notes.md';
const card = (page: import('@playwright/test').Page) => page.locator(`.card[data-file="${ONE}"]`);

test('the header Undo and Redo icons undo and redo a move; both start disabled', async ({ page, h }) => {
  await h.openBoard();
  const redo = page.getByRole('button', { name: 'Redo' });
  await expect(page.locator('#undo')).toBeDisabled();
  await expect(redo).toBeDisabled();
  await card(page).focus();
  await page.keyboard.press('1');
  await expect.poll(async () => (await h.readVault())[`${T}/${ONE}`]).toContain('  - priority/p0');
  const moved = await h.readVault();

  await page.locator('#undo').click();
  await expect.poll(() => h.readVault()).toEqual(loadVault());
  await expect(page.locator('#undo')).toBeDisabled();
  await redo.click();
  await expect.poll(() => h.readVault()).toEqual(moved);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => h.readVault()).toEqual(loadVault());
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(() => h.readVault()).toEqual(moved);
});

test('a file changed in Obsidian since is not undone; a message says so', async ({ page, h }) => {
  await h.openBoard();
  await card(page).focus();
  await page.keyboard.press('1');
  await expect.poll(async () => (await h.readVault())[`${T}/${ONE}`]).toContain('  - priority/p0');
  await h.writeFile(`${T}/${ONE}`, 'changed');
  await page.locator('#undo').click();
  await expect(page.locator('.message')).toContainText(`${ONE} changed since; nothing was undone.`);
  expect((await h.readVault())[`${T}/${ONE}`]).toBe('changed');
});

test('a changed ticket in a month folder is named with its folder (feature 004)', async ({ page, h }) => {
  const file = '2026/12/One.md';
  await h.openBoard({ ...loadVault(), [`${T}/${file}`]: '---\nstate: doing\ncreated: 2026-12-01\n---\n' });
  await page.locator(`.card[data-file="${file}"]`).focus();
  await page.keyboard.press('1');
  await expect.poll(async () => (await h.readVault())[`${T}/${file}`]).toContain('  - priority/p0');
  await h.writeFile(`${T}/${file}`, 'changed');
  await page.locator('#undo').click();
  await expect(page.locator('.message')).toHaveText(/^2026\/12\/One\.md changed since; nothing was undone\./);
});

test('Undo of a delete from the header removes the trash copy', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'Delete #1 Write onboarding notes' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(card(page)).toHaveCount(0);
  await page.locator('#undo').click();
  await expect(card(page)).toHaveCount(1);
  expect(await h.readVault()).toEqual(loadVault());
});
