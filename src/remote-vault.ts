// The hosted page's vault (feature 002): the same methods as Vault, each run on the server by POST /api/vault
// (contracts/vault-api.md). The server enforces write confinement and conflict checks; the journal for undo
// stays here, in the page, as with Vault.
import type { Entry } from './history';
import { SETTINGS_PATH, type Bytes, type VaultLike, type WriteResult } from './vault';

export class RemoteVault implements VaultLike {
  journal: Entry[] | null = null;
  constructor(readonly name: string) {}

  /** The server reads the ticket folder from the settings file itself. */
  setTicketFolder(_folder: string): void {}

  private async call<T>(body: Record<string, unknown>): Promise<T> {
    const r = await fetch('api/vault', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await r.json().catch(() => ({ error: `the board answered ${r.status}` }));
    if (!r.ok) throw new Error(json.error ?? `the board answered ${r.status}`);
    return json as T;
  }
  private log(path: string, before: string | null, after: string | null) {
    if (path !== SETTINGS_PATH) this.journal?.push({ path, before, after });
  }

  async read(path: string) {
    return (await this.call<{ text: string | null }>({ op: 'read', path })).text;
  }
  async list(folder: string) {
    return (await this.call<{ names: string[] }>({ op: 'list', folder })).names;
  }
  async modified(path: string) {
    return (await this.call<{ ms: number }>({ op: 'modified', path })).ms;
  }
  async writeIfUnchanged(path: string, expected: string, next: string): Promise<WriteResult> {
    const r = await this.call<WriteResult>({ op: 'writeIfUnchanged', path, expected, next });
    if (r.ok) this.log(path, expected, next);
    return r;
  }
  async createNew(path: string, text: string) {
    const { created } = await this.call<{ created: boolean }>({ op: 'createNew', path, text });
    if (created) this.log(path, null, text);
    return created;
  }
  async removeIfUnchanged(path: string, expected: string): Promise<WriteResult> {
    const r = await this.call<WriteResult>({ op: 'removeIfUnchanged', path, expected });
    if (r.ok) this.log(path, expected, null);
    return r;
  }
  async readAttachment(path: string): Promise<Bytes | null> {
    const { data } = await this.call<{ data: string | null }>({ op: 'readAttachment', path });
    return data === null ? null : Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  }
  async createAttachment(path: string, bytes: Bytes) {
    return (await this.call<{ created: boolean }>({ op: 'createAttachment', path, data: base64(bytes) })).created;
  }
  async moveAttachment(from: string, to: string) {
    const { moved } = await this.call<{ moved: boolean }>({ op: 'moveAttachment', from, to });
    if (moved) this.journal?.push({ from, to });
    return moved;
  }
  async listAttachments(folder: string) {
    return (await this.call<{ names: string[] }>({ op: 'listAttachments', folder })).names;
  }
}

/** In pieces: one call with millions of arguments overflows the stack. */
function base64(bytes: Bytes): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
