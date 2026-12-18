import { describe, expect, it } from 'vitest';
import { lineCount, packOrder } from '../../src/pack';

// a row 100 wide: 50 | 60 40 | 50 in the file's order takes three lines; 60 40 | 50 50 takes two
const widths = [50, 60, 40, 50];
describe('packOrder (tags in a card, FR-031)', () => {
  it('counts lines as the browser wraps them, with what is already on the first line and the gaps', () => {
    expect(lineCount(widths, 0, [100], 0)).toBe(3);
    expect(lineCount([30, 30], 50, [100], 0)).toBe(2); // 50 + 30 | 30
    expect(lineCount([30, 30], 0, [64], 4)).toBe(1); // 30 + 4 + 30
    expect(lineCount([30, 30], 0, [63], 4)).toBe(2);
  });
  it('gives each line its own width: narrower beside the due date and the requester, the last width after', () => {
    expect(lineCount([60, 60, 60], 0, [60, 60, 200], 0)).toBe(3); // 60 | 60 | 60
    expect(lineCount([60, 60, 60, 60], 0, [60, 60, 200], 0)).toBe(3); // 60 | 60 | 60 60
    expect(lineCount([60, 60, 60, 60, 60, 60], 0, [60, 60, 120], 0)).toBe(4); // the last width repeats
  });
  it('reorders longest first into the first line with room, when that saves a line', () => {
    expect(packOrder(widths, 0, [100], 0)).toEqual([1, 2, 0, 3]);
    expect(lineCount([60, 40, 50, 50], 0, [100], 0)).toBe(2);
    // a short first line beside the due date: the long tags go below it
    const order = packOrder([30, 90, 30, 90], 0, [60, 200], 0)!;
    expect(lineCount(order.map((i) => [30, 90, 30, 90][i]), 0, [60, 200], 0)).toBe(2);
  });
  it('keeps the order when nothing is saved, or a tag is wider than every line', () => {
    expect(packOrder([40, 40], 0, [100], 0)).toBeNull();
    expect(packOrder([400, 40, 40], 0, [100], 0)).toBeNull();
  });
});
