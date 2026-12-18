import { cardsIn, expect, loadVault, T, test } from './harness';

const file = `${T}/0001 Write onboarding notes.md`;
const moved = () => loadVault()[file].replace('state: backlog', 'state: review');
const visible = () => document.dispatchEvent(new Event('visibilitychange'));

test('an Obsidian edit shows when the tab becomes visible again (US1-5)', async ({ page, h }) => {
  await h.openBoard();
  await h.writeFile(file, moved());
  await page.evaluate(visible);
  await expect(cardsIn(page, 'Review')).toHaveCount(1);
  await expect(cardsIn(page, 'Backlog')).toHaveCount(1);
});

test('the Refresh button re-reads the vault', async ({ page, h }) => {
  await h.openBoard();
  await h.writeFile(file, moved());
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(cardsIn(page, 'Review')).toHaveCount(1);
});

test('a refresh while the side panel is open waits until it closes (FR-011a)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'New ticket' }).click();
  await h.writeFile(file, moved());
  await page.evaluate(visible);
  await expect(cardsIn(page, 'Review')).toHaveCount(0);
  await page.locator('#ticket-form').getByRole('button', { name: 'Cancel' }).click();
  await expect(cardsIn(page, 'Review')).toHaveCount(1);
});
