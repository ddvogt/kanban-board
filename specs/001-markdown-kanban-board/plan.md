# Implementation Plan: Markdown Kanban Board

**Branch**: `001-markdown-kanban-board` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-markdown-kanban-board/spec.md`

## Summary

A static page (one HTML file, one classic script, one stylesheet) that the owner opens in Chrome or
Edge, offline. It asks for their Obsidian vault through the browser's folder picker, reads
`Kanban/kanban-settings.json` and the ticket files in `Kanban/Tickets/`, and shows them as cards
in four columns, each split into shaded P0/P1/P2 sections from `priority/pN` tags. Dragging
(mouse or keyboard) writes the ticket's `state`, a fractional `order` and, across sections, its
priority tag; a side panel creates and edits tickets named `NNNN <short title>.md`. Cards fold; a
foldable left sidebar searches and filters. Every write
is a line splice of only the changed keys, preceded by a check that the file still has the text
last read. Styling copies the shared tokens of the owner's other apps. The Obsidian integration
research is in [research.md](research.md) R11.

## Technical Context

**Language/Version**: TypeScript 5.9, compiled and bundled by esbuild to one ES2022 classic script

**Primary Dependencies**: `yaml` (runtime, parse only); dev: `esbuild`, `typescript`, `vitest`,
`@playwright/test`, `@axe-core/playwright`

**Storage**: Markdown and JSON files in the owner's Obsidian vault via the File System Access API;
IndexedDB only for the remembered folder handle

**Testing**: vitest (unit, in-memory fake file handles); Playwright + axe in Chromium with an OPFS
fixture vault and all non-local requests blocked (research R12)

**Target Platform**: Desktop Chrome and Edge, current versions; page opened from `file://`
(fallback: any local static server) — research R2, R3

**Project Type**: Static single-page web app, no backend

**Performance Goals**: 500 tickets load in < 3 s; drag highlight follows the pointer every frame
(SC-002)

**Constraints**: Offline, zero network requests, no server, writes confined to settings file and
ticket folder, byte-for-byte preservation of untouched content

**Scale/Scope**: One user, one board per vault, up to ~500 tickets, one page with a sidebar and a side panel

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How the design complies | Check |
|---|---|---|
| I. Vault is source of truth | Tickets, columns, order, counter all in vault files; IndexedDB holds only the folder handle. Refresh on focus shows Obsidian edits. | Pass |
| II. Readable in Obsidian | Frontmatter with Properties types; readable file names; line-splice writes keep other keys and body byte for byte (R5). | Pass |
| III. Never lose a note | Writes only settings file + ticket folder, `.obsidian` refused; text-compare before write (R6); swap-file writes (R1); no rename, no delete; unreadable files never written. | Pass |
| IV. Offline, no backend | Static files, `yaml` bundled, no CDN, opened from `file://` (R3). A localhost static server is only a fallback for opening and is allowed by IV. | Pass |
| V. Nothing leaves the device | No network calls; `obsidian://` is a local URI scheme, not a network request. Browser tests fail on any request. | Pass |
| VI. Built for one person | No accounts or sync; one board per vault. | Pass |
| VII. Simplicity | No UI framework, native drag events, a plain side panel, one runtime dependency already used by the owner's other apps. | Pass |
| VIII. Every change is tested | Unit + browser tests on synthetic fixture vault; `npm run verify` runs everything; manual checks listed in quickstart. | Pass |
| Platform Constraints | Supported browsers named in ADR 0001 (R2); unsupported browsers get a clear screen. Asking for the vault folder is allowed since constitution 1.0.1 (vault name and settings path); writes stay confined to the settings file and ticket folder (Principle III, FR-004, tested in T009). Recorded in ADR 0001. | Pass |
| Development Standards | ADR 0001 (browser access, opening from `file://`, vault-wide grant) and ADR 0002 (ticket file format) written with the first implementation; `docs/ticket-format.md` from [contracts/ticket-file.md](contracts/ticket-file.md). | Pass |

**Post-design re-check**: Pass. No violations; Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/001-markdown-kanban-board/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ticket-file.md
│   ├── settings-file.md
│   └── ui.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── index.html           # shell: screens from contracts/ui.md
├── main.ts              # startup: browser check, open/reopen vault, refresh on focus
├── vault.ts             # the only module touching files: pick, remember, list, read, writeIfUnchanged, createNew
├── settings.ts          # load, validate, default, bump lastTicketNumber
├── ticket.ts            # parse frontmatter, splice-write, file name, next number
├── order.ts             # sort, place between neighbours, renumber
├── board.ts             # render columns/cards, mouse + keyboard drag, highlight
├── panel.ts             # side panel: create/view/edit form
├── filter.ts            # search and filters (pure)
└── styles/
    ├── tokens.css       # copied from money-tracker shared tokens (R10)
    └── board.css

tests/
├── unit/                # ticket, order, settings, vault (fake handles)
├── e2e/                 # board, drag, create, edit, conflict, offline, a11y
└── fixtures/vault/      # synthetic vault: settings + tickets incl. hand-written, unknown-state, broken

docs/
├── ticket-format.md
└── adr/
    ├── 0001-browser-file-access.md
    └── 0002-ticket-file-format.md

scripts/build.mjs        # esbuild bundle + copy index.html and CSS to dist/
dist/                    # build output, git-ignored
```

**Structure Decision**: Single project, flat `src/` of one module per concern; `vault.ts` is the
only file-system boundary so an Obsidian plugin could swap it later (R11 option D).

## Complexity Tracking

No constitution violations to justify.
