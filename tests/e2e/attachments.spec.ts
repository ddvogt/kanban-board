// Images and documents in a ticket's description (feature 003, User Stories 1 to 3), on both boards.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { dragFiles, expect, loadVault, pasteFiles, PDF, PNG, settled, T, test, type TestFile } from './harness';

const TWO = '0002 Fix login redirect.md';
const AT = new Date(2026, 11, 15, 10, 20, 30);
const IMG = 'Pasted image 20261215102030';
const doc = (name: string, text = 'x', type = ''): TestFile => ({ name, type, base64: Buffer.from(text).toString('base64') });
const body = (page: Page) => page.locator('#body');
const save = (page: Page) => page.locator('#ticket-form').getByRole('button', { name: 'Save', exact: true });
const panelClosed = (page: Page) => expect(page.locator('#panel')).not.toHaveClass(/open/);
/** Opens ticket 2 with this description and the cursor at `at`. */
async function open(page: Page, text = 'before after', at = 7) {
  await page.locator(`.card[data-file="${TWO}"] .title`).click();
  await body(page).fill(text);
  await body(page).evaluate((b: HTMLTextAreaElement, n) => b.setSelectionRange(n, n), at);
}
const others = (v: Record<string, string>) => Object.keys(v).filter((k) => !(k in loadVault())).sort();

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(AT);
});

test.describe('paste and store (US1)', () => {
  test('an image lands at the cursor and, after Save, unchanged next to the ticket', async ({ page, h }) => {
    await h.openBoard();
    await open(page);
    expect(await pasteFiles(page, [PNG])).toBe(true);
    await expect(body(page)).toHaveValue(`before ![[${IMG}.png]]after`);
    expect(others(await h.readVault())).toEqual([]); // nothing is written before Save
    await save(page).click();
    await panelClosed(page);
    expect(await h.readBytes(`${T}/${IMG}.png`)).toBe(PNG.base64);
    const v = await h.readVault();
    const head = (s: string) => s.split('\n---\n')[0];
    expect(v[`${T}/${TWO}`]).toBe(`${head(loadVault()[`${T}/${TWO}`])}\n---\nbefore ![[${IMG}.png]]after`);
    await expect(page.locator('#problems')).not.toContainText(IMG); // no ticket, no problem (FR-009)
    await expect(page.locator(`.card[data-file*="${IMG}"]`)).toHaveCount(0);
  });

  test('it replaces the selection, and Cmd/Ctrl+Z takes it back', async ({ page, h }) => {
    await h.openBoard();
    await open(page);
    await body(page).evaluate((b: HTMLTextAreaElement) => b.setSelectionRange(0, 6));
    await pasteFiles(page, [PNG]);
    await expect(body(page)).toHaveValue(`![[${IMG}.png]] after`);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(body(page)).toHaveValue('before after');
    await save(page).click();
    await panelClosed(page);
    expect(others(await h.readVault())).toEqual([]); // a reference taken back is not stored
  });

  test('two images get two names; a new ticket and a clone store theirs too', async ({ page, h }) => {
    await h.openBoard();
    await page.getByRole('button', { name: 'New ticket' }).click();
    await page.locator('#ticket-form').getByLabel('Title').fill('With pictures');
    await body(page).focus();
    await pasteFiles(page, [PNG, { ...PNG, type: 'image/gif' }]);
    await pasteFiles(page, [PNG]);
    await expect(body(page)).toHaveValue(`![[${IMG}.png]]\n![[${IMG}.gif]]![[${IMG} 1.png]]`);
    await save(page).click();
    await panelClosed(page);
    expect(others(await h.readVault()).filter((k) => k.includes(IMG))).toEqual([`${T}/2026/12/${IMG} 1.png`, `${T}/2026/12/${IMG}.gif`, `${T}/2026/12/${IMG}.png`]);

    await page.getByRole('button', { name: /^Clone #\d+ With pictures$/ }).click();
    await pasteFiles(page, [PDF]);
    await save(page).click();
    await panelClosed(page);
    const v = await h.readVault();
    expect(Object.entries(v).filter(([k, t]) => k.endsWith('With pictures.md') && t.includes(`![[${IMG}.png]]`))).toHaveLength(2);
    expect(await h.readBytes(`${T}/2026/12/Plan.pdf`)).toBe(PDF.base64);
  });

  test('Cancel stores nothing', async ({ page, h }) => {
    await h.openBoard();
    await open(page);
    await pasteFiles(page, [PNG]);
    await page.locator('#panel-cancel').click();
    await expect(page.locator('#panel-message')).toContainText('unsaved changes');
    await page.locator('#panel-cancel').click();
    await panelClosed(page);
    expect(await h.readVault()).toEqual(loadVault());
  });

  test('text wins over a picture of it, unless it only names the copied files', async ({ page, h }) => {
    await h.openBoard();
    await open(page);
    expect(await pasteFiles(page, [], 'plain')).toBe(false); // left to the browser
    expect(await pasteFiles(page, [PNG], 'a\tb')).toBe(false);
    await expect(body(page)).toHaveValue('before after');
    expect(await pasteFiles(page, [doc('Übersicht.pdf'), PDF], 'Übersicht.pdf\nPlan.pdf')).toBe(true);
    await expect(body(page)).toHaveValue('before [[Übersicht.pdf]]\n[[Plan.pdf]]after');
  });

  test('refused files are named with the reason; the others of the same paste are added', async ({ page, h }) => {
    await h.openBoard();
    await open(page, '', 0);
    await pasteFiles(page, [doc('note.md'), doc('page.html', '<b>', 'text/html'), doc('pic.svg', '<svg/>', 'image/svg+xml'), PDF]);
    await expect(body(page)).toHaveValue('[[Plan.pdf]]');
    for (const n of ['note.md', 'page.html', 'pic.svg']) await expect(page.locator('#panel-message')).toContainText(`${n} was not added: only images`);
    await page.evaluate((max) => {
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array(max + 1)], 'big.pdf'));
      document.getElementById('body')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, cancelable: true }));
    }, 10 * 1024 * 1024);
    await expect(page.locator('#panel-message')).toHaveText('big.pdf was not added: files can be at most 10 MB.');
    await expect(body(page)).toHaveValue('[[Plan.pdf]]');
  });
});

