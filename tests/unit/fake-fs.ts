// In-memory stand-in for the File System Access handles the app uses. Backed by one { path: text } map; bytes are
// kept as latin-1 text, one character each.
type Files = Map<string, string>;

export class FakeFs {
  files: Files;
  /** Set to make the next write throw after writing part of the data (FR-023). */
  failNextWrite = false;
  failNextRemove = false;
  constructor(init: Record<string, string> = {}) {
    this.files = new Map(Object.entries(init));
  }
  root(): FileSystemDirectoryHandle {
    return new FakeDir(this, '') as unknown as FileSystemDirectoryHandle;
  }
  dump(): Record<string, string> {
    return Object.fromEntries([...this.files].sort());
  }
}

const notFound = () => Object.assign(new Error('not found'), { name: 'NotFoundError' });
const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);

class FakeDir {
  kind = 'directory' as const;
  name: string;
  constructor(private fs: FakeFs, private path: string) {
    this.name = path.split('/').pop() ?? '';
  }
  private hasDir(p: string) {
    return [...this.fs.files.keys()].some((k) => k.startsWith(p + '/')) || this.fs.files.has(p + '/');
  }
  async getDirectoryHandle(name: string, opts?: { create?: boolean }) {
    const p = join(this.path, name);
    if (this.fs.files.has(p)) throw Object.assign(new Error('type mismatch'), { name: 'TypeMismatchError' });
    if (!this.hasDir(p)) {
      if (!opts?.create) throw notFound();
      this.fs.files.set(p + '/', ''); // marker for an empty directory, hidden from dump()
    }
    return new FakeDir(this.fs, p);
  }
  async getFileHandle(name: string, opts?: { create?: boolean }) {
    const p = join(this.path, name);
    if (!this.fs.files.has(p)) {
      if (!opts?.create) throw notFound();
      this.fs.files.set(p, '');
    }
    return new FakeFile(this.fs, p);
  }
  async removeEntry(name: string) {
    if (this.fs.failNextRemove) {
      this.fs.failNextRemove = false;
      throw new Error('locked');
    }
    if (!this.fs.files.delete(join(this.path, name))) throw notFound();
  }
  async *entries(): AsyncGenerator<[string, FakeDir | FakeFile]> {
    const prefix = this.path ? this.path + '/' : '';
    const seen = new Set<string>();
    for (const k of this.fs.files.keys()) {
      if (!k.startsWith(prefix)) continue;
      const rest = k.slice(prefix.length);
      const [first, ...more] = rest.split('/');
      if (!first || seen.has(first)) continue;
      seen.add(first);
      yield [first, more.length ? new FakeDir(this.fs, prefix + first) : new FakeFile(this.fs, prefix + first)];
    }
  }
}

class FakeFile {
  kind = 'file' as const;
  name: string;
  constructor(private fs: FakeFs, private path: string) {
    this.name = path.split('/').pop() ?? '';
  }
  async getFile() {
    const text = this.fs.files.get(this.path);
    if (text === undefined) throw notFound();
    return { text: async () => text, arrayBuffer: async () => new Uint8Array(Buffer.from(text, 'latin1')).buffer };
  }
  async createWritable() {
    let buffer = '';
    const fs = this.fs;
    const path = this.path;
    return {
      async write(data: string | Uint8Array) {
        if (fs.failNextWrite) {
          fs.failNextWrite = false;
          throw new Error('disk full');
        }
        buffer += typeof data === 'string' ? data : Buffer.from(data).toString('latin1');
      },
      // Like the browser: the target changes only on close, so a failed write leaves the old file.
      async close() {
        fs.files.set(path, buffer);
      },
      async abort() {},
    };
  }
}

/** dump() without the empty-directory markers. */
export function files(fs: FakeFs): Record<string, string> {
  return Object.fromEntries(Object.entries(fs.dump()).filter(([k]) => !k.endsWith('/')));
}
