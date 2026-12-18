import { expect, test } from 'vitest';
import { relDate, shortDate } from '../../src/ticket';

test('card dates are short, with the year only when it is not this year', () => {
  expect(shortDate('2026-11-01', '2026-12-12')).toBe('1 Nov');
  expect(shortDate('2099-01-31', '2026-12-12')).toBe('31 Jan 2099');
  expect(shortDate('2026-13-01', '2026-12-12')).toBe('2026-13-01');
  expect(shortDate('soon', '2026-12-12')).toBe('soon');
});

test('due dates read in days when late or within a week', () => {
  expect(relDate('2026-12-09', '2026-12-12')).toBe('3d late');
  expect(relDate('2026-12-12', '2026-12-12')).toBe('today');
  expect(relDate('2026-12-13', '2026-12-12')).toBe('tomorrow');
  expect(relDate('2026-12-19', '2026-12-12')).toBe('in 7d');
  expect(relDate('2026-12-20', '2026-12-12')).toBe('20 Dec');
  expect(relDate('2027-01-02', '2026-12-31')).toBe('in 2d');
  expect(relDate('2026-13-01', '2026-12-12')).toBe('2026-13-01');
});
