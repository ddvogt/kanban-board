import { expect, files, loadVault, pasteFiles, PDF, sectionCards, settled, T, test } from './harness';

const TWO = `${T}/0002 Fix login redirect.md`;
const open = async (page: import('@playwright/test').Page, file: string) => {
  await page.locator(`.card[data-file="${file}"] .title`).click();
  const p = page.locator('#ticket-form');
  await expect(p).toBeVisible();
  return p;
};
const changed = (a: string, b: string) => {
  const x = a.split('\n');
  const y = b.split('\n');
  return [...x.filter((l) => !y.includes(l)), ...y.filter((l) => !x.includes(l))];
};

test('the side panel shows the ticket; changing only the due date changes only the due line (US4-1)', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  await expect(p.getByRole('heading')).toHaveText('Edit #2');
  await expect(p.getByLabel('Priority')).toHaveValue('0');
  await expect(p.getByLabel('Tags')).toHaveValue('web, bug');
  await p.getByLabel('Due date').fill('2099-02-28');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  expect(changed(loadVault()[TWO], (await h.readVault())[TWO])).toEqual(['due: 2099-01-31', 'due: 2099-02-28']);
});

test('title change keeps the file name; description change touches only the body (FR-021)', async ({ page, h }) => {
  await h.openBoard();
  let p = await open(page, '0002 Fix login redirect.md');
  await p.getByLabel('Title').fill('Fix the login redirect');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  let vault = await h.readVault();
  expect(changed(loadVault()[TWO], vault[TWO])).toEqual(['title: Fix login redirect', 'title: Fix the login redirect']);

  p = await open(page, '0002 Fix login redirect.md');
  await p.getByLabel('Description').fill('New description.');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  vault = await h.readVault();
  expect(vault[TWO].split('---\n')[1]).toBe(loadVault()[TWO].split('---\n')[1].replace('title: Fix login redirect', 'title: Fix the login redirect'));
  expect(vault[TWO].endsWith('---\nNew description.')).toBe(true);
});

test('a hand-written ticket stays without title, number or priority tag unless those change', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, 'Call plumber.md');
  await p.getByLabel('Requester').fill('Dana');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  expect((await h.readVault())[`${T}/Call plumber.md`]).toBe(loadVault()[`${T}/Call plumber.md`].replace('requester: Sam', 'requester: Dana'));
});

test('changing the priority moves the card and rewrites only the priority tag', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  await p.getByLabel('Priority').selectOption('2');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  await expect.poll(() => files(sectionCards(page, 'Doing', 2))).toContain('0002 Fix login redirect.md');
  expect((await h.readVault())[TWO]).toContain('tags:\n  - web\n  - bug\n  - priority/p2\n---');
});

