import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS as S } from '../../src/settings';
import { isOverdue, parseTicket } from '../../src/ticket';
import { loadVault } from '../fixtures/load-vault';

const vault = loadVault();
const load = (name: string) => parseTicket(name, vault[`Kanban/Tickets/${name}`], S);

describe('parseTicket', () => {
  it('reads a board-made ticket', () => {
    const r = load('0002 Fix login redirect.md');
    expect(r.kind).toBe('ok');
    if (r.kind === 'unreadable') return;
    expect(r.ticket).toMatchObject({
      id: 2, title: 'Fix login redirect', requester: 'Ben', created: '2026-11-20', due: '2099-01-31',
      state: 'doing', order: 1000, tags: ['web', 'bug', 'priority/p0'], priority: 0,
    });
    expect(r.ticket.body).toContain('[[Login flow]]');
    expect(r.ticket.loadedText).toBe(vault['Kanban/Tickets/0002 Fix login redirect.md']);
  });

  it('loads a hand-written ticket with the file name as title and no number', () => {
    const r = load('Call plumber.md');
    expect(r.kind).toBe('ok');
    if (r.kind === 'unreadable') return;
    expect(r.ticket).toMatchObject({ title: 'Call plumber', id: undefined, order: undefined, tags: [], due: '', priority: 2 });
  });

  it('in a month folder the title falls back to the bare file name; type is read (feature 004)', () => {
    const r = parseTicket('2026/12/Call plumber.md', '---\ntype: ticket\nstate: backlog\n---\n', S);
    expect(r.kind === 'ok' && [r.ticket.title, r.ticket.fileName, r.ticket.type]).toEqual(['Call plumber', '2026/12/Call plumber.md', 'ticket']);
  });

  it('lists an unknown state and an unreadable file', () => {
    expect(load('Orphan.md').kind).toBe('unknown-state');
    expect(load('Broken.md').kind).toBe('unreadable');
    expect(parseTicket('x.md', 'no frontmatter', S).kind).toBe('unreadable');
    expect(parseTicket('x.md', '---\n- a\n---\n', S).kind).toBe('unreadable');
  });

  it('keeps dates as YYYY-MM-DD strings', () => {
    const r = load('0003 Review budget.md');
    if (r.kind === 'unreadable') throw new Error();
    expect(r.ticket.created).toBe('2026-10-01');
    expect(r.ticket.due).toBe('2026-11-01');
  });

  it('marks overdue only before today and outside the last column', () => {
    const r = load('0003 Review budget.md');
    if (r.kind === 'unreadable') throw new Error();
    expect(isOverdue(r.ticket, S, '2026-12-12')).toBe(true);
    expect(isOverdue(r.ticket, S, '2026-11-01')).toBe(false);
    expect(isOverdue({ ...r.ticket, state: 'done' }, S, '2026-12-12')).toBe(false);
    expect(isOverdue({ ...r.ticket, due: '' }, S, '2026-12-12')).toBe(false);
  });
});
