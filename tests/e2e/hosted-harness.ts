// The hosted board's harness (feature 002), used by harness.ts in the `hosted` project: each test gets a temp copy of a vault and its own
// dist-server/server.js process on a free port. Like harness.ts, every request to another origin is
// aborted and fails the test (constitution IV, V). The page and the server see the same folder as the
// phone's synced vault would.
import { expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadVault } from '../fixtures/load-vault';

type Files = Record<string, string>;

export interface HostedHarness {
  /** The vault folder the server has mounted. */
  dir: string;
  origin: string;
  /** Replaces the vault with these files and opens the page. */
  seed(files?: Files): Promise<void>;
  /** Seeds and waits for the board. */
  openBoard(files?: Files): Promise<void>;
  readVault(): Promise<Files>;
  pick(): Promise<void>;
  /** Reloads the page; there is no folder to pick in the hosted mode. */
  reopen(): Promise<void>;
  writeFile(path: string, text: string): Promise<void>;
  readBytes(path: string): Promise<string | null>;
  removeFile(path: string): Promise<void>;
  stopServer(): Promise<void>;
  startServer(): Promise<void>;
  outbound: string[];
}

const freePort = () =>
  new Promise<number>((resolve) => {
    const s = createServer().listen(0, () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => resolve(p));
    });
  });

function writeAll(dir: string, files: Files) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), text);
  }
}

function readAll(dir: string, prefix = ''): Files {
  const out: Files = {};
  for (const d of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const p = prefix + d.name;
    if (d.isDirectory()) Object.assign(out, readAll(dir, p + '/'));
    else out[p] = readFileSync(join(dir, p), 'utf8');
  }
  return out;
}

/** The `h` fixture of harness.ts in the `hosted` Playwright project. */
export async function hostedFixture(page: Page, use: (h: HostedHarness) => Promise<void>) {
  {
    const dir = join(mkdtempSync(join(tmpdir(), 'kb-hosted-')), 'vault');
    writeAll(dir, loadVault());
    const port = await freePort();
    const origin = `http://localhost:${port}`;
    let proc: ChildProcess | null = null;

    const startServer = async () => {
      proc = spawn(process.execPath, ['dist-server/server.js'], {
        env: { ...process.env, VAULT_DIR: dir, PORT: String(port), GIT_SHA: 'test', VAULT_NAME: '' },
        stdio: ['ignore', 'ignore', 'inherit'],
      });
      for (let i = 0; i < 100; i++) {
        if (await fetch(`${origin}/api/health`).then((r) => r.ok, () => false)) return;
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error('the hosted server did not start');
    };
    const stopServer = async () => {
      const p = proc;
      proc = null;
      if (!p || p.exitCode !== null) return;
      await new Promise((r) => {
        p.once('exit', r);
        p.kill();
      });
    };

    const outbound: string[] = [];
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      outbound.push(route.request().url());
      return route.abort();
    });
    await startServer();

    const h: HostedHarness = {
      dir,
      origin,
      outbound,
      async seed(files = loadVault()) {
        writeAll(dir, files);
        await page.goto(origin + '/');
      },
      async openBoard(files) {
        await h.seed(files);
        await expect(page.locator('#screen-board')).toBeVisible();
      },
      readVault: async () => readAll(dir),
      pick: async () => {
        await page.reload();
      },
      async reopen() {
        await page.reload();
        await expect(page.locator('#screen-board')).toBeVisible();
      },
      writeFile: async (p, text) => {
        mkdirSync(dirname(join(dir, p)), { recursive: true });
        writeFileSync(join(dir, p), text);
      },
      removeFile: async (p) => rmSync(join(dir, p)),
      readBytes: async (p) => (existsSync(join(dir, p)) ? readFileSync(join(dir, p)).toString('base64') : null),
      stopServer,
      startServer,
    };
    await use(h);
    await stopServer();
    rmSync(dirname(dir), { recursive: true, force: true });
    expect(outbound, 'no request may leave the home network').toEqual([]);
  }
}
