import { expect, loadVault, T, test } from './harness';

const P = `${T}/0002 Fix login redirect.md`;

test('the trash control asks first; Cancel writes nothing', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'Delete #2 Fix login redirect' }).click();
  const d = page.getByRole('dialog', { name: 'Delete ticket?' });
  await expect(d).toContainText('#2 Fix login redirect');
  await d.getByRole('button', { name: 'Cancel' }).click();
  await expect(d).toBeHidden();
  await expect(page.locator('#ticket-form')).toBeHidden(); // the click does not open the ticket
  expect(await h.readVault()).toEqual(loadVault());
});

test('Delete moves the file to the vault trash; Undo puts it back', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'Delete #2 Fix login redirect' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('.card[data-file="0002 Fix login redirect.md"]')).toHaveCount(0);
  let v = await h.readVault();
  expect(v[P]).toBeUndefined();
  expect(v['.trash/0002 Fix login redirect.md']).toBe(loadVault()[P]);

  await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.card[data-file="0002 Fix login redirect.md"]')).toHaveCount(1);
  v = await h.readVault();
  expect(v).toEqual(loadVault());
});

test('a ticket changed in Obsidian is not deleted', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'Delete #2 Fix login redirect' }).click();
  await h.writeFile(P, 'changed');
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('.message')).toContainText('was not deleted');
  const v = await h.readVault();
  expect(v[P]).toBe('changed');
  expect(v['.trash/0002 Fix login redirect.md']).toBeUndefined();
});

test('the message goes by itself after 6 seconds, but stays while hovered (FR-043)', async ({ page, h }) => {
  await h.openBoard();
  await page.getByRole('button', { name: 'Delete #2 Fix login redirect' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  const m = page.locator('.message');
  await expect(m).toBeVisible();
  await page.waitForTimeout(500); // the message finishes sliding in, so the pointer stays on it
  await m.hover();
  await page.waitForTimeout(6500);
  await expect(m).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(m).toHaveCount(0, { timeout: 8000 });
});