test.describe('drop (FR-018)', () => {
  test('the box lights up while files are over it, and a drop adds them at the cursor', async ({ page, h }) => {
    await h.openBoard();
    await open(page);
    await dragFiles(page, 'dragover', '#body', [PDF]);
    await expect(body(page)).toHaveClass(/drop-zone/);
    await dragFiles(page, 'dragleave', '#body', [PDF]);
    await expect(body(page)).not.toHaveClass(/drop-zone/);
    await dragFiles(page, 'dragover', '#body', [PDF]);
    expect(await dragFiles(page, 'drop', '#body', [PDF, PNG])).toBe(true);
    await expect(body(page)).not.toHaveClass(/drop-zone/);
    await expect(body(page)).toHaveValue(`before [[Plan.pdf]]\n![[${IMG}.png]]after`);
    await save(page).click();
    await panelClosed(page);
    expect(await h.readBytes(`${T}/Plan.pdf`)).toBe(PDF.base64);
  });

  test('the formatted description takes a drop too, and goes into edit', async ({ page, h }) => {
    await h.openBoard();
    await page.locator(`.card[data-file="${TWO}"] .title`).click();
    const rendered = page.locator('#body-rendered');
    await dragFiles(page, 'dragover', '#body-rendered', [PDF]);
    await expect(rendered).toHaveClass(/drop-zone/);
    expect(await dragFiles(page, 'drop', '#body-rendered', [PDF])).toBe(true);
    await expect(rendered).not.toHaveClass(/drop-zone/);
    await expect(rendered).toBeHidden();
    await expect(body(page)).toBeFocused();
    await expect(body(page)).toHaveValue(/\[\[Plan\.pdf\]\]/);
  });

  test('a drop anywhere else does nothing and does not leave the board', async ({ page, h }) => {
    await h.openBoard();
    for (const where of ['#board', 'header', '.card >> nth=0']) {
      expect(await dragFiles(page, 'dragover', where, [PDF])).toBe(true);
      expect(await dragFiles(page, 'drop', where, [PDF])).toBe(true);
    }
    await open(page);
    expect(await dragFiles(page, 'drop', '#panel-title', [PDF])).toBe(true);
    await expect(body(page)).toHaveValue('before after');
    expect(await h.readVault()).toEqual(loadVault());
  });
});

