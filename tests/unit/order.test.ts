import { describe, expect, it } from 'vitest';
import { byDue, placeBetween, renumber, sortTickets } from '../../src/order';

const t = (fileName: string, order?: number, created = '2026-01-01') => ({ fileName, order, created });

describe('order', () => {
  it('sorts by order, then unordered by created, ties by file name', () => {
    const sorted = sortTickets([t('e', undefined, '2026-02-01'), t('d', undefined, '2026-01-01'), t('c', 2000), t('b', 1000), t('a', 1000)]);
    expect(sorted.map((x) => x.fileName)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('moving a ticket into a month folder does not change its place (feature 004)', () => {
    expect(sortTickets([t('2026/01/b', 1000), t('a', 1000), t('2025/01/c', 1000), t('2025/01/b', 1000)]).map((x) => x.fileName)).toEqual(['a', '2025/01/b', '2026/01/b', '2025/01/c']);
    expect(sortTickets([t('2026/01/b'), t('a')]).map((x) => x.fileName)).toEqual(['a', '2026/01/b']);
  });

  it('places between neighbours, at the ends, and in an empty column', () => {
    expect(placeBetween(1000, 2000)).toBe(1500);
    expect(placeBetween(undefined, 1000)).toBe(0);
    expect(placeBetween(3000, undefined)).toBe(4000);
    expect(placeBetween()).toBe(1000);
  });

  it('asks to renumber when no value fits or needs more than 6 decimals', () => {
    expect(placeBetween(1000, 1000)).toBe('renumber');
    expect(placeBetween(1000, 1000.000001)).toBe('renumber');
    expect(placeBetween(1, 1.00001)).toBe(1.000005);
  });

  it('renumbers in display order', () => {
    expect(renumber(3)).toEqual([1000, 2000, 3000]);
  });
});

describe('byDue (Backlog sort, FR-044)', () => {
  const t = (fileName: string, order: number, due?: string) => ({ fileName, created: '2026-01-01', order, due });
  const list = [t('a', 1000, '2026-03-01'), t('b', 2000), t('c', 3000, '2026-01-01'), t('d', 4000, '2026-03-01'), t('e', 5000)];
  const names = (l: { fileName: string }[]) => l.map((x) => x.fileName).join('');

  it('sorts by due date either way; no due date last both ways; ties keep the board order', () => {
    expect(names(byDue(list, 'asc'))).toBe('cadbe');
    expect(names(byDue(list, 'desc'))).toBe('adcbe');
  });
  it('does not change the list it is given', () => {
    byDue(list, 'asc');
    expect(names(list)).toBe('abcde');
  });
});
