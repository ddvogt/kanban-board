// The version next to the vault name (feature 005 US2, contracts/ui.md); runs in desktop, hosted and phone.
import { expect, test } from './harness';

test('the board shows the version it was built from next to the vault name', async ({ page, h }) => {
  await h.openBoard();
  const version = page.locator('#version');
  await expect(version).toBeVisible();
  // the build under test has no VERSION unless one is set (npm run build): a dev build
  const v = process.env.VERSION ?? '';
  await expect(version).toHaveText(v || 'dev build');
  await expect(version).toHaveAccessibleName(v ? `Version ${v}` : 'Development build');
  // beside the vault name: after it, with at most the folder button between (standalone only)
  expect(await page.locator('#vault-name + #version, #vault-name + #open-vault + #version').count()).toBe(1);
});
