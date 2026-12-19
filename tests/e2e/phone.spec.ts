// The phone layout (feature 002 US3, contracts/phone-ui.md), 360 × 740 with touch (phone project).
import AxeBuilder from '@axe-core/playwright';
import { expect, files, loadVault, pasteFiles, PDF, PNG, sectionCards, settled, T, test } from './harness';

const THREE = '0003 Review budget.md';

test('columns are a carousel of 85% wide columns with dots; the page never scrolls sideways', async ({ page, h }) => {
  await h.openBoard();
  const width = await page.evaluate(() => innerWidth);
  for (const box of await page.locator('.column').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width)))
    expect(Math.abs(box / width - 0.85)).toBeLessThan(0.02);
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBe(width);
  const dots = page.getByRole('navigation', { name: 'Columns' }).getByRole('button');
  await expect(dots).toHaveCount(4);
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');
  await expect(dots.nth(1)).toHaveAccessibleName('Column 2 of 4: Doing');

  // a swipe snaps to the next column and the dots follow
  await page.locator('#board').evaluate((b) => b.scrollBy({ left: innerWidth * 0.6 }));
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  const centre = () => page.locator('.column[data-state="doing"]').evaluate((c) => Math.round(c.getBoundingClientRect().left + c.getBoundingClientRect().width / 2));
  await expect.poll(centre).toBeGreaterThan(width / 2 - 3);
  await expect.poll(centre).toBeLessThan(width / 2 + 3);

  await dots.nth(3).tap();
  await expect(dots.nth(3)).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.column[data-state="done"]')).toBeInViewport({ ratio: 0.9 });
});

test('the folded sidebar takes no row: its fold button sits in the header', async ({ page, h }) => {
  await h.openBoard();
  const fold = page.getByRole('button', { name: 'Unfold sidebar' });
  expect(await fold.evaluate((b) => !!b.closest('header'))).toBe(true);
  await expect(page.locator('#sidebar')).toBeHidden();
  await fold.tap();
  await expect(page.locator('#filter-priority')).toBeVisible();
  expect(await page.getByRole('button', { name: 'Fold sidebar' }).evaluate((b) => !!b.closest('header'))).toBe(true);
});

test('holding a card and moving the finger does not move it: touch drag was dropped (FR-013)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('navigation', { name: 'Columns' }).getByRole('button').nth(1).tap();
  await expect(page.locator(`.card[data-file="${THREE}"]`)).toBeInViewport();
  const before = await h.readVault();
  const box = (await page.locator(`.card[data-file="${THREE}"]`).boundingBox())!;
  const at = (x: number, y: number) => [{ x, y, id: 1 }];
  const cdp = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(x, y) });
  await page.waitForTimeout(600);
  await expect(page.locator('.slot.lifted, .slot.dragging')).toHaveCount(0); // a hold does not lift the card
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(x, y + i * 30) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('.slot.lifted, .slot.dragging')).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(await h.readVault()).toEqual(before);
});

test('every button and link on the board is at least 44 × 44', async ({ page, h }) => {
  await h.openBoard();
  const small = await page.locator('#screen-board').evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>('button, a[href], summary, .theme-stop')]
      .filter((e) => e.checkVisibility() && !e.closest('#panel'))
      .map((e) => [e.getAttribute('aria-label') ?? e.textContent?.trim() ?? e.className, e.getBoundingClientRect()] as const)
      .filter(([, r]) => r.width < 44 || r.height < 44)
      .map(([name, r]) => `${name} ${Math.round(r.width)}×${Math.round(r.height)}`),
  );
  expect(small).toEqual([]);
});

test('the header is two rows: name to Redo, then search to Help (T063)', async ({ page, h }) => {
  await h.openBoard();
  const mid = (id: string) => page.locator(id).evaluate((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }); // middle: the version text is shorter than the buttons
  expect(await mid('#redo')).toBe(await mid('#undo'));
  expect(await mid('#version')).toBe(await mid('#undo'));
  expect(await mid('#help')).toBe(await mid('#search'));
  expect(await mid('#search')).toBeGreaterThan(await mid('#undo'));
});

test('a card shows its tools without hover; a tap on an arrow moves it without opening it (FR-011, T062)', async ({ page, h }) => {
  await h.openBoard();
  const card = page.locator(`.card[data-file="${THREE}"]`);
  for (const cls of ['prev', 'done', 'next', 'clone', 'delete'])
    expect(await card.locator(`.${cls}`).evaluate((e) => getComputedStyle(e.closest('.tools')!).opacity)).toBe('1');
  await card.locator('.next').tap();
  await expect.poll(async () => (await h.readVault())[`${T}/${THREE}`]).toContain('state: review');
  await expect(page.locator('#panel')).toBeHidden();
});