test.describe('when storing goes wrong (FR-007)', () => {
  /** Makes storing fail or wait: the standalone page's file write, or the hosted page's request. */
  const break_ = (page: Page, hosted: boolean, how: 'fail' | 'slow') =>
    page.evaluate(([remote, mode]) => {
      const w = window as any;
      const stop = async () => {
        if (mode === 'fail') throw new Error('disk full');
        await new Promise((r) => (w.go = r));
      };
      if (remote) {
        const real = (w.real ??= window.fetch);
        window.fetch = async (url: any, init: any) => {
          if (String(init?.body).includes('"createAttachment"')) await stop();
          return real(url, init);
        };
        w.repair = () => (window.fetch = real);
      } else {
        const proto = FileSystemWritableFileStream.prototype as any;
        const real = proto.write;
        proto.write = async function (data: any) {
          if (typeof data !== 'string') await stop();
          return real.call(this, data);
        };
        w.repair = () => (proto.write = real);
      }
    }, [hosted, how] as const);

  test('the ticket is not written, nothing is lost, and the next Save stores the file once', async ({ page, h }, info) => {
    await h.openBoard();
    await open(page);
    await pasteFiles(page, [PNG]);
    await break_(page, info.project.name === 'hosted', 'fail');
    await save(page).click();
    await expect(page.locator('#panel-message')).toHaveText('Not saved: disk full');
    await expect(body(page)).toHaveValue(`before ![[${IMG}.png]]after`);
    expect(await h.readVault()).toEqual(loadVault());
    await page.evaluate(() => (window as any).repair());
    await save(page).click();
    await panelClosed(page);
    expect(others(await h.readVault())).toEqual([`${T}/${IMG}.png`]);
  });

  test('a name taken on disk is never overwritten: the file and its reference get the next one', async ({ page, h }) => {
    await h.openBoard({ ...loadVault(), [`${T}/Plan.pdf`]: 'older' });
    await open(page);
    await pasteFiles(page, [PDF]);
    await save(page).click();
    await panelClosed(page);
    const v = await h.readVault();
    expect(v[`${T}/Plan.pdf`]).toBe('older');
    expect(await h.readBytes(`${T}/Plan 1.pdf`)).toBe(PDF.base64);
    expect(v[`${T}/${TWO}`]).toContain('before [[Plan 1.pdf]]after');
  });

  test('while it saves, Save, Escape, the board and other cards do nothing; one ticket is created', async ({ page, h }, info) => {
    await h.openBoard();
    await page.getByRole('button', { name: 'New ticket' }).click();
    await page.locator('#ticket-form').getByLabel('Title').fill('Slow one');
    await body(page).focus();
    await pasteFiles(page, [PNG]);
    await break_(page, info.project.name === 'hosted', 'slow');
    await save(page).click();
    await expect(page.locator('#panel-message')).toHaveText('Saving…');
    await page.evaluate(() => (document.getElementById('ticket-form') as HTMLFormElement).requestSubmit());
    await page.keyboard.press('Escape');
    await page.locator('#board').click({ position: { x: 5, y: 5 } });
    await page.locator(`.card[data-file="${TWO}"] .title`).click();
    await expect(page.locator('#panel-title')).toHaveText('New ticket');
    await page.waitForFunction(() => (window as any).go);
    await page.evaluate(() => ((window as any).repair(), (window as any).go()));
    await panelClosed(page);
    expect(Object.keys(await h.readVault()).filter((k) => k.includes('Slow one'))).toHaveLength(1);
  });
});

