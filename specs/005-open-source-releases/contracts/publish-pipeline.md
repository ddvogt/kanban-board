# Contract: Pipeline

## Local: `.gitea/workflows/deliver.yml` (push to `main`)

```
verify ──► release ──► deliver   (home network, as today; image built with VERSION)
              └──────► publish   (GitHub; only if vars.PUBLISH_TO_GITHUB == 'true')
```

| Job | Does | Outputs | Fails → |
|-----|------|---------|---------|
| `verify` | `npm ci`, browsers, `npm run verify`, `npm run check:deployment` | — | nothing else runs |
| `release` | `next-version`; if `none`: output `version=$(next-version --current)`, `released=false` and stop; else tag `HEAD` (if not tagged), build with `VERSION`, pack archives, create the local release (if missing), upload missing assets, output `released=true` | `version`, `released` | `deliver` and `publish` do not run |
| `deliver` | stages 2–7 as today; stage 2 passes `--build-arg VERSION=<version>` (the new or the current version; empty only before the first version exists) | — | rollback as today |
| `publish` | see below; needs `release`, not `deliver`; runs when `released == 'true'` | — | the home network is unaffected; the next run catches up |

Secrets and variables (local pipeline): `RELEASE_TOKEN` (local releases and tags, unless the job token suffices,
research R1), `GH_RELEASE_TOKEN`, `vars.PUBLISH_TO_GITHUB`, `vars.GH_REPO` (`ddvogt/kanban-board`),
`vars.GH_AUTHOR_EMAIL` (the account's no-reply address). The existing secrets stay.

## `publish` steps (each skips what already exists: FR-014)

0. Clone `vars.GH_REPO` with `GH_RELEASE_TOKEN` (may be empty) and read GitHub's highest `v*` tag. The versions to
   publish are the local `v*` tags above it, oldest first; if GitHub has no tag yet, only this run's version (FR-023).
   A version at or below GitHub's highest tag is never published, so GitHub's `main` never goes backwards. Steps 1–8
   run once per version, in that order.
1. Download the version's archives and release notes from the local release (the bytes that were released, not a
   rebuild).
2. Outside contributors of the version: the authors of its non-merge commits (`<previous tag>..<tag>`) that match no
   `owner…` line of `private-patterns`.
3. If GitHub already has the tag → go to 7.
4. Replace the clone's tree with `select-public` at the version's tag; write the message (`chore(release): <version>`,
   notes, one `Co-authored-by: <name> <e-mail>` per outside contributor).
5. `check-private --allow-email <each contributor's e-mail>` over the tree, the message and the archives → any
   finding: stop, nothing pushed.
6. Commit as `ddvogt <vars.GH_AUTHOR_EMAIL>`; push `main` (fast-forward only, never forced) and the tag.
7. Create the GitHub release if missing; upload each missing asset.
8. Pull requests shipped: the numbers `<n>` from the version's merge commits whose subject ends `from gh-<n> into main`
   (the branches `take-in.sh` makes). For each still open on GitHub: comment "Shipped in <version>: <release URL>" and
   close it.

## GitHub: `.github/workflows/verify.yml` (public)

- On `pull_request` to `main`: checkout with `fetch-depth: 0`; `npm ci`; `npx playwright install --with-deps
  chromium`; `COMMIT_RANGE=<base sha>..<head sha> npm run verify` with `CI=true`.
- Nothing else runs on GitHub: no push, release or deploy workflow (FR-015, FR-024).

## `scripts/release/take-in.sh <pull request number>` (private)

1. Fetch `refs/pull/<n>/head` and its base from `github.com/<GH_REPO>`.
2. `git format-patch <base>..<head>`; on a new branch `gh-<n>` from local `main`: `git am` (authors, dates and
   messages kept; a conflict stops with the patch named).
3. Push `gh-<n>` to the local git server and print the link to open its pull request.
4. If a commit breaks the format, it stops and says so; the owner asks the contributor to fix it, or rewords it with
   `git commit --amend` keeping the author.
