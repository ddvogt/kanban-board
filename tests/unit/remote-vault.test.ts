import { afterEach, describe, expect, it, vi } from 'vitest';
import { RemoteVault } from '../../src/remote-vault';
import { SETTINGS_PATH } from '../../src/vault';

const T = 'Kanban/Tickets';
function stub(reply: (body: Record<string, string>) => [number, unknown]) {
  const calls: Record<string, string>[] = [];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const body = JSON.parse(init.body as string);
    calls.push(body);
    const [status, json] = reply(body);
    return new Response(JSON.stringify(json), { status });
  });
  return calls;
}
afterEach(() => vi.unstubAllGlobals());

describe('RemoteVault', () => {
  it('posts each op with its arguments and returns the documented value', async () => {
    const calls = stub((b) => {
      const r: Record<string, unknown> = {
        read: { text: 'abc' }, list: { names: ['a.md'] }, modified: { ms: 5 },
        writeIfUnchanged: { ok: true }, createNew: { created: true }, removeIfUnchanged: { ok: false, current: 'z' },
      };
      return [200, r[b.op]];
    });
    const v = new RemoteVault('Vault');
    expect(await v.read(`${T}/a.md`)).toBe('abc');
    expect(await v.list(T)).toEqual(['a.md']);
    expect(await v.modified(`${T}/a.md`)).toBe(5);
    expect(await v.writeIfUnchanged(`${T}/a.md`, 'old', 'new')).toEqual({ ok: true });
    expect(await v.createNew(`${T}/b.md`, 'b')).toBe(true);
    expect(await v.removeIfUnchanged(`${T}/b.md`, 'b')).toEqual({ ok: false, current: 'z' });
    expect(calls).toEqual([
      { op: 'read', path: `${T}/a.md` },
      { op: 'list', folder: T },
      { op: 'modified', path: `${T}/a.md` },
      { op: 'writeIfUnchanged', path: `${T}/a.md`, expected: 'old', next: 'new' },
      { op: 'createNew', path: `${T}/b.md`, text: 'b' },
      { op: 'removeIfUnchanged', path: `${T}/b.md`, expected: 'b' },
    ]);
    expect(v.name).toBe('Vault');
    v.setTicketFolder('anything'); // the server decides the ticket folder
  });

  it('sends attachments as base64 and returns the same bytes; a move is journaled (feature 003)', async () => {
    let kept: string | null = null;
    const calls = stub((b) => {
      if (b.op === 'createAttachment') kept = b.data;
      return [200, { createAttachment: { created: true }, readAttachment: { data: kept }, moveAttachment: { moved: b.from !== 'x' } }[b.op]];
    });
    const bytes = Uint8Array.from({ length: 100000 }, (_, i) => i % 256);
    const v = new RemoteVault('V');
    v.journal = [];
    expect(await v.readAttachment('a.png')).toBeNull();
    expect(await v.createAttachment('a.png', bytes)).toBe(true);
    expect(calls[1]).toEqual({ op: 'createAttachment', path: 'a.png', data: Buffer.from(bytes).toString('base64') });
    expect(await v.readAttachment('a.png')).toEqual(bytes);
    expect(await v.moveAttachment('a.png', '.trash/a.png')).toBe(true);
    expect(await v.moveAttachment('x', '.trash/x')).toBe(false);
    expect(v.journal).toEqual([{ from: 'a.png', to: '.trash/a.png' }]);
  });

  it('lists attachments in month folders (feature 004)', async () => {
    const calls = stub(() => [200, { names: ['2026/12/a.png'] }]);
    expect(await new RemoteVault('V').listAttachments(T)).toEqual(['2026/12/a.png']);
    expect(calls).toEqual([{ op: 'listAttachments', folder: T }]);
  });

  it('a non-200 answer throws its error text', async () => {
    stub(() => [400, { error: "Outside the board's files: x" }]);
    await expect(new RemoteVault('V').read('x')).rejects.toThrow("Outside the board's files: x");
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(new RemoteVault('V').read('x')).rejects.toThrow('Failed to fetch');
  });

  it('journals successful writes like Vault, never the settings file', async () => {
    stub((b) => [200, b.op === 'createNew' ? { created: b.path !== `${T}/taken.md` } : { ok: b.expected !== 'stale' }]);
    const v = new RemoteVault('V');
    v.journal = [];
    await v.writeIfUnchanged(`${T}/a.md`, 'old', 'new');
    await v.writeIfUnchanged(`${T}/a.md`, 'stale', 'x');
    await v.createNew(`${T}/b.md`, 'b');
    await v.createNew(`${T}/taken.md`, 't');
    await v.removeIfUnchanged(`${T}/b.md`, 'b');
    await v.writeIfUnchanged(SETTINGS_PATH, '{}', '{ }');
    expect(v.journal).toEqual([
      { path: `${T}/a.md`, before: 'old', after: 'new' },
      { path: `${T}/b.md`, before: null, after: 'b' },
      { path: `${T}/b.md`, before: 'b', after: null },
    ]);
  });
});
