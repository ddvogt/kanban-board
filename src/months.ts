// Year/month folders inside the ticket folder and the archive (feature 004): which folder a ticket belongs in, where
// an attachment lies. Shared by the page and the server: nothing here touches either.

export const MONTH = /^\d{4}\/(0[1-9]|1[0-2])$/;

/** "2026/12" for a date starting 2026-12-DD, else ''. */
export const monthOf = (created: string) => /^\d{4}-(0[1-9]|1[0-2])-\d{2}(?!\d)/.test(created) ? created.slice(0, 7).replace('-', '/') : '';
export const inMonth = (created: string, name: string) => (monthOf(created) ? `${monthOf(created)}/${name}` : name);
export const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1);
/** "2026/12/" or '' of a path relative to the ticket folder. */
export const folderOf = (path: string) => path.slice(0, path.lastIndexOf('/') + 1);

/** Names that Obsidian or a Mac treats as the same file. */
export const nameKey = (path: string) => baseName(path).normalize('NFC').toLowerCase();

/** The file a ticket's reference means: the one in its own folder, else the first with that name. */
export function findAttachment(name: string, ticket: string, paths: string[]): string | undefined {
  const same = paths.filter((p) => nameKey(p) === nameKey(name));
  return same.find((p) => p === folderOf(ticket) + name) ?? same.find((p) => folderOf(p) === folderOf(ticket)) ?? same.find((p) => baseName(p) === name) ?? same[0];
}

interface Dated {
  fileName: string;
  created: string;
}
/** Earliest created first, those without a valid date last; ties by name. */
export const byCreated = (a: Dated, b: Dated) =>
  Number(!monthOf(a.created)) - Number(!monthOf(b.created)) || cmp(a.created, b.created) || cmp(baseName(a.fileName), baseName(b.fileName));
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
