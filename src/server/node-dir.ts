// The part of the browser's FileSystemDirectoryHandle that src/vault.ts uses, over node:fs, so the hosted
// process runs the same Vault (write confinement, compare-before-write) as the standalone page (ADR 0003).
import { randomBytes } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, rm, stat, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';

const notFound = (p: string) => Object.assign(new Error(`not found: ${p}`), { name: 'NotFoundError' });
const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === 'ENOENT' || (e as NodeJS.ErrnoException).code === 'ENOTDIR';

function fileHandle(path: string) {
  return {
    kind: 'file' as const,
    name: basename(path),
    async getFile() {
      const s = await stat(path);
      return { text: () => readFile(path, 'utf8'), arrayBuffer: () => readFile(path), lastModified: Math.floor(s.mtimeMs) };
    },
    // the target changes only on close(): a temp file in the same folder is renamed over it (atomic on one file system)
    async createWritable() {
      const tmp = join(path, '..', `.${basename(path)}.${randomBytes(4).toString('hex')}.tmp`);
      const fh = await open(tmp, 'w');
      return {
        write: (data: string | Uint8Array) => fh.writeFile(data, 'utf8'),
        async close() {
          await fh.close();
          await rename(tmp, path);
        },
        async abort() {
          await fh.close().catch(() => {});
          await unlink(tmp).catch(() => {});
        },
      };
    },
  };
}

function dirHandle(path: string): unknown {
  return {
    kind: 'directory' as const,
    name: basename(path),
    async getDirectoryHandle(name: string, o?: { create?: boolean }) {
      const p = join(path, name);
      try {
        if (!(await stat(p)).isDirectory()) throw notFound(p);
      } catch (e) {
        if (!missing(e) || !o?.create) throw missing(e) ? notFound(p) : e;
        await mkdir(p);
      }
      return dirHandle(p);
    },
    async getFileHandle(name: string, o?: { create?: boolean }) {
      const p = join(path, name);
      try {
        if (!(await stat(p)).isFile()) throw notFound(p);
      } catch (e) {
        if (!missing(e) || !o?.create) throw missing(e) ? notFound(p) : e;
        await (await open(p, 'wx')).close();
      }
      return fileHandle(p);
    },
    async *entries() {
      for (const d of await readdir(path, { withFileTypes: true })) {
        if (d.isFile()) yield [d.name, fileHandle(join(path, d.name))];
        else if (d.isDirectory()) yield [d.name, dirHandle(join(path, d.name))];
      }
    },
    removeEntry: (name: string) => rm(join(path, name)),
  };
}

export const nodeDir = (root: string) => dirHandle(root) as FileSystemDirectoryHandle;
