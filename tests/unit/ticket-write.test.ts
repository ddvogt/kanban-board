import { describe, expect, it } from 'vitest';
import { setFields } from '../../src/ticket';
import { loadVault } from '../fixtures/load-vault';

const text = loadVault()['Kanban/Tickets/0002 Fix login redirect.md'];
const diff = (a: string, b: string) => {
  const x = a.split('\n');
  const y = b.split('\n');
  return { removed: x.filter((l) => !y.includes(l)), added: y.filter((l) => !x.includes(l)) };
};

describe('setFields (line splice, contracts/ticket-file.md guarantees 1–3)', () => {
  it('no changes gives the same bytes', () => {
    expect(setFields(text, {})).toBe(text);
  });

  it('changes only the state and order lines', () => {
    const out = setFields(text, { state: 'review', order: 1500 });
    expect(diff(text, out)).toEqual({ removed: ['state: doing', 'order: 1000'], added: ['state: review', 'order: 1500'] });
    expect(out).toContain('aliases: [login]');
    expect(out).toContain('> [!note] Repro');
  });

  it('replaces a block list with all its continuation lines', () => {
    const out = setFields(text, { tags: ['ops'] });
    expect(out).toContain('tags:\n  - ops\n---');
    expect(out).not.toContain('- web');
    expect(out).not.toContain('"bug"');
  });

  it('appends a missing key before the closing ---', () => {
    const out = setFields('---\nstate: doing\n---\nBody\n', { title: 'New' });
    expect(out).toBe('---\nstate: doing\ntitle: New\n---\nBody\n');
  });

  it('writes an empty due as "due:" and empty tags as []', () => {
    expect(setFields(text, { due: '', tags: [] })).toContain('due:\nstate: doing');
    expect(setFields(text, { tags: [] })).toContain('tags: []\n---');
  });

  it('replaces the body only when given', () => {
    const out = setFields(text, {}, 'New body\n');
    expect(out.endsWith('---\nNew body\n')).toBe(true);
    expect(out.split('---\n')[1]).toBe(text.split('---\n')[1]);
  });

  it('keeps CRLF line endings', () => {
    const crlf = '---\r\nstate: doing\r\norder: 1\r\n---\r\nA\r\nB\r\n';
    expect(setFields(crlf, { order: 2 })).toBe('---\r\nstate: doing\r\norder: 2\r\n---\r\nA\r\nB\r\n');
  });

  it('does not match a key that only starts with the same letters', () => {
    const out = setFields('---\nstate_old: x\nstate: a\n---\n', { state: 'b' });
    expect(out).toBe('---\nstate_old: x\nstate: b\n---\n');
  });

  it('refuses a file without frontmatter', () => {
    expect(() => setFields('just text', { state: 'x' })).toThrow();
  });
});
