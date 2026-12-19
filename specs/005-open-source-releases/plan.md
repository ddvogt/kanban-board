# Implementation Plan: Automatic Versions and Open-Source Releases

**Branch**: `kanban-oos` (spec directory `005-open-source-releases`) | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-open-source-releases/spec.md`

## Summary

Every merge to `main` on the local git server that brings a code change gets a semver version, computed from the
Conventional Commits it merged by a small script, tagged and released with three build archives by a new `release`
job in the existing delivery workflow, before the home-network image is built with that version. The board shows its
version next to the vault name. A public commit-format check joins `npm run verify`, and a commit skill writes the
messages. Once switched on, a `publish` job sends each version to `github.com/ddvogt/kanban-board` as one commit
holding a committed allowlist of files, after a private-data check, with a release carrying the same archives.
Outside pull requests are re-applied locally with their authors and credited in the next version. No new dependency.

## Technical Context

**Language/Version**: TypeScript (board, server, scripts run directly by Node 24 as `scripts/check-deployment.ts`
already is), POSIX shell in the workflows.

**Primary Dependencies**: none new. Uses esbuild (existing `define`), `git`, `curl`, `jq`, `tar`, `gzip`,
`sha256sum` in the runner (`curl`, `jq` are already installed by `deliver.yml`).

**Storage**: git tags and the forges' releases; two committed private files (`.gitea/publish/public-files`,
`.gitea/publish/private-patterns`). Nothing in the vault.

**Testing**: Vitest unit tests for the scripts (version rules, commit format, selection, private-data check, archive
reproducibility, label); Playwright e2e for the version in all three projects; the pipeline is validated by
[quickstart.md](quickstart.md).

**Target Platform**: the local Gitea 1.27.3 and its Actions runners (`e2e`, `ubuntu-24.04`); GitHub (repository,
releases, one pull-request workflow on `ubuntu-latest`).

**Project Type**: existing web app (standalone page + hosted server) plus its delivery pipeline.

**Performance Goals**: from a code-change merge to the GitHub release within 15 minutes of the local release
(SC-005); the `release` job adds well under a minute before delivery (one extra build and three archives).

**Constraints**: no private data leaves the local git server (Principle X); GitHub is never needed for delivery
(SC-008); daily development causes no GitHub request (FR-015); the standalone page still makes no request (IV, V).

**Scale/Scope**: one owner, a handful of merges a day, ~200 files in the public selection.

## Constitution Check

*GATE: checked before Phase 0 and again after Phase 1 (below). Constitution 3.0.0.*

| Principle / section | Verdict |
|---------------------|---------|
| I–III Vault, Obsidian, Never Lose a Note | Not touched: no vault read or write changes. |
| IV Offline standalone, one small hosted mode | Pass: the version is a build-time constant, like `HOSTED`; no request added; both modes share the header code. |
| V Nothing leaves the home network | Pass for the board: no new call. The pipeline's calls to GitHub are delivery, not the board, and carry only the public selection (X). |
| VI Built for one person | Pass: no accounts or sharing; contributions arrive as code, not users. |
| VII Simplicity | Pass: no new dependency; plain scripts and `curl`; R2/R6/R7/R10 reject the tool alternatives. |
| VIII Every change is tested | Pass: unit tests for every script, e2e for the version; `npm run verify` stays the one command, run locally, locally in CI and on GitHub PRs; `check:deployment` leaves it as 3.0.0 says. |
| IX Private by default | Pass: deployment check, record and delivery unchanged, still run before every deployment. |
| X Private data stays local | Pass by design: allowlist (private unless listed), private-data check before any push, one commit per version (no local history or messages), credentials only in the local secret store, scoped to one repository. |
| Deployment Target | Pass: image still named by full commit (`GIT_SHA`); `VERSION` is an extra build arg, never the image's identity. |
| Delivery Workflow | Pass: versions only by the pipeline; build → test → release → deploy order; releases repeatable; GitHub never blocks delivery. |
| Development Standards | ADR 0006 records the decision; Conventional Commits enforced by the new check. |

No violation; Complexity Tracking stays empty.

**Principle X and the owner's first name**: public comments and test fixtures that use the owner's first name are renamed (research
R6), and the name is a private pattern. **Development Standards**: ADR 0006 lands with the first slice (tasks phase 2),
not after it.

## Project Structure

### Documentation (this feature)

```text
specs/005-open-source-releases/
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── versioning.md
│   ├── commit-format.md
│   ├── release-artifacts.md
│   ├── public-selection.md
│   ├── publish-pipeline.md
│   └── ui.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── index.html                  # + #version beside #vault-name
├── main.ts                     # sets #version from VERSION
├── version.ts                  # new: the label ("v1.2.3" / "dev build")
└── server/main.ts              # /api/health reports version
scripts/
├── build.mjs                   # + VERSION in define
├── check-commits.ts            # new, public: commit-format check
├── check-deployment.ts         # unchanged, private
└── release/                    # new, private
    ├── next-version.ts
    ├── pack.sh                 # reproducible archives + SHA256SUMS
    ├── select-public.ts
    ├── check-private.ts
    ├── release-notes.ts
    └── take-in.sh
