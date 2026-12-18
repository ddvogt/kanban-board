import { readdirSync, readFileSync } from 'node:fs';
import { expect, files, gapPoint, mouseDrag, sectionCards, test, M } from './harness';

test('the built files reference no external URL (constitution IV)', () => {
  for (const f of readdirSync('dist')) expect(readFileSync(`dist/${f}`, 'utf8'), f).not.toMatch(/https?:\/\//);
});

test('the standalone script has no server call in it (constitution IV, feature 002 T004)', () => {
  const js = readFileSync('dist/board.js', 'utf8');
  expect(js).not.toContain('/api/');
  expect(js).not.toMatch(/\bfetch\(/);
});

// The harness aborts and records every request that is not the page itself and fails the test on any.
test('a full flow makes zero network requests (SC-006, constitution V)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  const p = page.locator('#ticket-form');
  await p.getByLabel('Title').fill('Offline ticket');
  await p.getByLabel('Requester').fill('Sam');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  await page.getByLabel('Search tickets').fill('offline');
  await mouseDrag(page, `${M}/0004 Offline ticket.md`, await gapPoint(page, 'Done', 2, 0));
  await expect.poll(() => files(sectionCards(page, 'Done', 2))).toEqual([`${M}/0004 Offline ticket.md`]);
  await page.locator(`.card[data-file="${M}/0004 Offline ticket.md"] .title`).click();
  await page.getByRole('button', { name: 'Pin panel' }).click();
  await p.getByLabel('Due date').fill('2030-01-01');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p.getByRole('heading')).toHaveText('No ticket open'); // pinned: it stays, empty
  await page.getByRole('button', { name: 'Fold sidebar' }).click();
  expect(h.outbound).toEqual([]);
});
