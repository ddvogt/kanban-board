// The README's phone picture (npm run screenshots). Skipped in npm run verify.
import { expect, test } from './harness';
import { readmeVault } from './readme-vault';

test.skip(!process.env.SCREENSHOTS, 'run with npm run screenshots');

test('phone', async ({ page, h }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await h.openBoard(readmeVault());
  await expect(page.locator('.column').first()).toBeVisible();
  await page.mouse.move(350, 180); // off the cards: none shows its hover state
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.screenshot({ path: 'docs/images/phone.png' });
});
