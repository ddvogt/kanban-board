// Images and documents next to a ticket (feature 003): which files are accepted, what they are called, and how a
// description refers to them. Shared by the page and the server, so nothing here touches the page.
// HTML and SVG are left out on purpose: opened from the board they could run scripts with access to the vault.

/** image = shown in Preview; view = opens in a browser tab; download = the browser cannot show it. */
export type Kind = 'image' | 'view' | 'download';
const KINDS = new Map<string, Kind>([
  ...['png', 'jpg', 'jpeg', 'gif', 'webp'].map((e) => [e, 'image'] as const),
  ...['pdf', 'txt', 'csv'].map((e) => [e, 'view'] as const),
  ...['rtf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp'].map((e) => [e, 'download'] as const),
]);
const IMAGE_TYPES = new Map([['image/png', 'png'], ['image/jpeg', 'jpg'], ['image/gif', 'gif'], ['image/webp', 'webp']]);

export const MAX_BYTES = 10 * 1024 * 1024;
export const TOO_LARGE = 'files can be at most 10 MB.';

export const extension = (name: string) => (/[^.]\.([^.]+)$/.exec(name)?.[1] ?? '').toLowerCase();
export const kindOf = (name: string): Kind | undefined => KINDS.get(extension(name));

/** The name a pasted or dropped file gets in the vault; null = not an accepted type. */
export function storedName(file: { name: string; type: string }, now: Date): string | null {
  const ext = IMAGE_TYPES.get(file.type) ?? extension(file.name);
  const kind = KINDS.get(ext);
  if (!kind) return null;
  if (kind === 'image') {
    const p = (n: number) => String(n).padStart(2, '0');
    return `Pasted image ${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}.${ext}`;
  }
  const base = file.name
    .normalize('NFC') // Finder may hand over decomposed umlauts
    .slice(0, -ext.length - 1)
    .replace(/[/\\:*?"<>|#^[\]\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+/, '')
    .slice(0, 100)
    .trim();
  return `${base || 'Document'}.${ext}`;
}

/** "a.pdf", "a 1.pdf", "a 2.pdf", … */
export const numbered = (name: string, n: number) => (n ? name.replace(/(\.[^.]+)$/, ` ${n}$1`) : name);

/** Names of the files next to the ticket that the text refers to: [[name]] or ![[name]], no folder path. */
export const references = (text: string): string[] => [
  ...new Set([...text.matchAll(/\[\[([^\]|#\n]+)(?:[|#][^\]\n]*)?\]\]/g)].map((m) => m[1]).filter((n) => !n.includes('/') && kindOf(n))),
];

export const renameReference = (text: string, from: string, to: string) =>
  text.replace(/\[\[([^\]|#\n]+)/g, (all, name) => (name === from ? `[[${to}` : all));
