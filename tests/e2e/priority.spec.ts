import { parse } from 'yaml';
import { expect, files, gapPoint, loadVault, mouseDrag, section, sectionCards, T, test } from './harness';

const TWO = `${T}/0002 Fix login redirect.md`;
const frontmatter = (text: string) => parse(text.split('---\n')[1]);

test('dropping into another section of its column sets its priority tag and keeps the other tags (US7-3)', async ({ page, h }) => {
  await h.openBoard();
  await mouseDrag(page, '0002 Fix login redirect.md', await gapPoint(page, 'Doing', 1, 0));
  await expect.poll(() => files(sectionCards(page, 'Doing', 1))).toEqual(['0002 Fix login redirect.md']);
  const before = frontmatter(loadVault()[TWO]);
  const after = frontmatter((await h.readVault())[TWO]);
  expect(after.tags).toEqual(['web', 'bug', 'priority/p1']);
  expect(after.state).toBe('doing');
  for (const k of Object.keys(before).filter((k) => !['tags', 'state', 'order'].includes(k))) expect(after[k], k).toEqual(before[k]);
  expect((await h.readVault())[TWO].split('---\n').slice(2).join('---\n')).toBe(loadVault()[TWO].split('---\n').slice(2).join('---\n'));
});

test('dropping on any section of another column keeps the priority and its tags (FR-030)', async ({ page, h }) => {
  await h.openBoard();
  const one = '0001 Write onboarding notes.md'; // P1
  for (const [column, state, over] of [['Doing', 'doing', 0], ['Review', 'review', 2]] as const) {
    await mouseDrag(page, one, await gapPoint(page, column, over, 0), false);
    await expect(page.locator('.section.drop-target ul')).toHaveAttribute('aria-label', `${column} P1`);
    await page.mouse.up();
    await expect.poll(() => files(sectionCards(page, column, 1))).toEqual([one]);
    const after = frontmatter((await h.readVault())[`${T}/${one}`]);
    expect(after.state).toBe(state);
    expect(after.tags).toEqual(frontmatter(loadVault()[`${T}/${one}`]).tags);
  }
});

test('an untagged ticket shows as P2 and its file is not changed (US7-2)', async ({ page, h }) => {
  await h.openBoard();
  expect(await files(sectionCards(page, 'Backlog', 2))).toContain('Call plumber.md');
  expect((await h.readVault())[`${T}/Call plumber.md`]).toBe(loadVault()[`${T}/Call plumber.md`]);
});

test('empty sections are visible drop targets (US7-4)', async ({ page, h }) => {
  await h.openBoard();
  await expect(section(page, 'Done', 0)).toBeVisible();
  await mouseDrag(page, 'Call plumber.md', await gapPoint(page, 'Backlog', 0, 0));
  await expect.poll(() => files(sectionCards(page, 'Backlog', 0))).toEqual(['Call plumber.md']);
  expect((await h.readVault())[`${T}/Call plumber.md`]).toContain('tags:\n  - priority/p0\n');
});

test('the highest of several priority tags wins (US7-5)', async ({ page, h }) => {
  const v = loadVault();
  v[`${T}/0003 Review budget.md`] = v[`${T}/0003 Review budget.md`].replace('tags: []', 'tags:\n  - priority/p2\n  - "#Priority/P0"');
  await h.openBoard(v);
  expect(await files(sectionCards(page, 'Doing', 0))).toContain('0003 Review budget.md');
});

test('each priority has its own chip colour, P0 orange, P1 blue, P2 grey', async ({ page, h }) => {
  await h.openBoard();
  const bg = (p: number) => page.locator(`.chip.p${p}`).first().evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(new Set([await bg(0), await bg(1), await bg(2)]).size).toBe(3);
  await expect(page.locator('.chip.p0').first()).toHaveCSS('background-color', 'rgb(253, 227, 208)');
});
