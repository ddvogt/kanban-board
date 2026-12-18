// Attachments go where their ticket goes (feature 003, User Story 5), on both boards.
import type { Page } from '@playwright/test';
import { expect, loadVault, T, test } from './harness';

const ticket = (title: string, body: string, state = 'doing') => `---\ntitle: ${title}\nstate: ${state}\n---\n${body}\n`;
const A = `${T}/a.png`;
const card = (page: Page, title: string) => page.locator(`.card[data-file="${title}.md"]`);
const message = (page: Page) => page.locator('.message').last();
async function del(page: Page, title: string) {
  await page.getByRole('button', { name: `Delete ${title}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(card(page, title)).toHaveCount(0);
  await expect(message(page)).toContainText(`Deleted ${title}.`);
}
const undo = (page: Page) => page.locator('header #undo').click();
const redo = (page: Page) => page.locator('header #redo').click();

test('a deleted ticket takes its image and document along; Undo and Redo move all of them (US5-1, 4)', async ({ page, h }) => {
  const files = { ...loadVault(), [`${T}/One.md`]: ticket('One', '![[a.png|300]] [[b c.pdf]] [[Gone.pdf]]'), [A]: 'A', [`${T}/b c.pdf`]: 'B' };
  await h.openBoard(files);
  await del(page, 'One');
  await expect(message(page)).not.toContainText('stayed');
  const deleted = { ...loadVault(), '.trash/One.md': files[`${T}/One.md`], '.trash/a.png': 'A', '.trash/b c.pdf': 'B' };
  expect(await h.readVault()).toEqual(deleted);
  await undo(page);
  await expect.poll(() => h.readVault()).toEqual(files);
  await redo(page);
  await expect.poll(() => h.readVault()).toEqual(deleted);
});

test('a shared image stays until its last ticket goes; an unreadable ticket and an archived one count (US5-3)', async ({ page, h }) => {
  const files: Record<string, string> = {
    ...loadVault(),
    [`${T}/One.md`]: ticket('One', '![[a.png]] ![[b.png]] ![[c.png]]'),
    [`${T}/Two.md`]: ticket('Two', '![[a.png]]'),
    [`${T}/Broken.md`]: 'no properties, but ![](b.png)',
    'Archive/Old.md': ticket('Old', '![[c.png]]', 'done'),
    [A]: 'A', [`${T}/b.png`]: 'B', [`${T}/c.png`]: 'C',
  };
  await h.openBoard(files);
  await del(page, 'One');
  await expect(message(page)).not.toContainText('stayed'); // in use is not worth a word
  let v = await h.readVault();
  expect([v[A], v[`${T}/b.png`], v[`${T}/c.png`]]).toEqual(['A', 'B', 'C']);
  await del(page, 'Two');
  v = await h.readVault();
  expect([v[A], v['.trash/a.png']]).toEqual([undefined, 'A']);
});

test('a name taken in the trash: the file gets the next one there, and Undo its own name back', async ({ page, h }) => {
  const files = { ...loadVault(), [`${T}/One.md`]: ticket('One', '![[a.png]]'), [A]: 'A', '.trash/a.png': 'older' };
  await h.openBoard(files);
  await del(page, 'One');
  await expect(message(page)).not.toContainText('stayed');
  const v = await h.readVault();
  expect([v[A], v['.trash/a.png'], v['.trash/a 1.png']]).toEqual([undefined, 'older', 'A']);
  await undo(page);
  await expect.poll(() => h.readVault()).toEqual(files);
});

test('a name taken in Archive: the file stays, so the archived ticket cannot show the wrong one, and the message says so', async ({ page, h }) => {
  await page.clock.install({ time: Date.now() + 31 * 86400000 });
  await h.openBoard({ ...loadVault(), [`${T}/One.md`]: ticket('One', '![[a.png]]', 'done'), [A]: 'A', 'Archive/a.png': 'older' });
  await page.getByRole('button', { name: 'Archive done tickets older than 30 days' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(message(page)).toContainText('a.png stayed in the ticket folder.');
  const v = await h.readVault();
  expect([v[A], v['Archive/a.png']]).toEqual(['A', 'older']);
});

test.describe('a reference removed from the description', () => {
  const edit = async (page: Page, title: string, text: string) => {
    await card(page, title).locator('.title').click();
    await page.locator('#body').fill(text);
    await page.locator('#ticket-form').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('#panel')).not.toHaveClass(/open/);
  };

  test('takes its file to the trash; Undo brings reference and file back, Redo repeats it', async ({ page, h }) => {
    const files = { ...loadVault(), [`${T}/One.md`]: ticket('One', '![[a.png]] [[b.pdf]]'), [A]: 'A', [`${T}/b.pdf`]: 'B' };
    await h.openBoard(files);
    await edit(page, 'One', 'only [[b.pdf|the plan]] now');
    await expect(message(page)).toContainText("a.png was moved to the vault's trash.");
    const after = await h.readVault();
    expect([after[A], after['.trash/a.png'], after[`${T}/b.pdf`]]).toEqual([undefined, 'A', 'B']);
    await message(page).getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => h.readVault()).toEqual(files);
    await redo(page);
    await expect.poll(() => h.readVault()).toEqual(after);
  });

  test('leaves a file that another ticket, or this one in another way, still uses', async ({ page, h }) => {
    await h.openBoard({
      ...loadVault(),
      [`${T}/One.md`]: ticket('One', '![[a.png]] ![[b.png]]'), [`${T}/Two.md`]: ticket('Two', '![[a.png]]'),
      [A]: 'A', [`${T}/b.png`]: 'B',
    });
    await edit(page, 'One', '![b](b.png)');
    const v = await h.readVault();
    expect([v[A], v[`${T}/b.png`]]).toEqual(['A', 'B']);
    await expect(page.locator('.message')).toHaveCount(0);
  });

  test('a save that is refused or cancelled moves nothing', async ({ page, h }) => {
    await h.openBoard({ ...loadVault(), [`${T}/One.md`]: ticket('One', '![[a.png]]'), [A]: 'A' });
    await card(page, 'One').locator('.title').click();
    await page.locator('#body').fill('gone');
    await h.writeFile(`${T}/One.md`, ticket('One', '![[a.png]] more'));
    await page.locator('#ticket-form').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('#panel-save-anyway')).toBeVisible();
    expect((await h.readVault())[A]).toBe('A');
    await page.locator('#panel-save-anyway').click();
    await expect.poll(async () => (await h.readVault())['.trash/a.png']).toBe('A');
  });
});

test('Redo leaves an image that came into use since the Undo', async ({ page, h }) => {
  await h.openBoard({ ...loadVault(), [`${T}/One.md`]: ticket('One', '![[a.png]]'), [A]: 'A' });
  await del(page, 'One');
  await undo(page);
  await expect(card(page, 'One')).toHaveCount(1);
  await h.writeFile(`${T}/New.md`, ticket('New', '![[a.png]]'));
  await redo(page);
  await expect(card(page, 'One')).toHaveCount(0);
  expect((await h.readVault())[A]).toBe('A');
});

test('tickets archived together take a shared image along, even if an older archived ticket uses it; Undo brings it back (US5-2)', async ({ page, h }) => {
  await page.clock.install({ time: Date.now() + 31 * 86400000 });
  const files: Record<string, string> = {
    ...loadVault(),
    [`${T}/One.md`]: ticket('One', '![[a.png]]', 'done'),
    [`${T}/Two.md`]: ticket('Two', '![[a.png]] [[b.pdf]]', 'done'),
    [`${T}/Three.md`]: ticket('Three', '[[b.pdf]]'),
    'Archive/Old.md': ticket('Old', '![[a.png]]', 'done'),
    [A]: 'A', [`${T}/b.pdf`]: 'B',
  };
  await h.openBoard(files);
  await page.getByRole('button', { name: 'Archive done tickets older than 30 days' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(message(page)).toContainText('Archived');
  const v = await h.readVault();
  expect([v[A], v['Archive/a.png'], v[`${T}/b.pdf`], v['Archive/One.md']]).toEqual([undefined, 'A', 'B', files[`${T}/One.md`]]);
  await undo(page);
  await expect.poll(() => h.readVault()).toEqual(files);
});
