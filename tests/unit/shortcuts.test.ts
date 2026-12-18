import { describe, expect, it } from 'vitest';
import { target } from '../../src/shortcuts';

const states = ['backlog', 'doing', 'done'];
// visible cards per section, the moved card included where it sits: doing P1 has 3, doing P0 has 2
const counts: Record<string, number> = { 'doing/0': 2, 'doing/1': 3, 'backlog/1': 1 };
const count = (s: string, p: number) => counts[`${s}/${p}`] ?? 0;
const t = { state: 'doing', priority: 1 };

describe('target of a Shift+direction move', () => {
  it('left and right keep the section, clamp the position and stop at the edge', () => {
    expect(target(states, t, 2, 'left', count)).toEqual({ state: 'backlog', priority: 1, index: 1 });
    expect(target(states, t, 2, 'right', count)).toEqual({ state: 'done', priority: 1, index: 0 });
    expect(target(states, { state: 'done', priority: 1 }, 0, 'right', count)).toBeUndefined();
  });
  it('up and down move one place, crossing into the next section at its end or start', () => {
    expect(target(states, t, 1, 'up', count)).toEqual({ state: 'doing', priority: 1, index: 0 });
    expect(target(states, t, 0, 'up', count)).toEqual({ state: 'doing', priority: 0, index: 2 });
    expect(target(states, t, 1, 'down', count)).toEqual({ state: 'doing', priority: 1, index: 2 });
    expect(target(states, t, 2, 'down', count)).toEqual({ state: 'doing', priority: 2, index: 0 });
    expect(target(states, { state: 'doing', priority: 2 }, 0, 'down', () => 1)).toBeUndefined();
    expect(target(states, { state: 'doing', priority: 0 }, 0, 'up', count)).toBeUndefined();
  });
});
