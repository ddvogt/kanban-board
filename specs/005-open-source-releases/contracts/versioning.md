# Contract: Versioning

`node scripts/release/next-version.ts` — run in the local pipeline on `HEAD` of `main`, after a merge.

## Output

One line on stdout, exit code 0:

| Output | Meaning |
|--------|---------|
| `v1.0.0` | no `v*` tag exists yet: the baseline (FR-001) |
| `vX.Y.Z` (already a tag on `HEAD`) | a repeated run: reuse it, make nothing new (FR-007) |
| `vX.Y.Z` (new) | the next version, to be tagged on `HEAD` |
| `none` | the merged commits contain no code change: no version, no release (FR-002) |

Any other failure (no git, no `main`): a message on stderr, exit code 1.

`--current` prints the highest `v*` tag reachable from `HEAD` (the version the code currently is), or nothing if
there is none; the `release` job uses it when the merge makes no new version, so the delivered board still shows
the version its code belongs to.

## Rules

Read the subjects and bodies of `git log --no-merges <latest v* tag>..HEAD`. With the latest version `vA.B.C`:

| If any commit … | Next version |
|-----------------|--------------|
| has `!` before the `:` (`feat!:`, `fix(api)!:`), or a body line starting `BREAKING CHANGE:` or `BREAKING-CHANGE:` | `v(A+1).0.0` |
| else is of type `feat` | `vA.(B+1).0` |
| else is of type `fix`, `perf` or `revert` | `vA.B.(C+1)` |
| else (only `docs`, `test`, `ci`, `chore`, `style`, `refactor`, `build` without `!`) | `none` |

- The highest bump wins; several `feat` commits still make one minor bump.
- Merge commits are not read (their titles come from the server, spec edge case).
- "Latest tag" is the highest semver `v*` tag reachable from `HEAD`; tags that are not `vMAJOR.MINOR.PATCH` are
  ignored.
- Commits with a subject that does not follow [commit-format.md](commit-format.md) cannot be on `main` (the check
  fails their pull request); if one is found anyway, it counts as no code change and is listed on stderr.

## Examples (unit-test table)

| Latest | Commits since | Result |
|--------|---------------|--------|
| (none) | anything | `v1.0.0` |
| `v1.0.0` | `fix: a`, `docs: b` | `v1.0.1` |
| `v1.0.1` | `feat(board): a`, `fix: b` | `v1.1.0` |
| `v1.1.0` | `feat!: a` | `v2.0.0` |
| `v1.1.0` | `fix: a` + body `BREAKING CHANGE: x` | `v2.0.0` |
| `v1.1.0` | `docs: a`, `test: b`, `ci: c` | `none` |
| `v1.1.0` | `revert: feat: a` | `v1.1.1` (a revert changes code) |
| `v1.1.0` on `HEAD` | — | `v1.1.0` |
| `v1.2.0`, `v1.10.0` | `fix: a` | `v1.10.1` (semver order, not text order) |
