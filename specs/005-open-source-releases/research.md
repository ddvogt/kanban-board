# Research: Automatic Versions and Open-Source Releases

Feature 005. Every decision below follows constitution VII (the first rung that works): no new dependency, the
tools already in the pipeline (`git`, `curl`, `jq`, `tar`, Node 24 running `.ts` scripts directly, as
`scripts/check-deployment.ts` already does).

## R1 — The local git server and its runner

- **Decision**: Gitea **1.27.3** (asked from `/api/v1/version` on 2026-12-18). Releases and their attachments are
  created through Gitea's REST API (`POST /repos/{owner}/{repo}/releases`, `POST …/releases/{id}/assets`) with
  `curl`, from the `deliver` job, which already runs on the `ubuntu-24.04` runner with `curl` and `jq`.
- **Token**: a dedicated secret `RELEASE_TOKEN` (a Gitea token of the board's own user with repository write), not the
  job's built-in token: whether the built-in token may create releases and push tags depends on the instance's Actions
  token permissions, which are not known. Verified first (tasks phase 1): if the built-in token is enough, the secret
  is dropped.
- **Rationale**: the API needs nothing installed; `tea` (Gitea CLI) or a release action would be a new dependency.
- **Alternatives rejected**: a Gitea release action from the marketplace (new dependency, maintenance unknown);
  `tea` CLI (new binary in the job).
- **Verified 2026-12-18 (T001, run 1251, branch `probe/t001` since deleted with its tag and release)**: on the
  `ubuntu-24.04` runner in `node:24-alpine`, the job's built-in token (`secrets.GITHUB_TOKEN`) pushed a tag (via the
  credentials `actions/checkout` leaves), created a release (HTTP 201) and uploaded an asset (HTTP 201);
  `api.github.com` and `github.com` answered 200. **No `RELEASE_TOKEN` is needed.** `github.server_url` is the
  HTTPS address of the local git server, so API calls need `--cacert deploy/gitea-ca.crt`. A secret named
  `GH_RELEASE_TOKEN` was not visible to the repository at that time.

## R2 — Deriving the version

- **Decision**: a script `scripts/release/next-version.ts` prints the next version for `HEAD` of `main`:
  1. If `HEAD` already has a `v*` tag: print it (the run is a repeat, FR-007).
  2. If no `v*` tag exists anywhere: print `v1.0.0` (the baseline, FR-001; no tag is made by hand).
  3. Else read the commits since the latest `v*` tag, merge commits excluded (`git log --no-merges <tag>..HEAD`),
     and apply the rules in [contracts/versioning.md](contracts/versioning.md): breaking → major, `feat` → minor,
     `fix`/`perf`/`revert` → patch, nothing of these → no version (exit with "none").
- **Rationale**: all 63 non-merge commits so far follow Conventional Commits, and pull requests are merged with
  merge commits (`Merge pull request '…' (#N)`), so the pull request's own commits are in `main` and carry the types.
  Excluding merge commits is enough to ignore the server's merge titles (spec edge case).
- **Alternatives rejected**: semantic-release (+ community Gitea plugin; concept Option B, rejected in the assessment);
  reading PR titles (they are not conventional today); bumping by changed paths (the spec defines "code change" by
  commit type).

## R3 — Ordering in the pipeline, loops, concurrency

- **Decision**: `.gitea/workflows/deliver.yml` (push to `main`) gets a `release` job between `verify` and `deliver`:
  `verify` → `release` (version, tag, artifacts, Gitea release) → `deliver` (image built with that version). A
  separate `publish` job needs `release` and runs in parallel to `deliver`; `deliver` does not need `publish`, so a
  GitHub outage never blocks the home-network delivery (SC-008).
- **Loops**: the workflow triggers on pushes to the `main` **branch** only; pushing a tag does not start it.
- **Concurrency**: the existing `concurrency: deliver-…, cancel-in-progress: false` runs merges one after another, so
  each run sees the previous run's tag. If a run fails before tagging, the next run's range includes both merges and
  makes one version for both: no number is skipped or used twice (spec edge case).
- **Alternatives rejected**: a separate release workflow triggered by tags (races with delivery, and needs the tag to
  be made by something first); version computed in `deliver` alone (publishing would then depend on the delivery job).

## R4 — The version in the build and in the board

