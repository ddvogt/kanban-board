// Undo / redo of the board's own file changes (FR-042). The vault records each write while an action
// runs; an action is undone by putting every file it touched back, after checking none changed since.
import type { Vault } from './vault';

/** One file's text before and after; null = the file did not exist. */
export interface Change {
  path: string;
  before: string | null;
  after: string | null;
}

/** An image or document that went along with its ticket (feature 003). */
export interface Move {
  from: string;
  to: string;
}
export type Entry = Change | Move;
const isChange = (e: Entry): e is Change => 'path' in e;
const isMove = (e: Entry): e is Move => 'from' in e;
const fileName = (path: string) => path.split('/').pop()!;

/** One change per path: its first `before` and last `after`; paths that end where they started are dropped. Moves stay as they are. */
export function net(entries: Entry[]): Entry[] {
  const byPath = new Map<string, Change>();
  for (const c of entries) {
    if (!isChange(c)) continue;
    const seen = byPath.get(c.path);
    byPath.set(c.path, { path: c.path, before: seen ? seen.before : c.before, after: c.after });
  }
  return [...[...byPath.values()].filter((c) => c.before !== c.after), ...entries.filter((e) => !isChange(e))];
}

/**
 * Sets every file to its `before` (undo) or `after` (redo) text. Writes nothing and returns as `stale` the paths
 * that no longer hold the other side, i.e. were changed since (in Obsidian or by the board).
 * Attachments go back before their tickets and leave after them; those that could not move are `stayed`.
 * `inUse` names the attachments a redo must leave, because another ticket refers to them by now.
 */
export async function apply(
  vault: Pick<Vault, 'read' | 'createNew' | 'writeIfUnchanged' | 'removeIfUnchanged' | 'moveAttachment'>,
  entries: Entry[],
  to: 'before' | 'after',
  inUse: (moves: Move[]) => Promise<Set<string>> = async () => new Set(),
): Promise<{ stale: string[]; stayed: string[] }> {
  const changes = entries.filter(isChange);
  const moves = entries.filter(isMove);
  const sides = (c: Change) => (to === 'before' ? [c.after, c.before] : [c.before, c.after]);
  const stale: string[] = [];
  for (const c of changes) if ((await vault.read(c.path)) !== sides(c)[0]) stale.push(c.path);
  const stayed: string[] = [];
  if (stale.length) return { stale, stayed };
  const go = async (from: string, dest: string) => {
    if (!(await vault.moveAttachment(from, dest).catch(() => false))) stayed.push(fileName(from));
  };
  if (to === 'before') for (const m of moves) await go(m.to, m.from);
  for (const c of changes) {
    const [now, want] = sides(c);
    if (now === null) await vault.createNew(c.path, want!);
    else if (want === null) await vault.removeIfUnchanged(c.path, now);
    else await vault.writeIfUnchanged(c.path, now, want);
  }
  if (to === 'after' && moves.length) {
    const used = await inUse(moves);
    for (const m of moves) if (!used.has(fileName(m.from))) await go(m.from, m.to);
  }
  return { stale, stayed };
}
