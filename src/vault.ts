import { kindOf, MAX_BYTES, TOO_LARGE } from './attachments';
import type { Entry } from './history';
import { MONTH } from './months';

// The only module that touches files (research R1, R6). Writes are confined to the settings file and
// files in the ticket folder, directly or in a year/month folder (004), plus Obsidian's vault trash for deleted tickets and the Archive
// folder for purged done tickets (constitution III, FR-004), and the images and documents next to them (003).
export const SETTINGS_PATH = 'Kanban/kanban-settings.json';
export const TRASH = '.trash';
export const ARCHIVE = 'Archive';

export type Bytes = Uint8Array<ArrayBuffer>;
export type WriteResult = { ok: true } | { ok: false; current: string | null };

export class Vault {
  private ticketFolder: string | null = null;
  /** While set, every successful write of a ticket file (not the settings file) and every attachment move is added here (FR-042). */
  journal: Entry[] | null = null;
  constructor(readonly root: FileSystemDirectoryHandle) {}

  get name(): string {
    return this.root.name;
  }

  /** Called once settings are loaded; until then only the settings file is reachable. */
  setTicketFolder(folder: string): void {
    this.ticketFolder = segments(folder).join('/');
  }

  async read(path: string): Promise<string | null> {
    const file = await this.fileHandle(path, false);
    return file ? (await file.getFile()).text() : null;
  }

  /** When the file last changed, in ms since 1970. */
  async modified(path: string): Promise<number> {
    const file = await this.fileHandle(path, false);
    if (!file) throw new Error(`${path} is gone`);
    return (await file.getFile()).lastModified;
  }

  /** The .md files directly in the folder and in its month folders ("2026/12/x.md"); [] if the folder is missing. */
  async list(folder: string): Promise<string[]> {
    return this.names(folder, (name) => name.endsWith('.md'));
  }

  /** The images and documents in the same places, by name only (feature 004). */
  async listAttachments(folder: string): Promise<string[]> {
    return this.names(folder, (name) => kindOf(name) !== undefined);
  }

  private async names(folder: string, want: (name: string) => boolean): Promise<string[]> {
    this.check(`${folder}/x.md`);
    const dir = await this.dirHandle(segments(folder), false);
    const names: string[] = [];
    const walk = async (d: FileSystemDirectoryHandle, prefix: string) => {
      const inside: [FileSystemDirectoryHandle, string][] = [];
      for await (const [name, h] of d.entries()) {
        const path = prefix + name;
        if (h.kind === 'file') {
          if ((!prefix || MONTH.test(prefix.slice(0, -1))) && want(name)) names.push(path);
        } else if (/^\d{4}$/.test(path) || MONTH.test(path)) inside.push([h as FileSystemDirectoryHandle, `${path}/`]);
      }
      await Promise.all(inside.map((i) => walk(...i))); // side by side: two dozen months one after the other slow the board's start
    };
    if (dir) await walk(dir, '');
    return names.sort();
  }

  /** Writes only if the file still has exactly the text last read; otherwise returns what is there now. */
  async writeIfUnchanged(path: string, expected: string, next: string): Promise<WriteResult> {
    const current = await this.read(path);
    if (current !== expected) return { ok: false, current };
    await this.write((await this.fileHandle(path, false))!, next);
    this.log(path, expected, next);
    return { ok: true };
  }

  /** Creates the file with the text; returns false (and writes nothing) if it already exists. */
  async createNew(path: string, text: string): Promise<boolean> {
    if (!(await this.create(path, text))) return false;
    this.log(path, null, text);
    return true;
  }

  /** Deletes the file only if it still has exactly the text last read. */
  async removeIfUnchanged(path: string, expected: string): Promise<WriteResult> {
    const current = await this.read(path);
    if (current !== expected) return { ok: false, current };
    await this.remove(path);
    this.log(path, expected, null);
    return { ok: true };
  }

  /** An image or document directly in the ticket folder, the trash or the archive (feature 003); null = no such file. */
  async readAttachment(path: string): Promise<Bytes | null> {
    this.checkAttachment(path);
    const file = await this.fileHandle(path, false);
    return file ? new Uint8Array(await (await file.getFile()).arrayBuffer()) : null;
  }

  /** False (and nothing written) if the name is taken. */
  async createAttachment(path: string, bytes: Bytes): Promise<boolean> {
    this.checkAttachment(path);
    if (bytes.length > MAX_BYTES) throw new Error(`Not allowed: ${TOO_LARGE}`);
    return this.create(path, bytes);
  }

  /**
   * Copy, then remove, so the file exists at every moment; false (and nothing changed) if it is missing or the
   * new name is taken. The server pushes each half through `landed`; false from it means the half did not hold.
   */
  async moveAttachment(from: string, to: string, landed = async (_path: string, _verb: 'create' | 'delete') => true): Promise<boolean> {
    this.checkAttachment(to);
    const bytes = await this.readAttachment(from);
    if (!bytes || !(await this.create(to, bytes)) || !(await landed(to, 'create'))) return false;
    let gone = false;
    try {
      await this.remove(from);
      gone = await landed(from, 'delete');
    } finally {
      // the original stands: take the copy back, or at worst leave a second copy
      if (!gone) await this.remove(to).then(() => landed(to, 'delete')).catch(() => {});
    }
    if (gone) this.journal?.push({ from, to });
    return gone;
  }