test.describe('the ticket changed in Obsidian while it was open (FR-022, feature 003 US4)', () => {
  const outside = loadVault()[TWO].replace('priority: high', 'priority: low');
  const anyway = (page: import('@playwright/test').Page) => page.getByRole('button', { name: 'Save anyway' });
  /** Opens ticket 2, edits it, changes the file behind the board's back and presses Save. */
  const refused = async (page: import('@playwright/test').Page, h: import('./harness').Harness, text: string) => {
    await h.openBoard();
    const p = await open(page, '0002 Fix login redirect.md');
    await expect(anyway(page)).toBeHidden();
    await p.getByLabel('Requester').fill('Someone');
    await p.getByLabel('Description').fill('My text');
    await h.writeFile(TWO, text);
    await p.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('#panel-message')).not.toHaveText(/^(Saving…)?$/);
    return p;
  };

  test('the save is refused, the outside version stays, and so does the edit', async ({ page, h }) => {
    const p = await refused(page, h, outside);
    await expect(page.locator('#panel-message')).toContainText('0002 Fix login redirect.md was changed in Obsidian; your edit is not saved.');
    await expect(anyway(page)).toBeVisible();
    await expect(p.getByLabel('Requester')).toHaveValue('Someone');
    await expect(p.getByLabel('Description')).toHaveValue('My text');
    expect((await h.readVault())[TWO]).toBe(outside);
    // Cancel asks, then the board shows the outside version
    await page.locator('#panel-cancel').click();
    await expect(page.locator('#panel-message')).toContainText('unsaved changes');
    await page.locator('#panel-cancel').click();
    await expect(p).toBeHidden();
    expect((await h.readVault())[TWO]).toBe(outside);
    await open(page, '0002 Fix login redirect.md');
    await expect(anyway(page)).toBeHidden();
  });

  test('"Save anyway" writes the panel, keeps what it does not show, and Undo brings the other version back', async ({ page, h }) => {
    const other = outside.replace(/^title: .*$/m, 'title: Renamed in Obsidian') + '\nAdded in Obsidian';
    const p = await refused(page, h, other);
    await anyway(page).click();
    await expect(p).toBeHidden();
    const now = (await h.readVault())[TWO];
    expect(now).toContain('requester: Someone');
    expect(now).toContain('title: Fix login redirect');
    expect(now).toContain('priority: low'); // not in the panel
    expect(now.endsWith('---\nMy text')).toBe(true);
    await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
    await expect.poll(async () => (await h.readVault())[TWO]).toBe(other);
  });

  test('"Save anyway" covers only the version it was offered for', async ({ page, h }) => {
    const p = await refused(page, h, outside);
    const again = outside + '\nanother change';
    await h.writeFile(TWO, again);
    await anyway(page).click();
    await expect(page.locator('#panel-message')).toContainText('was changed in Obsidian');
    await expect(anyway(page)).toBeVisible();
    expect((await h.readVault())[TWO]).toBe(again);
    await anyway(page).click();
    await expect(p).toBeHidden();
    expect((await h.readVault())[TWO]).toContain('My text');
  });

  test('a file whose properties cannot be read is never replaced', async ({ page, h }) => {
    const p = await refused(page, h, 'no properties');
    await expect(page.locator('#panel-message')).toContainText('its properties cannot be read');
    await expect(anyway(page)).toBeHidden();
    await expect(p.getByLabel('Description')).toHaveValue('My text');
    expect((await h.readVault())[TWO]).toBe('no properties');
  });

  test('a pasted image survives the refusal and is stored only by "Save anyway"', async ({ page, h }) => {
    await h.openBoard();
    const p = await open(page, '0002 Fix login redirect.md');
    await p.getByLabel('Description').fill('');
    await pasteFiles(page, [PDF]);
    await h.writeFile(TWO, outside);
    await p.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(anyway(page)).toBeVisible();
    expect(await h.readBytes(`${T}/Plan.pdf`)).toBeNull();
    await anyway(page).click();
    await expect(p).toBeHidden();
    expect(await h.readBytes(`${T}/Plan.pdf`)).toBe(PDF.base64);
    expect((await h.readVault())[TWO]).toContain('[[Plan.pdf]]');
  });

  test('a ticket deleted meanwhile: the text stays, nothing is offered', async ({ page, h }) => {
    await h.openBoard();
    const p = await open(page, '0002 Fix login redirect.md');
    await p.getByLabel('Description').fill('My text');
    await h.removeFile(TWO);
    await p.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('#panel-message')).toContainText('is no longer in the ticket folder; your edit is not saved.');
    await expect(anyway(page)).toBeHidden();
    await expect(p.getByLabel('Description')).toHaveValue('My text');
    expect((await h.readVault())[TWO]).toBeUndefined();
  });
});

test('Open in Obsidian links to the note (US4-2)', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  await expect(p.getByRole('link', { name: 'Open in Obsidian' })).toHaveAttribute(
    'href',
    'obsidian://open?vault=vault&file=Kanban%2FTickets%2F0002%20Fix%20login%20redirect',
  );
});

test('opening another ticket with unsaved changes keeps the panel and asks first', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  await p.getByLabel('Requester').fill('Unsaved');
  await page.locator('.card[data-file="0003 Review budget.md"] .title').click();
  await expect(p.getByRole('heading')).toHaveText('Edit #2');
  await expect(p).toContainText('Save or cancel them');
});

test('the created date can be changed', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  await p.getByLabel('Created').fill('2026-01-15');
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  const before = loadVault()[TWO];
  const created = before.match(/^created: .*$/m)![0];
  expect(changed(before, (await h.readVault())[TWO])).toEqual([created, 'created: 2026-01-15']);
});

test('the panel floats over the board; a click on the board closes it, asking first if there are changes', async ({ page, h }) => {
  await h.openBoard();
  const board = page.locator('.main');
  let p = await open(page, '0002 Fix login redirect.md');
  await expect(page.getByRole('button', { name: 'Pin panel' })).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await board.boundingBox())!.width).toBeGreaterThan((await page.locator('.workspace').boundingBox())!.width - 300); // not narrowed
  await board.click({ position: { x: 4, y: 4 } });
  await expect(p).toBeHidden();
  p = await open(page, '0002 Fix login redirect.md');
  await p.getByLabel('Requester').fill('Unsaved');
  await board.click({ position: { x: 4, y: 4 } });
  await expect(p).toContainText('unsaved changes');
  await board.click({ position: { x: 4, y: 4 } });
  await expect(p).toBeHidden();
  expect(await h.readVault()).toEqual(loadVault());
});

