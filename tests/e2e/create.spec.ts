import { expect, files, loadVault, M, sectionCards, T, test, today } from './harness';

const NAME = `${T}/${M}/0004 Fix login redirect after password reset.md`;
const panel = (page: import('@playwright/test').Page) => page.locator('#ticket-form');

test('create a ticket in the side panel: numbered file, all fields, last in its section (US3-1,5)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  const p = panel(page);
  await expect(p).toBeVisible();
  await expect(page.locator('#board')).toBeVisible(); // the board stays visible beside the panel
  await expect(p.getByLabel('Column')).toHaveValue('backlog');
  await expect(p.getByLabel('Priority')).toHaveValue('2');
  await p.getByLabel('Title').fill('Fix login redirect after password reset');
  await p.getByLabel('Requester').fill('Anna');
  await p.getByLabel('Column').selectOption('doing');
  await p.getByLabel('Tags').fill('web, urgent');
  await p.getByLabel('Description').fill('Blank page after reset.');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  await expect.poll(async () => (await files(sectionCards(page, 'Doing', 2))).at(-1)).toBe(`${M}/0004 Fix login redirect after password reset.md`);
  const vault = await h.readVault();
  expect(vault[NAME]).toBe(`---
type: ticket
id: 4
title: Fix login redirect after password reset
requester: Anna
created: ${today()}
due:
state: doing
order: 3000
tags:
  - web
  - urgent
  - priority/p2
---
Blank page after reset.
`);
  expect(JSON.parse(vault['Kanban/kanban-settings.json']).lastTicketNumber).toBe(4);
});

test('the chosen priority is written as a tag (US7)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  const p = panel(page);
  await p.getByLabel('Title').fill('Urgent thing');
  await p.getByLabel('Requester').fill('Ben');
  await p.getByLabel('Priority').selectOption('0');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  await expect.poll(() => files(sectionCards(page, 'Backlog', 0))).toEqual([`${M}/0004 Urgent thing.md`]);
  expect((await h.readVault())[`${T}/${M}/0004 Urgent thing.md`]).toContain('tags:\n  - priority/p0\n---');
});

test('title is required, requester is not (US3-2)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  const p = panel(page);
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p.getByLabel('Title')).toHaveAttribute('aria-invalid', 'true');
  await expect(p).toContainText('Enter a title.');
  await expect(p).toBeVisible();
  expect(await h.readVault()).toEqual(loadVault());
  await p.getByLabel('Title').fill('Nobody asked');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  expect((await h.readVault())[`${T}/${M}/0004 Nobody asked.md`]).toContain('\nrequester:\ncreated:');
});

test('the side panel fits the window without scrolling', async ({ page, h }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  const p = panel(page);
  await p.getByLabel('Description').fill('line\n'.repeat(200));
  expect(await p.evaluate((e) => e.scrollHeight <= e.clientHeight)).toBe(true);
  const save = (await p.getByRole('button', { name: 'Save' }).boundingBox())!;
  expect(save.y + save.height).toBeLessThanOrEqual(720);
});

test('an existing file with the next number is never overwritten (US3-3)', async ({ page, h }) => {
  await h.openBoard({ ...loadVault(), [NAME]: 'MINE' });
  await page.getByRole('button', { name: 'New ticket' }).click();
  const p = panel(page);
  await p.getByLabel('Title').fill('Fix login redirect after password reset');
  await p.getByLabel('Requester').fill('Anna');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  const vault = await h.readVault();
  expect(vault[NAME]).toBe('MINE');
  expect(vault[`${T}/${M}/0005 Fix login redirect after password reset.md`]).toContain('id: 5');
});

test('due before created warns but still saves (US3-4)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  const p = panel(page);
  await p.getByLabel('Title').fill('Old due');
  await p.getByLabel('Requester').fill('Ben');
  await p.getByLabel('Due date').fill('2000-01-01');
  await expect(p).toContainText('The due date is before the creation date.');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  expect((await h.readVault())[`${T}/${M}/0004 Old due.md`]).toContain('due: 2000-01-01');
});

test('requester suggestions and discarding unsaved input', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  await expect(page.locator('#requesters option')).toHaveCount(3); // Anna, Ben, Sam
  const p = panel(page);
  await p.getByLabel('Title').fill('Draft');
  await page.keyboard.press('Escape');
  await expect(p).toBeVisible();
  await expect(p).toContainText('unsaved changes');
  await page.keyboard.press('Escape');
  await expect(p).toBeHidden();
  expect(await h.readVault()).toEqual(loadVault());
});

test('++ clones a ticket into a new numbered ticket, original unchanged (FR-037)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'Clone #2 Fix login redirect' }).click();
  const p = panel(page);
  await expect(p.getByRole('heading')).toHaveText('Clone #2');
  await expect(p.getByLabel('Title')).toHaveValue('Fix login redirect');
  await expect(p.getByLabel('Tags')).toHaveValue('web, bug');
  await expect(p.getByLabel('Created')).toHaveValue(today());
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  const v = await h.readVault();
  const copy = v[`${T}/${M}/0004 Fix login redirect.md`];
  for (const line of ['id: 4', 'requester: Ben', 'state: doing', `created: ${today()}`, '  - web', '  - bug', '  - priority/p0']) expect(copy).toContain(line);
  expect(copy.split('---\n').slice(2).join('---\n')).toBe(loadVault()[`${T}/0002 Fix login redirect.md`].split('---\n').slice(2).join('---\n'));
  expect(v[`${T}/0002 Fix login redirect.md`]).toBe(loadVault()[`${T}/0002 Fix login redirect.md`]);
});

test('used tags are listed under the tags field; clicking one adds it', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  const tags = () => page.locator('#tag-list button').allTextContents();
  expect(await tags()).toEqual(['bug', 'web']);
  await panel(page).getByLabel('Tags').fill('web');
  expect(await tags()).toEqual(['bug']);
  await page.locator('#tag-list').getByRole('button', { name: 'bug' }).click();
  await expect(panel(page).getByLabel('Tags')).toHaveValue('web, bug');
  expect(await tags()).toEqual([]);
});
