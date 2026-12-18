// The hosted board (feature 002, ADR 0003): serves dist-hosted/ and runs vault operations on its own clone of
// the vault's git repository (GIT_REPO_URL), or on a plain folder when none is set (tests, local runs).
// Its only outbound connection is to that repository (constitution V). TLS and who may connect are the
// front door's and the network's job (constitution IX).
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { basename } from 'node:path';
import { GitVault } from './git-vault';
import { handle, MAX_BODY } from './handler';

const dir = process.env.VAULT_DIR ?? '/vault';
const port = Number(process.env.PORT ?? 3009);
const revision = process.env.GIT_SHA ?? 'dev';
const vaultName = process.env.VAULT_NAME || basename(dir);
const page = new URL('../dist-hosted/', import.meta.url);
const STATIC: Record<string, [string, string]> = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/board.js': ['board.js', 'text/javascript; charset=utf-8'],
  '/board.css': ['board.css', 'text/css; charset=utf-8'],
};

const vaultError = () => readdir(dir).then(() => null, (e: Error) => e.message);

const env = process.env;
const repo = env.GIT_REPO_URL
  ? new GitVault({ dir, url: env.GIT_REPO_URL, branch: env.GIT_BRANCH || 'main', user: env.GIT_USER, token: env.GIT_TOKEN, caCert: env.GIT_CA_CERT })
  : undefined;
if (repo) {
  try {
    await repo.start();
  } catch (e) {
    // git's message names the URL, never the token (it is passed as a header, not in the URL)
    console.error(`The vault repository ${env.GIT_REPO_URL} cannot be cloned into ${dir}: ${(e as Error).message}`);
    process.exit(2); // 2 = the vault, not this version: delivery does not roll back
  }
}

// a missing or unreadable vault fails loudly instead of serving an empty board (Platform Constraints)
const startError = await vaultError();
if (startError) {
  console.error(`The vault folder ${dir} cannot be read: ${startError}`);
  process.exit(2); // 2 = the vault, not this version: delivery does not roll back (deploy/compose.yml)
}

const server = createServer(async (req, res) => {
  const send = (status: number, body: string | Buffer, type = 'application/json') => {
    res.writeHead(status, {
      'Content-Type': type,
      'Cache-Control': 'no-cache',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' blob:", // blob: = attached images the page loaded itself
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
  };
  const json = (status: number, o: unknown) => send(status, JSON.stringify(o));
  const url = (req.url ?? '/').split('?')[0];
  try {
    if (url === '/api/vault') {
      if (req.method !== 'POST') return json(405, { error: 'POST only' });
      let raw = '';
      req.setEncoding('utf8'); // keeps a character split between two chunks whole
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > MAX_BODY) return json(400, { error: 'The request is larger than 14 MB.' });
      }
      const r = await handle(raw, dir, repo);
      return json(r.status, r.json);
    }
    if (req.method !== 'GET') return json(405, { error: 'GET only' });
    if (url === '/api/health') {
      const err = await vaultError();
      return json(err ? 503 : 200, err ? { revision, version: VERSION, vault: 'unreadable', error: err } : { revision, version: VERSION, vault: 'ok', vaultName });
    }
    const file = STATIC[url];
    if (!file) return json(404, { error: 'Not found' });
    return send(200, await readFile(new URL(file[0], page)), file[1]);
  } catch (e) {
    json(500, { error: (e as Error).message });
  }
});
server.listen(port, () => console.log(`kanban-board ${revision} on :${port}, vault ${dir}`));
