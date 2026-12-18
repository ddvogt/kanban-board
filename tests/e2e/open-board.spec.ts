import { DEFAULT_SETTINGS } from '../../src/settings';
import { cardsIn, expect, files, loadVault, sectionCards, test } from './harness';

test('unsupported browser shows only the unsupported screen', async ({ page, h }) => {
  await page.addInitScript(() => delete (window as any).showDirectoryPicker);
  await h.seed();
  await expect(page.locator('#screen-unsupported')).toBeVisible();
  await expect(page.locator('#screen-unsupported')).toContainText(/Chrome or Edge/);
  await expect(page.locator('#screen-open')).toBeHidden();
});

test('empty vault: default settings created, empty board (US1-1)', async ({ page, h }) => {
  await h.openBoard({ 'Notes/a.md': 'x' });
  await expect(page.locator('.column > h2')).toHaveText(['Backlog0', 'Doing0', 'Review0', 'Done0']);
  await expect(page.locator('.column').first().locator('.section-head')).toHaveText(['P0 · Urgent0', 'P1 · Important0', 'P2 · Normal0']);
  const vault = await h.readVault();
  expect(JSON.parse(vault['Kanban/kanban-settings.json'])).toEqual(DEFAULT_SETTINGS);
  expect(Object.keys(vault).sort()).toEqual(['Kanban/kanban-settings.json', 'Notes/a.md']);
});

test('fixture vault: cards in columns, sections and order; problems listed; nothing written (US1-2,3,4)', async ({ page, h }) => {
  await h.openBoard();
  expect(await files(sectionCards(page, 'Backlog', 1))).toEqual(['0001 Write onboarding notes.md']);
  expect(await files(sectionCards(page, 'Backlog', 2))).toEqual(['Call plumber.md']);
  expect(await files(sectionCards(page, 'Doing', 0))).toEqual(['0002 Fix login redirect.md']);
  expect(await files(sectionCards(page, 'Doing', 2))).toEqual(['0003 Review budget.md']);
  await expect(cardsIn(page, 'Doing').locator('.title')).toHaveText(['Fix login redirect', 'Review budget']);
  await expect(cardsIn(page, 'Doing').nth(0)).toContainText('Ben');
  // the footer shows the due date short and in place of the created date
  await expect(cardsIn(page, 'Doing').nth(1).locator('.requester')).toContainText('Requester Anna');
  await expect(cardsIn(page, 'Doing').nth(1).locator('.overdue')).toHaveText(/^Due 1 Nov, \d+d late$/);
  await expect(cardsIn(page, 'Doing').nth(0).locator('.overdue')).toHaveCount(0);
  await expect(page.locator('#problems')).toContainText('Orphan.md (state: "someday")');
  await expect(page.locator('#problems')).toContainText('Unreadable');
  await expect(page.locator('#problems')).toContainText('Broken.md');
  await expect(page.locator('#problems')).not.toContainText('Ignored');
  expect(await h.readVault()).toEqual(loadVault());
});

test('malformed settings: error screen names the field, file unchanged', async ({ page, h }) => {
  const bad = JSON.stringify({ ...DEFAULT_SETTINGS, defaultState: 'nope' });
  await h.seed({ 'Kanban/kanban-settings.json': bad });
  await page.getByRole('button', { name: 'Select vault' }).click();
  await expect(page.locator('#screen-error')).toBeVisible();
  await expect(page.locator('#error-text')).toContainText('"defaultState"');
  expect((await h.readVault())['Kanban/kanban-settings.json']).toBe(bad);
});

test('picker cancelled keeps the open screen and writes nothing', async ({ page, h }) => {
  await page.addInitScript(() => {
    (window as any).showDirectoryPicker = async () => {
      throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
    };
  });
  await h.seed();
  await page.getByRole('button', { name: 'Select vault' }).click();
  await expect(page.locator('#open-message')).toHaveText('No folder was selected.');
  await expect(page.locator('#screen-board')).toBeHidden();
  expect(await h.readVault()).toEqual(loadVault());
});

test('denied permission on reopen keeps the open screen', async ({ page, h }) => {
  await h.openBoard();
  await page.addInitScript(() => {
    (FileSystemHandle.prototype as any).queryPermission = async () => 'prompt';
    (FileSystemHandle.prototype as any).requestPermission = async () => 'denied';
  });
  await page.reload();
  await page.getByRole('button', { name: 'Reopen vault' }).click();
  await expect(page.locator('#open-message')).toContainText('not granted');
  await expect(page.locator('#screen-board')).toBeHidden();
});

const askAgain = (page: import('@playwright/test').Page) =>
  page.addInitScript(() => ((FileSystemHandle.prototype as any).queryPermission = async () => 'prompt'));