test.describe('Preview shows images (US2)', () => {
  test('saved and unsaved ones, within the panel; a missing one stays text; nothing is written', async ({ page, h }) => {
    await h.openBoard();
    await open(page, '', 0);
    // wider than the panel
    const wide = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 3000;
      c.height = 50;
      return c.toDataURL('image/png').split(',')[1];
    });
    await pasteFiles(page, [{ ...PNG, base64: wide }]);
    const pictures = page.locator('#body-rendered img');
    const preview = page.getByRole('button', { name: 'Preview' });
    await preview.click();
    await expect(pictures).toHaveCount(1); // not saved yet
    await preview.click();
    await save(page).click();
    await panelClosed(page);

    await open(page, `A ![[${IMG}.png]] and ![[nope.png]] and ![web](https://example.org/x.png)`, 0);
    const before = await h.readVault();
    await preview.click();
    await expect(pictures).toBeVisible();
    await expect(pictures).toHaveAttribute('alt', `${IMG}.png`);
    const [img, box] = await Promise.all([pictures.boundingBox(), page.locator('#body-rendered').boundingBox()]);
    expect(await pictures.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(3000);
    expect(img!.width).toBeGreaterThan(100);
    expect(img!.width).toBeLessThanOrEqual(box!.width);
    await expect(page.locator('#body-rendered')).toContainText('and nope.png and web');
    await settled(page);
    const axe = await new AxeBuilder({ page }).include('#panel').analyze();
    expect(axe.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')).toEqual([]);
    expect(await h.readVault()).toEqual(before);
  });
});

test.describe('documents open from Preview (US3)', () => {
  const preview = (page: Page) => page.getByRole('button', { name: 'Preview' }).click();
  const link = (page: Page, name: string) => page.locator('#body-rendered').getByRole('link', { name });

  test('PDF and text open in a new tab, others download, and the ticket stays open', async ({ page, h }) => {
    await h.openBoard();
    await open(page, '', 0);
    await pasteFiles(page, [PDF, doc('Grüße.txt', 'Schöne Grüße'), doc('Angebot März.docx', 'word')]);
    await preview(page); // not saved yet
    const [tab] = await Promise.all([page.waitForEvent('popup'), link(page, 'Grüße.txt').click()]);
    await expect(tab.locator('body')).toHaveText('Schöne Grüße');
    await tab.close();
    await preview(page);
    await save(page).click();
    await panelClosed(page);

    await page.locator(`.card[data-file="${TWO}"] .title`).click();
    await link(page, 'Plan.pdf').focus();
    // the test browser has no PDF viewer, so check what the tab is given
    await page.evaluate(() => {
      const real = URL.createObjectURL;
      URL.createObjectURL = (b: Blob) => ((window as any).opened = b.type, real(b));
    });
    const [pdf] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('Enter')]);
    await expect.poll(() => page.evaluate(() => (window as any).opened)).toBe('application/pdf');
    await expect(page.locator('#panel-message')).toHaveText('');
    await pdf.close();
    const [file] = await Promise.all([page.waitForEvent('download'), link(page, 'Angebot März.docx').click()]);
    expect(file.suggestedFilename()).toBe('Angebot März.docx');
    await expect(page.locator('#panel-title')).toHaveText('Edit #2');
    await expect(page.locator('#body-rendered')).toBeVisible();
  });

  test('a missing document is named and leaves no empty tab; notes are no links', async ({ page, h }) => {
    await h.openBoard();
    await open(page, '[[Gone.pdf]] [[Some note]]', 0);
    await preview(page);
    await expect(page.locator('#body-rendered').getByRole('link')).toHaveCount(1);
    const [tab] = await Promise.all([page.waitForEvent('popup'), link(page, 'Gone.pdf').click()]);
    await expect(page.locator('#panel-message')).toHaveText('Gone.pdf could not be opened: it is not in the ticket folder.');
    await expect.poll(() => tab.isClosed()).toBe(true);
  });
});
