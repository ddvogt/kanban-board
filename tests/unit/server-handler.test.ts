import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from '../../src/server/handler';

const T = 'Kanban/Tickets';
const P = `${T}/0003 Review budget.md`;
let root: string;
const call = (o: unknown) => handle(JSON.stringify(o), root);
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'kb-'));
  cpSync('tests/fixtures/vault', root, { recursive: true });
});

describe('server handler (contracts/vault-api.md)', () => {
  it('runs each vault op and returns the documented body', async () => {
    const text = readFileSync(join(root, P), 'utf8');
    expect(await call({ op: 'read', path: P })).toEqual({ status: 200, json: { text } });
    expect(await call({ op: 'read', path: `${T}/nope.md` })).toEqual({ status: 200, json: { text: null } });
    const list = await call({ op: 'list', folder: T });
    expect((list.json as { names: string[] }).names).toContain('0003 Review budget.md');
    expect(((await call({ op: 'modified', path: P })).json as { ms: number }).ms).toBeGreaterThan(0);
    expect(await call({ op: 'writeIfUnchanged', path: P, expected: 'stale', next: 'x' })).toEqual({ status: 200, json: { ok: false, current: text } });
    expect(await call({ op: 'writeIfUnchanged', path: P, expected: text, next: 'new' })).toEqual({ status: 200, json: { ok: true } });
    expect(await call({ op: 'createNew', path: P, text: 'x' })).toEqual({ status: 200, json: { created: false } });
    expect(await call({ op: 'createNew', path: `${T}/9.md`, text: 'n' })).toEqual({ status: 200, json: { created: true } });
    expect(await call({ op: 'removeIfUnchanged', path: `${T}/9.md`, expected: 'n' })).toEqual({ status: 200, json: { ok: true } });
  });

  it('answers 400 for an unknown op, a missing argument, a body over 1 MB, bad JSON and a refused path', async () => {
    for (const o of [{ op: 'rename', path: P }, { op: 'read' }, { op: 'writeIfUnchanged', path: P, expected: 'x' }, { op: 'read', path: 3 }])
      expect((await call(o)).status).toBe(400);
    expect((await handle('{', root)).status).toBe(400);
    expect((await call({ op: 'createNew', path: `${T}/big.md`, text: 'x'.repeat(1024 * 1024 + 1) })).status).toBe(400);
    const r = await call({ op: 'createNew', path: 'Notes/New.md', text: 'x' });
    expect(r.status).toBe(400);
    expect((r.json as { error: string }).error).toMatch(/Outside the board's files/);
  });

  it('stores, reads and moves attachments as base64 (feature 003)', async () => {
    const bytes = Buffer.from(Uint8Array.from({ length: 256 }, (_, i) => i));
    const data = bytes.toString('base64');
    const a = `${T}/a.png`;
    expect(await call({ op: 'readAttachment', path: a })).toEqual({ status: 200, json: { data: null } });
    expect(await call({ op: 'createAttachment', path: a, data })).toEqual({ status: 200, json: { created: true } });
    expect(readFileSync(join(root, a)).equals(bytes)).toBe(true);
    expect(await call({ op: 'createAttachment', path: a, data })).toEqual({ status: 200, json: { created: false } });
    expect(await call({ op: 'readAttachment', path: a })).toEqual({ status: 200, json: { data } });
    expect(await call({ op: 'moveAttachment', from: a, to: '.trash/a.png' })).toEqual({ status: 200, json: { moved: true } });
    expect(await call({ op: 'moveAttachment', from: a, to: '.trash/a.png' })).toEqual({ status: 200, json: { moved: false } });
    expect(readFileSync(join(root, '.trash/a.png')).equals(bytes)).toBe(true);
  });

  it('accepts 10 MB, and answers 400 for more, for data that is not base64 and for a refused path', async () => {
    const data = (n: number) => Buffer.alloc(n).toString('base64');
    const create = (path: string, d: string) => call({ op: 'createAttachment', path, data: d });
    expect((await create(`${T}/big.pdf`, data(10 * 1024 * 1024))).json).toEqual({ created: true });
    for (const [p, d] of [[`${T}/b.pdf`, data(10 * 1024 * 1024 + 1)], [`${T}/b.pdf`, data(11 * 1024 * 1024)], [`${T}/b.pdf`, 'not base64!'], [`${T}/b.pdf`, 'abc'], [`${T}/b.html`, 'AAAA'], ['Notes/b.pdf', 'AAAA'], [P, 'AAAA']])
      expect((await create(p, d)).status).toBe(400);
    expect((await call({ op: 'moveAttachment', from: P, to: '.trash/x.png' })).status).toBe(400);
    expect((await call({ op: 'readAttachment', path: 'Notes/Other.md' })).status).toBe(400);
  });

  it('lists tickets and files in month folders (feature 004)', async () => {
    mkdirSync(join(root, `${T}/2026/12`), { recursive: true });
    writeFileSync(join(root, `${T}/2026/12/bom.md`), '---\ntitle: x\n---\n');
    expect(((await call({ op: 'list', folder: T })).json as { names: string[] }).names).toContain('2026/12/bom.md');
    await call({ op: 'createAttachment', path: `${T}/2026/12/a.png`, data: 'AAAA' });
    expect(await call({ op: 'listAttachments', folder: T })).toEqual({ status: 200, json: { names: ['2026/12/a.png'] } });
  });

  it('answers 400 for refused folders, and for the removed moveFiles operation', async () => {
    for (const folder of ['Notes', undefined]) expect((await call({ op: 'listAttachments', folder })).status).toBe(400);
    expect((await call({ op: 'moveFiles', moves: [] })).status).toBe(400);
  });

  it('takes the ticket folder from the settings file, never from the request', async () => {
    await call({ op: 'setTicketFolder', folder: 'Notes' });
    await call({ op: 'list', folder: 'Notes' });
    expect((await call({ op: 'writeIfUnchanged', path: 'Notes/Other.md', expected: readFileSync(join(root, 'Notes/Other.md'), 'utf8'), next: 'x' })).status).toBe(400);
    expect(readFileSync(join(root, 'Notes/Other.md'), 'utf8')).not.toBe('x');
  });

  it('serialises writes: of two concurrent saves with the same expected text exactly one lands (T020)', async () => {
    const text = readFileSync(join(root, P), 'utf8');
    const [a, b] = await Promise.all([
      call({ op: 'writeIfUnchanged', path: P, expected: text, next: 'from phone' }),
      call({ op: 'writeIfUnchanged', path: P, expected: text, next: 'from desktop' }),
    ]);
    const oks = [a, b].filter((r) => (r.json as { ok: boolean }).ok);
    expect(oks).toHaveLength(1);
    const lost = [a, b].find((r) => !(r.json as { ok: boolean }).ok)!;
    expect((lost.json as { current: string }).current).toBe(readFileSync(join(root, P), 'utf8'));
  });
});
