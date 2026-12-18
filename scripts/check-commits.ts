// The commit-format check (feature 005, constitution Development Standards): versions are derived from Conventional
// Commits, so every non-merge commit in a range must follow the format (contracts/commit-format.md).
// Run: node scripts/check-commits.ts (npm run check:commits). Range: COMMIT_RANGE, else origin/main..HEAD when
// origin/main exists, else nothing to check.
import { execFileSync } from 'node:child_process';

export const TYPES = ['feat', 'fix', 'perf', 'docs', 'test', 'ci', 'chore', 'style', 'refactor', 'build', 'revert'];

/** The reason the subject breaks the format, or null when it follows it. */
export function checkSubject(subject: string): string | null {
  if (subject.length > 100) return 'subject longer than 100 characters';
  const head = /^([A-Za-z]+)(\([^)]*\))?!?:/.exec(subject);
  if (!head) return 'missing type';
  if (!TYPES.includes(head[1])) return `unknown type "${head[1]}"`;
  if (head[2] && !/^\([a-z0-9./-]+\)$/.test(head[2])) return 'scope may hold only a-z, 0-9, ".", "/", "-"';
  if (!subject.startsWith(': ', head[0].length - 1)) return 'missing ": "';
  const description = subject.slice(head[0].length + 1);
  if (!description.trim()) return 'empty description';
  if (description.startsWith(' ')) return 'description starts with a space';
  return null;
}

/** Commits from `git log --format=%h%x1f%s%x1e`. */
export function parseLog(text: string): { hash: string; subject: string }[] {
  return text
    .split('\x1e')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => {
      const [hash, subject = ''] = r.split('\x1f');
      return { hash, subject };
    });
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function range(): string | null {
  if (process.env.COMMIT_RANGE) return process.env.COMMIT_RANGE;
  try {
    git('rev-parse', '--verify', '--quiet', 'origin/main');
    return 'origin/main..HEAD';
  } catch {
    return null;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = range();
  if (!r) {
    console.log('check-commits: no range (no COMMIT_RANGE, no origin/main), nothing checked');
    process.exit(0);
  }
  const commits = parseLog(git('log', '--no-merges', '--format=%h%x1f%s%x1e', r));
  const bad = commits.map((c) => ({ ...c, reason: checkSubject(c.subject) })).filter((c) => c.reason);
  for (const c of bad) console.error(`${c.hash} ${c.subject}: ${c.reason}`);
  if (bad.length) {
    console.error(`check-commits: ${bad.length} of ${commits.length} commits in ${r} break the format (CONTRIBUTING.md)`);
    process.exit(1);
  }
  console.log(`check-commits: ${commits.length} commits in ${r} follow the format`);
}
