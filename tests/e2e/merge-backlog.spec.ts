import { DEFAULT_SETTINGS } from '../../src/settings';
import { expect, files, loadVault, sectionCards, T, test } from './harness';

const OLD = JSON.stringify({ ...DEFAULT_SETTINGS, lastTicketNumber: 3, defaultState: 'backlog-p2', columns: [
  { name: 'Backlog P2', state: 'backlog-p2' }, { name: 'Backlog P1', state: 'backlog-p1' }, { name: 'Backlog P0', state: 'backlog-p0' },
  ...DEFAULT_SETTINGS.columns.slice(1)] }, null, 2) + '\n';
const ONE = `${T}/0001 Write onboarding notes.md`;
const PLUMBER = `${T}/Call plumber.md`;
const oldVault = () => {
  const v = loadVault();
  v['Kanban/kanban-settings.json'] = OLD;
  v[ONE] = v[ONE].replace('state: backlog', 'state: backlog-p0');
  v[PLUMBER] = v[PLUMBER].replace('state: backlog', 'state: backlog-p1');
  return v;
};

test('a vault on the old layout is merged into one Backlog only after confirming (FR-036)', async ({ page, h }) => {
  await h.openBoard(oldVault());
  await expect(page.locator('.column > h2')).toHaveCount(6);
  expect(await h.readVault()).toEqual(oldVault()); // nothing written before confirming
  await page.getByRole('button', { name: 'Merge backlog columns' }).click();
  await expect(page.locator('.column > h2')).toHaveText(['Backlog2', 'Doing21 overdue', 'Review0', 'Done0']);
  await expect(page.getByRole('button', { name: 'Merge backlog columns' })).toBeHidden();
  expect(await files(sectionCards(page, 'Backlog', 0))).toEqual(['0001 Write onboarding notes.md']);
  expect(await files(sectionCards(page, 'Backlog', 1))).toEqual(['Call plumber.md']);
  const v = await h.readVault();
  expect(v[ONE]).toBe(loadVault()[ONE].replace('  - priority/p1', '  - priority/p0'));
  expect(v[PLUMBER]).toBe(loadVault()[PLUMBER].replace('state: backlog\n', 'state: backlog\ntags:\n  - priority/p1\n'));
  expect(JSON.parse(v['Kanban/kanban-settings.json']).columns).toEqual(DEFAULT_SETTINGS.columns);
});

test('a file changed since loading stops the merge before anything is written', async ({ page, h }) => {
  await h.openBoard(oldVault());
  const changed = oldVault()[PLUMBER].replace('requester: Sam', 'requester: Dana');
  await h.writeFile(PLUMBER, changed);
  const before = await h.readVault();
  await page.getByRole('button', { name: 'Merge backlog columns' }).click();
  await expect(page.locator('.message')).toContainText('the backlog columns were not merged');
  expect(await h.readVault()).toEqual(before);
});
