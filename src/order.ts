import { baseName } from './months';

// Order within a column (research R7, data-model "Ordering").
interface Orderable {
  fileName: string;
  created: string;
  order?: number;
}

export function sortTickets<T extends Orderable>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.order !== undefined && b.order !== undefined) return a.order - b.order || byName(a, b);
    if (a.order !== undefined) return -1;
    if (b.order !== undefined) return 1;
    return cmp(a.created, b.created) || byName(a, b);
  });
}

/** The bare name first, so a ticket keeps its place when it moves into a month folder. */
const byName = (a: Orderable, b: Orderable) => cmp(baseName(a.fileName), baseName(b.fileName)) || cmp(a.fileName, b.fileName);
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The Backlog's optional view sort (FR-044): by due date, none last either way; ties keep the board
 *  order. Only the view: no order is written. */
export function byDue<T extends Orderable & { due?: string }>(list: T[], dir: 'asc' | 'desc'): T[] {
  return sortTickets(list).sort((a, b) => {
    if (!a.due || !b.due) return (a.due ? 0 : 1) - (b.due ? 0 : 1);
    return dir === 'asc' ? cmp(a.due, b.due) : cmp(b.due, a.due);
  });
}

/** Order value for a card dropped between prev and next (undefined = no neighbour there), or 'renumber'. */
export function placeBetween(prev?: number, next?: number): number | 'renumber' {
  if (prev === undefined && next === undefined) return 1000;
  if (prev === undefined) return next! - 1000;
  if (next === undefined) return prev + 1000;
  const mid = (prev + next) / 2;
  return mid > prev && mid < next && Number(mid.toFixed(6)) === mid ? mid : 'renumber';
}

/** 1000, 2000, … in display order. */
export function renumber(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 1) * 1000);
}
