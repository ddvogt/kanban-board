# Contract: Public Selection and Private-Data Check

## `.gitea/publish/public-files` (private)

```
# one path or glob per line; ** matches any depth; ! excludes what an earlier line included
src/**
scripts/build.mjs
scripts/check-commits.ts
tests/e2e/**
tests/fixtures/**
tests/unit/**
!tests/unit/check-deployment.test.ts
!tests/unit/release/**
package.json
package-lock.json
tsconfig.json
playwright.config.ts
.gitignore
.github/workflows/verify.yml
README.md
CONTRIBUTING.md
SECURITY.md
LICENSE
docs/ticket-format.md
docs/obsidian-integration.md
docs/releasing.md
docs/adr/**            # decision records, public since 2026-12-18 (owner's choice); kept free of private values
```

- The published tree is `git ls-files` at the version, filtered by these lines in order (last match wins).
- A path the list does not match is private (Principle X). A line that matches no file fails the publish run, so a
  renamed file is noticed rather than silently dropped.
- `node scripts/release/select-public.ts <dir>` copies the selection into `<dir>`; `--list` prints it.

## `.gitea/publish/private-patterns` (private)

```
# label <TAB> regular expression (case-insensitive)
gitea host	192\.168\.0\.10
owner first name	\bAlex\b
…
```

Lines whose label starts with `owner` also identify the owner's own commits: an author matching none of them is an
outside contributor.

## `node scripts/release/check-private.ts <path>…`

- Scans files and directories (archives are listed and their text entries read), plus `--message <file>` for the
  commit message and release notes.
- Patterns: the built-in generic ones ([research.md R7](../research.md)) and every line of `private-patterns`.
- Allowed: GitHub no-reply addresses, `127.0.0.1`/`localhost` in tests (the test harness serves there), the public
  handle `ddvogt`, and the e-mail addresses given with `--allow-email <address>` (the outside contributors of the
  version being published, so their `Co-authored-by:` lines pass). Nothing else: the owner's first name is a private
  pattern like the rest of their personal data (Principle X).
- Output on a finding: `<file>:<line>: <label>`; the matched text is not printed in full (a secret is not echoed into
  the job log). Exit code 1 on any finding, else 0.
- The publish run calls it on the public tree, the message and the archives before the first push; any finding stops
  the run with nothing pushed (FR-013).
