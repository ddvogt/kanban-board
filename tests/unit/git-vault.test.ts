import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from '../../src/server/handler';
import { GitVault } from '../../src/server/git-vault';

// A bare repository stands in for Gitea; "phone" is another clone pushing to it, as iOS git-sync does.
const git = (cwd: string, ...a: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'init.defaultBranch=main', ...a], { cwd, encoding: 'utf8' }).trim();
const T = 'Kanban/Tickets';
const P = `${T}/0003 Review budget.md`;
let bare: string, phone: string, dir: string, repo: GitVault;
const call = (o: unknown) => handle(JSON.stringify(o), dir, repo);
const phonePush = (path: string, text: string) => {
  git(phone, 'pull', '-q', '--rebase');
  writeFileSync(join(phone, path), text);
  git(phone, 'add', '-A');
  git(phone, 'commit', '-q', '-m', 'iOS');
  git(phone, 'push', '-q');
};
const remoteText = (path: string) => git(bare, 'show', `main:${path}`);

beforeEach(async () => {
  const root = mkdtempSync(join(tmpdir(), 'kb-git-'));
  bare = join(root, 'remote.git');
  phone = join(root, 'phone');
  dir = join(root, 'server');
  git(root, 'init', '-q', '--bare', bare);
  git(root, 'clone', '-q', bare, phone);
  cpSync('tests/fixtures/vault', phone, { recursive: true });
  git(phone, 'add', '-A');
  git(phone, 'commit', '-q', '-m', 'vault');
  git(phone, 'push', '-q', 'origin', 'HEAD:main');
  repo = new GitVault({ dir, url: bare, branch: 'main' });
  await repo.start();
});

