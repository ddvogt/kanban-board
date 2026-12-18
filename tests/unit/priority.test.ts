import { describe, expect, it } from 'vitest';
import { priorityOf, withPriority } from '../../src/ticket';

describe('priority (FR-028, FR-030)', () => {
  it('takes the highest priority tag, any case, optional #; none is P2', () => {
    expect(priorityOf([])).toBe(2);
    expect(priorityOf(['web'])).toBe(2);
    expect(priorityOf(['priority/p1'])).toBe(1);
    expect(priorityOf(['#Priority/P0'])).toBe(0);
    expect(priorityOf(['priority/p2', 'priority/p0'])).toBe(0);
    expect(priorityOf(['priority/p3', 'priority/high'])).toBe(2);
  });

  it('withPriority replaces every priority tag and keeps the others in order', () => {
    expect(withPriority(['web', 'priority/p1', 'bug', '#priority/p2'], 0)).toEqual(['web', 'bug', 'priority/p0']);
    expect(withPriority([], 2)).toEqual(['priority/p2']);
  });
});
