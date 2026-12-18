import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, parseSettings, withLastTicketNumber, withMergedBacklog } from '../../src/settings';
import { SETTINGS_PATH, Vault } from '../../src/vault';
import { FakeFs, files } from './fake-fs';

const valid = { ...DEFAULT_SETTINGS };
const err = (o: unknown) => {
  const r = parseSettings(typeof o === 'string' ? o : JSON.stringify(o));
  return r.ok ? null : r.error;
};

describe('settings', () => {
  it('creates the default file when missing', async () => {
    const fs = new FakeFs();
    const r = await loadSettings(new Vault(fs.root()));
    expect(r.ok && r.settings).toEqual(DEFAULT_SETTINGS);
    expect(JSON.parse(files(fs)[SETTINGS_PATH])).toEqual(DEFAULT_SETTINGS);
  });

  it('never writes a malformed file', async () => {
    const fs = new FakeFs({ [SETTINGS_PATH]: '{ nope' });
    const r = await loadSettings(new Vault(fs.root()));
    expect(r.ok).toBe(false);
    expect(files(fs)[SETTINGS_PATH]).toBe('{ nope');
  });

  it('names the field for every rule', () => {
    expect(err('{ nope')).toMatch(/JSON/);
    expect(err({ ...valid, version: 2 })).toMatch(/"version"/);
    expect(err({ ...valid, ticketFolder: '' })).toMatch(/"ticketFolder"/);
    expect(err({ ...valid, ticketFolder: '../x' })).toMatch(/"ticketFolder"/);
    expect(err({ ...valid, ticketFolder: 'a/.obsidian' })).toMatch(/"ticketFolder"/);
    expect(err({ ...valid, columns: [] })).toMatch(/"columns"/);
    expect(err({ ...valid, columns: [{ name: '', state: 'a' }] })).toMatch(/"columns"/);
    expect(err({ ...valid, columns: [{ name: 'A', state: 'a' }, { name: 'B', state: 'a' }], defaultState: 'a' })).toMatch(/unique/);
    expect(err({ ...valid, defaultState: 'nope' })).toMatch(/"defaultState"/);
    expect(err({ ...valid, lastTicketNumber: -1 })).toMatch(/"lastTicketNumber"/);
    expect(err({ ...valid, lastTicketNumber: 1.5 })).toMatch(/"lastTicketNumber"/);
    expect(err(valid)).toBeNull();
  });

  it('withLastTicketNumber keeps unknown keys and writes 2-space JSON', () => {
    const out = withLastTicketNumber(JSON.stringify({ ...valid, mine: { a: 1 } }), 7);
    expect(JSON.parse(out)).toEqual({ ...valid, mine: { a: 1 }, lastTicketNumber: 7 });
    expect(out).toContain('\n  "version": 1');
  });

  it('merges the old Backlog P0-P2 columns into one, keeping other keys and columns', () => {
    const old = { ...valid, defaultState: 'backlog-p2', extra: 1, columns: [
      { name: 'Backlog P2', state: 'backlog-p2' }, { name: 'Backlog P1', state: 'backlog-p1' },
      { name: 'Backlog P0', state: 'backlog-p0' }, { name: 'Doing', state: 'doing' }] };
    const r = JSON.parse(withMergedBacklog(JSON.stringify(old)));
    expect(r.columns).toEqual([{ name: 'Backlog', state: 'backlog' }, { name: 'Doing', state: 'doing' }]);
    expect(r.defaultState).toBe('backlog');
    expect(r.extra).toBe(1);
    expect(err(r)).toBeNull();
  });
});
