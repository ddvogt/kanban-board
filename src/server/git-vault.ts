// The hosted board's vault is its own clone of the vault's git repository (feature 002, ADR 0003), kept like
// any read-only clone of the notes, except that the board also commits and pushes. Every save is fetched, written, committed and pushed before the page hears "ok", so
// the clone never holds work the remote does not. Never a force push: a save that collides with another
// device's commit to the same file is dropped and reported as "changed elsewhere", like any other conflict.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

export type GitConfig = {
  dir: string; // the clone, in the container's volume
  url: string; // e.g. https://git.example.org/me/vault.git
  branch: string;
  user?: string; // the board's Gitea user and access token, from the stack's secrets
  token?: string;
  caCert?: string; // the home lab authority, trusted for the repository's origin only
};
export type PushResult = 'pushed' | 'conflict';

const UNREACHABLE = 'The vault repository cannot be reached; the change was not saved.';
const stamp = () => new Date().toLocaleString('sv-SE', { hour12: false }).slice(0, 16); // YYYY-MM-DD HH:MM, local time

export class GitVault {
  /** Test hook: runs just before each push. */
  beforePush?: () => void;

  constructor(private readonly c: GitConfig) {}

  get dir() {
    return this.c.dir;
  }

  private git(args: string[], cwd = this.c.dir): string {
    // a ticket that another device adds beside moved ones stays where it was put (feature 004)
    const scoped = ['-c', 'merge.directoryRenames=false', '-c', 'user.name=Kanban board', '-c', 'user.email=kanban-board@localhost'];
    const origin = /^(https?:\/\/[^/]+)/.exec(this.c.url)?.[1];
    if (origin && this.c.caCert) scoped.push('-c', `http.${origin}/.sslCAInfo=${this.c.caCert}`);
    // per command, so the token is never written into .git/config
    if (origin && this.c.token)
      scoped.push('-c', `http.${origin}/.extraHeader=Authorization: Basic ${Buffer.from(`${this.c.user ?? 'kanban-board'}:${this.c.token}`).toString('base64')}`);
    try {
      return execFileSync('git', [...scoped, ...args], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      }).trim();
    } catch (e) {
      // only git's own message: Node's would repeat the command line, and with it the token header
      const err = e as { stderr?: string };
      throw new Error(`git ${args[0]}: ${String(err.stderr ?? '').trim() || 'failed'}`);
    }
  }
  private tracking = () => `origin/${this.c.branch}`;

  /** Clones on first start; later starts reuse the clone and catch up with the remote. */
  async start(): Promise<void> {
    if (!existsSync(join(this.c.dir, '.git'))) {
      mkdirSync(dirname(this.c.dir), { recursive: true });
      this.git(['clone', '-q', '--branch', this.c.branch, '--single-branch', this.c.url, this.c.dir], dirname(this.c.dir));
      return;
    }
    this.git(['remote', 'set-url', 'origin', this.c.url]);
    try {
      this.git(['fetch', '-q', 'origin', this.c.branch]);
      // the page only ever heard "ok" for pushed commits, so anything local and unpushed is a crash's leftover
      this.git(['reset', '-q', '--hard', this.tracking()]);
    } catch (e) {
      console.error(`kanban-board: cannot fetch the vault repository at start, serving the clone as it is: ${(e as Error).message}`);
    }
  }

  /** Brings the clone up to the remote. Reads tolerate a failure (they show the clone); writes do not. */
  pull(o: { strict?: boolean } = {}): void {
    try {
      this.git(['fetch', '-q', 'origin', this.c.branch]);
      this.git(['merge', '-q', '--ff-only', this.tracking()]);
    } catch (e) {
      if (o.strict) throw new Error(UNREACHABLE);
      console.error(`kanban-board: pull failed, reading the clone as it is: ${(e as Error).message}`);
    }
  }

  /** Commits one changed path and pushes it; rebases on another device's commits, never forces. */
  commitAndPush(path: string, verb: 'create' | 'update' | 'delete'): PushResult {
    if (this.ignored(path)) return 'pushed'; // e.g. .trash/: kept in the clone only, as the vault's .gitignore says
    this.git(['add', '-A', '--', path]);
    if (!this.git(['status', '--porcelain', '--', path])) return 'pushed'; // nothing changed
    this.git(['commit', '-q', '-m', `${stamp()}: Kanban board: ${verb} ${basename(path)}`, '--', path]);
    return this.push();
  }

  /** Pushes the last commit; a refusal or conflict drops it. */
  private push(): PushResult {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        this.beforePush?.();
        this.git(['push', '-q', 'origin', `HEAD:${this.c.branch}`]);
        return 'pushed';
      } catch {
        try {
          this.git(['fetch', '-q', 'origin', this.c.branch]);
        } catch {
          this.drop();
          throw new Error(UNREACHABLE);
        }
        try {
          this.git(['rebase', '-q', this.tracking()]);
        } catch {
          // another device changed the same file: theirs stands, ours is reported as a conflict
          this.git(['rebase', '--abort']);
          this.drop();
          return 'conflict';
        }
      }
    }
    this.drop();
    throw new Error('The vault repository refused the change; it was not saved.');
  }

  /** Back to the remote's last known state: the unpushed commit goes, ignored files (.trash/) stay. */
  private drop() {
    this.git(['reset', '-q', '--hard', this.tracking()]);
  }

  private ignored(path: string): boolean {
    try {
      this.git(['check-ignore', '-q', '--', path]);
      return true;
    } catch {
      return false;
    }
  }
}
