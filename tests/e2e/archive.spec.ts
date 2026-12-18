import { expect, loadVault, T, test } from './harness';

const OLD = `${T}/0009 Ship release.md`;
const DONE = '---\ntitle: Ship release\nstate: done\n---\n';

test('Archive asks first; Cancel writes nothing', async ({ page, h }) => {
  await page.clock.install({ time: Date.now() + 31 * 86400000 });
  const files = { ...loadVault(), [OLD]: DONE };
  await h.openBoard(files);
  await page.getByRole('button', { name: 'Archive done tickets older than 30 days' }).click();
  const d = page.getByRole('dialog', { name: 'Archive done tickets?' });
  await expect(d).toContainText('Ship release');
  await d.getByRole('button', { name: 'Cancel' }).click();
  expect(await h.readVault()).toEqual(files);
});

test('Archive moves done tickets older than 30 days to Archive; Undo puts them back', async ({ page, h }) => {
  await page.clock.install({ time: Date.now() + 31 * 86400000 });
  const files = { ...loadVault(), [OLD]: DONE };
  await h.openBoard(files);
  await page.getByRole('button', { name: 'Archive done tickets older than 30 days' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('.message')).toContainText('Archived 1 of 1 tickets.');
  let v = await h.readVault();
  expect(v[OLD]).toBeUndefined();
  expect(v['Archive/0009 Ship release.md']).toBe(DONE);

  await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.card[data-file="0009 Ship release.md"]')).toHaveCount(1);
  expect(await h.readVault()).toEqual(files);
});

test('recent done tickets and other columns are left alone', async ({ page, h }) => {
  await h.openBoard({ ...loadVault(), [OLD]: DONE });
  await page.getByRole('button', { name: 'Archive done tickets older than 30 days' }).click();
  await expect(page.locator('.message')).toContainText('No ticket has been done for longer than 30 days.');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('A opens the archive dialog from the keyboard (FR-039)', async ({ page, h }) => {
  await page.clock.install({ time: Date.now() + 31 * 86400000 });
  await h.openBoard({ ...loadVault(), [OLD]: DONE });
  await page.keyboard.press('a');
  await expect(page.getByRole('dialog', { name: 'Archive done tickets?' })).toBeVisible();
});

test('a ticket changed in Obsidian after the dialog opens is skipped and counted (Constitution VIII)', async ({ page, h }) => {
  await page.clock.install({ time: Date.now() + 31 * 86400000 });
  await h.openBoard({ ...loadVault(), [OLD]: DONE });
  await page.getByRole('button', { name: 'Archive done tickets older than 30 days' }).click();
  await h.writeFile(OLD, 'changed');
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('.message')).toContainText('Archived 0 of 1 tickets. 1 changed in Obsidian or could not be moved.');
  const v = await h.readVault();
  expect(v[OLD]).toBe('changed');
  expect(Object.keys(v).filter((k) => k.startsWith('Archive/'))).toEqual([]);
});

test('a name already taken in Archive gets a free name; the existing file is kept', async ({ page, h }) => {
  await page.clock.install({ time: Date.now() + 31 * 86400000 });
  const taken = 'Archive/0009 Ship release.md';
  await h.openBoard({ ...loadVault(), [OLD]: DONE, [taken]: 'older' });
  await page.getByRole('button', { name: 'Archive done tickets older than 30 days' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('.message')).toContainText('Archived 1 of 1 tickets.');
  const v = await h.readVault();
  expect(v[taken]).toBe('older');
  expect(v['Archive/0009 Ship release 1.md']).toBe(DONE);
  expect(v[OLD]).toBeUndefined();
});
