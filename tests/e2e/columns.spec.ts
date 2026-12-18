import { DEFAULT_SETTINGS } from '../../src/settings';
import { expect, loadVault, T, test } from './harness';

test('columns, names and order come only from the settings file (US5)', async ({ page, h }) => {
  const settings = {
    ...DEFAULT_SETTINGS,
    lastTicketNumber: 3,
    defaultState: 'next',
    columns: [
      { name: 'Finished', state: 'done' },
      { name: 'Doing now', state: 'doing' },
      { name: 'Next', state: 'next' },
      { name: 'Later', state: 'backlog' },
      { name: 'Archive', state: 'archive' },
    ],
  };
  const vault: Record<string, string> = { ...loadVault(), 'Kanban/kanban-settings.json': JSON.stringify(settings, null, 2) };
  vault[`${T}/0003 Review budget.md`] = vault[`${T}/0003 Review budget.md`].replace('state: doing', 'state: archive');
  await h.openBoard(vault);
  await expect(page.locator('.column > h2')).toHaveText(['Finished0', 'Doing now1', 'Next0', 'Later2', 'Archive1']);
  // the last column counts as finished, so its overdue ticket is not marked, even unfolded
  await page.getByRole('button', { name: 'Unfold Archive' }).click();
  await expect(page.locator('.overdue')).toHaveCount(0);
  // no control edits columns
  await expect(page.getByRole('button', { name: /column/i })).toHaveCount(0);
});

test('a ticket whose state was removed from the settings is listed as unknown', async ({ page, h }) => {
  const settings = { ...DEFAULT_SETTINGS, lastTicketNumber: 3, columns: DEFAULT_SETTINGS.columns.filter((c) => c.state !== 'doing') };
  await h.openBoard({ ...loadVault(), 'Kanban/kanban-settings.json': JSON.stringify(settings) });
  await expect(page.locator('.column')).toHaveCount(3);
  await expect(page.locator('#problems')).toContainText('0002 Fix login redirect.md (state: "doing")');
  await expect(page.locator('#problems')).toContainText('0003 Review budget.md (state: "doing")');
});

test('clicking "N overdue" blinks that column\'s overdue cards twice (FR-045)', async ({ page, h }) => {
  await h.openBoard();
  const late = page.locator('.card[data-file="0003 Review budget.md"]');
  const onTime = page.locator('.card[data-file="0002 Fix login redirect.md"]');
  await page.getByRole('button', { name: 'Highlight 1 overdue in Doing' }).click();
  await expect(late).toHaveClass(/\bflash\b/);
  await expect(onTime).not.toHaveClass(/\bflash\b/);
  await expect(late).not.toHaveClass(/\bflash\b/, { timeout: 4000 }); // two blinks, then gone
});
