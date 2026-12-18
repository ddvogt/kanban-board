// The hosted board (feature 002): the same page served by dist-server/server.js over a mounted vault folder.
import { DEFAULT_SETTINGS } from '../../src/settings';
import { cardsIn, expect, files, hosted, loadVault, sectionCards, test } from './harness';

test.describe('US1: open the board on the phone', () => {
  test('opens without a picker: columns, cards and problems as in the standalone board; nothing written', async ({ page, h }) => {
    await h.openBoard();
    await expect(page.locator('#screen-open')).toBeHidden();
    await expect(page.locator('#vault-name')).toHaveText('vault');
    await expect(page.locator('.column > h2')).toHaveText([/^Backlog/, /^Doing/, /^Review/, /^Done/]);
    expect(await files(sectionCards(page, 'Backlog', 1))).toEqual(['0001 Write onboarding notes.md']);
    expect(await files(sectionCards(page, 'Doing', 0))).toEqual(['0002 Fix login redirect.md']);
    await expect(cardsIn(page, 'Doing').locator('.title')).toHaveText(['Fix login redirect', 'Review budget']);
    await expect(page.locator('#problems')).toContainText('Orphan.md (state: "someday")');
    await expect(page.locator('#problems')).toContainText('Unreadable');
    await expect(page.locator('#problems')).toContainText('Broken.md');
    expect(await h.readVault()).toEqual(loadVault());
  });

  test('a missing settings file is created with the defaults', async ({ page, h }) => {
    await h.openBoard({ 'Notes/a.md': 'x' });
    await expect(page.locator('.column > h2')).toHaveText(['Backlog0', 'Doing0', 'Review0', 'Done0']);
    expect(JSON.parse((await h.readVault())['Kanban/kanban-settings.json'])).toEqual(DEFAULT_SETTINGS);
  });

  test('malformed settings: error screen names the field, file unchanged', async ({ page, h }) => {
    const bad = JSON.stringify({ ...DEFAULT_SETTINGS, defaultState: 'nope' });
    await h.seed({ 'Kanban/kanban-settings.json': bad });
    await expect(page.locator('#screen-error')).toBeVisible();
    await expect(page.locator('#error-text')).toContainText('"defaultState"');
    expect((await h.readVault())['Kanban/kanban-settings.json']).toBe(bad);
  });

  test('server not reachable at start: error screen with Retry, which opens the board once it is back', async ({ page, h: hh }) => {
    const h = hosted(hh);
    await h.stopServer();
    await page.goto('about:blank');
    await page.route(h.origin + '/api/**', (r) => r.abort());
    await h.startServer();
    await page.goto(h.origin + '/');
    await expect(page.locator('#screen-error')).toBeVisible();
    await expect(page.locator('#error-text')).toContainText('cannot reach the vault');
    await page.unroute(h.origin + '/api/**');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('#screen-board')).toBeVisible();
  });
});

test.describe('US2: the connection or the vault goes away while the board is open (FR-015)', () => {
  test('a save while the server is down says it was not saved; after it is back, the next save lands', async ({ page, h: hh }) => {
    const h = hosted(hh);
    await h.openBoard();
    await page.locator('.card[data-file="0003 Review budget.md"] .title').click();
    const p = page.locator('#ticket-form');
    await p.getByLabel('Due date').fill('2031-01-01');
    await h.stopServer();
    await p.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#panel-message')).toContainText('Not saved');
    await expect(p).toBeVisible(); // the edit is kept for another try
    await h.startServer();
    await p.getByRole('button', { name: 'Save' }).click();
    await expect(p).toBeHidden();
    expect((await h.readVault())['Kanban/Tickets/0003 Review budget.md']).toContain('due: 2031-01-01');
  });

  test('a vault folder that cannot be read shows the error screen, and Retry opens the board when it is back', async ({ page, h: hh }) => {
    test.skip(process.getuid?.() === 0, 'root reads any folder, so the CI container cannot make one unreadable');
    const h = hosted(hh);
    await h.openBoard();
    const { chmodSync } = await import('node:fs');
    chmodSync(h.dir, 0o000);
    try {
      await page.reload();
      await expect(page.locator('#screen-error')).toBeVisible();
      await expect(page.locator('#error-text')).toContainText('cannot be read');
    } finally {
      chmodSync(h.dir, 0o755);
    }
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('#screen-board')).toBeVisible();
  });
});