test('pinned, the panel stays on the right with no ticket open, remembered; unpinned, it goes away', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  const pin = page.getByRole('button', { name: 'Pin panel' });
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  const right = async () => {
    const b = (await page.locator('.main').boundingBox())!;
    return b.x + b.width;
  };
  const beside = async () => expect.poll(async () => (await right()) <= (await p.boundingBox())!.x + 1).toBe(true);
  await beside();
  // a board click closes the ticket, not the panel
  await page.locator('.main').click({ position: { x: 4, y: 4 } });
  await expect(p).toBeVisible();
  await expect(p.getByRole('heading')).toHaveText('No ticket open');
  // greyed out: the fields stay in place, empty, and cannot be focused or used
  const title = page.locator('#ticket-form input[name="title"]');
  await expect(title).toHaveValue('');
  expect(await title.evaluate((e) => !!e.closest('[inert]'))).toBe(true);
  await expect(p.getByRole('button', { name: 'Clone' })).toBeHidden(); // nothing to clone or delete
  await expect(p.getByRole('button', { name: 'Delete' })).toBeHidden();
  await beside();
  // opening must not scroll the workspace sideways
  await open(page, '0003 Review budget.md');
  expect(await page.locator('.workspace').evaluate((w) => w.scrollLeft)).toBe(0);
  await expect(page.locator('#sidebar')).toHaveJSProperty('offsetLeft', 0);
  await p.getByRole('button', { name: 'Cancel' }).click();
  await expect(p.getByRole('heading')).toHaveText('No ticket open');
  // remembered: after a reload the empty panel is there before any ticket is opened
  await h.reopen();
  await expect(p).toBeVisible();
  await expect(p.getByRole('heading')).toHaveText('No ticket open');
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  // unpinned with no ticket open, it goes away and the board takes the full width
  await pin.click();
  await expect(p).toBeHidden();
  await expect.poll(async () => (await page.locator('.main').boundingBox())!.width).toBeGreaterThan((await page.locator('.workspace').boundingBox())!.width - 300);
});

test('the description shows formatted until it is clicked, and again once it loses focus, writing nothing', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  const preview = p.getByRole('button', { name: 'Preview' });
  const md = p.locator('#body-rendered');
  const body = p.getByLabel('Description');
  await expect(preview).toHaveAttribute('aria-pressed', 'true');
  await expect(md.locator('blockquote')).toContainText('Reset, then click the mail link.');
  await expect(md.locator('li.task')).toHaveText(['☐ reproduce', '☑ find the page']);
  await expect(md).toContainText('See Login flow and diagram.png.');
  await expect(md.locator('img')).toHaveCount(0);
  // selecting text is no edit, a click is
  await settled(page);
  await md.locator('blockquote p').scrollIntoViewIfNeeded();
  const quote = (await md.locator('blockquote p').boundingBox())!;
  await page.mouse.move(quote.x + 2, quote.y + 8);
  await page.mouse.down();
  await page.mouse.move(quote.x + 80, quote.y + 8, { steps: 4 });
  await page.mouse.up();
  expect(await page.evaluate(() => String(getSelection()))).not.toBe('');
  await expect(md).toBeVisible();
  await md.locator('blockquote').click();
  await expect(md).toBeHidden();
  await expect(body).toBeFocused();
  await expect(body).toHaveValue(/\[\[Login flow\]\]/);
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
  // another window takes the focus: the box stays the page's focused element, so the edit stays open
  await body.evaluate((b) => (b.dispatchEvent(new FocusEvent('blur')), new Promise((r) => setTimeout(r, 50))));
  await expect(md).toBeHidden();
  await p.getByLabel('Title').click();
  await expect(md.locator('blockquote')).toBeVisible();
  // the button and Alt+P switch both ways; Tab starts editing too
  for (const toggle of [() => preview.click(), () => page.keyboard.press('Alt+p')]) {
    await toggle();
    await expect(body).toBeFocused();
    await expect(md).toBeHidden();
    await toggle();
    await expect(md).toBeVisible();
    await expect(preview).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(body).toBeFocused();
  await p.getByRole('button', { name: 'Cancel' }).click();
  await expect(p).toBeHidden();
  expect(await h.readVault()).toEqual(loadVault());
});

test('a changed description is rendered on leaving the box, and one click on Save still saves it', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  await p.locator('#body-rendered').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('**new**');
  await p.getByLabel('Title').click();
  await expect(p.locator('#body-rendered strong')).toHaveText('new');
  await p.locator('#body-rendered').click();
  await p.getByRole('button', { name: 'Save' }).click();
  await expect(p).toBeHidden();
  expect((await h.readVault())['Kanban/Tickets/0002 Fix login redirect.md']).toContain('**new**');
});

test('the desktop panel has no Move to section', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  await expect(p.getByRole('group', { name: 'Move to' })).toBeHidden();
});

test('dragging the panel edge resizes it, remembered after a reload', async ({ page, h }) => {
  await h.openBoard();
  const p = await open(page, '0002 Fix login redirect.md');
  await expect(p).toHaveCSS('opacity', '1');
  await page.waitForTimeout(400); // the panel finishes sliding in
  const before = (await p.boundingBox())!;
  const edge = (await page.locator('#panel-resize').boundingBox())!;
  await page.mouse.move(edge.x + 3, edge.y + 200);
  await page.mouse.down();
  await page.mouse.move(edge.x - 117, edge.y + 200, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await p.boundingBox())!.width).toBeGreaterThan(before.width + 100);
  await h.reopen();
  const again = await open(page, '0002 Fix login redirect.md');
  await expect(again).toHaveCSS('opacity', '1');
  await expect.poll(async () => (await again.boundingBox())!.width).toBeGreaterThan(before.width + 100);
});
