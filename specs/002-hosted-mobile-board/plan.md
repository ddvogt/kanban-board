# Implementation Plan: Hosted Board for the Phone

**Branch**: `002-hosted-mobile-board` | **Date**: 2026-12-13 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-hosted-mobile-board/spec.md`

## Summary

Run the same board as one small Node process on the home server, deployed like the owner's other apps and
worktime-tracker, so the phone can use it. The process serves a second build of the page and
answers one endpoint that performs the existing `Vault` operations (read, list, modified,
write-if-unchanged, create-new, remove-if-unchanged) on its own clone of the vault's git repository
(amended 2026-12-13, research R11): it pulls before the board loads and before each save, and commits
and pushes each save before answering, never forcing. The server runs
the **same `Vault` class** over a `node:fs` directory adapter, so write confinement and conflict
checks are the code the standalone board already tests, now enforced server-side, behind a write
lock. In the page, `main.ts` talks to a `RemoteVault` with the same methods. The phone layout (CSS
carousel, full-screen ticket sheet with Column and Priority buttons) is shared by both modes. Touch
drag and drop is a separate, last phase that may be dropped without blocking the feature: the
sheet's buttons are the fallback the owner accepted.

## Technical Context

**Language/Version**: TypeScript 7 on Node 24 (server and build), browser ES2022 (page)

**Primary Dependencies**: none new. Server: `node:http`, `node:fs/promises`, `node:path`,
`node:child_process` running the `git` binary (in the image). Page: existing `yaml`. Build: existing esbuild.

**Storage**: the server's clone of the notes vault on the home Gitea, in a named volume (Markdown files and `Kanban/kanban-settings.json`); nothing else

**Testing**: vitest (unit, including the server's vault adapter and request handler over a temp
folder), Playwright (existing desktop project; new `hosted` project against the running server;
new `phone` project with `isMobile`, `hasTouch`, 360 × 740), axe as today

**Target Platform**: server: Linux container on the home server behind the home reverse proxy
(`tls internal`, its own port); page: iOS Safari and Android Chrome (current), plus the existing desktop
Chrome/Edge

**Project Type**: web app, one repository: static page (two builds) plus one small Node server

**Performance Goals**: 500 tickets on screen in < 3 s on the home network (SC-001); a save in the
vault within 1 s (SC-003)

**Constraints**: no new dependency; no outbound connection from the server (Principle V); standalone
build makes no request (Principle IV); every feature 001 test passes unchanged (SC-007)

**Scale/Scope**: one user, hundreds of tickets, a handful of concurrent requests at most

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design (below).*

| Principle / section | How the plan satisfies it | Status |
|---|---|---|
| I. Vault is the source of truth | The server's only data is its clone of the vault repository, which stays the source; the page keeps only conveniences in browser storage | Pass |
| II. Readable in Obsidian | File writes go through the same `setFields`/`newTicketText` code; byte-identical results checked by `hosted.spec` | Pass |
| III. Never lose a note | Same `Vault` class server-side: confinement (`check()`), compare-before-write; plus a process-wide write lock so compare-and-write is atomic across requests; atomic writes via temp file + rename | Pass |
| IV. Offline standalone, one small hosted mode | Standalone build unchanged and request-free (build flag, no runtime probe); hosted = one process, no DB, shared board code (`RemoteVault` vs `Vault`) | Pass |
| V. Nothing leaves the home network | Hosted page calls only its own origin; the server's only outbound connection is git to the vault repository on the home Gitea (`check-deployment` scans the bundle and the repository URL; hosted tests block other hosts) | Pass (2.1.0) |
| VI. Built for one person | No accounts, no sign-in (Q2: network is the control) | Pass |
| VII. Simplicity | No framework, no new dependency; server reuses `Vault`; pull-to-refresh is the browser's own reload | Pass |
| VIII. Every change is tested | Unit tests for the fs adapter, handler, lock, confinement; `hosted.spec`, `phone.spec`, `touch-drag.spec`; `npm run verify` is the pipeline's test step | Pass |
| IX. Private by default | `deploy/deployment-record.yml` with confirmed private-network evidence; no published port; `tls internal` front door | Pass, needs the owner's confirmation at cutover (quickstart) |
| Platform Constraints | Vault repository and branch committed in `deploy/compose.yml`; a repository that cannot be cloned → process exits 2 | Pass |
| Deployment Target | One container; committed Dockerfile, compose, workflow; image tag = full commit SHA; no `ports:`; vault cloned into a volume, never in the image; push token from the secret store | Pass |
| Delivery Workflow | `.gitea/workflows/deliver.yml` on push to `main`: build → verify → image → registry → stack update → health verdict → rollback | Pass |
| Development Standards | ADR 0003 (hosted mode: how the vault is reached, target, access control) | Pass |

No violations; Complexity Tracking is empty.

**Post-design re-check (after Phase 1)**: the contracts keep the endpoint to the six `Vault`
operations plus health, the server derives the ticket folder from the settings file itself (the
page cannot widen the write scope), and the deployment record is checked by the pipeline. Still no
violations.

## Project Structure

### Documentation (this feature)

```text
specs/002-hosted-mobile-board/
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── vault-api.md     # the one endpoint the hosted page uses
│   ├── phone-ui.md      # carousel, ticket sheet (touch drag dropped)
│   └── deployment.md    # stack, record, front door, delivery stages
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── main.ts              # picks Vault (standalone) or RemoteVault (hosted) at build time
├── vault.ts             # unchanged API; journal stays here
├── remote-vault.ts      # NEW: same methods as Vault, over POST /api/vault
├── panel.ts             # + Column and Priority buttons, full screen on phones
├── board.ts             # + carousel dots
├── styles/board.css     # + phone media query (carousel, sheet, 44 pt targets)
└── server/
    ├── main.ts          # NEW: node:http; serves dist-hosted/, /api/vault, /api/health
    ├── node-dir.ts      # NEW: FileSystemDirectoryHandle subset over node:fs (atomic writes)
    ├── handler.ts       # NEW: request → Vault op, under the write lock
    └── git-vault.ts     # NEW (R11): clone, pull, commit, push, rebase; never force

