# Contract: Commit Format

The format the constitution's Development Standards require; checked by `node scripts/check-commits.ts` (public,
part of `npm run verify`) and written by the commit skill (`.claude/skills/commit/`, private).

## Subject line

```
<type>[(<scope>)][!]: <description>
```

- `type`: one of `feat`, `fix`, `perf`, `docs`, `test`, `ci`, `chore`, `style`, `refactor`, `build`, `revert`.
- `scope`: optional, lowercase letters, digits, `-`, `/`, `.` (for example `board`, `001`, `release`).
- `!`: optional, marks a breaking change.
- `description`: not empty, does not start with a space; the whole subject is at most 100 characters.
- A body is optional, after one blank line. `BREAKING CHANGE: <text>` (or `BREAKING-CHANGE:`) in the body also marks
  a breaking change.

## What is checked

- Every non-merge commit in the range (`COMMIT_RANGE`, else `origin/main..HEAD` if `origin/main` exists, else
  nothing). Merge commits (more than one parent) are skipped.
- On failure: exit code 1, and one line per bad commit: short hash, subject, reason (`unknown type "update"`,
  `missing ": "`, `subject longer than 100 characters`, …). On success: exit code 0 and the number checked.

## Examples

| Subject | Result |
|---------|--------|
| `feat: a check between the move arrows moves a ticket to Done (001 FR-048)` | ok |
| `fix(server)!: refuse a push that is not a fast-forward` | ok, breaking |
| `Merge pull request 'Red pin' (#16) from pin into main` | skipped (merge commit) |
| `Update README` | fails: missing type |
| `feature: x` | fails: unknown type "feature" |
| `fix:x` | fails: missing ": " |
| `fix: ` | fails: empty description |

## The skill's choices

| Staged change | Type |
|---------------|------|
| only `*.md` docs, `docs/` | `docs` |
| only `tests/` | `test` |
| only `.gitea/`, `.github/` | `ci` |
| only `specs/`, `.specify/`, tooling, dependencies without behavior change | `chore` |
| a user-visible new behavior | `feat` |
| a bug fix | `fix` |
| a speed-up without behavior change | `perf` |

`!` only when the owner says the change breaks something (a removed setting, a changed ticket file format without
migration). Mixed changes are split into several commits where possible, else the highest type applies.
