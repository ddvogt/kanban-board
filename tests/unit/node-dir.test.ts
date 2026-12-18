import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { nodeDir } from '../../src/server/node-dir';
import { SETTINGS_PATH, Vault } from '../../src/vault';

const T = 'Kanban/Tickets';
const P = `${T}/0003 Review budget.md`;
let root: string;
let v: Vault;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'kb-'));
  cpSync('tests/fixtures/vault', root, { recursive: true });
  v = new Vault(nodeDir(root));
  v.setTicketFolder(T);
});

describe('Vault over the node:fs directory adapter', () => {
  it('reads exact text, null when missing, and names the folder', async () => {
    expect(await v.read(P)).toBe(readFileSync(join(root, P), 'utf8'));
    expect(await v.read(`${T}/nope.md`)).toBeNull();
    expect(v.name).toBe(root.split('/').pop());
  });

  it('lists only .md files directly in the folder, sorted', async () => {
    const names = await v.list(T);
    expect(names).toEqual([...names].sort());
    expect(names).toContain('0001 Write onboarding notes.md');
    expect(names).not.toContain('Ignored.md');
    expect(names).not.toContain('sub');
    expect(await v.list('.trash')).toEqual([]); // missing folder
  });

  it('reports modified as the file mtime in ms', async () => {
    expect(await v.modified(P)).toBe(Math.floor(statSync(join(root, P)).mtimeMs));
  });

  it('writes only if unchanged, creates only if missing, removes only if unchanged', async () => {
    const old = (await v.read(P))!;
    expect(await v.writeIfUnchanged(P, 'stale', 'x')).toEqual({ ok: false, current: old });
    expect(await v.writeIfUnchanged(P, old, 'new')).toEqual({ ok: true });
    expect(readFileSync(join(root, P), 'utf8')).toBe('new');
    expect(await v.createNew(P, 'again')).toBe(false);
    expect(await v.createNew('.trash/x.md', 't')).toBe(true);
    expect(readFileSync(join(root, '.trash/x.md'), 'utf8')).toBe('t');
    expect(await v.removeIfUnchanged(P, 'other')).toEqual({ ok: false, current: 'new' });
    expect(await v.removeIfUnchanged(P, 'new')).toEqual({ ok: true });
    expect(existsSync(join(root, P))).toBe(false);
  });

  it('stores every byte value unchanged and leaves no temp file (feature 003)', async () => {
    const bytes = Uint8Array.from({ length: 70000 }, (_, i) => i % 256);
    expect(await v.createAttachment(`${T}/a.png`, bytes)).toBe(true);
    expect(new Uint8Array(readFileSync(join(root, T, 'a.png')))).toEqual(bytes);
    expect(await v.readAttachment(`${T}/a.png`)).toEqual(bytes);
    expect(await v.moveAttachment(`${T}/a.png`, '.trash/a.png')).toBe(true);
    expect(new Uint8Array(readFileSync(join(root, '.trash/a.png')))).toEqual(bytes);
    expect(readdirSync(join(root, T)).filter((n) => !n.endsWith('.md') && n !== 'sub')).toEqual([]);
  });

  it('refuses .., .obsidian and paths outside the board files', async () => {
    for (const p of ['Notes/Other.md', '.obsidian/app.json', `${T}/../Notes/Other.md`, `${T}/sub/Ignored.md`, 'Archive/sub/x.md'])
      await expect(v.createNew(p, 'x')).rejects.toThrow();
    expect(readFileSync(join(root, 'Notes/Other.md'), 'utf8')).toBe(readFileSync('tests/fixtures/vault/Notes/Other.md', 'utf8'));
    expect(await v.read(SETTINGS_PATH)).toContain('"version": 1');
  });

  it('a write that fails leaves the old file and no temp file', async () => {
    const old = (await v.read(P))!;
    const file = await nodeDir(root).getDirectoryHandle('Kanban').then((d) => d.getDirectoryHandle('Tickets')).then((d) => d.getFileHandle('0003 Review budget.md'));
    const w = await file.createWritable();
    await w.write('half');
    await w.abort();
    expect(readFileSync(join(root, P), 'utf8')).toBe(old);
    expect(readdirSync(join(root, T)).filter((n) => !n.endsWith('.md') && n !== 'sub')).toEqual([]);
    writeFileSync(join(root, P), old);
  });
});