tests/
├── unit/version.test.ts        # new, public
├── unit/check-commits.test.ts  # new, public
├── unit/release/               # new, private: next-version, select-public, check-private, release-notes, pack
└── e2e/version.spec.ts         # new, public; runs in desktop, hosted, phone
.gitea/
├── workflows/deliver.yml       # + release, publish jobs; VERSION build arg; check:deployment as own step
├── workflows/verify.yml        # COMMIT_RANGE for the PR
└── publish/
    ├── public-files            # new, private
    └── private-patterns        # new, private
.github/workflows/verify.yml    # new, public: PR checks on GitHub
.claude/skills/commit/SKILL.md  # new, private
deploy/Dockerfile               # ARG VERSION into the build stage
deploy/README.md                # new, private: home-network sections moved out of README.md
docs/adr/0006-versions-and-public-releases.md   # new, private
README.md, CONTRIBUTING.md, SECURITY.md, LICENSE # public documents (README rewritten for outside users)
package.json                    # verify: + check-commits, − check:deployment; "version": "1.0.0"; "license": "MIT"
```

**Structure Decision**: the existing single project. Public and private parts live side by side; the allowlist
decides what is published, so private scripts and tests sit under `scripts/release/` and `tests/unit/release/`,
which the list excludes.

## Phases (for /speckit-tasks)

1. **Check the platform** (research R1): release + asset + tag from a job on a scratch repository; runner reaches
   GitHub. Decide `RELEASE_TOKEN` vs job token.
2. **US3 commit format** (P1): `check-commits.ts` + test; `verify` script; local `verify.yml` sets `COMMIT_RANGE`;
   commit skill; `check:deployment` as its own step.
3. **US1 versions** (P1): `next-version.ts`, `release-notes.ts`, `pack.sh` + tests; `release` job; `deliver` gets
   `VERSION`; Dockerfile build arg; baseline `v1.0.0` made by the first run.
4. **US2 version in the board** (P1): `VERSION` define, `version.ts`, header element, health field, unit + e2e tests.
5. **US5 prepare the selection** (P2): `public-files`, `private-patterns`, `select-public.ts`, `check-private.ts` +
   tests; clean `git-vault.ts` comment; README split into public README and private `deploy/README.md`; LICENSE,
   CONTRIBUTING, SECURITY; `.github/workflows/verify.yml`; prove a selected tree builds and verifies on its own.
6. **US4 publish** (P2): `publish` job behind `PUBLISH_TO_GITHUB`; GitHub repository, token, variables; first
   publication.
7. **US6 contributions** (P3): `take-in.sh`; co-author trailers and closing the GitHub PR in `publish`.
8. **Records**: ADR 0006; constitution PATCH naming the new checks in its "Enforced by" lines.

Phases 2–4 deliver Step 1 (internal versioning) on their own; 5–7 are Step 2.

## Constitution Check (after design)

Re-checked against the contracts: unchanged, all pass. The one place private and public meet, the publish job, checks
before its first push and pushes nothing on a finding (contracts/public-selection.md, publish-pipeline.md).

## Complexity Tracking

None.
