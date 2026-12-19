// The README's pictures (npm run screenshots): a made-up vault on the standalone board. Skipped in npm run verify.
import { expect, test } from './harness';
import { DETAIL, readmeVault } from './readme-vault';

test.skip(!process.env.SCREENSHOTS, 'run with npm run screenshots');
test.use({ viewport: { width: 1280, height: 720 } });

/** No card keeps the focus ring the board puts on it after loading. */
const unfocus = async (page: import('@playwright/test').Page) => {
  await page.mouse.move(1180, 650); // an empty spot: no card shows its hover buttons
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
};

test('board, ticket and dark theme', async ({ page, h }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await h.openBoard(readmeVault());
  await expect(page.locator('.card')).toHaveCount(12);
  await unfocus(page);
  await page.screenshot({ path: 'docs/images/board.png' });

  await page.locator('.card .title', { hasText: DETAIL }).click();
  await expect(page.locator('#panel')).toHaveClass(/open/);
  await page.screenshot({ path: 'docs/images/ticket.png' });
  await page.keyboard.press('Escape');

  await page.getByTitle('Dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await unfocus(page);
  await page.screenshot({ path: 'docs/images/board-dark.png' });
});
