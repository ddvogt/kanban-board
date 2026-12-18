// Tickets and their files in year/month folders (feature 004, User Story 1), on both boards.
import type { Page } from '@playwright/test';
import { cardsIn, expect, files, loadVault, M, pasteFiles, PDF, PNG, sectionCards, T, test } from './harness';

const ticket = (title: string, created: string, body = '', state = 'doing') => `---\ntitle: ${title}\nstate: ${state}\ncreated: ${created}\n---\n${body}\n`;
const card = (page: Page, file: string) => page.locator(`.card[data-file="${file}"]`);
const open = (page: Page, file: string) => card(page, file).locator('.title').click();
const save = async (page: Page) => {
  await page.locator('#ticket-form').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#panel')).not.toHaveClass(/open/);
};
const message = (page: Page) => page.locator('.message').last();
const settings = { 'Kanban/kanban-settings.json': loadVault()['Kanban/kanban-settings.json'] };
const archive = async (page: Page) => {
  await page.getByRole('button', { name: 'Archive done tickets older than 30 days' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(message(page)).toContainText('Archived');
};

test('tickets of all months and flat ones show once; equal names stay two tickets', async ({ page, h }) => {
  const vault = {
    ...settings,
    [`${T}/Flat.md`]: ticket('Flat', '2026-12-01'), [`${T}/2026/11/Same.md`]: ticket('November', '2026-11-01'), [`${T}/2025/01/Same.md`]: ticket('January', '2025-01-01'),
    [`${T}/sub/Hidden.md`]: ticket('Hidden', '2026-12-01'), [`${T}/2026/13/Hidden.md`]: ticket('Hidden', '2026-12-01'),
  };
  await h.openBoard(vault);
  expect((await files(cardsIn(page, 'Doing'))).sort()).toEqual(['2025/01/Same.md', '2026/11/Same.md', 'Flat.md']);
  await open(page, '2026/11/Same.md');
  await page.locator('#ticket-form').getByLabel('Column').selectOption('done');
  await page.locator('#ticket-form').getByLabel('Created').fill('2024-05-05'); // the folder is chosen once
  await save(page);
  await expect.poll(() => files(sectionCards(page, 'Done', 2))).toEqual(['2026/11/Same.md']);
  const v = await h.readVault();
  expect(v[`${T}/2026/11/Same.md`]).toContain('state: done\ncreated: 2024-05-05');
  expect({ ...v, [`${T}/2026/11/Same.md`]: '' }).toEqual({ ...vault, [`${T}/2026/11/Same.md`]: '' });
});

test('a new ticket and its picture go to the month of its created date', async ({ page, h }) => {
  await h.openBoard(settings);
  await page.getByRole('button', { name: 'New ticket' }).click();
  await page.locator('#ticket-form').getByLabel('Title').fill('Old');
  await page.locator('#ticket-form').getByLabel('Created').fill('2025-03-04');
  await page.locator('#body').focus();
  await pasteFiles(page, [PDF]);
  await save(page);
  const names = Object.keys(await h.readVault()).filter((k) => k.startsWith(T));
  expect(names.map((n) => n.replace(/\/\d{4} Old/, '/Old')).sort()).toEqual([`${T}/2025/03/Old.md`, `${T}/2025/03/Plan.pdf`]);

  await page.getByRole('button', { name: /^Clone #\d+ Old$/ }).click(); // created today, same file
  await save(page);
  expect(Object.keys(await h.readVault()).filter((k) => k.startsWith(`${T}/${M}/`))).toHaveLength(1);
  // the clone finds the document in the other month
  await page.locator(`.card[data-file^="${M}/"] .title`).click();
  await expect(page.locator('#body-rendered').getByRole('link', { name: 'Plan.pdf' })).toBeVisible();
  const popup = page.waitForEvent('popup');
  await page.locator('#body-rendered').getByRole('link', { name: 'Plan.pdf' }).click();
  await popup;
});

test("a pasted file goes beside its ticket, under a name free in every month; another month's picture shows", async ({ page, h }) => {
  await h.openBoard({ ...settings, [`${T}/2026/11/One.md`]: ticket('One', '2026-11-01'), [`${T}/2026/10/plan.pdf`]: 'other', [`${T}/2026/10/x.md`]: ticket('Pic', '2026-10-01') });
  await open(page, '2026/11/One.md');
  await page.locator('#body').focus();
  await pasteFiles(page, [PDF, PNG]);
  await save(page);
  const v = await h.readVault();
  expect(v[`${T}/2026/10/plan.pdf`]).toBe('other');
  expect(await h.readBytes(`${T}/2026/11/Plan 1.pdf`)).toBe(PDF.base64);
  expect(v[`${T}/2026/11/One.md`]).toContain('[[Plan 1.pdf]]');
  const image = Object.keys(v).find((k) => k.endsWith('.png'))!.split('/').pop()!;

  await open(page, '2026/10/x.md');
  await page.locator('#body').fill(`![[${image}]]`);
  await page.locator('#body-preview').click();
  await expect.poll(() => page.locator('#body-rendered img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(2);
});

test('delete takes a ticket and its file out of their months, Undo puts both back; a file used elsewhere stays', async ({ page, h }) => {
  const vault = {
    ...settings,
    [`${T}/2026/11/One.md`]: ticket('One', '2026-11-01', '![[a.png]] ![[b.png]] ![[c.png]]'), [`${T}/2026/11/a.png`]: 'A', [`${T}/2026/10/b.png`]: 'B', [`${T}/c.png`]: 'C',
    [`${T}/2026/10/Two.md`]: ticket('Two', '2026-10-01', '![[b.png]]'), 'Archive/2026/09/Old.md': ticket('Old', '2026-09-01', '![[c.png]]', 'done'),
  };
  await h.openBoard(vault);
  await page.getByRole('button', { name: 'Delete One' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(message(page)).toContainText('Deleted One.');
  const { [`${T}/2026/11/One.md`]: one, [`${T}/2026/11/a.png`]: a, ...rest } = vault;
  expect(await h.readVault()).toEqual({ ...rest, '.trash/One.md': one, '.trash/a.png': a });
  await page.locator('header #undo').click();
  await expect.poll(() => h.readVault()).toEqual(vault);
});

test('archive uses the month folders of Archive; a shared file goes with the earlier ticket; Undo and Redo', async ({ page, h }) => {
  await page.clock.install({ time: Date.now() + 31 * 86400000 });
  const vault = {
    ...settings,
    [`${T}/One.md`]: ticket('One', '2026-11-01', '![[a.png]] ![[taken.png]]', 'done'), [`${T}/2026/10/Two.md`]: ticket('Two', '2026-10-01', '![[a.png]]', 'done'), [`${T}/No date.md`]: ticket('No date', 'soon', '', 'done'),
    [`${T}/2026/11/a.png`]: 'A', [`${T}/taken.png`]: 'T', 'Archive/2020/01/Taken.png': 'older',
  };
  await h.openBoard(vault);
  await archive(page);
  await expect(message(page)).toContainText('Archived 3 of 3 tickets. taken.png stayed in the ticket folder.');
  const after = {
    ...settings,
    'Archive/2026/11/One.md': vault[`${T}/One.md`], 'Archive/2026/10/Two.md': vault[`${T}/2026/10/Two.md`], 'Archive/No date.md': vault[`${T}/No date.md`],
    'Archive/2026/10/a.png': 'A', [`${T}/taken.png`]: 'T', 'Archive/2020/01/Taken.png': 'older',
  };
  expect(await h.readVault()).toEqual(after);
  await page.locator('header #undo').click();
  await expect.poll(() => h.readVault()).toEqual(vault);
  await page.locator('header #redo').click();
  await expect.poll(() => h.readVault()).toEqual(after);
});
