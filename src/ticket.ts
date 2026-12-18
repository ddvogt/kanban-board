import { parse, stringify } from 'yaml';
import { baseName } from './months';
import type { Settings } from './settings';

export interface Ticket {
  /** Relative to the ticket folder: "2026/12/0042 X.md", or just the name when it lies flat. */
  fileName: string;
  type: string;
  id?: number;
  title: string;
  requester: string;
  created: string;
  due: string;
  state: string;
  order?: number;
  tags: string[];
  /** 0, 1 or 2, from the priority/pN tags (FR-028). */
  priority: number;
  body: string;
  /** Exact text last read; a write happens only if the file still has it (FR-022). */
  loadedText: string;
}
export type Loaded =
  | { kind: 'ok'; ticket: Ticket }
  | { kind: 'unknown-state'; ticket: Ticket }
  | { kind: 'unreadable'; fileName: string; error: string };

/** Fields the board writes; keys match the frontmatter. */
export interface Fields {
  title: string;
  requester: string;
  due: string;
  state: string;
  tags: string[];
}

interface Split {
  eol: string;
  lines: string[];
  close: number; // index of the closing '---'
}

function split(text: string): Split | null {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(eol);
  if (lines[0].trimEnd() !== '---') return null;
  const close = lines.findIndex((l, i) => i > 0 && l.trimEnd() === '---');
  return close < 0 ? null : { eol, lines, close };
}

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export function parseTicket(fileName: string, text: string, settings: Settings): Loaded {
  const s = split(text);
  if (!s) return { kind: 'unreadable', fileName, error: 'no frontmatter block' };
  let data: unknown;
  try {
    data = parse(s.lines.slice(1, s.close).join('\n')) ?? {};
  } catch (e) {
    return { kind: 'unreadable', fileName, error: (e as Error).message.split('\n')[0] };
  }
  if (typeof data !== 'object' || Array.isArray(data)) return { kind: 'unreadable', fileName, error: 'frontmatter is not a list of properties' };
  const d = data as Record<string, unknown>;
  const tags = Array.isArray(d.tags) ? d.tags.map(String) : typeof d.tags === 'string' ? [d.tags] : [];
  const ticket: Ticket = {
    fileName,
    type: str(d.type),
    id: Number.isInteger(d.id) ? (d.id as number) : undefined,
    title: typeof d.title === 'string' && d.title.trim() ? d.title : baseName(fileName).replace(/\.md$/, ''),
    requester: str(d.requester),
    created: str(d.created),
    due: str(d.due),
    state: str(d.state),
    order: typeof d.order === 'number' && Number.isFinite(d.order) ? d.order : undefined,
    tags,
    priority: priorityOf(tags),
    body: s.lines.slice(s.close + 1).join(s.eol),
    loadedText: text,
  };
  const known = settings.columns.some((c) => c.state === ticket.state);
  return { kind: known ? 'ok' : 'unknown-state', ticket };
}

const PRIORITY_TAG = /^#?priority\/p([0-2])$/i;
const ANY_PRIORITY_TAG = /^#?priority\//i;

/** The highest of the priority/p0..p2 tags; none = 2 (FR-028). */
export function priorityOf(tags: string[]): number {
  return Math.min(2, ...tags.map((t) => PRIORITY_TAG.exec(t.trim())).filter((m) => m).map((m) => Number(m![1])));
}

/** Replaces every priority/* tag with priority/pN, keeping the other tags in order (FR-030). */
export function withPriority(tags: string[], p: number): string[] {
  return [...tags.filter((t) => !ANY_PRIORITY_TAG.test(t.trim())), `priority/p${p}`];
}

export const isPriorityTag = (t: string) => ANY_PRIORITY_TAG.test(t.trim());

export function isOverdue(t: Ticket, settings: Settings, today: string): boolean {
  return t.due !== '' && t.due < today && t.state !== settings.columns.at(-1)!.state;
}

function keyLines(key: string, value: unknown): string[] {
  if (value === '' || value === null || value === undefined) return [`${key}:`];
  return stringify({ [key]: value }).trimEnd().split('\n');
}

/**
 * Line splice (research R5): only the lines of changed keys are replaced, a missing key is appended
 * before the closing '---', the body is replaced only when given. Everything else stays byte for byte.
 */
export function setFields(text: string, changes: Record<string, unknown>, body?: string): string {
  const s = split(text);
  if (!s) throw new Error('No frontmatter block; the file is left untouched.');
  const { eol } = s;
  const lines = [...s.lines];
  let close = s.close;
  for (const [key, value] of Object.entries(changes)) {
    const next = keyLines(key, value);
    const start = lines.findIndex((l, i) => i > 0 && i < close && new RegExp(`^${escape(key)}\\s*:`).test(l));
    if (start < 0) {
      lines.splice(close, 0, ...next);
      close += next.length;
      continue;
    }
    let end = start + 1;
    while (end < close && /^(\s+\S|-(\s|$))/.test(lines[end])) end++; // indented or '- ' continuation lines
    lines.splice(start, end - start, ...next);
    close += next.length - (end - start);
  }
  const head = lines.slice(0, close + 1).join(eol);
  if (body === undefined) return close + 1 < lines.length ? head + eol + lines.slice(close + 1).join(eol) : head;
  return head + eol + body.replace(/\r?\n/g, eol);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `NNNN <title shortened to ≤ 40 chars at a word boundary>.md` (research R9). */
export function fileNameFor(id: number, title: string): string {
  let t = title.replace(/[/\\:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim();
  if (t.length > 40) {
    const sp = t.slice(0, 41).lastIndexOf(' ');
    t = sp > 0 ? t.slice(0, sp) : t.slice(0, 40);
  }
  return `${String(id).padStart(4, '0')} ${t || 'Ticket'}.md`;
}

/** One higher than both the settings counter and every id in the folder, so numbers are never reused. */
export function nextNumber(settings: Settings, tickets: { id?: number }[]): number {
  return 1 + Math.max(settings.lastTicketNumber, ...tickets.map((t) => t.id ?? 0));
}

export function newTicketText(f: Fields & { id: number; created: string; order: number; body: string }): string {
  const props: [string, unknown][] = [
    ['type', 'ticket'], ['id', f.id], ['title', f.title], ['requester', f.requester], ['created', f.created],
    ['due', f.due], ['state', f.state], ['order', f.order], ['tags', f.tags],
  ];
  const body = f.body && !f.body.endsWith('\n') ? f.body + '\n' : f.body;
  return ['---', ...props.flatMap(([k, v]) => keyLines(k, v)), '---', body].join('\n');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 2026-11-01 → "1 Nov", with the year only when it is not this year. Anything else stays as written. */
export function shortDate(iso: string, today: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m || +m[2] < 1 || +m[2] > 12) return iso;
  return `${+m[3]} ${MONTHS[+m[2] - 1]}${m[1] === today.slice(0, 4) ? '' : ` ${m[1]}`}`;
}

/** A due date as the board says it: "3d late", "today", "tomorrow", "in 5d" within a week, else shortDate. */
export function relDate(iso: string, today: string): string {
  const days = (Date.parse(iso) - Date.parse(today)) / 864e5;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isInteger(days)) return shortDate(iso, today);
  if (days < 0) return `${-days}d late`;
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return days <= 7 ? `in ${days}d` : shortDate(iso, today);
}
