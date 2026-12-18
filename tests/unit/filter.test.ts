import { describe, expect, it } from 'vitest';
import { isActive, matches, NO_FILTER } from '../../src/filter';
import type { Ticket } from '../../src/ticket';

const t = (o: Partial<Ticket>): Ticket => ({
  fileName: 'x.md', type: 'ticket', title: 'Fix login redirect', requester: 'Ben', created: '', due: '', state: 'doing',
  tags: ['web', 'priority/p0'], priority: 0, body: 'Blank page after reset.', loadedText: '', id: 12, ...o,
});

describe('filter (FR-033)', () => {
  it('no filter shows everything', () => {
    expect(matches(t({}), NO_FILTER)).toBe(true);
    expect(isActive(NO_FILTER)).toBe(false);
  });

  it('searches number, title, requester, tags and description in any case', () => {
    for (const text of ['#12', '12', 'LOGIN', 'ben', 'web', 'blank page']) expect(matches(t({}), { ...NO_FILTER, text }), text).toBe(true);
    expect(matches(t({}), { ...NO_FILTER, text: 'plumber' })).toBe(false);
    expect(isActive({ ...NO_FILTER, text: ' x ' })).toBe(true);
  });

  it('OR within a group, AND across groups', () => {
    const f = { text: '', priorities: [0, 1], requesters: ['Ben'], tags: [] };
    expect(matches(t({ priority: 1 }), f)).toBe(true);
    expect(matches(t({ priority: 2 }), f)).toBe(false);
    expect(matches(t({ requester: 'Anna' }), f)).toBe(false);
    expect(matches(t({}), { ...f, text: 'plumber' })).toBe(false);
  });

  it('tags: any selected tag matches', () => {
    const f = { ...NO_FILTER, tags: ['web', 'api'] };
    expect(isActive(f)).toBe(true);
    expect(matches(t({}), f)).toBe(true);
    expect(matches(t({ tags: ['docs'] }), f)).toBe(false);
  });
});
