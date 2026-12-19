<!--
Sync Impact Report
==================
Version change: 3.0.1 → 3.0.2 (2026-12-18)
Bump rationale: PATCH. The decision records (docs/adr/) are published with the code (owner's choice).
Development Standards now say ADRs hold no private value and that replacing one with a neutral term is
not a rewrite; the six existing ADRs were redacted that way, their decisions unchanged.
Templates: no change needed. Follow-up TODOs: none.
-->

# Markdown Kanban Board Constitution

## Purpose

Markdown Kanban Board is a personal Kanban board for a single user, the owner. Each ticket is a
Markdown file in the owner's Obsidian vault. The board is a browser page that reads those files, shows
them as cards in columns, and writes the owner's changes back to them. It runs in one of two ways:
standalone, entirely in a desktop browser, offline, with no backend; or hosted, as one small
service on the owner's home network that serves the same board to the phone and reads and writes its
own clone of the vault's git repository, pushing every change back.

The board is open source under the MIT license, so anyone can run their own copy for themselves.
It is developed on the owner's local git server; GitHub receives its released versions. Each copy still
serves one person (Principle VI), and nothing private about the owner, their vault or their home network
is published (Principle X).

## Core Principles

### I. The Vault Is the Source of Truth

- Every ticket MUST be one Markdown file inside the owner's Obsidian vault. The board's state (which
  column a ticket is in, its order, its fields) MUST be derived from those files alone.
- Anything that must survive closing the browser (tickets, columns, their order, board settings)
  MUST be stored in the vault as Markdown or YAML frontmatter. It MUST NOT live only in browser
  storage, a separate database, or any file outside the vault.
- Images and documents a ticket refers to are stored as files in the ticket folder.
- Browser storage (`localStorage`, IndexedDB) MAY hold only conveniences that can be lost
  without losing work: the granted folder handle, the last view, filters, UI preferences.
  Clearing it MUST NOT change or lose any ticket.
- A change the owner makes in Obsidian MUST show on the board after a reload, and a change made on the
  board MUST show in Obsidian, with no import, export or sync step.

Enforced by: `open-board.spec` (clearing browser storage gives the same board), `refresh.spec`
(an edit on disk shows on the board). No second store: review.

Rationale: One authoritative copy of every ticket. Obsidian, git, Obsidian Sync and any editor
keep working on the same files, and the board can be thrown away without losing anything.

### II. Readable in Obsidian

- A ticket file MUST be readable and editable in Obsidian, or any text editor, without the
  board. Its body MUST be plain Markdown that the owner wrote; its metadata MUST be YAML frontmatter
  that Obsidian's Properties view shows and edits (text, list, number, checkbox, date).
- File names MUST be readable (the ticket title, or a short id plus title), not opaque ids alone.
- The board MUST NOT write encoded blobs, generated HTML, or app-only markers into a ticket.
- Obsidian syntax in a ticket (wikilinks, embeds, tags, callouts, task lists) MUST be kept
  unchanged when the board saves it. What the board cannot render MUST still be shown as text,
  never silently dropped.
- Saving a ticket MUST change only the fields the owner changed. Unknown frontmatter keys, their
  order, and the body MUST survive byte for byte.

Enforced by: `ticket-write.test` (line splice keeps everything else byte for byte, over a fixture
with wikilinks, embeds, a callout and unknown keys), `edit.spec` (one field changed, one line
differs). Readable file names: `ticket-new.test`.

Rationale: The files are the owner's notes first and board data second. If the board disappears,
the tickets must still read like notes they wrote.

### III. Never Lose a Note

- The board MUST write only inside the ticket folder(s) and to the board's settings file, both
  named in the settings, and, only to move a ticket, and the images and documents in the ticket folder
  it refers to, there and back, directly inside the vault's trash folder `.trash/` (deleted tickets) or its
  `Archive/` folder (archived done tickets), in `Archive/` also inside its month folders `<year>/<month>/`. Inside the
  ticket folder and inside `Archive/`, the board MAY move tickets and the images and documents they refer to into these
  month folders and back, when the owner starts it. An image or document that another ticket in the
  ticket folder still refers to MUST stay in place; on a delete, tickets in `Archive/` count as well. An image or
  document whose reference the owner removed from a ticket MAY move to `.trash/` by itself under the same
  condition, and Undo MUST bring it back. The board MUST NOT touch `.obsidian/`, other notes, or any other file in the vault.
- Before writing a file, the board MUST check that the file on disk is still what it loaded. If
  Obsidian or another tool changed it in the meantime, the board MUST NOT overwrite it and MUST tell
  the owner. It MUST then either reload the ticket or keep the owner's unsaved edit open.
- The only exception is the owner explicitly choosing "Save anyway" after being told of that change. It
  MUST cover only the version the owner was told about: if the file changed again, the board MUST refuse
  again. Undo MUST be able to bring the replaced version back.
- A write MUST NOT leave a half-written or empty ticket when it fails; the error MUST be shown.
- Deleting a ticket MUST need the owner's explicit confirmation, and MUST prefer moving the file to
  the vault's trash or an archive folder over removing it.
- A ticket file the board cannot parse MUST be shown as an error on the board and left
  untouched, never rewritten or skipped silently.

Enforced by: `vault.test` (writes only if unchanged, nothing outside the ticket folder, settings
file, the top level of `.trash/`, and `Archive/` with its month folders, a failed write leaves the old file), `drag.spec` and `edit.spec` (a file changed in Obsidian
is not overwritten), `open-board.spec` (the unreadable fixture stays unchanged). Showing a write
error: review. Delete confirmation and moving to the vault trash: `delete.spec`.
Archive confirmation and moving to `Archive/`: `archive.spec`. Images and documents stay confined, are never
overwritten and move with their ticket: `vault.test`, `git-vault.test`, `attachments.spec`,
`attachment-move.spec`. Month folders and the migration: `months.test`, `migrate.spec`. "Save anyway": `edit.spec`. Hosted mode: `node-dir.test` (the
same `Vault` over the server's file system; a failed write leaves the old file and no temp file),
`server-handler.test` (the ticket folder comes from the settings file, never the request; of two
saves at once exactly one lands), and the `hosted` Playwright project, which runs the flow specs
above against the server.

Rationale: The vault holds far more than tickets, and Obsidian may be editing the same file at
the same time. A board that loses a note once is never trusted again.

### IV. Offline Standalone, One Small Hosted Mode

- **Standalone**: the board MUST remain a set of static files (HTML, CSS, JavaScript) that run in
  the browser with no server process, and MUST work fully with the network switched off: load,
  show, create, edit, move and save tickets. Nothing the hosted mode adds MAY break or require
  anything of the standalone board.
- **Hosted**: the board MAY also run as one self-contained process on the owner's home network that
  serves the same page and reads and writes its own clone of the vault's git repository on the
  home network's git server, committing and pushing each change before reporting it saved. It
  MUST NOT need a database, a vendor platform or the internet to answer a request; the clone is
  its only data. It MUST only add commits: never force-push or rewrite the repository's history.
- Both modes MUST show the same board from the same files, through one shared set of board code;
  only how files are reached differs.
- Every library MUST be bundled or vendored. The page MUST NOT load scripts, styles, fonts or
  images from a CDN or any host other than the one it was served from.
- How the standalone page is opened is recorded in ADR 0001; how the hosted mode reaches the vault
  is recorded in an ADR by the feature that adds it.

Enforced by: `offline.spec` (a full standalone flow with every outside request blocked; no
external URL in `dist/`), and the browser-test harness fails every test that sends a request to
any other host. Hosted mode: the `hosted` Playwright project (`hosted.spec` and the feature 001
flow specs against `dist-server/server.js`, every request to another origin blocked); `offline.spec`
also checks that the standalone script contains no server call.

Rationale: The vault is local, so the board needs nothing else. The standalone board keeps
nothing to host and nothing that stops working when the internet does. The hosted mode exists
only because phone browsers cannot open a folder; keeping it one process with no other data
keeps it as easy to throw away as the page.

### V. Nothing Leaves the Home Network

- The board MUST NOT send ticket content, file names, or any data about the owner or their use of the
  board anywhere: no telemetry, analytics, error reporting or update checks.
- The standalone page MUST make no network request. The hosted page MAY talk only to the hosted
  process that served it. The hosted process MAY open outbound connections only to the vault's
  git repository on the home network's git server, to fetch and push; nothing else.
- Adding any other network call requires an amendment to this constitution.

Enforced by: `offline.spec` and the browser-test harness (any request to another host fails the
test); hosted mode: the same harness in the `hosted` project blocks the page's requests to any other
origin, and `check-deployment` (with `check-deployment.test`) fails when the server bundle contains
an outbound call, and when the stack's repository is not on the home git server; `git-vault.test`
(the clone only fetches and pushes to its one remote, never forces).

Rationale: Tickets hold private plans and notes. With no calls beyond the home network there is
nothing to leak and nothing to audit.

### VI. Built for One Person

- The board serves one user with a small vault (hundreds of tickets, not hundreds of
  thousands). Designs MUST target that scale; Principle VII decides how simple each change is.
- The board MUST NOT include accounts, sign-in, sharing, permissions, multi-user collaboration
  or real-time sync. Sharing happens through the vault (Obsidian Sync, git), outside the board.

Enforced by: review.

Rationale: Complexity built for users and volume that will never exist costs time and adds
failure modes.

### VII. Simplicity (non-negotiable)

- Before adding code, components or dependencies, work MUST stop at the first rung that works:
  1. Does it need to exist?
  2. Does the codebase have it?
  3. Does the standard library have it?
  4. Does the native platform (the browser) have it?
  5. Does an already-installed dependency have it?
  6. Can it be one line?
  7. Only then: the minimum new code.
- These MUST NOT be simplified away: validation of what is read from the vault, error handling
  that prevents data loss (Principle III), accessibility basics (at least no serious or critical
  axe violation; cards and columns usable by keyboard), and anything in a feature's spec.md.
- A deliberate shortcut MUST be marked in the code with a comment of the form
  `// shortcut: <limit>, <upgrade trigger>`.

Enforced by: review; `a11y.spec` (axe, light and dark, reduced motion); `/ponytail-debt` lists
every marked shortcut.

Rationale: Code that is not written cannot break, and code that reuses what exists stays small
enough for one person to keep in their head. The things never simplified away are what protect
the owner's notes and what they asked for.

### VIII. Every Change Is Tested

- Every change that alters behavior MUST ship with automated tests for that behavior in the same
  change. A bug fix MUST include a test that fails without the fix.
- The logic that reads and writes ticket files MUST have tests: frontmatter parsing and writing,
  the round trip of Principle II, conflict detection of Principle III.
- Tests MUST run without network access and MUST use a synthetic fixture vault committed to the
  repository, never the owner's real vault. The hosted mode's file reading and writing, its write
  confinement and its conflict detection MUST be tested like the standalone board's.
- One local command MUST run the same build and tests as the pipeline. They MUST pass before a
  change is pushed; a change with failing, skipped-without-reason or deleted-to-pass tests MUST
  NOT be merged.
- What cannot be tested automatically (for example the folder-permission prompt of a real
  browser) MUST have its manual check written in the pull request.

Enforced by: `npm run verify` (typecheck, unit tests, build, browser tests in the `desktop`,
`hosted` and `phone` projects), run locally, as the first stage of the local pipeline, and on
pull requests on GitHub; the deployment check runs as its own step of the delivery pipeline
(Principle IX); review for tests shipping with the change.

Rationale: The board writes into the owner's notes. Tests are the only safety net between a commit and
a damaged vault.

### IX. Private by Default

Tickets hold private plans, and the hosted board can change and delete files in the vault. A
hosted deployment MUST therefore be closed by default and opened only deliberately.

- A hosted deployment MUST be reachable only from the owner's private network: the home network, and
  from outside only through a private tunnel or VPN into it. It MUST NOT be published to the
  internet. Being on that network is the access control; Principle VI's "no sign-in" stands.
- The control MUST be enforced before any ticket content is delivered, by the network boundary.
  Hiding content in the page or its script MUST NOT be treated as protection.
- That the deployment is reachable only from the private network MUST be confirmed, not assumed,
  and the confirmation MUST be recorded with the deployment (see Deployment Target).
- If a hosted deployment becomes reachable from the internet, it MUST stop serving until the
  exposure is closed. When it is unclear whether a target is reachable from the internet, it MUST
  be treated as reachable.
- Traffic between a device and the hosted board MUST be encrypted (TLS at the home network's
  front door).

Enforced by: `deploy/deployment-record.yml` and `scripts/check-deployment.ts` (tested by
`check-deployment.test`), run by the delivery pipeline before every deployment: the control must be
`private-network`, the evidence filled in, and the stack must publish no port; review.

Rationale: Taken from the owner's other self-hosted apps: one rule for
every private app on the home network, so approving a deployment never quietly decides its
privacy.

### X. Private Data Stays Local

The code is public; everything private about the owner, their vault and their home network stays on the
local git server.

- The repository `kanban-board` on the local git server is the one source of truth and holds
  everything, private parts included. Development, review, merging, versioning and releasing happen
  there. GitHub receives only released versions, pushed by the release pipeline: one commit per
  version holding the public selection, its tag, and the release's artifacts. Nothing is committed,
  merged or released directly on GitHub.
- Private data MUST NOT leave the local git server. Private data is: the owner's vault and anything from
  it; addresses, host names, ports and network and service names of the home network; URLs of
  private repositories; certificates of the home network's authorities; deployment records;
  credentials, tokens and keys; personal data about the owner beyond the public author identity (the
  GitHub user `ddvogt`); and the local repository's history and commit messages.
- What is published is a selection: only the files needed to build, test and use the board, plus
  the license and the public documents, listed in one committed list. A file is private unless the
  list names it. A file the list names MUST contain no private data; code that needs a private
  value MUST read it from configuration.
- Container images built for the home network MUST stay in the home network's registry; no image
  is published.
- The release pipeline MUST check every file, commit message and artifact it is about to publish for
  private data, and MUST publish nothing when it finds any.
- A change proposed on GitHub MUST be taken into the local repository and reviewed, tested and
  merged there, keeping its author; it reaches GitHub with the next release, which credits it.

Enforced by: `.gitea/publish/public-files` (the selection), `scripts/release/select-public.ts`
(`select-public.test`) and `scripts/release/check-private.ts` with `.gitea/publish/private-patterns`
(`check-private.test`), run by `scripts/release/publish.ts` before anything is pushed (`publish.test`);
review of every change to a file the selection names.

Rationale: Publishing the code must not publish the home network. One repository keeps the owner's work
in one place; publishing only a named selection, checked before every release, means a file is
private until someone deliberately makes it public.

## Platform Constraints

- Standalone: reading and writing the vault from a page with no backend depends on the browser's file access
  (the File System Access API, or what replaces it). The supported browsers MUST be named in an
  ADR by the first feature plan. In a browser that cannot write files, the board MUST say so
  rather than appear to save.
- Standalone: folder access MUST be granted by the owner through the browser's own picker. The board MAY ask for
  the vault folder, because it needs the vault name (to open tickets in Obsidian) and the path of
  its settings file; it MUST NOT ask for anything beyond the vault. Writes stay confined as
  Principle III says, whatever the grant covers.
- Hosted: the vault repository and branch MUST be named in the committed deployment definition;
  the page MUST NOT choose or change them. If the repository cannot be cloned at first start, the
  process MUST fail loudly rather than serve an empty or partial board. Writes stay confined as
  Principle III says; a change that collides with another device's commit to the same file is
  refused like any other conflict. "Save anyway" (Principle III) adds a new commit on top; the push
  is never forced.
- The owner's real vault, its contents, and personal file names MUST NOT be committed to any
  repository of the board, public or private (Principle X).

Enforced by: `docs/adr/0001-browser-file-access.md`; `open-board.spec` (an unsupported browser
gets only the warning); `vault.test` (writes stay confined whatever the grant). Committed content:
review.

## Deployment Target

Hosted mode is deployed like every other web app on the owner's home network (taken from the owner's other apps
and worktime-tracker). Which host and port are decided by the feature that adds the deployment;
whatever they are, the deployment MUST satisfy:

- It MUST be one self-contained process in one container, with no companion database or service
  (Principle IV).
- It MUST be expressed as committed definitions (image build, runtime stack, delivery workflow), so
  the deployed shape is reviewable as a diff and reproducible from the repository alone, never
  configured or changed through a management interface. These definitions are private
  (Principle X) and are not published.
- It MUST carry a committed deployment record naming its target address and the access control of
  Principle IX, with the evidence that the target is reachable only from the
  private network, re-confirmed whenever the target changes.
- It MUST sit behind the home network's TLS front door and publish no plaintext port of its own.
- Every image MUST be identified by the full commit it was built from. A deployment MUST name that
  exact revision, never a moving label such as `latest`, so "what is running" has one answer. The
  image currently deployed MUST stay available as the rollback target.
- The vault MUST stay outside the image: the process clones its repository into a volume at run
  time; no deployment step MAY create, migrate, wipe or rewrite the repository. A repository that
  cannot be cloned MUST fail the process loudly.
- Credentials, tokens and keys MUST NOT be committed; they live in the pipeline's secret store.

Enforced by: `scripts/check-deployment.ts` over `deploy/compose.yml`, `deploy/deployment-record.yml`
and `deploy/caddy-<port>.conf` (image tag never `latest`, no `ports:`, the shared Docker network, the
repository is on the home git server and matches the record, its token never committed, the clone
in a named volume); review against this section for every change to a
deployment definition.

## Delivery Workflow

- Production is built and deployed only by the CI/CD pipeline, started by a change landing on
  `main`. Nothing is built on the serving host or a workstation for production, and the deployed
  stack MUST NOT be changed by hand; a hotfix is a commit like any other.
- Every delivery MUST run build, test, deploy, in that order. `npm run verify` is the test step; if
  build or test fails, nothing is published or deployed.
- After deploying, the pipeline MUST verify within a fixed deadline that the expected revision is
  running and healthy, and report which revision it delivered or why not. If the new version
  cannot run, it MUST return to the previous image automatically; a failure the previous version
  would hit the same way (an unreadable vault) MUST fail the run without rolling back.
- Changes to a deployment definition MUST also verify the Deployment Target section and the
  access control of Principle IX.
- Versions are made only by the local pipeline, when a merge to `main` changes code. The version
  (semver, from the v1.0.0 baseline) follows from the merged commits' Conventional Commit types;
  nobody sets or tags a version by hand. A merge that changes only docs, tests, CI or specs makes
  no version.
- A release carries the source at its tag and the built `dist` artifacts. It is created on the local
  git server and then on GitHub, and the same version MUST have byte-identical artifacts in both.
  A release that fails part-way MUST be safe to run again.
- Review MUST reject: untested behavior changes, a manual or out-of-pipeline deployment step, a
  committed secret, a deployment naming a moving image label, a hosted deployment without a
  confirmed private-network record, a version set by hand, and private data in a file the public
  selection names.

Enforced by: `.gitea/workflows/deliver.yml` (seven stages, health verdict on `/api/health`, rollback
to the previous tag) and `docs/adr/0003-hosted-mode.md`; its `release` job
(`scripts/release/next-version.ts`, `release-notes.ts`, `pack.ts`: `next-version.test`,
`release-notes.test`, `pack.test`) and `publish` job (`publish.test`), `docs/adr/0006-versions-and-public-releases.md`;
review.

## Development Standards

- An architecturally significant decision MUST be recorded as an Architecture Decision Record
  (ADR) in Markdown, in one directory the README names, before or with the change that
  implements it. Significant means: adding, removing or replacing a dependency or runtime;
  changing the ticket file format or folder layout; changing how the board reads or writes the
  vault; changing supported browsers; changing the hosted deployment's target or access control; or
taking an exception to this constitution.
- Each ADR MUST record its status, context, decision, the alternatives rejected and why, and the
  consequences accepted. An accepted ADR MUST NOT be rewritten; a new ADR supersedes it. ADRs are
  published (Principle X): they MUST hold no private value, and replacing one with a neutral term
  ("the user", "a reverse proxy") does not count as rewriting.
- The ticket file format (frontmatter keys and their meaning) MUST be documented in the
  repository, so a ticket can be written by hand in Obsidian. Changing it in a way that existing
  tickets no longer load MUST ship with a migration that the owner starts and that follows
  Principle III.
- Commit messages on `kanban-board` MUST follow Conventional Commits (`feat`, `fix`, `perf`, `docs`,
  `test`, `ci`, `chore`, …; `!` or a `BREAKING CHANGE` footer for a breaking change), because
  versions are derived from them. Commits made from outside contributions are held to the same
  format.

Enforced by: review; commit format: `scripts/check-commits.ts` in `npm run verify` and on every pull
request (`check-commits.test`).

## Governance

- This constitution takes precedence over other practices.
- Every implementation plan MUST include a check against this constitution, and any deviation
  MUST be justified in the plan and recorded as an ADR.
- The owner approves amendments.
- Every principle and section MUST say what enforces its rules (an "Enforced by" line naming
  tests or checks), or that a rule rests on review only. An amendment that adds a MUST MUST name
  its check, or replace an existing rule. Where an "Enforced by" line describes a test that does
  not exist yet, the feature plan that first touches that rule MUST create it and name its file
  here in a PATCH amendment.
- This file keeps only the latest Sync Impact Report. When an amendment replaces it, the old
  report moves to the top of `constitution-history.md`, with the reasoning behind it.
- Versioning follows MAJOR.MINOR.PATCH:
  - MAJOR: a principle is removed or redefined.
  - MINOR: a principle or section is added or materially expanded.
  - PATCH: clarifications and wording.

**Version**: 3.0.2 | **Ratified**: 2026-12-12 | **Last Amended**: 2026-12-18