test('a reload opens the last vault by itself while access is granted, else the start page offers Reopen', async ({ page, h }) => {
  await h.openBoard();
  const before = (await page.locator('#board').textContent())!;
  await page.reload();
  await expect(page.locator('#board')).toHaveText(before);
  await expect(page.locator('#screen-open')).toBeHidden();
});

test('the folder button next to the vault name opens another vault', async ({ page, h }) => {
  await h.openBoard();
  const name = page.locator('#vault-name');
  const button = page.getByRole('button', { name: 'Open another vault' });
  const [a, b] = [await name.boundingBox(), await button.boundingBox()];
  expect(b!.x).toBeGreaterThan(a!.x + a!.width - 1); // right of the title
  expect(b!.x).toBeLessThan(a!.x + a!.width + 20);
  await otherVault(page);
  await button.click();
  await expect(name).toHaveText('other');
  await expect(page.locator('.card')).toHaveCount(1);
  await expect(cardsIn(page, 'Backlog')).toContainText('From the other vault');
});

/** The picker returns a second vault with one ticket; window.picked counts how often it opened. */
const otherVault = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    (window as any).picked = 0;
    (window as any).showDirectoryPicker = async () => {
      (window as any).picked++;
      const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('other', { create: true });
      const kanban = await d.getDirectoryHandle('Kanban', { create: true });
      const f = await (await kanban.getDirectoryHandle('Tickets', { create: true })).getFileHandle('0001 Other.md', { create: true });
      const w = await f.createWritable();
      await w.write('---\ntitle: From the other vault\nstate: backlog\n---\n');
      await w.close();
      return d;
    };
  });

test('switching vaults closes an open ticket, but asks first when it has unsaved changes (FR-001)', async ({ page, h }) => {
  await h.openBoard();
  await otherVault(page);
  const button = page.getByRole('button', { name: 'Open another vault' });
  await page.locator('.card[data-file="0002 Fix login redirect.md"]').click();
  await page.locator('#panel').getByLabel('Title').fill('Changed');
  await button.click();
  await expect(page.locator('#panel-message')).toContainText('unsaved changes');
  expect(await page.evaluate(() => (window as any).picked)).toBe(0);
  await expect(page.locator('#vault-name')).toHaveText('vault');

  await page.locator('#panel-cancel').click(); // discard
  await page.locator('.card[data-file="0002 Fix login redirect.md"]').click();
  await button.click(); // nothing changed this time
  await expect(page.locator('#vault-name')).toHaveText('other');
  await expect(page.locator('#panel')).toBeHidden();
  await expect(cardsIn(page, 'Backlog')).toContainText('From the other vault');
  expect(await h.readVault()).toEqual(loadVault());
});

test('switching vaults clears the search and filters, so none hides the new vault\'s tickets (FR-033)', async ({ page, h }) => {
  await h.openBoard();
  await otherVault(page);
  await page.locator('#filter-tags').getByLabel('bug').check();
  await page.getByLabel('Search tickets').fill('login');
  await page.getByRole('button', { name: 'Open another vault' }).click();
  await expect(cardsIn(page, 'Backlog')).toContainText('From the other vault');
  await expect(page.getByLabel('Search tickets')).toHaveValue('');
  await expect(page.locator('#clear-filters')).toBeHidden();
});

test('reopen with one click, and clearing browser storage gives the same board (constitution I)', async ({ page, h }) => {
  await h.openBoard();
  const before = (await page.locator('#board').textContent())!;
  await askAgain(page);
  await page.reload();
  await page.getByRole('button', { name: 'Reopen vault' }).click();
  await expect(page.locator('#board')).toHaveText(before);
  await page.evaluate(() => new Promise((r) => (indexedDB.deleteDatabase('kanban-board').onsuccess = r)));
  await page.reload();
  await expect(page.getByRole('button', { name: /^Reopen/ })).toBeHidden();
  await page.getByRole('button', { name: 'Select vault' }).click();
  await expect(page.locator('#board')).toHaveText(before);
  expect(await h.readVault()).toEqual(loadVault());
});

test('the start page is centered, and Reopen fades it out before the board fades in', async ({ page, h }) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  await h.openBoard();
  await askAgain(page);
  await page.reload();
  const box = (await page.locator('#screen-open h1').boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - 600)).toBeLessThan(2);
  expect(box.y).toBeGreaterThan(150); // vertically centered, not at the top
  await page.getByRole('button', { name: 'Reopen vault' }).click();
  await expect.poll(() => page.locator('#screen-open').evaluate((s) => Number(getComputedStyle(s).opacity))).toBeLessThan(1);
  await expect(page.locator('#screen-board')).toBeVisible();
  await expect(page.locator('#screen-open')).toBeHidden();
});
