import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Runs the built server (npm test builds it first). A vault that cannot be read must stop
// the process at once instead of serving an empty board (constitution Platform Constraints).
describe('server start', () => {
  it('exits non-zero, naming the folder, when VAULT_DIR is missing', () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'kb-')), 'no-vault');
    const r = spawnSync(process.execPath, ['dist-server/server.js'], { env: { ...process.env, VAULT_DIR: dir, PORT: '0' }, encoding: 'utf8', timeout: 5000 });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain(dir);
    expect(existsSync(dir)).toBe(false);
  });

  // root reads any folder, so the CI container (root) cannot make one unreadable
  it.skipIf(process.getuid?.() === 0)('exits non-zero when VAULT_DIR is a folder it may not read', () => {
    const parent = mkdtempSync(join(tmpdir(), 'kb-'));
    const r = spawnSync('sh', ['-c', `mkdir "${parent}/v" && chmod 000 "${parent}/v" && "${process.execPath}" dist-server/server.js; s=$?; chmod 700 "${parent}/v"; exit $s`], {
      env: { ...process.env, VAULT_DIR: `${parent}/v`, PORT: '0' },
      encoding: 'utf8',
      timeout: 5000,
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain(`${parent}/v`);
    expect(readdirSync(`${parent}/v`)).toEqual([]);
  });

  it('exits 2, naming the repository and never the token, when GIT_REPO_URL cannot be cloned', () => {
    const parent = mkdtempSync(join(tmpdir(), 'kb-'));
    const r = spawnSync(process.execPath, ['dist-server/server.js'], {
      env: { ...process.env, VAULT_DIR: `${parent}/vault`, GIT_REPO_URL: 'https://127.0.0.1:9/missing.git', GIT_TOKEN: 'secret-token', PORT: '0' },
      encoding: 'utf8',
      timeout: 10000,
    });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('https://127.0.0.1:9/missing.git');
    // the header carries the token base64-encoded
    for (const leak of ['secret-token', Buffer.from('kanban-board:secret-token').toString('base64'), 'Authorization']) expect(r.stderr).not.toContain(leak);
  });
});

describe('the running server', () => {
  it('keeps characters split between two chunks, refuses a body over 14 MB, and lets the page show its own pictures', async () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'kb-')), 'vault');
    cpSync('tests/fixtures/vault', dir, { recursive: true });
    const port = 20000 + Math.floor(Math.random() * 20000);
    const proc = spawn(process.execPath, ['dist-server/server.js'], { env: { ...process.env, VAULT_DIR: dir, PORT: String(port), GIT_REPO_URL: '' }, stdio: 'ignore' });
    const base = `http://localhost:${port}`;
    try {
      for (let i = 0; i < 100 && !(await fetch(`${base}/api/health`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 50));
      expect((await fetch(base)).headers.get('content-security-policy')).toBe("default-src 'self'; img-src 'self' blob:");
      // the version beside the revision (feature 005): the build under test has none unless VERSION is set
      expect(await (await fetch(`${base}/api/health`)).json()).toMatchObject({ vault: 'ok', version: process.env.VERSION ?? '' });

      const text = 'ä'.repeat(120000);
      const body = Buffer.from(JSON.stringify({ op: 'createNew', path: 'Kanban/Tickets/0009 Long.md', text }));
      const status = await new Promise<number>((resolve, reject) => {
        const req = request(`${base}/api/vault`, { method: 'POST' }, (res) => resolve(res.resume().statusCode!)).on('error', reject);
        const cut = body.indexOf('ä') + 1001; // in the middle of an ä
        req.write(body.subarray(0, cut));
        setTimeout(() => req.end(body.subarray(cut)), 100);
      });
      expect(status).toBe(200);
      expect(readFileSync(join(dir, 'Kanban/Tickets/0009 Long.md'), 'utf8') === text).toBe(true);

      const big = await fetch(`${base}/api/vault`, { method: 'POST', body: 'x'.repeat(14 * 1024 * 1024 + 1) });
      expect(big.status).toBe(400);
    } finally {
      proc.kill();
    }
  });
});
