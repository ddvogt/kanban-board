// Search and filters (FR-033). Pure, so the board only asks "is this card shown?".
import type { Ticket } from './ticket';

export interface Filter {
  text: string;
  priorities: number[]; // empty = all
  requesters: string[]; // empty = all
  tags: string[]; // empty = all
}

export const NO_FILTER: Filter = { text: '', priorities: [], requesters: [], tags: [] };

export const isActive = (f: Filter) => f.text.trim() !== '' || f.priorities.length > 0 || f.requesters.length > 0 || f.tags.length > 0;

export function matches(t: Ticket, f: Filter): boolean {
  if (f.priorities.length && !f.priorities.includes(t.priority)) return false;
  if (f.requesters.length && !f.requesters.includes(t.requester)) return false;
  if (f.tags.length && !f.tags.some((g) => t.tags.includes(g))) return false;
  const q = f.text.trim().toLowerCase();
  if (!q) return true;
  const id = t.id !== undefined ? `#${t.id} ${t.id}` : '';
  return [id, t.title, t.requester, t.tags.join(' '), t.body].join('\n').toLowerCase().includes(q);
}
