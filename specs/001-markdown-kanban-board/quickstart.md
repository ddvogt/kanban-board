# Quickstart: Markdown Kanban Board

How to build, run and check the feature end to end. Formats: [contracts/](contracts/); entities:
[data-model.md](data-model.md).

## Prerequisites

- Node.js 24 (as in the owner's other repos), desktop Chrome or Edge.
- `npm install` once, `npx playwright install chromium` once.

## Build and open

```sh
npm run build          # writes dist/index.html, dist/board.js, dist/board.css
open -a "Google Chrome" dist/index.html
```

If the folder picker does not appear on `file://` (see research R3), use
`npx serve dist` and open the printed `http://localhost` address instead.

## Automated checks (one command, Principle VIII)

```sh
npm run verify         # typecheck, unit tests, build, browser tests (network blocked, axe)
```

Expected: all pass, and the network guard reports zero outbound requests.

## Manual validation (write results in the pull request)

Use a copy of a vault, or the fixture vault in `tests/fixtures/vault/`, never the real vault for
the first run.

1. **Open** (US1): select the vault → board with four columns, each with P0/P1/P2 sections; `Kanban/kanban-settings.json` and
   `Kanban/Tickets/` exist. Reload → the board opens by itself, or "Reopen <vault>" opens it
   with one click when the browser asks for access again (SC-001).
2. **Create** (US3): New ticket, Title "Fix login redirect after password reset", Requester
   "Anna", State Doing → `Kanban/Tickets/0001 Fix login redirect after password reset.md`
   exists; open it in Obsidian: Properties show id, title, requester, created, due,
   state, order, tags (SC-003).
3. **Drag** (US2): drag a card between two others in another column → colored line at the gap
   during drag; after drop and reload it is there; only that file changed (`git diff` in the
   vault, or the file's modified time).
4. **Cancel**: start a drag, press Escape → no file changed.
5. **Conflict**: open a ticket in Obsidian, change `due`, save; switch
   back to the board → card shows the new due date (refresh on focus). Then, to force a conflict,
   edit the file in Obsidian while the board's side panel is open, save in the panel → refused
   with a message; Obsidian's edit is intact (SC-005).
6. **Edit** (US4): change only the due date of a ticket with extra properties and wikilinks →
   `git diff` shows only the `due` line.
7. **Offline** (SC-006): turn off Wi-Fi, reload, repeat steps 2–3.
8. **Keyboard**: Tab to a card, Space, → → ↓, Enter → card moved, announcements read.
9. **Design** (SC-007): compare with money-tracker in light and dark mode.
10. **Obsidian** (R11): in Obsidian, create a Base on `Kanban/Tickets` grouped by `state` with the
    Kanban layout (if available in your version) and note whether it is enough for in-Obsidian use.
