import { describe, expect, it } from 'vitest';
import { checkSubject, parseLog } from '../../scripts/check-commits';

// contracts/commit-format.md (feature 005)
describe('checkSubject', () => {
  it.each([
    'feat: a check between the move arrows moves a ticket to Done (001 FR-048)',
    'fix(server)!: refuse a push that is not a fast-forward',
    'docs(005): plan, research and tasks',
    'revert: feat: drag to the trash',
    'chore(release/v1.2): bump',
  ])('accepts %s', (s) => expect(checkSubject(s)).toBeNull());

  it.each([
    ['Update README', 'missing type'],
    ['feature: x', 'unknown type "feature"'],
    ['fix:x', 'missing ": "'],
    ['fix: ', 'empty description'],
    ['fix:  two spaces', 'description starts with a space'],
    ['Fix: capital', 'unknown type "Fix"'],
    [`fix: ${'x'.repeat(96)}`, 'subject longer than 100 characters'],
  ])('rejects %s', (s, reason) => expect(checkSubject(s)).toBe(reason));
});

describe('parseLog', () => {
  it('reads hash and subject per commit', () => {
    const log = 'aaa1111\x1ffeat: one\x1e\nbbb2222\x1fUpdate stuff\x1e\n';
    expect(parseLog(log)).toEqual([
      { hash: 'aaa1111', subject: 'feat: one' },
      { hash: 'bbb2222', subject: 'Update stuff' },
    ]);
  });
  it('reads nothing from an empty log', () => expect(parseLog('')).toEqual([]));
});
