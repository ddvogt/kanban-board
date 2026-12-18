import { expect, files, loadVault, sectionCards, T, test } from './harness';

const ONE = '0001 Write onboarding notes.md';

test('move a card with the keyboard alone, across columns and sections (US2-6, FR-017)', async ({ page, h }) => {
  await h.openBoard();
  await page.locator(`.card[data-file="${ONE}"]`).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#live')).toHaveText('Backlog, P1, position 1 of 1');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#live')).toHaveText('Doing, P1, position 1 of 1');
  await expect(page.locator('.drop-line')).toHaveCount(1);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#live')).toHaveText('Doing, P0, position 2 of 2');
  await page.keyboard.press('Enter');
  await expect.poll(() => files(sectionCards(page, 'Doing', 0))).toEqual(['0002 Fix login redirect.md', ONE]);
  await expect(page.locator(`.card[data-file="${ONE}"]`)).toBeFocused();
  const text = (await h.readVault())[`${T}/${ONE}`];
  expect(text).toContain('state: doing');
  expect(text).toContain('order: 2000');
  expect(text).toContain('tags:\n  - priority/p0\n---');
});

test('Escape cancels a keyboard move without writing', async ({ page, h }) => {
  await h.openBoard();
  await page.locator(`.card[data-file="${ONE}"]`).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(page.locator('#live')).toHaveText('Move cancelled');
  await expect(page.locator('.drop-line')).toHaveCount(0);
  expect(await h.readVault()).toEqual(loadVault());
});

for (const motion of ['no-preference', 'reduce'] as const)
  test(`a moved card slides from where it was to its new place (${motion} motion)`, async ({ page, h }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await h.openBoard();
    await page.locator(`.card[data-file="${ONE}"]`).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect.poll(() => files(sectionCards(page, 'Doing', 1))).toEqual([ONE]);
    const slides = await page.locator(`.card[data-file="${ONE}"]`).evaluate((c) =>
      c.getAnimations().map((a) => String((a.effect as KeyframeEffect).getKeyframes()[0].transform)));
    if (motion === 'reduce') expect(slides).toEqual([]);
    else expect(slides.some((t) => /^translate\(-\d/.test(t))).toBe(true); // it came from the left, Backlog
  });
