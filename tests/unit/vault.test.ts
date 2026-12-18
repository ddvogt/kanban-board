import { describe, expect, it } from 'vitest';
import { MAX_BYTES } from '../../src/attachments';
import { SETTINGS_PATH, Vault } from '../../src/vault';
import { loadVault } from '../fixtures/load-vault';
import { FakeFs, files } from './fake-fs';

const T = 'Kanban/Tickets';
/** Every byte value, so a text conversion anywhere would show. */
const PNG = Uint8Array.from({ length: 256 }, (_, i) => i);
const setup = () => {
  const fs = new FakeFs(loadVault());
  const v = new Vault(fs.root());
  v.setTicketFolder(T);
  return { fs, v };
};

describe('vault', () => {
  it('lists only .md files directly in the ticket folder', async () => {
    const { v } = setup();
    const names = await v.list(T);
    expect(names).toContain('0001 Write onboarding notes.md');
    expect(names).not.toContain('Ignored.md');
    expect(names).not.toContain('sub');
    expect(names).toHaveLength(6);
  });

  it('reads exact text and null for a missing file', async () => {
    const { v } = setup();
    expect(await v.read(`${T}/0003 Review budget.md`)).toBe(loadVault()[`${T}/0003 Review budget.md`]);
    expect(await v.read(`${T}/nope.md`)).toBeNull();
  });

  it('writes only when the file still has the expected text', async () => {
    const { fs, v } = setup();
    const p = `${T}/0003 Review budget.md`;
    const old = (await v.read(p))!;
    expect(await v.writeIfUnchanged(p, 'stale', 'new')).toEqual({ ok: false, current: old });
    expect(fs.files.get(p)).toBe(old);
    expect(await v.writeIfUnchanged(p, old, 'new')).toEqual({ ok: true });
    expect(fs.files.get(p)).toBe('new');
  });

  it('leaves the old text when a write fails midway', async () => {
    const { fs, v } = setup();
    const p = `${T}/0003 Review budget.md`;
    const old = (await v.read(p))!;
    fs.failNextWrite = true;
    await expect(v.writeIfUnchanged(p, old, 'new')).rejects.toThrow('disk full');
    expect(fs.files.get(p)).toBe(old);
  });

  it('createNew refuses an existing file and creates missing folders', async () => {
    const { fs, v } = setup();
    expect(await v.createNew(`${T}/0001 Write onboarding notes.md`, 'x')).toBe(false);
    const empty = new FakeFs();
    const v2 = new Vault(empty.root());
    expect(await v2.createNew(SETTINGS_PATH, '{}')).toBe(true);
    expect(files(empty)).toEqual({ [SETTINGS_PATH]: '{}' });
    expect(fs.files.get(`${T}/0001 Write onboarding notes.md`)).not.toBe('x');
  });

  it('refuses every path outside the settings file and the ticket folder (FR-004)', async () => {
    const { fs, v } = setup();
    const before = fs.dump();
    for (const p of [
      'Notes/Other.md',
      '.obsidian/app.json',
      `${T}/../Notes/Other.md`,
      `${T}/sub/Ignored.md`,
      '/etc/passwd',
      `${T}/.obsidian/x.md`,
      '.trash/sub/x.md',
      'Archive/sub/x.md',
    ]) {
      await expect(v.read(p)).rejects.toThrow();
      await expect(v.createNew(p, 'x')).rejects.toThrow();
      await expect(v.removeIfUnchanged(p, 'x')).rejects.toThrow();
    }
    expect(() => v.setTicketFolder('../outside')).toThrow();
    expect(() => v.setTicketFolder('.obsidian/x')).toThrow();
    expect(fs.dump()).toEqual(before);
  });

  it('removes a file only when it still has the expected text; the vault trash is reachable', async () => {
    const { fs, v } = setup();
    const p = `${T}/0003 Review budget.md`;
    const old = (await v.read(p))!;
    expect(await v.removeIfUnchanged(p, 'stale')).toEqual({ ok: false, current: old });
    expect(fs.files.get(p)).toBe(old);
    expect(await v.createNew('.trash/0003 Review budget.md', old)).toBe(true);
    expect(await v.removeIfUnchanged(p, old)).toEqual({ ok: true });
    expect(fs.files.has(p)).toBe(false);
    expect(fs.files.get('.trash/0003 Review budget.md')).toBe(old);
  });

  it('a create that fails midway leaves no empty file (constitution III)', async () => {
    const { fs, v } = setup();
    const before = files(fs);
    fs.failNextWrite = true;
    await expect(v.createNew(`${T}/New.md`, 'text')).rejects.toThrow('disk full');
    fs.failNextWrite = true;
    await expect(v.createAttachment(`${T}/a.png`, PNG)).rejects.toThrow('disk full');
    expect(files(fs)).toEqual(before);
  });

  it('stores and reads attachments byte for byte and never overwrites one (feature 003)', async () => {
    const { v } = setup();
    expect(await v.readAttachment(`${T}/a.png`)).toBeNull();
    expect(await v.createAttachment(`${T}/a.png`, PNG)).toBe(true);
    expect(await v.readAttachment(`${T}/a.png`)).toEqual(PNG);
    expect(await v.createAttachment(`${T}/a.png`, new Uint8Array([1]))).toBe(false);
    expect(await v.readAttachment(`${T}/a.png`)).toEqual(PNG);
    expect(await v.list(T)).toHaveLength(6); // no ticket
  });

  it('refuses attachments outside the board folders, of other types, and over 10 MB', async () => {
    const { fs, v } = setup();
    const before = fs.dump();
    for (const p of ['Notes/a.png', `${T}/sub/a.png`, `${T}/../a.png`, '.obsidian/a.png', 'a.png', `${T}/0003 Review budget.md`, SETTINGS_PATH, `${T}/a.html`, `${T}/a.svg`]) {
      await expect(v.readAttachment(p)).rejects.toThrow();
      await expect(v.createAttachment(p, PNG)).rejects.toThrow();
      await expect(v.moveAttachment(p, `${T}/b.png`)).rejects.toThrow();
    }
    await expect(v.createAttachment(`${T}/a.png`, new Uint8Array(MAX_BYTES + 1))).rejects.toThrow('10 MB');
    expect(fs.dump()).toEqual(before);
  });

  it('moves an attachment, or changes nothing', async () => {
    const { fs, v } = setup();
    await v.createAttachment(`${T}/a.png`, PNG);
    v.journal = [];
    expect(await v.moveAttachment(`${T}/nope.png`, '.trash/nope.png')).toBe(false);
    await v.createAttachment('.trash/a.png', new Uint8Array([1]));
    expect(await v.moveAttachment(`${T}/a.png`, '.trash/a.png')).toBe(false); // taken
    expect(await v.readAttachment('.trash/a.png')).toEqual(new Uint8Array([1]));

    const before = files(fs);
    fs.failNextWrite = true;
    await expect(v.moveAttachment(`${T}/a.png`, 'Archive/a.png')).rejects.toThrow('disk full');
    fs.failNextRemove = true;
    await expect(v.moveAttachment(`${T}/a.png`, 'Archive/a.png')).rejects.toThrow('locked');
    await expect(v.moveAttachment(`${T}/a.png`, 'Notes/a.png')).rejects.toThrow();
    expect(files(fs)).toEqual(before);
    expect(v.journal).toEqual([]);

    expect(await v.moveAttachment(`${T}/a.png`, 'Archive/a.png')).toBe(true);
    expect(await v.readAttachment(`${T}/a.png`)).toBeNull();
    expect(await v.readAttachment('Archive/a.png')).toEqual(PNG);
    expect(v.journal).toEqual([{ from: `${T}/a.png`, to: 'Archive/a.png' }]);
  });

  describe('month folders (feature 004)', () => {
    const M = `${T}/2026/12`;

    it('reads, writes and lists them, and creates missing ones', async () => {
      const { fs, v } = setup();
      for (const folder of [M, 'Archive/2026/12']) {
        expect(await v.createNew(`${folder}/x.md`, 'x')).toBe(true);
        expect(await v.writeIfUnchanged(`${folder}/x.md`, 'x', 'y')).toEqual({ ok: true });
        expect(await v.createAttachment(`${folder}/a.png`, PNG)).toBe(true);
        expect(await v.readAttachment(`${folder}/a.png`)).toEqual(PNG);
      }
      await v.createAttachment(`${T}/b.pdf`, PNG);
      fs.files.set(`${T}/2026/Loose.md`, 'x');
      fs.files.set(`${T}/2026/13/No.md`, 'x');
      fs.files.set(`${M}/sub/No.md`, 'x');
      fs.files.set(`${M}/page.html`, 'x');
      const names = await v.list(T);
      expect(names).toHaveLength(7);
      expect(names).toContain('2026/12/x.md');
      expect(names).toEqual([...names].sort());
      expect(await v.listAttachments(T)).toEqual(['2026/12/a.png', 'b.pdf']);
      expect(await v.list('Archive')).toEqual(['2026/12/x.md']);
      expect(await v.listAttachments('Archive')).toEqual(['2026/12/a.png']);
    });

    it('refuses any other subfolder', async () => {
      const { fs, v } = setup();
      const before = fs.dump();
      for (const p of [`${T}/2026/x.md`, `${T}/2026/13/x.md`, `${T}/26/12/x.md`, `${M}/sub/x.md`, '.trash/2026/12/x.md', 'Archive/2026/x.md', 'Notes/2026/12/x.md'])
        await expect(v.createNew(p, 'x')).rejects.toThrow("Outside the board's files");
      await expect(v.listAttachments('Notes')).rejects.toThrow("Outside the board's files");
      expect(fs.dump()).toEqual(before);
    });

  });

  it('before settings are loaded only the settings file is reachable', async () => {
    const v = new Vault(new FakeFs(loadVault()).root());
    expect(await v.read(SETTINGS_PATH)).toContain('"version": 1');
    await expect(v.read(`${T}/0003 Review budget.md`)).rejects.toThrow();
  });
});
