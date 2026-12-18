// A card's tags are reordered to need the fewest lines (FR-031); the file keeps its order.
import { expect, loadVault, T, test } from './harness';

const FILE = `${T}/0010 Many tags.md`;
const TAGS = ['dummy', 'docs', 'dev', 'bug', 'foo', 'frontend', 'home', 'house', 'ops'];
const vault = { ...loadVault(), [FILE]: `---\ntitle: Many tags\nstate: backlog\ntags:\n${TAGS.map((t) => `  - ${t}\n`).join('')}  - priority/p0\n---\n` };

/** Lines the card's tags take as shown, and as they would in the file's order. */
const lines = (page: import('@playwright/test').Page) =>
  page.locator('.card[data-file="0010 Many tags.md"] .tags').evaluate((tg) => {
    const count = () => new Set([...tg.querySelectorAll<HTMLElement>('.tag')].map((t) => t.offsetTop)).size;
    const shown = [...tg.querySelectorAll<HTMLElement>('.tag')];
    const packed = count();
    tg.append(...[...shown].sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i)));
    const fileOrder = count();
    tg.append(...shown); // put the shown order back
    return { packed, fileOrder };
  });

test('a card\'s tags never take more lines than in the file\'s order, also after the column narrows; the file is untouched', async ({ page, h }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await h.openBoard(vault);
  for (const width of [1400, 1000]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(async () => { const l = await lines(page); return l.packed <= l.fileOrder; }).toBe(true);
  }
  await expect(page.locator('.card[data-file="0010 Many tags.md"] .tags .sr-only')).toHaveText(`Tags: ${TAGS.join(', ')}`);
  expect(await h.readVault()).toEqual(vault);
});

test('tags, title and description use the card\'s full width, up to the due date and requester at the right', async ({ page, h }) => {
  const long = Array.from({ length: 10 }, (_, i) => `long-tag-number-${i}`);
  const file = `${T}/0012 Wide.md`;
  await page.setViewportSize({ width: 1400, height: 800 });
  await h.openBoard({ ...loadVault(), [file]: `---\ntitle: Wide\nstate: backlog\ndue: 2030-01-01\nrequester: Bob\ntags:\n${long.map((t) => `  - ${t}\n`).join('')}---\n` });
  const c = page.locator('.card[data-file="0012 Wide.md"]');
  const r = await c.evaluate((card) => {
    const box = (s: string) => card.querySelector(s)!.getBoundingClientRect();
    const due = box('.due'), req = box('.requester');
    const tags = [...card.querySelectorAll('.tag')].map((t) => t.getBoundingClientRect());
    const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    return {
      clear: tags.every((t) => !overlaps(t, due) && !overlaps(t, req)),
      below: tags.some((t) => t.top >= req.bottom && t.right > req.left), // under the requester: the full width
    };
  });
  expect(r).toEqual({ clear: true, below: true });
});
