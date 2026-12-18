import { SETTINGS_PATH, type Vault } from './vault';

export interface Column {
  name: string;
  state: string;
}
export interface Settings {
  version: 1;
  ticketFolder: string;
  defaultState: string;
  lastTicketNumber: number;
  columns: Column[];
}
export type SettingsResult = { ok: true; settings: Settings; text: string } | { ok: false; error: string };

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  ticketFolder: 'Kanban/Tickets',
  defaultState: 'backlog',
  lastTicketNumber: 0,
  columns: [
    { name: 'Backlog', state: 'backlog' },
    { name: 'Doing', state: 'doing' },
    { name: 'Review', state: 'review' },
    { name: 'Done', state: 'done' },
  ],
};

const json = (o: unknown) => JSON.stringify(o, null, 2) + '\n';

export function parseSettings(text: string): SettingsResult {
  let s: any;
  try {
    s = JSON.parse(text);
  } catch {
    return { ok: false, error: 'the file is not valid JSON' };
  }
  const fail = (error: string): SettingsResult => ({ ok: false, error });
  if (typeof s !== 'object' || s === null || Array.isArray(s)) return fail('the file must hold one JSON object');
  if (s.version !== 1) return fail('"version" must be 1');
  const folder = s.ticketFolder;
  if (typeof folder !== 'string' || !folder.trim() || folder.startsWith('/'))
    return fail('"ticketFolder" must be a vault-relative folder');
  if (folder.split('/').some((p: string) => p === '..' || p === '.obsidian'))
    return fail('"ticketFolder" must not contain ".." or ".obsidian"');
  if (!Array.isArray(s.columns) || s.columns.length === 0) return fail('"columns" must list at least one column');
  for (const c of s.columns)
    if (typeof c?.name !== 'string' || !c.name.trim() || typeof c?.state !== 'string' || !c.state.trim())
      return fail('every entry in "columns" needs a non-empty "name" and "state"');
  const states = s.columns.map((c: Column) => c.state);
  if (new Set(states).size !== states.length) return fail('"state" values in "columns" must be unique');
  if (!states.includes(s.defaultState)) return fail('"defaultState" must be the "state" of one column');
  if (!Number.isInteger(s.lastTicketNumber) || s.lastTicketNumber < 0)
    return fail('"lastTicketNumber" must be a whole number of 0 or more');
  return { ok: true, settings: s as Settings, text };
}

const OLD_BACKLOG = /^backlog-p([0-2])$/;
/** Priority of a Backlog P0/P1/P2 column from the first layout (research R13), or undefined. */
export const oldBacklogPriority = (state: string) => {
  const m = OLD_BACKLOG.exec(state);
  return m ? Number(m[1]) : undefined;
};

/** Merges the old Backlog P0–P2 columns into one Backlog column where the first stood; keeps every other key. */
export function withMergedBacklog(text: string): string {
  const s = JSON.parse(text);
  const at = s.columns.findIndex((c: Column) => OLD_BACKLOG.test(c.state));
  const columns = s.columns.filter((c: Column) => !OLD_BACKLOG.test(c.state));
  if (at >= 0 && !columns.some((c: Column) => c.state === 'backlog')) columns.splice(at, 0, { name: 'Backlog', state: 'backlog' });
  return json({ ...s, columns, defaultState: OLD_BACKLOG.test(s.defaultState) ? 'backlog' : s.defaultState });
}

/** Sets lastTicketNumber, keeping every other key (unknown ones too). */
export function withLastTicketNumber(text: string, n: number): string {
  return json({ ...JSON.parse(text), lastTicketNumber: n });
}

/** Loads settings; creates the file with defaults when missing (FR-003). A malformed file is never written. */
export async function loadSettings(vault: Pick<Vault, 'read' | 'createNew'>): Promise<SettingsResult> {
  let text = await vault.read(SETTINGS_PATH);
  if (text === null) {
    text = json(DEFAULT_SETTINGS);
    await vault.createNew(SETTINGS_PATH, text);
  }
  return parseSettings(text);
}
