// Arrow buttons on a card: to the previous and next column, above Clone and Delete (FR-047).
import { cardsIn, expect, files, loadVault, sectionCards, T, test } from './harness';

const ONE = '0001 Write onboarding notes.md'; // Backlog, P1
const TWO = '0002 Fix login redirect.md'; // Doing, P0
const other = '0020 Already there.md'; // Review, P0
const vault = { ...loadVault(), [`${T}/${other}`]: '---\ntitle: Already there\nstate: review\norder: 1000\ntags:\n  - priority/p0\n---\n' };
const card = (page: import('@playwright/test').Page, file: string) => page.locator(`.card[data-file="${file}"]`);

test('the arrows move a ticket to the end of its priority section next door, and Undo takes it back', async ({ page, h }) => {
  await h.openBoard(vault);
  await page.getByRole('button', { name: 'Move #2 Fix login redirect to Review' }).click();
  await expect.poll(() => files(sectionCards(page, 'Review', 0))).toEqual([other, TWO]);
  await expect(page.locator('#panel')).toBeHidden(); // the click does not open the ticket
  const after = await h.readVault();
  expect(after[`${T}/${TWO}`]).toContain('state: review');
  expect(Object.keys(vault).filter((f) => after[f] !== (vault as Record<string, string>)[f])).toEqual([`${T}/${TWO}`]);

  await page.getByRole('button', { name: 'Move #2 Fix login redirect to Doing' }).click();
  await expect.poll(() => files(sectionCards(page, 'Doing', 0))).toEqual([TWO]);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(() => files(sectionCards(page, 'Review', 0))).toEqual([other, TWO]);
});

test('no arrow leads out of the board: it stays, disabled; the arrows sit above Clone and Delete', async ({ page, h }) => {
  await h.openBoard(vault);
  await page.getByRole('button', { name: 'Unfold Done' }).click();
  const left = card(page, ONE).locator('.prev');
  await expect(left).toBeDisabled();
  await expect(left).toHaveAttribute('title', 'No column to the left');
  await left.click({ force: true });
  await expect(page.locator('#panel')).toBeHidden(); // a click on it does not open the ticket either
  await card(page, ONE).focus();
  await page.keyboard.press('Tab');
  await expect(card(page, ONE).locator('.done')).toBeFocused(); // Tab skips the disabled arrow
  await expect(card(page, ONE).locator('.next')).toHaveAttribute('title', 'Move to Doing');
  for (const to of ['Doing', 'Review', 'Done']) {
    await card(page, ONE).locator('.next').click();
    await expect(cardsIn(page, to).and(card(page, ONE))).toHaveCount(1);
  }
  await expect(card(page, ONE).locator('.next')).toBeDisabled();
  await expect(card(page, ONE).locator('.next')).toHaveAttribute('title', 'No column to the right');
  await expect(card(page, ONE).locator('.prev')).toHaveAttribute('title', 'Move to Review');

  const box = async (cls: string) => (await card(page, TWO).locator(cls).boundingBox())!;
  const [prev, next, clone, del] = [await box('.prev'), await box('.next'), await box('.clone'), await box('.delete')];
  expect([prev.x, next.x]).toEqual([clone.x, del.x]);
  expect(prev.y + prev.height).toBeLessThanOrEqual(clone.y + 1);
  expect(next.y + next.height).toBeLessThanOrEqual(del.y + 1);
});

test('the check moves a ticket straight to the end of its priority section in Done, and Undo takes it back (FR-048)', async ({ page, h }) => {
  await h.openBoard(vault);
  await page.getByRole('button', { name: 'Unfold Done' }).click();
  await expect(card(page, ONE).locator('.done')).toHaveAttribute('title', 'Move to Done');
  await page.getByRole('button', { name: 'Move #1 Write onboarding notes straight to Done' }).click();
  await expect(cardsIn(page, 'Done').and(card(page, ONE))).toHaveCount(1);
  await expect(page.locator('#panel')).toBeHidden();
  expect((await h.readVault())[`${T}/${ONE}`]).toContain('state: done');
  await expect(card(page, ONE).locator('.done')).toHaveCount(0); // none in Done
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(cardsIn(page, 'Backlog').and(card(page, ONE))).toHaveCount(1);
});

