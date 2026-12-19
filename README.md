# Kanban Board

A Kanban board over Markdown tickets in an [Obsidian](https://obsidian.md) vault. Each ticket is one Markdown
file with Obsidian properties, and every change on the board is written straight back to that file. It runs
two ways:

- **Standalone**: one page in a desktop browser, offline, with no server. It reads and writes the vault
  folder directly.
- **Hosted**: a small Node server for phones and other devices on your own network. It keeps its own git
  clone of your vault repository and commits and pushes every change.

The board shows its version next to the vault's name.

Why it exists: to organize day-to-day work without leaving Obsidian's links, tags and search behind, and to
give agents a clean interface to the same work: plain files. See [the introduction](docs/introduction.md).

![The board: Backlog, Doing, Review and Done, each split into P0, P1 and P2, with filters on the left](docs/images/board.png)

Each card shows its priority, number, tags, requester, due date and checklist progress. Drag a card to move it,
or use its arrows; filter by priority, requester or tag on the left; search with `/`.

![A ticket open in the side panel: title, column, priority, requester, dates, tags and a Markdown description](docs/images/ticket.png)

Click a card to edit it in the side panel. The description is Markdown, with checklists, images and documents.

| Dark theme | On the phone |
|---|---|
| <img src="docs/images/board-dark.png" alt="The board in the dark theme" width="480"> | <img src="docs/images/phone.png" alt="The board on a phone: one column at a time" width="180"> |

The pictures use made-up tickets; `npm run screenshots` makes them again.

## Requirements

- Standalone: desktop **Chrome or Edge** (the only browsers that let a page write a local folder).
- Hosted: Node.js 24, and a git repository holding your vault.
- To build: Node.js 24.

## Download

Each [release](https://github.com/ddvogt/kanban-board/releases) has three archives, checked by `SHA256SUMS`:

- `…-standalone.tar.gz`: `dist/`, the standalone page
- `…-hosted.tar.gz`: `dist-hosted/`, the page the server serves
- `…-server.tar.gz`: `dist-server/`, the server

The server needs both `dist-hosted/` and `dist-server/`, side by side. How versions are made and what a release
holds: [docs/releasing.md](docs/releasing.md).

## Build and open

```sh
npm ci
npm run build
open -a "Google Chrome" dist/index.html
```

Press **Select vault** and choose your Obsidian vault. On later visits and reloads
the board opens by itself while the browser still grants access; otherwise **Reopen <vault>** needs one
click. The folder button right of the vault's name opens another vault. If the picker does not open from the
file, serve the folder instead: `npx serve dist` and open the printed `http://localhost` address.

The board creates `Kanban/kanban-settings.json` (columns, ticket folder, ticket counter) and keeps
tickets in `Kanban/Tickets/`, in a folder per year and month (`2026/12`) of their created date. Change columns by editing the settings file and reloading. The default
columns are Backlog, Doing, Review and Done; each is split into P0, P1 and P2 sections, and each card
carries its priority as a chip: P0 orange, P1 blue, P2 grey. A ticket's priority is its tag `priority/p0`, `priority/p1` or `priority/p2`
(none = P2).

## Use

- **Move**: drag a card into any column; a colored line shows where it will land. Another column keeps
  the priority; dropping into another section of the same column changes the priority tag. The arrows on a card (on hover) move it
  to the previous or next column, same priority; the check between them moves it straight to Done. Keyboard: focus a card, Space,
  arrow keys, Enter (Escape cancels).
- **Fold**: « in a column header folds it a step, » unfolds it: full cards, one line per card, then
  a narrow strip of ticket numbers. Done starts at one line per card; the board remembers each column.
- **Create / edit**: "New ticket", or click a card; the ticket opens in a side panel that floats over the board and goes away when closed; pinned, the panel stays docked beside the board, greyed out while no ticket is open. A click on the board closes the ticket. Files are
  named `0042 Short title.md` and never renamed, so links from other notes keep working.
- **Images and documents**: paste them into the description or drag them onto it (up to 10 MB each). They are
  stored next to the ticket when you save. The description shows formatted, with its images, until you click into it to edit; a click on a document opens it (PDF, text,
  CSV) or downloads it (Office, OpenDocument, RTF). Deleting or archiving a ticket takes its files along, and
  removing a file's name from the description moves the file to the trash, unless another ticket uses it.
  Undo brings it back.
- **Search and filter**: the left sidebar searches number, title, requester, tags and description,
  and filters by priority and requester. « folds it away, » brings it back.
- Edits made in Obsidian show when you switch back to the board's tab, or with **Refresh**. The board
  never overwrites a file that changed since it read it; it tells you instead. If that happens while you
  edit, your text stays open and **Save anyway** replaces the other version (Undo brings it back).
- **Undo / Redo** (the arrow icons either side of + in the middle of the header, or Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z) take back the
  board's last change: a move, an edit, a new ticket, a delete or an archive. A file changed in Obsidian
  since is left alone.
- **Archive** (the box icon next to Refresh) moves Done tickets whose file has not changed for over
  30 days to the vault's `Archive` folder, also sorted by year and month, after the same confirm dialog as Delete. Undo puts them back.

## Run the hosted board

```sh
npm run build
VAULT_DIR=/srv/vault GIT_REPO_URL=https://git.example.org/me/vault.git GIT_USER=me GIT_TOKEN=… \
  node dist-server/server.js
```

| Variable | Meaning |
|----------|---------|
| `VAULT_DIR` | Where the vault lives (default `/vault`). Without `GIT_REPO_URL` the server works on this folder as it is. |
| `GIT_REPO_URL` | The vault's git repository. The server clones it into `VAULT_DIR`, then commits and pushes every change before the board says it is saved. It never force-pushes: if another device changed the same ticket first, the save is refused and **Save anyway** replaces their version. |
| `GIT_BRANCH` | Branch to use (default `main`). |
| `GIT_USER`, `GIT_TOKEN` | Credentials for the repository; the token is sent as a header, never put in the URL. |
| `GIT_CA_CERT` | A CA certificate file, for a git server with its own certificate authority. |
| `VAULT_NAME` | The name shown in the header (default: the folder's name). |
| `PORT` | Port to listen on (default `3009`). |

`GET /api/health` answers with the version and whether the vault can be read.

The server speaks plain HTTP and has **no sign-in**: put it behind your own TLS proxy and keep it on a private
network. Read [SECURITY.md](SECURITY.md) first.

On the phone, columns are a carousel (swipe, or tap a dot), a tap on a card opens a full-screen sheet with
**Move to**, and Archive and the theme are in the **⋯** menu.

## Develop

```sh
npm ci
npx playwright install chromium   # once, for the browser tests
npm run verify                    # typecheck, unit tests, build, browser tests (desktop, hosted, phone), commit format
```

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Docs

- [Introduction: why this board exists](docs/introduction.md)
- [Ticket and settings format](docs/ticket-format.md)
- [Using the board inside Obsidian](docs/obsidian-integration.md)
- [Versions and releases](docs/releasing.md)
- [Decision records](docs/adr/): why the board works the way it does
- [Feature specs](specs/): what each feature had to do, and how it was planned

## License

[MIT](LICENSE)
