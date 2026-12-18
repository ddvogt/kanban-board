import { DEFAULT_SETTINGS } from '../../src/settings';
import { parseTicket } from '../../src/ticket';
import { sortTickets } from '../../src/order';
import { expect, files, gapPoint, loadVault, mouseDrag, sectionCards, T, test } from './harness';

const changedFiles = (a: Record<string, string>, b: Record<string, string>) => Object.keys(b).filter((k) => a[k] !== b[k]).sort();
const lines = (a: string, b: string) => {
  const x = a.split('\n');
  const y = b.split('\n');
  return [...x.filter((l) => !y.includes(l)), ...y.filter((l) => !x.includes(l))].sort();
};
const ONE = '0001 Write onboarding notes.md';
const THREE = '0003 Review budget.md';
/** The fixture with #3 in Doing's P0 section too, so a section holds two cards, and #1 as P0 so it can be dragged there. */
const withThreeP0 = (order = '2000') => {
  const v = loadVault();
  v[`${T}/${THREE}`] = v[`${T}/${THREE}`].replace('tags: []', 'tags:\n  - priority/p0').replace('order: 2000', `order: ${order}`);
  v[`${T}/${ONE}`] = v[`${T}/${ONE}`].replace('priority/p1', 'priority/p0');
  return v;
};

test('one highlighted gap while dragging; a drop in the same priority writes only the state (US2-1,2)', async ({ page, h }) => {
  await h.openBoard();
  const before = await h.readVault();
  await mouseDrag(page, ONE, await gapPoint(page, 'Doing', 1, 0), false);
  await expect(page.locator('.drop-line')).toHaveCount(1);
  await expect(page.locator('.column.drop-zone > h2')).toContainText('Doing');
  await expect(page.locator('.section.drop-target ul')).toHaveAttribute('aria-label', 'Doing P1');
  await page.mouse.up();
  await expect(page.locator('.drop-line')).toHaveCount(0);
  await expect.poll(() => files(sectionCards(page, 'Doing', 1))).toEqual([ONE]);
  const after = await h.readVault();
  expect(changedFiles(before, after)).toEqual([`${T}/${ONE}`]);
  expect(lines(before[`${T}/${ONE}`], after[`${T}/${ONE}`])).toEqual(['state: backlog', 'state: doing']);
});

test('reorder within a section survives a reload (US2-3)', async ({ page, h }) => {
  await h.openBoard(withThreeP0());
  await mouseDrag(page, THREE, await gapPoint(page, 'Doing', 0, 0, THREE));
  await expect(sectionCards(page, 'Doing', 0).locator('.title')).toHaveText(['Review budget', 'Fix login redirect']);
  await h.reopen();
  await expect(sectionCards(page, 'Doing', 0).locator('.title')).toHaveText(['Review budget', 'Fix login redirect']);
});

// Escape during a mouse drag is handled by the browser itself (it ends the drag without a drop, the same
// path as below); Playwright cannot press keys inside a native drag, so that part is a manual check (quickstart 4).
test('dropping outside the columns writes nothing (US2-4)', async ({ page, h }) => {
  await h.openBoard();
  const before = await h.readVault();
  const header = (await page.locator('.bar').boundingBox())!;
  await mouseDrag(page, ONE, { x: header.x + header.width / 2, y: header.y + 5 }, true, false);
  await expect(page.locator('.drop-line')).toHaveCount(0);
  expect(await h.readVault()).toEqual(before);
});

test('a file changed in Obsidian after loading is not overwritten (US2-5)', async ({ page, h }) => {
  await h.openBoard();
  const outside = loadVault()[`${T}/${ONE}`].replace('requester: Anna', 'requester: Changed');
  await h.writeFile(`${T}/${ONE}`, outside);
  await mouseDrag(page, ONE, await gapPoint(page, 'Doing', 1, 0));
  await expect(page.locator('.message')).toContainText(`${ONE} was changed in Obsidian; the move was not saved.`);
  expect((await h.readVault())[`${T}/${ONE}`]).toBe(outside);
});

test('renumber: writes the section once each', async ({ page, h }) => {
  const base = withThreeP0('1000.000001');
  await h.openBoard(base);
  const before = await h.readVault();
  await mouseDrag(page, ONE, await gapPoint(page, 'Doing', 0, 1));
  await expect(sectionCards(page, 'Doing', 0).locator('.title')).toHaveText(['Fix login redirect', 'Write onboarding notes', 'Review budget']);
  const after = await h.readVault();
  // #2 already has order 1000, so only the moved ticket and #3 are written
  expect(changedFiles(before, after)).toEqual([`${T}/${ONE}`, `${T}/${THREE}`]);
  expect(after[`${T}/${ONE}`]).toContain('order: 2000');
  expect(after[`${T}/${THREE}`]).toContain('order: 3000');
});

// Only files the renumber writes are checked: #3 gets a new order, #2 keeps 1000 and is not touched.
test('renumber: writes nothing if a file it would write changed', async ({ page, h }) => {
  const base = withThreeP0('1000.000001');
  await h.openBoard(base);
  const three = `${T}/${THREE}`;
  await h.writeFile(three, base[three].replace('requester: Anna', 'requester: Changed'));
  const before2 = await h.readVault();
  await mouseDrag(page, ONE, await gapPoint(page, 'Doing', 0, 1));
  await expect(page.locator('.message')).toContainText('was changed in Obsidian');
  expect(await h.readVault()).toEqual(before2);
});

test('100 random moves: every card lands where the line showed (SC-004)', async ({ page, h }) => {
  test.setTimeout(240_000);
  await h.openBoard();
  const cols = DEFAULT_SETTINGS.columns;
  let seed = 7;
  const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
  for (let i = 0; i < 100; i++) {
    const all = await files(page.locator('#board .card'));
    const file = all[rand(all.length)];
    const col = cols[rand(cols.length)];
    // another column keeps the priority, so only the own column offers all three sections (FR-030)
    const [state, own] = await page.locator(`.card[data-file="${file}"]`).evaluate((c) => {
      const ul = c.closest<HTMLElement>('ul.cards')!;
      return [ul.dataset.state, Number(ul.dataset.p)] as const;
    });
    const p = state === col.state ? rand(3) : own;
    const others = (await files(sectionCards(page, col.name, p))).filter((f) => f !== file);
    const index = rand(others.length + 1);
    await mouseDrag(page, file, await gapPoint(page, col.name, p, index, file));
    const expected = [...others];
    expected.splice(index, 0, file);
    await expect(sectionCards(page, col.name, p)).toHaveCount(expected.length);
    await expect.poll(() => files(sectionCards(page, col.name, p)), { message: `move ${i}` }).toEqual(expected);
    const vault = await h.readVault();
    const fromFiles = sortTickets(
      Object.entries(vault)
        .filter(([k]) => k.startsWith(`${T}/`) && !k.slice(T.length + 1).includes('/'))
        .map(([k, v]) => parseTicket(k.slice(T.length + 1), v, DEFAULT_SETTINGS))
        .flatMap((l) => (l.kind === 'ok' && l.ticket.state === col.state && l.ticket.priority === p ? [l.ticket] : [])),
    ).map((t) => t.fileName);
    expect(fromFiles, `files after move ${i}`).toEqual(expected);
  }
});