test('before Done the check and the right arrow both stay, and the check puts the ticket last in its section (FR-048)', async ({ page, h }) => {
  const done = '0021 Finished.md';
  await h.openBoard({ ...vault, [`${T}/${done}`]: '---\ntitle: Finished\nstate: done\norder: 1000\ntags:\n  - priority/p0\n---\n' });
  await expect(card(page, other).locator('.done')).toHaveAttribute('title', 'Move to Done');
  await expect(card(page, other).locator('.next')).toHaveAttribute('title', 'Move to Done');
  await card(page, other).locator('.done').click();
  await expect.poll(() => files(sectionCards(page, 'Done', 0))).toEqual([done, other]);
});

test('the check sits between the arrows, its place kept where an arrow is missing, and turns green on hover (FR-048)', async ({ page, h }) => {
  await h.openBoard(vault);
  const box = async (file: string, cls: string) => (await card(page, file).locator(cls).boundingBox())!;
  const [prev, done, next, clone, del] = await Promise.all(['.prev', '.done', '.next', '.clone', '.delete'].map((c) => box(TWO, c)));
  expect(prev.x + prev.width).toBeLessThanOrEqual(done.x + 1);
  expect(done.x + done.width).toBeLessThanOrEqual(next.x + 1);
  expect([done.y, prev.x, next.x]).toEqual([prev.y, clone.x, del.x]);
  const first = await box(ONE, '.done'); // Backlog: no left arrow, the check stays in the middle
  expect(first.x - (await box(ONE, '.clone')).x).toBeCloseTo(done.x - clone.x, 0);

  await card(page, TWO).locator('.done').hover();
  const ok = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ok').trim());
  const color = (await card(page, TWO).locator('.done').evaluate((b) => getComputedStyle(b).color));
  expect(color).toBe(await page.evaluate((c) => { const d = document.createElement('i'); d.style.color = c; document.body.append(d); const r = getComputedStyle(d).color; d.remove(); return r; }, ok));
});

test('pressed with the keyboard, the moved card keeps the focus', async ({ page, h }) => {
  await h.openBoard(vault);
  await card(page, TWO).locator('.next').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => files(sectionCards(page, 'Review', 0))).toEqual([other, TWO]);
  await expect(card(page, TWO)).toBeFocused();
});

test('an arrow into a Backlog sorted by due date puts the card at its due-date place (FR-044)', async ({ page, h }) => {
  const mk = (title: string, state: string, due: string, order: number) => ({ [`${T}/${title}.md`]: `---\ntitle: ${title}\nstate: ${state}\ndue: ${due}\norder: ${order}\ntags:\n  - priority/p0\n---\n` });
  await h.openBoard({ ...loadVault(), ...mk('a', 'backlog', '2030-01-01', 1000), ...mk('c', 'backlog', '2030-03-01', 2000), ...mk('b', 'doing', '2030-02-01', 9000) });
  await page.getByRole('button', { name: /^Sort Backlog by due date/ }).click(); // earliest first
  await page.getByRole('button', { name: 'Move b to Backlog' }).click();
  await expect.poll(() => files(sectionCards(page, 'Backlog', 0))).toEqual(['a.md', 'b.md', 'c.md']);
});

for (const gap of [0, 150, 300])
  test(`a second click ${gap} ms later, while the move is still being saved, changes nothing: no false message, Undo stays (FR-042)`, async ({ page, h }) => {
    await h.openBoard(vault);
    await page.evaluate(() => {
      const getFile = FileSystemFileHandle.prototype.getFile;
      FileSystemFileHandle.prototype.getFile = async function () {
        await new Promise((r) => setTimeout(r, 100)); // a slow vault
        return getFile.call(this);
      };
    });
    await card(page, TWO).locator('.next').evaluate(async (b: HTMLElement, ms) => {
      b.click();
      await new Promise((r) => setTimeout(r, ms));
      b.click();
    }, gap);
    await expect.poll(() => files(sectionCards(page, 'Review', 0))).toEqual([other, TWO]);
    await page.waitForTimeout(1200); // the second click has run too
    await expect(page.locator('#messages .message')).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(() => files(sectionCards(page, 'Doing', 0))).toEqual([TWO]);
    expect(await h.readVault()).toEqual(vault);
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled(); // it was one step
  });