describe('the server keeps its own clone of the vault repository', () => {
  it('clones on start, and a second start reuses the clone', async () => {
    expect(readFileSync(join(dir, P), 'utf8')).toBe(readFileSync(join(phone, P), 'utf8'));
    await new GitVault({ dir, url: bare, branch: 'main' }).start();
    expect(existsSync(join(dir, '.git'))).toBe(true);
  });

  it('a save is committed and pushed, with a dated message and the board as author', async () => {
    const text = readFileSync(join(dir, P), 'utf8');
    expect(await call({ op: 'writeIfUnchanged', path: P, expected: text, next: 'new' })).toEqual({ status: 200, json: { ok: true } });
    expect(remoteText(P)).toBe('new');
    const log = git(bare, 'log', '-1', '--format=%an|%s', 'main');
    expect(log).toMatch(/^Kanban board\|\d{4}-\d{2}-\d{2} \d{2}:\d{2}: Kanban board: update 0003 Review budget\.md$/);
    expect(await call({ op: 'createNew', path: `${T}/0009 X.md`, text: 'x' })).toEqual({ status: 200, json: { created: true } });
    expect(await call({ op: 'removeIfUnchanged', path: `${T}/0009 X.md`, expected: 'x' })).toEqual({ status: 200, json: { ok: true } });
    expect(git(bare, 'log', '--format=%s', '-2', 'main')).toMatch(/delete 0009 X\.md\n.*create 0009 X\.md/);
    expect(git(bare, 'ls-tree', '--name-only', 'main', `${T}/`)).not.toContain('0009 X.md');
  });

  it('reading the ticket list first pulls what the phone pushed', async () => {
    phonePush(P, 'from the phone');
    await call({ op: 'list', folder: T });
    expect((await call({ op: 'read', path: P })).json).toEqual({ text: 'from the phone' });
  });

  it('a save after the phone changed another file is rebased and pushed; both changes stay', async () => {
    const text = readFileSync(join(dir, P), 'utf8');
    phonePush(`${T}/0001 Write onboarding notes.md`, 'phone edit');
    expect((await call({ op: 'writeIfUnchanged', path: P, expected: text, next: 'board edit' })).json).toEqual({ ok: true });
    expect(remoteText(P)).toBe('board edit');
    expect(remoteText(`${T}/0001 Write onboarding notes.md`)).toBe('phone edit');
  });

  it('a save of a ticket the phone changed meanwhile is refused with the phone text; nothing is lost', async () => {
    const text = readFileSync(join(dir, P), 'utf8');
    phonePush(P, 'phone edit');
    expect((await call({ op: 'writeIfUnchanged', path: P, expected: text, next: 'board edit' })).json).toEqual({ ok: false, current: 'phone edit' });
    expect(remoteText(P)).toBe('phone edit');
    expect(readFileSync(join(dir, P), 'utf8')).toBe('phone edit');
  });

  it('a push the remote refuses (the phone pushed between fetch and push) is rebased and retried', async () => {
    const text = readFileSync(join(dir, P), 'utf8');
    repo.beforePush = () => {
      repo.beforePush = undefined;
      phonePush(`${T}/0001 Write onboarding notes.md`, 'raced');
    };
    expect((await call({ op: 'writeIfUnchanged', path: P, expected: text, next: 'board' })).json).toEqual({ ok: true });
    expect(remoteText(P)).toBe('board');
    expect(remoteText(`${T}/0001 Write onboarding notes.md`)).toBe('raced');
  });

  it('when the repository cannot be reached a save fails and the clone is left as the remote has it', async () => {
    const text = readFileSync(join(dir, P), 'utf8');
    git(dir, 'remote', 'set-url', 'origin', join(bare, '..', 'gone.git'));
    const r = await call({ op: 'writeIfUnchanged', path: P, expected: text, next: 'lost?' });
    expect(r.status).toBe(500);
    expect((r.json as { error: string }).error).toMatch(/repository/);
    expect(readFileSync(join(dir, P), 'utf8')).toBe(text);
    expect(git(dir, 'status', '--porcelain')).toBe('');
    // reads still answer from the clone
    expect((await call({ op: 'read', path: P })).json).toEqual({ text });
  });

  describe('attachments (feature 003)', () => {
    const A = `${T}/a.png`;
    const bytes = Buffer.from(Uint8Array.from({ length: 256 }, (_, i) => i));
    const data = bytes.toString('base64');
    const inRemote = (path: string) => execFileSync('git', ['show', `main:${path}`], { cwd: bare });
    const names = () => git(bare, '-c', 'core.quotepath=off', 'ls-tree', '-r', '--name-only', 'main').split('\n');
    const unreachable = () => git(dir, 'remote', 'set-url', 'origin', join(bare, '..', 'gone.git'));
    const refuseAt = (n: number) => {
      // the n-th push fails and the repository stays away
      let i = 0;
      repo.beforePush = () => {
        if (++i >= n) unreachable();
      };
    };
    beforeEach(() => {
      phonePush('.gitignore', '.trash/\n'); // as in a real vault
    });

    it('an attachment is pushed, unchanged, before the ticket that names it', async () => {
      expect((await call({ op: 'createAttachment', path: A, data })).json).toEqual({ created: true });
      await call({ op: 'createNew', path: `${T}/0009 X.md`, text: '![[a.png]]' });
      expect(inRemote(A).equals(bytes)).toBe(true);
      expect(git(bare, 'log', '--format=%s', '-2', 'main')).toMatch(/create 0009 X\.md\n.*create a\.png/);
    });

    it('a refused push leaves no attachment behind', async () => {
      refuseAt(1);
      expect((await call({ op: 'createAttachment', path: A, data })).status).toBe(500);
      expect(existsSync(join(dir, A))).toBe(false);
      expect(git(dir, 'status', '--porcelain')).toBe('');
    });

    it('moves to Archive and back, and to the ignored trash and back', async () => {
      await call({ op: 'createAttachment', path: A, data });
      for (const to of ['Archive/a.png', '.trash/a.png']) {
        expect((await call({ op: 'moveAttachment', from: A, to })).json).toEqual({ moved: true });
        expect(names()).not.toContain(A);
        expect(names().includes(to)).toBe(to.startsWith('Archive'));
        expect(readFileSync(join(dir, to)).equals(bytes)).toBe(true);
        expect((await call({ op: 'moveAttachment', from: to, to: A })).json).toEqual({ moved: true });
        expect(inRemote(A).equals(bytes)).toBe(true);
        expect(existsSync(join(dir, to))).toBe(false);
      }
    });

    it('a move whose push fails never loses the file, not even from the ignored trash', async () => {
      await call({ op: 'createAttachment', path: A, data });
      refuseAt(1);
      expect((await call({ op: 'moveAttachment', from: A, to: '.trash/a.png' })).status).toBe(500);
      expect(readFileSync(join(dir, A)).equals(bytes)).toBe(true);
      expect(existsSync(join(dir, '.trash/a.png'))).toBe(false);

      repo.beforePush = undefined;
      git(dir, 'remote', 'set-url', 'origin', bare);
      expect((await call({ op: 'moveAttachment', from: A, to: '.trash/a.png' })).json).toEqual({ moved: true });
      refuseAt(1);
      expect((await call({ op: 'moveAttachment', from: '.trash/a.png', to: A })).status).toBe(500);
      expect(readFileSync(join(dir, '.trash/a.png')).equals(bytes)).toBe(true);
      expect(existsSync(join(dir, A))).toBe(false);
    });
  });

  it('never force-pushes', () => {
    expect(readFileSync('src/server/git-vault.ts', 'utf8')).not.toMatch(/--force|\+refs|'-f'/);
  });
});