- **Decision**: `scripts/build.mjs` adds the constant `VERSION` (from the environment variable `VERSION`, default
  empty) to its existing esbuild `define`, next to `HOSTED`. The board shows it in a new element beside
  `#vault-name` in the header: `v1.2.3`, or `dev build` when empty (FR-011). The server bundle gets the same constant,
  so `/api/health` can also report it.
- **Image**: `deploy/Dockerfile`'s build stage receives `ARG VERSION` and passes it to `npm run build`; `deliver.yml`
  passes the version from the `release` job. `GIT_SHA` stays as the image identity (Deployment Target: images are
  named by the full commit, never a moving label).
- **Rationale**: a build-time constant is how `HOSTED` already works; no request, so the standalone page still makes
  none (constitution IV, V).
- **Alternatives rejected**: reading `package.json` at run time (the standalone page cannot, and it would need the
  version written into `package.json`, which means a commit by the pipeline); a `/version` endpoint (hosted only).

## R5 — Artifacts

- **Decision**: three archives per version, built once in the `release` job and uploaded unchanged to both forges, so
  they are byte-identical by construction (SC-006): `kanban-board-<version>-standalone.tar.gz` (`dist/`),
  `…-hosted.tar.gz` (`dist-hosted/`), `…-server.tar.gz` (`dist-server/`), plus `SHA256SUMS`. Archives are made with
  fixed owner, mode and modification time, so rebuilding the same version gives the same bytes. See
  [contracts/release-artifacts.md](contracts/release-artifacts.md).
- **Alternatives rejected**: zip (tar is in the runner already and keeps modes); one archive for all three (users of
  the standalone page need nothing else).

## R6 — The public selection