test('a tapped card opens full screen; its Column and Priority buttons move it with one tap, with Undo', async ({ page, h }) => {
  await h.openBoard();
  await page.locator(`.card[data-file="${THREE}"] .title`).tap();
  const p = page.locator('#panel');
  await expect(p).toBeVisible();
  const box = (await p.boundingBox())!;
  expect(box.width).toBe(await page.evaluate(() => innerWidth));
  const column = p.getByRole('group', { name: 'Move to' });
  await expect(column.getByRole('button', { name: 'Doing' })).toHaveAttribute('aria-pressed', 'true');
  await column.getByRole('button', { name: 'Review' }).tap();
  await expect(p).toBeHidden();
  await expect.poll(async () => (await h.readVault())[`${T}/${THREE}`]).toContain('state: review');
  await expect.poll(() => files(sectionCards(page, 'Review', 2))).toEqual([THREE]);

  await page.locator(`.card[data-file="${THREE}"] .title`).tap();
  await p.getByRole('group', { name: 'Move to' }).getByRole('button', { name: 'P0' }).tap();
  await expect.poll(() => files(sectionCards(page, 'Review', 0))).toEqual([THREE]);
  expect((await h.readVault())[`${T}/${THREE}`]).toContain('  - priority/p0');

  await page.locator('#undo').tap();
  await page.locator('#undo').tap();
  await expect.poll(async () => (await h.readVault())[`${T}/${THREE}`]).toContain('state: doing');
});

test('Clone, Delete and Open in Obsidian are in the ticket sheet', async ({ page, h }) => {
  await h.openBoard();
  const card = page.locator(`.card[data-file="${THREE}"] .title`);
  const p = page.locator('#panel');
  await card.tap();
  await expect(p.getByRole('link', { name: 'Open in Obsidian' })).toBeVisible();
  await p.getByRole('button', { name: 'Clone' }).tap();
  await expect(page.locator('#panel-title')).toHaveText('Clone #3');
  await p.getByRole('button', { name: 'Cancel' }).tap();
  await card.tap();
  await p.getByRole('button', { name: 'Delete' }).tap();
  await expect(p).toBeHidden(); // the sheet gives way to the dialog
  await expect(page.locator('#delete-dialog')).toBeVisible();
  await page.locator('#delete-dialog').getByRole('button', { name: 'Delete' }).tap();
  await expect(card).toHaveCount(0);
  expect(Object.keys(await h.readVault())).toContain(`.trash/${THREE}`);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no serious or critical axe violations at phone size (${colorScheme})`, async ({ page, h }) => {
    const serious = async () =>
      (await settled(page), await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
    await page.emulateMedia({ colorScheme });
    await h.openBoard();
    expect(await serious()).toEqual([]);
    await page.locator('#more summary').tap();
    await expect(page.locator('#more-body')).toBeVisible();
    expect(await serious()).toEqual([]);
    await page.locator(`.card[data-file="${THREE}"] .title`).tap();
    await expect(page.locator('#panel')).toHaveCSS('opacity', '1');
    expect(await serious()).toEqual([]);
  });
}

test('an attached image fits the sheet and a document link is easy to tap (feature 003)', async ({ page, h }) => {
  const P = `${T}/${THREE}`;
  await h.openBoard({ ...loadVault(), [P]: loadVault()[P] + '\n[[Some.pdf]]' });
  await page.locator(`.card[data-file="${THREE}"] .title`).tap();
  const wide = await page.evaluate(() => Object.assign(document.createElement('canvas'), { width: 2000, height: 40 }).toDataURL('image/png').split(',')[1]);
  await page.locator('#body').focus();
  await pasteFiles(page, [{ ...PNG, base64: wide }, PDF]);
  await page.getByRole('button', { name: 'Preview' }).tap();
  const img = (await page.locator('#body-rendered img').boundingBox())!;
  expect(img.x + img.width).toBeLessThanOrEqual(360);
  for (const b of await page.locator('#body-rendered .doc').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBe(360);
});

test('a tap on the description edits it, and one tap on Save saves it although the long preview comes back', async ({ page, h }) => {
  const P = `${T}/${THREE}`;
  await h.openBoard({ ...loadVault(), [P]: loadVault()[P] + '\n\nline'.repeat(60) });
  await page.locator(`.card[data-file="${THREE}"] .title`).tap();
  await page.locator('#body-rendered').tap();
  await expect(page.locator('#body')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(' tapped');
  await page.getByRole('button', { name: 'Save', exact: true }).tap();
  await expect(page.locator('#panel')).toBeHidden();
  expect((await h.readVault())[P]).toContain('tapped');
});
