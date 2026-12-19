// Browser-test harness (research R12). The page is served from dist/ at a fake http://localhost origin by
// request interception (no server process; localhost is a secure context, which OPFS needs). Every other
// request is aborted and fails the test (constitution IV, V). The folder picker returns an OPFS folder.
import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { loadVault } from '../fixtures/load-vault';
import { hostedFixture, type HostedHarness } from './hosted-harness';

export const ORIGIN = 'http://localhost:4173';
const TYPES: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css' };

type Files = Record<string, string>;

export interface Harness {
  /** Replaces the OPFS vault with these files, then opens the app (not yet the vault). */
  seed(files?: Files): Promise<void>;
  /** Seeds, clicks "Select vault" and waits for the board. */
  openBoard(files?: Files): Promise<void>;
  readVault(): Promise<Files>;
  /** Opens the seeded vault the way a user does: "Select vault" here, loading the page when hosted. */
  pick(): Promise<void>;
  /** Reloads the page; the remembered vault opens by itself. */
  reopen(): Promise<void>;
  writeFile(path: string, text: string): Promise<void>;
  /** A file's bytes as base64; null if it is missing. */
  readBytes(path: string): Promise<string | null>;
  removeFile(path: string): Promise<void>;
  outbound: string[];
}

export const test = base.extend<{ h: Harness }>({
  // the `hosted` project runs the same flows against dist-server/server.js and a real folder (feature 002)
  h: async ({ page }, use, info) => {
    if (info.project.name === 'hosted') return hostedFixture(page, use);
    const outbound: string[] = [];
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== ORIGIN) {
        outbound.push(url.href);
        return route.abort();
      }
      const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      try {
        return route.fulfill({ body: readFileSync(`dist/${file}`), contentType: TYPES[file.split('.').pop()!] });
      } catch {
        return route.fulfill({ status: 404 });
      }
    });
    await page.addInitScript(() => {
      (window as any).showDirectoryPicker = async () =>
        (await navigator.storage.getDirectory()).getDirectoryHandle('vault', { create: true });
    });

    const h: Harness = {
      outbound,
      async seed(files = loadVault()) {
        await page.goto(ORIGIN + '/');
        await page.evaluate(seedOpfs, files);
        await page.reload();
      },
      async openBoard(files) {
        await h.seed(files);
        await page.getByRole('button', { name: /^Select (another )?vault$/ }).click();
        await expect(page.locator('#screen-board')).toBeVisible();
      },
      readVault: () => page.evaluate(readOpfs),
      pick: () => page.getByRole('button', { name: 'Select vault' }).click(),
      async reopen() {
        await page.reload(); // the remembered vault opens by itself while access is granted
        await expect(page.locator('#screen-board')).toBeVisible();
      },
      writeFile: (path, text) => page.evaluate(seedOpfs, { [path]: text, __keep: '1' }),
      removeFile: (path) =>
        page.evaluate(async (p) => {
          let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('vault');
          const parts = p.split('/');
          for (const x of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(x);
          await dir.removeEntry(parts.at(-1)!);
        }, path),
      readBytes: (path) =>
        page.evaluate(async (p) => {
          let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('vault');
          const parts = p.split('/');
          try {
            for (const x of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(x);
            const bytes = new Uint8Array(await (await (await dir.getFileHandle(parts.at(-1)!)).getFile()).arrayBuffer());
            return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
          } catch {
            return null;
          }
        }, path),
    };
    await use(h);
    expect(outbound, 'no request may leave the device').toEqual([]);
  },
});

async function seedOpfs(files: Record<string, string>) {
  const root = await navigator.storage.getDirectory();
  const keep = '__keep' in files;
  if (!keep) await root.removeEntry('vault', { recursive: true }).catch(() => {});
  const vault = await root.getDirectoryHandle('vault', { create: true });
  for (const [path, text] of Object.entries(files)) {
    if (path === '__keep') continue;
    const parts = path.split('/');
    let dir = vault;
    for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true });
    const w = await (await dir.getFileHandle(parts.at(-1)!, { create: true })).createWritable();
    await w.write(text);
    await w.close();
  }
}