  /** Writes a new file; false if it exists. A failed write leaves no empty file behind. */
  private async create(path: string, data: string | Bytes): Promise<boolean> {
    if (await this.fileHandle(path, false)) return false;
    const file = (await this.fileHandle(path, true))!;
    try {
      await this.write(file, data);
    } catch (e) {
      await this.remove(path).catch(() => {});
      throw e;
    }
    return true;
  }

  private async remove(path: string): Promise<void> {
    const parts = this.check(path);
    await (await this.dirHandle(parts.slice(0, -1), false))!.removeEntry(parts.at(-1)!);
  }

  private log(path: string, before: string | null, after: string | null) {
    if (path !== SETTINGS_PATH) this.journal?.push({ path, before, after });
  }

  private async write(file: FileSystemFileHandle, data: string | Bytes): Promise<void> {
    // createWritable writes to a swap file; the target changes only on close(), so a failure leaves it intact.
    const w = await file.createWritable();
    try {
      await w.write(data);
      await w.close();
    } catch (e) {
      await w.abort().catch(() => {});
      throw e;
    }
  }

  private checkAttachment(path: string) {
    if (!kindOf(this.check(path).at(-1)!)) throw new Error(`Outside the board's files: ${path}`);
  }

  private check(path: string): string[] {
    const parts = segments(path);
    const joined = parts.join('/');
    const inTrash = parts.length === 2 && parts[0] === TRASH;
    if (joined !== SETTINGS_PATH && !this.home(parts) && !inTrash) throw new Error(`Outside the board's files: ${path}`);
    return parts;
  }

  /** The ticket folder or the archive, if the file lies directly in it or in one of its month folders. */
  private home(parts: string[]): string | undefined {
    const dir = parts.slice(0, -1).join('/');
    return [this.ticketFolder, ARCHIVE].find((f) => f !== null && (dir === f || (dir.startsWith(`${f}/`) && MONTH.test(dir.slice(f.length + 1))))) ?? undefined;
  }

  private lookups = new Map<string, Promise<FileSystemDirectoryHandle | null>>();
  /** Reads running at the same time share one lookup: the board reads every ticket at once, and month folders lie deep. */
  private dirHandle(parts: string[], create: boolean): Promise<FileSystemDirectoryHandle | null> {
    if (create) return this.findDir(parts, true);
    const key = parts.join('/');
    let found = this.lookups.get(key);
    if (!found) {
      found = this.findDir(parts, false).finally(() => this.lookups.delete(key));
      this.lookups.set(key, found);
    }
    return found;
  }

  private async findDir(parts: string[], create: boolean): Promise<FileSystemDirectoryHandle | null> {
    let dir = this.root;
    for (const p of parts) {
      try {
        dir = await dir.getDirectoryHandle(p, { create });
      } catch (e) {
        if ((e as Error).name === 'NotFoundError') return null;
        throw e;
      }
    }
    return dir;
  }

  private async fileHandle(path: string, create: boolean): Promise<FileSystemFileHandle | null> {
    const parts = this.check(path);
    const dir = await this.dirHandle(parts.slice(0, -1), create);
    if (!dir) return null;
    try {
      return await dir.getFileHandle(parts.at(-1)!, { create });
    } catch (e) {
      if ((e as Error).name === 'NotFoundError') return null;
      throw e;
    }
  }
}


function segments(path: string): string[] {
  const parts = path.split('/').filter((p) => p !== '');
  if (parts.length === 0 || path.startsWith('/') || parts.some((p) => p === '.' || p === '..' || p === '.obsidian'))
    throw new Error(`Not allowed: ${path}`);
  return parts;
}

// Remembered folder handle: a convenience only (constitution I); losing it means picking again.
function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('kanban-board', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('handles');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('handles', mode);
      const req = run(tx.objectStore('handles'));
      // close when done, or clearing site data / deleting the database waits forever
      tx.oncomplete = tx.onerror = tx.onabort = () => db.close();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}

export async function pickVault(): Promise<FileSystemDirectoryHandle> {
  const handle = await window.showDirectoryPicker!({ mode: 'readwrite' });
  await idb('readwrite', (s) => s.put(handle, 'vault')).catch(() => {});
  return handle;
}

export async function rememberedVault(): Promise<FileSystemDirectoryHandle | undefined> {
  return idb<FileSystemDirectoryHandle | undefined>('readonly', (s) => s.get('vault')).catch(() => undefined);
}

export async function reopen(handle: FileSystemDirectoryHandle): Promise<boolean> {
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted';
}

/** What main.ts needs from a vault: the standalone Vault, or RemoteVault in the hosted build (feature 002). */
export type VaultLike = Pick<
  Vault,
  | 'name' | 'journal' | 'setTicketFolder' | 'read' | 'list' | 'modified' | 'writeIfUnchanged' | 'createNew' | 'removeIfUnchanged'
  | 'readAttachment' | 'createAttachment' | 'moveAttachment' | 'listAttachments'
>;