- **Decision**: one committed allowlist, `.gitea/publish/public-files` (private itself), with one path or glob per
  line; publishing copies exactly `git ls-files` ∩ the list. A file is private unless listed (Principle X,
  Story 5 scenario 4). Initial selection (needed to build and run the checks, plus the public documents):

  | Public | Why |
  |--------|-----|
  | `src/**`, `scripts/build.mjs`, `scripts/check-commits.ts` | build, commit check |
  | `tests/unit/**` except release and deployment tests, `tests/e2e/**`, `tests/fixtures/**` | the checks |
  | `package.json`, `package-lock.json`, `tsconfig.json`, `playwright.config.ts` | build and test setup |
  | `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `docs/ticket-format.md`, `docs/obsidian-integration.md` | public documents |
  | `.github/workflows/verify.yml`, `.gitignore` | GitHub check, hygiene |

  Private (not listed): `.gitea/**`, `.claude/**`, `.specify/**`, `specs/**`, `deploy/**`, `docs/adr/**`,
  `scripts/check-deployment.ts`, `scripts/release/**`, `tests/unit/check-deployment.test.ts`,
  `tests/unit/release/**`, `.dockerignore`.
- **Cleaning needed in selected files** (found by a scan on 2026-12-18): `src/server/git-vault.ts:13` (a home-network
  repository URL in a comment); `README.md` (the "On the phone (hosted)" section names home-network addresses: it moves
  to a private `deploy/README.md`, and the public README describes self-hosting generically); `package.json`
  (`verify` runs `check:deployment`: R9).
- **The owner's first name** appears in comments and test fixtures (as a `requester:` value). Principle X makes personal
  data beyond the handle `ddvogt` private, so it is renamed in public files (fixtures and tests: `Sam`; comments: "the
  user") and listed in `private-patterns`, so it cannot come back unnoticed (analysis finding C1).
- **Alternatives rejected**: a denylist (a new private file would be published by default); a second repository
  (rejected by the owner, spec Clarifications).

## R7 — The private-data check

- **Decision**: `scripts/release/check-private.ts` scans, before anything is pushed, every file of the public tree,
  the commit message and release notes, and the contents of the three archives. It fails naming file, line and the
  pattern's label. Two pattern sources:
  1. built in, generic: RFC 1918 and loopback IPv4 addresses, `.home.arpa`/`.local`/`.lan` host names, PEM blocks
     (`-----BEGIN`), token shapes (`ghp_`, `gho_`, `glpat-`, `dckr_pat_`, `AKIA…`), e-mail addresses other than
     GitHub no-reply ones and the contributor addresses passed with `--allow-email`;
  2. private, committed but never published: `.gitea/publish/private-patterns` (the home network's host names, ports,
     repository names, the owner's full name and e-mail addresses, Gitea and Portainer names).
- **Rationale**: the patterns that name the home network are themselves private, so they cannot sit in a public
  file; the generic ones catch what nobody thought to list.
- **Alternatives rejected**: gitleaks or trufflehog (new dependency, and they find secrets, not network names).

## R8 — Publishing to GitHub

- **Decision**: the `publish` job (when the Gitea variable `PUBLISH_TO_GITHUB` is `true`, FR-023's switch):
  1. clone `github.com/ddvogt/kanban-board` (depth 1; empty on the first run);
  2. replace its tree with the public selection at the version;
  3. commit as `ddvogt <ddvogt@users.noreply.github.com>` (the account's exact no-reply address is set as a Gitea
     variable, since newer accounts use `<id>+ddvogt@…`), message `chore(release): <version>` with the release notes
     and a `Co-authored-by:` trailer per outside contributor (FR-026);
  4. run the private-data check (R7) on the tree, message and archives; stop on any finding;
  5. push the commit to `main` and the tag `<version>`;
  6. create the GitHub release and upload the archives and `SHA256SUMS` (REST API with `curl`).

  Each step first looks whether its result already exists (commit for that tag, tag, release, each asset) and skips
  it, so a repeated run completes only what is missing (FR-014). See
  [contracts/publish-pipeline.md](contracts/publish-pipeline.md).
- **Credentials**: a fine-grained GitHub token, repository `ddvogt/kanban-board` only, permission "Contents: read and
  write" (enough for pushing and for releases), stored as the Gitea secret `GH_RELEASE_TOKEN` (FR-016).
- **Rationale**: one commit per version keeps the local history and messages private (Principle X) and makes GitHub's
  `main` a fast-forward each time.
- **Alternatives rejected**: `git filter-repo` of the whole history (publishes local commit messages; changing the
  list would rewrite public history); Gitea push mirror (pushes everything).

## R9 — Checks that run on both sides

- **Decision**: `npm run verify` becomes typecheck, unit tests, build, browser tests and the commit-format check;
  `check:deployment` leaves it (constitution 3.0.0, VIII) and becomes its own step in `deliver.yml` and the local
  `verify.yml`, which already has a separate "Deployment check" step. The public `.github/workflows/verify.yml` runs
  `npm ci`, `npx playwright install --with-deps chromium`, `npm run verify` on pull requests to `main`, with
  `fetch-depth: 0`.
- **Rationale**: one command, the same on both sides (VIII), and the public clone has no private file to need.

## R10 — The commit-format check and skill

- **Decision**: `scripts/check-commits.ts` (public) checks the subject of every non-merge commit in a range against
  [contracts/commit-format.md](contracts/commit-format.md). The range is `COMMIT_RANGE` if set, else
  `origin/main..HEAD` when `origin/main` exists, else nothing (a fresh clone with no remote has nothing to check). The
  local `verify.yml` and the GitHub workflow set `COMMIT_RANGE` to the pull request's base…head.
- **Skill**: a project skill `.claude/skills/commit/SKILL.md` (private) that reads the staged diff, picks the type
  (`docs` for docs-only, `test` for tests-only, never `feat` without a user-visible change, `!` only when told the
  change breaks something) and writes the message in the format, ending with the attribution lines the session asks
  for. A Claude Code hook is not used: the check is the enforcement, the skill is the convenience.
- **Alternatives rejected**: commitlint (new dependency for a one-regex check); a git `commit-msg` hook (each clone
  must install it, outside contributors will not).

## R11 — Taking in outside pull requests

- **Decision**: a private script `scripts/release/take-in.sh <PR number>` fetches the pull request from GitHub, turns
  its commits into patches (`git format-patch` against the GitHub `main` it was based on) and applies them with
  `git am` on a new local branch `gh-<number>` from local `main`: authors, dates and messages are kept (FR-025). It
  works because public files have the same paths in both repositories. It then opens the local pull request (Gitea
  MCP or web). After the version ships, the publish job comments on and closes the GitHub pull request, naming the
  version (FR-026); contributors are found from the authors of the released commits who are not the owner.
- **Alternatives rejected**: merging the GitHub branch directly (its base is a GitHub release commit that does not
  exist locally); squashing (loses authorship).

## R12 — Records

- **Decision**: ADR `docs/adr/0006-versions-and-public-releases.md` (Development Standards: changing how the board is
  delivered and published, and the `VERSION` constant in both modes). After implementation a PATCH amendment names
  the new checks in the constitution's "Enforced by" lines (constitution 3.0.0 follow-ups).