async function readOpfs() {
  const out: Record<string, string> = {};
  const walk = async (dir: FileSystemDirectoryHandle, prefix: string) => {
    for await (const [name, h] of (dir as any).entries()) {
      if (h.kind === 'directory') await walk(h, prefix + name + '/');
      else out[prefix + name] = await (await h.getFile()).text();
    }
  };
  const vault = await (await navigator.storage.getDirectory()).getDirectoryHandle('vault');
  // a save's temp file can vanish, or a file be mid-write, between listing and reading it: read the whole vault again
  for (let i = 0; ; i++) {
    try {
      await walk(vault, '');
      return out;
    } catch (e) {
      if (!['NotFoundError', 'NotReadableError'].includes((e as DOMException).name) || i === 9) throw e;
      for (const k in out) delete out[k];
      await new Promise((r) => setTimeout(r, 20));
    }
  }
}

/** The harness of the `hosted` project, with its server controls. */
export const hosted = (h: Harness) => h as HostedHarness;

export const T = 'Kanban/Tickets';
/** Today as the board writes it, and the month folder of a ticket created today (feature 004). */
export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const M = today().slice(0, 7).replace('-', '/');
/** All cards of a column, top to bottom (P0, P1, P2 sections). */
export const cardsIn = (page: Page, column: string) => page.locator(`ul.cards[aria-label^="${column} P"] .card`);
/** The list of one priority section, e.g. section(page, 'Doing', 1). */
export const section = (page: Page, column: string, p: number) => page.locator(`ul.cards[aria-label="${column} P${p}"]`);
export const sectionCards = (page: Page, column: string, p: number) => section(page, column, p).locator('.card');
export const files = (loc: Locator) => loc.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.file!));
export { expect, loadVault };

/**
 * Drags a card with the real mouse so the native drag events fire. Ends with two small moves inside
 * the target, because Chromium may not deliver the drag event for the last step before the check
 * (CI run 1086).
 */
export async function mouseDrag(page: Page, from: string, to: { x: number; y: number }, drop = true, overSection = true) {
  await settled(page); // cards still sliding from the last move
  const src = page.locator(`.card[data-file="${from}"]`);
  const box = (await src.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 5, box.y + 15);
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.move(to.x + 1, to.y);
  await page.mouse.move(to.x, to.y);
  // wait until the board has shown where the card will land, then drop
  if (overSection) await expect(page.locator('.drop-line')).toHaveCount(1);
  if (drop) await page.mouse.up();
}

/** A point in the gap above the n-th visible card of a section (n = count: below the last; empty: inside). */
export async function gapPoint(page: Page, column: string, p: number, n: number, moving?: string) {
  await settled(page);
  return page.evaluate(([label, idx, mv]) => {
    const ul = document.querySelector(`ul.cards[aria-label="${label}"]`)!;
    const cards = [...ul.querySelectorAll<HTMLElement>('.card')].filter((c) => c.dataset.file !== mv);
    const r = ul.getBoundingClientRect();
    if (!cards.length) return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    if (idx >= cards.length) {
      const b = cards.at(-1)!.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.bottom - 3 };
    }
    const b = cards[idx].getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.top + 3 };
  }, [`${column} P${p}`, n, moving ?? ''] as const);
}

/** Waits for finite animations (a screen fading in), so axe measures the final colors; pulses run forever and are skipped. */
export const settled = (page: import('@playwright/test').Page) =>
  page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {}))));

export type TestFile = { name: string; type: string; base64: string };
/** Puts files (and text) on a synthetic clipboard or drag and sends it to the element, as the browser would. */
const send = (page: Page, kind: 'paste' | 'dragover' | 'dragleave' | 'drop', selector: string, list: TestFile[], text = '') =>
  page.locator(selector).evaluate(
    (el, [type, items, plain]) => {
      const dt = new DataTransfer();
      for (const f of items) dt.items.add(new File([Uint8Array.from(atob(f.base64), (c) => c.charCodeAt(0))], f.name, { type: f.type }));
      if (plain) dt.setData('text/plain', plain);
      const init = { bubbles: true, cancelable: true };
      const e = type === 'paste' ? new ClipboardEvent(type, { ...init, clipboardData: dt }) : new DragEvent(type, { ...init, dataTransfer: dt });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    },
    [kind, list, text] as const,
  );
/** Both return whether the page handled the event itself. */
export const pasteFiles = (page: Page, list: TestFile[], text?: string) => send(page, 'paste', '#body', list, text);
export const dragFiles = (page: Page, kind: 'dragover' | 'dragleave' | 'drop', selector: string, list: TestFile[]) => send(page, kind, selector, list);

/** A 2 × 2 red PNG. */
export const PNG: TestFile = { name: 'image.png', type: 'image/png', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==' };
export const PDF: TestFile = { name: 'Plan.pdf', type: 'application/pdf', base64: Buffer.from('%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 99 99]>>endobj\ntrailer<</Root 1 0 R>>').toString('base64') };
