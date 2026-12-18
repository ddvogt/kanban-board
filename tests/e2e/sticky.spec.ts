// Column headings and the current priority label stay on top while the board scrolls (FR-046).
import { expect, loadVault, T, test } from './harness';

const many: Record<string, string> = {};
for (let i = 0; i < 24; i++)
  many[`${T}/01${String(i).padStart(2, '0')} Task ${i}.md`] = `---\ntitle: Task ${i}\nstate: backlog\ntags:\n  - priority/p${i % 3}\norder: ${1000 * (i + 1)}\n---\nSome text.\n`;

test('scrolled down, every column heading and the Backlog\'s current priority label stay on top', async ({ page, h }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await h.openBoard({ ...loadVault(), ...many });
  const main = page.locator('.main');
  await main.evaluate((m) => m.scrollTo(0, 900));
  const top = (await main.boundingBox())!.y;
  for (const state of ['backlog', 'doing', 'review']) // Doing and Review are short; their headings stay too
    await expect.poll(async () => Math.round((await page.locator(`.column[data-state="${state}"] > h2`).boundingBox())!.y - top)).toBe(0);
  // the label of the section in view sits right under the Backlog heading
  const h2 = (await page.locator('.column[data-state="backlog"] > h2').boundingBox())!;
  const heads = page.locator('.column[data-state="backlog"] .section-head');
  await expect.poll(async () => (await heads.evaluateAll((hs, bottom) => hs.some((x) => Math.abs(x.getBoundingClientRect().top - bottom) <= 1), h2.y + h2.height))).toBe(true);
  // the folded last column stays on top as a whole
  expect((await page.locator('.column[data-state="done"]').boundingBox())!.y - top).toBeLessThan(20);
});
