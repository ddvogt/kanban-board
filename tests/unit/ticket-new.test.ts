import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/settings';
import { fileNameFor, newTicketText, nextNumber, parseTicket } from '../../src/ticket';

describe('new tickets', () => {
  it('fileNameFor pads, cleans and shortens at a word boundary', () => {
    expect(fileNameFor(42, 'Fix login redirect after password reset')).toBe('0042 Fix login redirect after password reset.md');
    expect(fileNameFor(43, 'Migrate the old invoices archive to the new storage')).toBe('0043 Migrate the old invoices archive to the.md');
    expect(fileNameFor(1, 'a/b\\c:d*e?f"g<h>i|j#k^l[m]n')).toBe('0001 abcdefghijklmn.md');
    expect(fileNameFor(2, '  many   spaces  ')).toBe('0002 many spaces.md');
    expect(fileNameFor(3, 'x'.repeat(50))).toBe(`0003 ${'x'.repeat(40)}.md`);
    expect(fileNameFor(12345, '###')).toBe('12345 Ticket.md');
  });

  it('nextNumber takes the higher of the counter and the highest id', () => {
    const s = { ...DEFAULT_SETTINGS, lastTicketNumber: 3 };
    expect(nextNumber(s, [])).toBe(4);
    expect(nextNumber(s, [{ id: 9 }, {}])).toBe(10);
    expect(nextNumber({ ...s, lastTicketNumber: 20 }, [{ id: 9 }])).toBe(21);
  });

  it('newTicketText matches the contract example and parses back', () => {
    const text = newTicketText({
      id: 42, title: 'Fix login redirect after password reset', requester: 'Anna', created: '2026-12-12',
      due: '2026-12-20', state: 'doing', order: 3000, tags: ['web'],
      body: 'After resetting the password the user lands on a blank page.\n\nSee [[Login flow]].',
    });
    expect(text).toBe(`---
type: ticket
id: 42
title: Fix login redirect after password reset
requester: Anna
created: 2026-12-12
due: 2026-12-20
state: doing
order: 3000
tags:
  - web
---
After resetting the password the user lands on a blank page.

See [[Login flow]].
`);
    const r = parseTicket('x.md', text, DEFAULT_SETTINGS);
    expect(r.kind === 'ok' && r.ticket.id).toBe(42);
  });

  it('writes empty due and tags as in the contract', () => {
    const text = newTicketText({ id: 1, title: 'T', requester: 'R', created: '2026-12-12', due: '', state: 'doing', order: 1000, tags: [], body: '' });
    expect(text).toContain('\ndue:\n');
    expect(text).toContain('\ntags: []\n---\n');
  });
});
