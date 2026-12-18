import { describe, expect, it } from 'vitest';
import { apply, net } from '../../src/history';
import { SETTINGS_PATH, Vault } from '../../src/vault';
import { loadVault } from '../fixtures/load-vault';
import { FakeFs } from './fake-fs';

const T = 'Kanban/Tickets';
const P = `${T}/0003 Review budget.md`;
/** Files only: the fake keeps an emptied folder as a 'dir/' entry, as a real vault keeps the folder. */
const filesOf = (fs: FakeFs) => Object.fromEntries(Object.entries(fs.dump()).filter(([k]) => !k.endsWith('/')));
const setup = () => {
  const fs = new FakeFs(loadVault());
  const v = new Vault(fs.root());
  v.setTicketFolder(T);
  return { fs, v };
};

describe('history', () => {
  it('net keeps one change per path and drops paths that end where they started', () => {
    expect(
      net([
        { path: 'a', before: '1', after: '2' },
        { path: 'b', before: null, after: 'x' },
        { path: 'a', before: '2', after: '3' },
        { path: 'b', before: 'x', after: null },
      ]),
    ).toEqual([{ path: 'a', before: '1', after: '3' }]);
  });

  it('the vault records ticket writes, not the settings file, only while a journal is set', async () => {
    const { v } = setup();
    const old = (await v.read(P))!;
    await v.writeIfUnchanged(P, old, 'x');
    v.journal = [];
    await v.writeIfUnchanged(P, 'x', 'y');
    await v.createNew(`${T}/New.md`, 'n');
    await v.removeIfUnchanged(`${T}/New.md`, 'n');
    await v.writeIfUnchanged(SETTINGS_PATH, (await v.read(SETTINGS_PATH))!, '{}');
    expect(v.journal).toEqual([
      { path: P, before: 'x', after: 'y' },
      { path: `${T}/New.md`, before: null, after: 'n' },
      { path: `${T}/New.md`, before: 'n', after: null },
    ]);
  });

  it('undo puts every file back and redo repeats it; a file changed since stops both', async () => {
    const { fs, v } = setup();
    const start = filesOf(fs);
    const old = (await v.read(P))!;
    v.journal = [];
    await v.writeIfUnchanged(P, old, 'edited');
    await v.createNew('.trash/x.md', 'gone');
    const changes = net(v.journal);
    v.journal = null;
    const after = filesOf(fs);

    expect(await apply(v, changes, 'before')).toEqual({ stale: [], stayed: [] });
    expect(filesOf(fs)).toEqual(start);
    expect(await apply(v, changes, 'after')).toEqual({ stale: [], stayed: [] });
    expect(filesOf(fs)).toEqual(after);

    await v.writeIfUnchanged(P, 'edited', 'changed in Obsidian');
    const now = filesOf(fs);
    expect(await apply(v, changes, 'before')).toEqual({ stale: [P], stayed: [] });
    expect(filesOf(fs)).toEqual(now); // nothing written, not even the trash file
  });

  it('attachment moves go with the tickets; one that cannot move is named and the ticket still goes', async () => {
    const { fs, v } = setup();
    const A = `${T}/a.png`;
    await v.createAttachment(A, new Uint8Array([200, 1]));
    const start = filesOf(fs);
    const old = (await v.read(P))!;
    v.journal = [];
    await v.createNew('.trash/t.md', old);
    await v.removeIfUnchanged(P, old);
    await v.moveAttachment(A, '.trash/a.png');
    const changes = net(v.journal);
    v.journal = null;
    const after = filesOf(fs);

    expect(await apply(v, changes, 'before')).toEqual({ stale: [], stayed: [] });
    expect(filesOf(fs)).toEqual(start);
    expect(await apply(v, changes, 'after')).toEqual({ stale: [], stayed: [] });
    expect(filesOf(fs)).toEqual(after);

    // a changed ticket stops the attachments too
    await v.createNew(P, 'new file in its place');
    expect((await apply(v, changes, 'before')).stale).toEqual([P]);
    expect(await v.readAttachment(A)).toBeNull();
    await v.removeIfUnchanged(P, 'new file in its place');

    await v.createAttachment(A, new Uint8Array([7])); // the name is taken now
    expect(await apply(v, changes, 'before')).toEqual({ stale: [], stayed: ['a.png'] });
    expect(await v.read(P)).toBe(old);
    expect(await v.readAttachment(A)).toEqual(new Uint8Array([7]));
  });

  it('redo leaves an attachment that came into use since', async () => {
    const { v } = setup();
    const A = `${T}/a.png`;
    await v.createAttachment(A, new Uint8Array([1]));
    const changes = [{ from: A, to: '.trash/a.png' }];
    expect(await apply(v, changes, 'after', async () => new Set(['a.png']))).toEqual({ stale: [], stayed: [] });
    expect(await v.readAttachment(A)).not.toBeNull();
  });
});