scripts/
├── build.mjs            # + dist-hosted/ (HOSTED=true) and dist-server/server.js
└── check-deployment.ts  # NEW: record, no ports, no moving tag, no outbound calls in the server

deploy/
├── Dockerfile           # NEW: node:24-alpine, runs dist-server/server.js as the node user
├── compose.yml          # NEW: Portainer stack; image by SHA; clone in a named volume; no ports
├── gitea-ca.crt         # NEW: home lab authority for the repository's origin (as in the owner's other apps)
├── deployment-record.yml# NEW: https://<home-server>:<port>/, control private-network, evidence
└── caddy-<port>.conf     # NEW: record of the front-door block (lives in the private stacks repository)

.gitea/workflows/
├── verify.yml           # unchanged
└── deliver.yml          # NEW: modelled on the owner's other apps

docs/adr/0003-hosted-mode.md   # NEW

tests/
├── unit/node-dir.test.ts, server-handler.test.ts, remote-vault.test.ts, git-vault.test.ts   # NEW
└── e2e/hosted.spec.ts, phone.spec.ts, touch-drag.spec.ts, hosted-harness.ts  # NEW
```

**Structure Decision**: one repository and one board code base. The server is a thin shell around
the existing `Vault`; the page differs between modes only in which vault object `main.ts`
constructs (a build-time constant), so the standalone board stays byte-for-byte request-free.

## Phases (for /speckit-tasks)

1. **Server and remote vault** (US1, US2, US4, US6): node-dir adapter, handler + lock, server main,
   `RemoteVault`, hosted build, `hosted.spec` (the feature 001 flows against the server).
2. **Phone layout** (US3 without drag): media query carousel and dots, full-screen sheet with
   Column and Priority buttons, 44 pt targets, `phone.spec`, axe at phone size.
3. **Deployment** (US5): Dockerfile, compose, record, caddy record, `check-deployment`, ADR 0003,
   `deliver.yml`, the front-door change in the private stacks repository, first delivery.
4. **Touch drag and drop** (US3 scenarios 3–5, FR-013, SC-008): long-press lift, drop line, edge
   auto-scroll of carousel and column. Optional by the owner's decision: if it is not reliable on the
   target phones, drop FR-013 and SC-008 and keep the sheet's buttons. **Dropped 2026-12-13**
   (T046); the code was removed in T060.

## Complexity Tracking

None.
