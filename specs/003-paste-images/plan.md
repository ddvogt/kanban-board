# Implementation Plan: Paste Images and Documents into the Description

**Branch**: `003-paste-images` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-paste-images/spec.md`

## Summary

Pasting or dropping an image or document into the description inserts `![[Pasted image <time>.png]]` or
`[[<name>.pdf]]` and keeps the file in the panel. Save writes these attachments into the ticket folder,
then the ticket. The `Vault` class gains three byte operations (`readAttachment`, `createAttachment`,
`moveAttachment`) next to its text ones; the hosted board runs the same three through the existing
`POST /api/vault`, so confinement, the write lock and git pushes are shared. Preview shows image embeds as
pictures and document links as links that open in a new tab or download. A refused save keeps the panel
open and offers "Save anyway". Deleting or archiving moves a ticket's attachments along, and the undo
history learns these moves.

## Technical Context

**Language/Version**: TypeScript 7; browser ES2022 (page), Node 24 (server and build)

**Primary Dependencies**: none new

**Storage**: attachment files directly in the ticket folder; `.trash/` and `Archive/` after a delete or archive

**Testing**: vitest (unit), Playwright projects `desktop`, `hosted`, `phone`; `npm run verify`

**Target Platform**: standalone in desktop Chrome/Edge; hosted also in phone browsers

**Project Type**: web app, one repository: static page (two builds) plus one small Node server

**Performance Goals**: a 5 MB image in Preview in < 1 s, saved in < 5 s on the home network (SC-004)

**Constraints**: 10 MB (10 × 1024 × 1024 bytes) per file; standalone makes no request; hosted talks
only to its own origin; no reading of attachments when the board loads (SC-005)

**Scale/Scope**: one user, hundreds of tickets, about a hundred attachments

## Constitution Check

*GATE: passed before Phase 0 research; re-checked after Phase 1 design (below).*

| Principle / section | How the plan satisfies it | Status |
|---|---|---|
| I. Vault is the source of truth | Attachments are files in the vault; unsaved ones live only in the open panel, like unsaved text | Pass (2.2.0) |
| II. Readable in Obsidian | Plain `![[image]]` and `[[document]]` references, readable file names, no encoded data in the ticket; `setFields` still changes only what differs | Pass |
| III. Never lose a note | `check()` confines attachments as it does tickets; they are only created or moved, never overwritten; "Save anyway" is a compare-and-write against the refused version | Pass (2.2.0) |
| IV. Offline standalone, one hosted mode | Same `Vault` code in both; no new endpoint or process | Pass |
| V. Nothing leaves the home network | Preview loads only through the vault; web images stay text. A document opens from the page's own copy | Pass |
| VI. Built for one person | No gallery, no clean-up tool | Pass |
| VII. Simplicity | No dependency; the paste and drop events, object URLs and base64 are the platform's | Pass |
| VIII. Every change is tested | Tests per story below, run against both boards | Pass |
| IX. Private by default | Access control unchanged; the page policy widens only by `img-src blob:` (pictures the page made itself). File types that can run scripts (HTML, SVG) are refused, so a document can never act as the board | Pass |
| Development Standards | ADR 0004 records attachments in the ticket folder and "Save anyway" | Pass |

**Post-design re-check**: no new violation. Principle III's "Enforced by" line gets the test names
in a PATCH amendment during implementation.

## Project Structure

### Documentation (this feature)

```text
specs/003-paste-images/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ui.md            # paste, Preview, refused save
│   └── vault-attachments.md  # the three attachment operations, page and server
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── attachments.ts            # NEW: accepted types, size limit, file names, references in a text
├── vault.ts             # + readAttachment, createAttachment, moveAttachment; a failed create leaves no empty file
├── remote-vault.ts      # + the same three over POST /api/vault (base64)
├── history.ts           # undo step also holds attachment moves
├── markdown.ts          # references to attachments become placeholders that Preview fills
├── panel.ts             # paste and drop, pending attachments, Preview pictures and document links, "Save anyway", no second save while saving
├── main.ts              # store attachments before the ticket, refused save, attachments follow delete and archive
├── index.html           # "Save anyway" button
├── styles/board.css     # pictures fit the panel
└── server/
    ├── handler.ts       # + three operations; 1 MB limit stays for text, 14 MB for createAttachment
    ├── main.ts          # body limit, UTF-8 decoding across chunks, img-src policy
    └── node-dir.ts      # files as bytes

tests/
├── unit/attachments.test.ts                         # NEW
├── unit/{vault,node-dir,server-handler,remote-vault,git-vault,history,markdown}.test.ts   # extended
├── unit/fake-fs.ts                             # bytes
├── e2e/attachments.spec.ts                     # NEW: stories 1 to 3
├── e2e/attachment-move.spec.ts                      # NEW: story 5
└── e2e/edit.spec.ts                            # story 4; its "refused" test changes

docs/adr/0004-attachments-in-the-ticket-folder.md    # NEW
```

Also amended, so the specs match the board: 001 `spec.md` (FR-004, FR-022, FR-032, FR-042) and
`contracts/ui.md`; 002 `contracts/vault-api.md`; ADR 0002's format reference in the README if it
names the folder's content.

**Structure Decision**: one new module for the rules the page and server share. Everything else extends
the file that already owns the job.

## Phases (for /speckit-tasks)

1. **Foundation**: `attachments.ts`; byte operations in `Vault`, `node-dir`, `handler`, `RemoteVault`;
   the first two fixes of research R9.
2. **Paste, drop and store** (US1, FR-018): ready to use on its own.
3. **Preview pictures** (US2).
4. **Documents** (US3): document types and names, links that open or download.
5. **Refused save and "Save anyway"** (US4): independent of 2 to 4.
6. **Attachments follow their ticket** (US5): `moveAttachment` callers and undo.
7. **Close**: ADR 0004, PATCH amendment, amended specs, quickstart, `npm run verify`.

## Complexity Tracking

None.
