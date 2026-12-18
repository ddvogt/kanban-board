// POST /api/vault (contracts/vault-api.md): one Vault operation on the mounted vault. The server is the trust
// boundary, so the ticket folder comes from the settings file, never from the request, and every write runs
// alone so its compare-and-write cannot interleave with another request's (research R2, R3).
import { parseSettings } from '../settings';
import { SETTINGS_PATH, Vault } from '../vault';
import type { GitVault } from './git-vault';
import { nodeDir } from './node-dir';

export type Reply = { status: number; json: unknown };
const MAX = 1024 * 1024;
/** An attachment of 10 MB is 13.4 MB as base64. */
export const MAX_BODY = 14 * 1024 * 1024;
const ARGS = {
  read: ['path'],
  list: ['folder'],
  modified: ['path'],
  writeIfUnchanged: ['path', 'expected', 'next'],
  createNew: ['path', 'text'],
  removeIfUnchanged: ['path', 'expected'],
  readAttachment: ['path'],
  createAttachment: ['path', 'data'],
  moveAttachment: ['from', 'to'],
  listAttachments: ['folder'],
} as const;
type Op = keyof typeof ARGS;
const WRITES = new Set<Op>(['writeIfUnchanged', 'createNew', 'removeIfUnchanged', 'createAttachment', 'moveAttachment']);
const LARGE = new Set<Op>(['createAttachment']);

let queue: Promise<unknown> = Promise.resolve();
/** Runs fn after every write queued before it; a failure does not block the ones after. */
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

const bad = (error: string): Reply => ({ status: 400, json: { error } });

/** With `repo`, the vault folder is that git clone: reads of the list pull first, writes are pushed. */
export async function handle(raw: string, vaultDir: string, repo?: GitVault): Promise<Reply> {
  if (raw.length > MAX_BODY) return bad('The request is larger than 14 MB.');
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return bad('The request is not valid JSON.');
  }
  const op = body?.op as Op;
  if (typeof op !== 'string' || !Object.hasOwn(ARGS, op)) return bad(`Unknown operation: ${String(body?.op)}`);
  if (raw.length > MAX && !LARGE.has(op)) return bad('The request is larger than 1 MB.');
  const args = ARGS[op].map((k) => body[k]);
  if (args.some((a) => typeof a !== 'string')) return bad(`${op} needs ${ARGS[op].join(', ')} as text.`);
  if (op === 'createAttachment' && !((args[1] as string).length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(args[1] as string))) return bad('data is not base64.');

  const run = async (): Promise<Reply> => {
    const vault = new Vault(nodeDir(vaultDir));
    const settings = parseSettings((await vault.read(SETTINGS_PATH)) ?? '');
    if (settings.ok) vault.setTicketFolder(settings.settings.ticketFolder);
    const [a, b, c] = args as string[];
    switch (op) {
      case 'read':
        return { status: 200, json: { text: await vault.read(a) } };
      case 'list':
        return { status: 200, json: { names: await vault.list(a) } };
      case 'modified':
        return { status: 200, json: { ms: await vault.modified(a) } };
      case 'writeIfUnchanged': {
        const r = await vault.writeIfUnchanged(a, b, c);
        return { status: 200, json: r.ok && (await pushed(vault, a, 'update')) === false ? { ok: false, current: await vault.read(a) } : r };
      }
      case 'createNew': {
        const created = await vault.createNew(a, b);
        return { status: 200, json: { created: created && (await pushed(vault, a, 'create')) !== false } };
      }
      case 'readAttachment': {
        const bytes = await vault.readAttachment(a);
        return { status: 200, json: { data: bytes && Buffer.from(bytes).toString('base64') } };
      }
      case 'createAttachment': {
        const created = await vault.createAttachment(a, new Uint8Array(Buffer.from(b, 'base64')));
        return { status: 200, json: { created: created && (await pushed(vault, a, 'create')) !== false } };
      }
      case 'moveAttachment':
        return { status: 200, json: { moved: await vault.moveAttachment(a, b, (path, verb) => pushed(vault, path, verb)) } };
      case 'listAttachments':
        return { status: 200, json: { names: await vault.listAttachments(a) } };
      case 'removeIfUnchanged': {
        const r = await vault.removeIfUnchanged(a, b);
        return { status: 200, json: r.ok && (await pushed(vault, a, 'delete')) === false ? { ok: false, current: await vault.read(a) } : r };
      }
    }
  };
  /** false when another device's commit to the same file won; the clone then holds their text. */
  const pushed = async (vault: Vault, path: string, verb: 'create' | 'update' | 'delete') =>
    repo ? repo.commitAndPush(path, verb) === 'pushed' : true;
  const withRepo = (fn: () => Promise<Reply>) => async () => {
    // a write starts from the remote's latest state, so its compare sees other devices' changes
    if (repo && WRITES.has(op)) repo.pull({ strict: true });
    // the board (re)loads with `list` (page load, Refresh, coming back to the tab): it pulls first
    else if (repo && op === 'list') repo.pull();
    return fn();
  };
  try {
    return await (WRITES.has(op) ? serial(withRepo(run)) : withRepo(run)());
  } catch (e) {
    const msg = (e as Error).message;
    // Vault's own refusals are the caller's mistake; anything else is the file system's
    return /^(Outside the board's files|Not allowed)/.test(msg) ? bad(msg) : { status: 500, json: { error: msg } };
  }
}
