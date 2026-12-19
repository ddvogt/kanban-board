# Implementation Plan: Year/Month Folders for Tickets

**Branch**: `004-year-month-folders` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-year-month-folders/spec.md`

## Summary

A ticket's `fileName` becomes its path relative to the ticket folder (`2026/12/0042 Fix login.md`, or just
the name when it lies flat). `Vault.list` returns such paths, and the write check allows exactly one
`<year>/<month>` level in the ticket folder and in `Archive/`. Almost all code that joins folder and
`fileName` then works unchanged. Attachments are found by name through one new listing. The migration plans
its moves in the page and sends them in groups of 50 to one new vault operation, `moveFiles`; the hosted
board turns each group into one commit and one push. Undo sends the same groups backwards.

## Technical Context

**Language/Version**: TypeScript 7; browser ES2022 (page), Node 24 (server and build)

**Primary Dependencies**: none new

**Storage**: Markdown and attachment files in the vault; the layout is in [data-model.md](data-model.md)

**Testing**: vitest (unit), Playwright projects `desktop`, `hosted`, `phone`; `npm run verify`

**Target Platform**: standalone in desktop Chrome/Edge; hosted also in phone browsers

**Project Type**: web app, one repository: static page (two builds) plus one small Node server

**Performance Goals**: 500 tickets and 100 attachments migrated in < 2 min (SC-005); board load at most
10% slower over 24 months (SC-004)

**Constraints**: every file exists in full somewhere at every moment; nothing is overwritten; commits are only
added; standalone makes no request

**Scale/Scope**: one user, hundreds of tickets, about a hundred attachments, a few years of months

## Constitution Check

*GATE: passes with the amendment below, which the owner approved on 2026-12-16; task T001 writes it into the constitution.*

| Principle / section | How the plan satisfies it | Status |
|---|---|---|
| I. Vault is the source of truth | The folder is derived once from `created` and never read back as data; no setting, no index file | Pass |
| II. Readable in Obsidian | File names, texts and references stay byte for byte; `moveFiles` copies bytes | Pass |
| III. Never lose a note | Copy, then remove; a taken name or changed text is refused and named; starts only after the dialog | Pass (2.4.0): subfolders of `Archive/` |
| IV. Offline standalone, one hosted mode | `moveFiles` is a `Vault` method that both boards run; commits only added | Pass |
| V. Nothing leaves the home network | No new connection | Pass |
| VI. Built for one person | No setting for the layout, no browsing by month | Pass |
| VII. Simplicity | One new module, two new vault operations; the per-file operations are too slow when hosted (research R4) | Pass |
| VIII. Every change is tested | Tests per story below, against both boards | Pass |
| IX. Private by default | Unchanged; `moveFiles` accepts only moves between a folder and its own month folders | Pass |
| Development Standards | ADR 0005 records the layout; the migration is started by the owner; old flat tickets keep loading | Pass |

### Amendment 2.4.0 (MINOR, approved by the owner 2026-12-16)

Principle III, first bullet. Only the bold words are new:

> … directly inside the vault's trash folder `.trash/` (deleted tickets) or its `Archive/` folder
> (archived done tickets)**, in `Archive/` also inside its month folders `<year>/<month>/`. Inside the ticket
> folder and inside `Archive/`, the board MAY move tickets and the images and documents they refer to into
> these month folders and back, when the owner starts it.**

The "Enforced by" line changes "the top level of `.trash/` and `Archive/`" to "the top level of `.trash/`, and
`Archive/` with its month folders", and adds `months.test` and `migrate.spec`.

**Post-design re-check**: no further violation.

## Project Structure

### Documentation (this feature)

```text
specs/004-year-month-folders/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ui.md             # button, dialog, progress, result
│   └── vault-months.md   # changed list and paths; listAttachments, moveFiles
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── months.ts         # NEW, pure: month of a date, base name, finding an attachment, planning the moves
├── vault.ts          # check() allows month folders; list() reads them; + listAttachments, moveFiles
├── remote-vault.ts   # + listAttachments, moveFiles
├── ticket.ts         # title fallback uses the base name; + type
├── order.ts          # ties compare base names first, so moving never reorders cards
├── history.ts        # + a group of moves as an undo entry
├── main.ts           # new tickets, attachments and archiving use month folders; leftover copies; migration
├── index.html        # "v1.1 migration" button, status bar
├── styles/board.css  # its list of files
└── server/
    ├── handler.ts    # + the two operations
    └── git-vault.ts  # commitAndPush takes several paths; no directory-rename guessing

tests/
├── unit/months.test.ts                                # NEW
├── unit/{vault,remote-vault,server-handler,git-vault,history,order,ticket-parse}.test.ts   # extended
├── e2e/months.spec.ts                                 # NEW: story 1
├── e2e/migrate.spec.ts                                # NEW: story 2
├── e2e/scale.spec.ts                                  # + 24 months; migration of 500 + 100 files
└── e2e/{create,attachments,attachment-move,archive,undo,…}.spec.ts   # new files are now in month folders

docs/adr/0005-year-month-folders.md                    # NEW, amends ADR 0002 and 0004
docs/ticket-format.md, README.md                       # layout, migration
```

Also amended, so the specs match the board: 001 `spec.md` (where a new ticket and an archived ticket go),
002 `contracts/vault-api.md`, 003 `spec.md` (FR-004, FR-006, FR-014) and `contracts/vault-attachments.md`.

**Structure Decision**: the rules about months and the planning of moves are one pure module that the page and
the server share. Everything else extends the file that already owns the job.

## Phases (for /speckit-tasks)

1. **Gate**: amendment 2.4.0 (approved) into the constitution; ADR 0005.
2. **Foundation**: `months.ts`; `check`, `list`, `listAttachments` in `Vault`, `handler`, `RemoteVault`.
3. **The board works with month folders** (US1): identity and order, create, attachments, delete, archive,
   undo. Can be delivered alone.
4. **Migration** (US2): `moveFiles` and the grouped commit, plan, button, dialog, progress, result, undo.
5. **Close**: docs, constitution and amended specs, `npm run verify`, quickstart on a copy of the vault.

Phase 3 must be live on the hosted board, and the standalone board rebuilt, before the owner migrates the real vault.

## Complexity Tracking

None.
