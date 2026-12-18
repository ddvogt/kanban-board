# ADR 0003: Hosted mode for the phone

- **Status**: Accepted; amended 2026-12-13 (the vault is a git clone that pushes, research R11)
- **Date**: 2026-12-13

## Context

The user wants the board on their phone. Phone browsers, Safari on iOS above all, have no folder access,
so the page cannot open the vault itself. The vault is a git repository on the
home git server, synced by git-sync on iOS and the Obsidian Git plugin on the Mac; another home service
already keeps a read-only server clone of it. Constitution 2.0.0
allows one small hosted mode that runs only on the home network (IV, V, IX) and is delivered like their
other web apps (Deployment Target, Delivery Workflow). Feature 002, research R1–R5 and R9.

## Decision

- **One process, no new dependency**: `dist-server/server.js` (Node 24, `node:http`) serves the same
  page, built with `HOSTED = true` into `dist-hosted/`, and one endpoint `POST /api/vault` that runs one
  vault operation (`read`, `list`, `modified`, `writeIfUnchanged`, `createNew`, `removeIfUnchanged`).
  `GET /api/health` reports the revision and whether the vault can be read.
- **The vault is the server's own git clone** (`src/server/git-vault.ts`): cloned into a named
  volume on first start; `list` pulls first; every save pulls, writes, commits that one file
  (`YYYY-MM-DD HH:MM: Kanban board: update <file>`, author "Kanban board") and pushes before the page
  hears "ok". A push refused by another device's commit is rebased; a rebase conflict on the same
  file drops the board's commit and answers "changed elsewhere". Never a force push. The token of the
  board's own Gitea user travels as a per-command header, never stored in the clone.
- **The same `Vault` on both sides**: the server runs `src/vault.ts` over a `node:fs` adapter
  (`src/server/node-dir.ts`), so the write confinement and compare-before-write logic is the code the
  standalone board already uses. The server takes the ticket folder from the settings file on every
  request, never from the page. Writes run one at a time, so a compare and its write cannot interleave
  with another device's. A file is written to a temp file and renamed over the old one.
- **The page**: `RemoteVault` has `Vault`'s methods and posts them to the server; undo stays in the
  page. The standalone build (`dist/`) contains no server call and is unchanged.
- **Outbound**: the process's one outbound connection is git to that repository (constitution 2.1.0, V).
- **Access**: no sign-in; the network boundary is the control (IX, first branch). a reverse proxy on the
  home network terminates TLS (with its own internal CA) and reaches the container by name on a private
  Docker network; the container publishes no port. Evidence: `deploy/deployment-record.yml`.
- **Delivery**: `.gitea/workflows/deliver.yml`, the same seven stages as the user's other home services; image tagged
  with the commit SHA; rollback to the previous tag unless the vault itself cannot be read.
- **Phone layout**: the same page, with a CSS media query below 700 px (carousel columns, full-screen
  panel), in both builds.

## Alternatives considered

- A database or a copy of the vault on the server: a second source of truth, against constitution I.
- A bind-mounted host folder kept by a file sync (the first version of this ADR): the user syncs with
  git, so a file sync would be a second, competing sync.
- The page loading the vault on the phone: impossible in iOS Safari (no folder access).
- Obsidian's own sync API or a plugin: depends on Obsidian internals and on Obsidian running.
- WebDAV or an existing file server under the page: the page would need write access to the whole
  vault; the confinement would live only in the page, which the user controls.
- Sign-in: more moving parts for a board reachable only from home; recorded as the other branch of
  constitution IX should the address ever become reachable from outside.

## Consequences

- Two builds and one server bundle to keep working; the `hosted` Playwright project runs feature 001's
  flows against the server so both write the same files.
- The board shows changes made in Obsidian once git-sync or the Git plugin has pushed them; the board's
  changes reach Obsidian when they pull. Its commits sit in the vault's history like any other device's.
- Trash copies stay in the server's clone only (the vault ignores `.trash/`).
- Saving needs Gitea: when it is down the board still shows its clone but refuses saves.
- The deployment depends on the reverse proxy's configuration, kept with the private deployment files (`deploy/`).
