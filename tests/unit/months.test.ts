import { describe, expect, it } from 'vitest';
import { baseName, findAttachment, inMonth, monthOf } from '../../src/months';

describe('months (feature 004)', () => {
  it('takes the month from a created date, and none from anything else', () => {
    expect(monthOf('2026-12-01')).toBe('2026/12');
    expect(monthOf('2026-01-31T10:00:00')).toBe('2026/01');
    for (const bad of ['', '2026', '2026-13-01', '2026-00-01', '2026-1-1', '01.12.2026', 'x2026-12-01', '2026-12-011']) expect(monthOf(bad)).toBe('');
    expect(inMonth('2026-12-01', 'a.md')).toBe('2026/12/a.md');
    expect(inMonth('soon', 'a.md')).toBe('a.md');
    expect([baseName('2026/12/a b.md'), baseName('a b.md')]).toEqual(['a b.md', 'a b.md']);
  });

  it("finds an attachment in the ticket's folder first, then anywhere, whatever the case or accents' form", () => {
    const paths = ['2026/11/a.png', '2026/12/a.png', '2026/12/Über.pdf'.normalize('NFD'), 'b.png'];
    expect(findAttachment('a.png', '2026/12/x.md', paths)).toBe('2026/12/a.png');
    expect(findAttachment('a.png', 'x.md', paths)).toBe('2026/11/a.png');
    expect(findAttachment('B.png', '2026/12/x.md', paths)).toBe('b.png');
    expect(findAttachment('Über.pdf'.normalize('NFC'), 'x.md', paths)).toBe(paths[2]);
    expect(findAttachment('c.png', 'x.md', paths)).toBeUndefined();
  });
});
