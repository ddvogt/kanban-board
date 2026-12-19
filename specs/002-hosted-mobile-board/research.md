# Research: Hosted Board for the Phone

Each entry: Decision, Rationale, Alternatives considered.

## R1. How the hosted page reaches the vault

**Decision**: One endpoint, `POST /api/vault`, that runs one `Vault` operation (`read`, `list`,
`modified`, `writeIfUnchanged`, `createNew`, `removeIfUnchanged`) on the server. The server builds
the existing `Vault` class over a small `node:fs` adapter that offers the subset of
`FileSystemDirectoryHandle` the class uses (`getDirectoryHandle`, `getFileHandle`, `entries`,
`removeEntry`, `getFile().text()/lastModified`, `createWritable()`), the same subset the unit
tests' `FakeFs` offers. The page uses `RemoteVault`, a class with the same public methods that
posts to the endpoint; `main.ts` keeps its code.

**Rationale**: write confinement (`check()`), `..`/`.obsidian` refusal and compare-before-write are
already written and tested in `Vault`; running them on the server makes the server the trust
boundary with zero new rules. The page's code paths stay identical across modes.

**Alternatives**: WebDAV or a generic file API (more surface, rules re-implemented server-side);
a fake `FileSystemDirectoryHandle` in the page backed by fetch (compare-and-write would race over
the network, and the server would enforce nothing); a REST API per ticket (a second data model to
keep in step with the file format).

## R2. Ticket folder on the server

**Decision**: the server ignores the page's `setTicketFolder`; before each operation it reads
`Kanban/kanban-settings.json` with `parseSettings` and sets the folder itself.

**Rationale**: the page is not the trust boundary; a request must not be able to widen the write
scope to another folder. Reading a small JSON file per request costs nothing at this scale.

**Alternatives**: trust the page's value (widens scope); read once at start (misses a settings
change made in Obsidian).

## R3. Atomicity and concurrent requests

**Decision**: a process-wide promise queue serialises every operation that writes; the compare and
the write happen inside one queue slot. Writes go to a temp file in the same folder, then
`rename()` over the target (atomic on one file system). Reads are not queued.

**Rationale**: two devices (phone and desktop tab) can save the same ticket; the queue makes
"check then write" atomic within the process. The file sync is outside the process: the window is
the few milliseconds between read and rename, and a lost race is caught by the next save's check
(spec edge case).

**Alternatives**: file locks (not honoured by sync tools); no lock (two requests could both pass
the check).

## R4. Choosing the mode in the page

**Decision**: a build-time constant (`esbuild define: HOSTED`). `npm run build` writes `dist/`
(standalone, unchanged) and `dist-hosted/` (hosted page) and `dist-server/server.js`.

**Rationale**: Principle IV: the standalone page must make no request, so it must not probe for a
server at run time. A constant also lets esbuild drop the unused vault code from each build.

**Alternatives**: runtime probe of `/api/health` (a request from the standalone page when served by
`npx serve`); a query parameter (easy to get wrong, still ships both code paths).

## R5. Server runtime and dependencies

**Decision**: Node 24 `node:http`, bundled by esbuild into one file; no framework. Static files
from `dist-hosted/` with fixed content types; anything else 404. Body limit 1 MB. Responds only to
`GET /`, `GET /board.js`, `GET /board.css`, `GET /api/health`, `POST /api/vault`.

**Rationale**: Principle VII (no dependency for a few routes); one file in the image.

**Alternatives**: Express/Fastify (a dependency for five routes); Caddy `file_server` plus a
separate API (two processes, against Principle IV's one process).

## R6. Vault name for "Open in Obsidian" on the phone

**Decision**: `VAULT_NAME` committed in the stack definition; `GET /api/health` returns it with the revision;
the page builds `obsidian://open?vault=…` from it. Default: the mounted folder's name.

**Rationale**: the folder name on the server can differ from the vault's name in Obsidian on the
phone, and the link must name the phone's vault.

## R7. Phone layout

**Decision**: one CSS media query (`max-width: 700px`) turns `#board` into a horizontal scroll-snap
container: columns `flex: 0 0 85%`, `scroll-snap-align: center`; dots under it track
`scrollLeft`. Column fold levels are ignored on phones (every column shows full cards). The side
panel becomes a full-screen sheet; it gains a row of Column buttons and a row of Priority buttons
(both modes, so the desktop panel can use them too). Sidebar folds away by default on phones.
Pull-to-refresh is the browser's own gesture, which reloads the page and so re-reads the vault.

**Rationale**: CSS scroll snap does the carousel and the swipe with no script; reload already
satisfies FR-014.

**Alternatives**: a JS carousel library (dependency); custom pull-to-refresh (code for what the
browser does).

## R8. Touch drag and drop

**Decision**: a pointer-events path for `pointerType === 'touch'` only: `pointerdown` starts a
500 ms timer; movement over 8 px before it fires cancels (it was a swipe or scroll). When it fires,
the card lifts (`touch-action: none` on the card while lifted, `setPointerCapture`), and each
`pointermove` reuses the existing drop-line placement code (`elementFromPoint` → section → index).
Within 32 px of the left/right edge for 400 ms, the carousel scrolls one column; within 48 px of
the top/bottom, the column scrolls. `pointerup` calls the existing `onMove`; `pointercancel` or a
second pointer cancels.

**Rationale**: native HTML drag events do not fire for touch on iOS Safari; pointer events do, and
the drop logic already exists. Kept to its own phase so it can be dropped (the owner's fallback: the
sheet's Column buttons).

**Testing**: Playwright has no multi-step touch move API; tests send touch input through CDP
`Input.dispatchTouchEvent` (Chromium), which raises real pointer events. Real-phone check by hand
(quickstart).

**Alternatives**: a drag library (dependency, and still needs the carousel edge logic); long-press
menu only (that is the fallback).

## R9. Deployment

**Decision**: mirror the owner's other apps: `deploy/Dockerfile` (multi-stage, `node:24-alpine`, `USER
node`, `GIT_SHA` build arg baked in for `/api/health`), `deploy/compose.yml` (image
`${REGISTRY}/kanban-board:${IMAGE_TAG}`, no `ports:`, the shared Docker network external, healthcheck on
`/api/health`, the clone in a named volume, R11), `deploy/deployment-record.yml`
(`https://<home-server>:<port>/`, `control: private-network`), and `.gitea/workflows/deliver.yml`
with the same stages as the owner's other apps: build+verify, image by SHA, publish to `<registry>`, read the
current `IMAGE_TAG`, update the stack through the Portainer API, health verdict, rollback. Port
The port is the next free one on the reverse proxy.

**Superseded by R11 (2026-12-13)**: the first design bind-mounted a host folder kept by a file sync,
with the sync's UID:GID. The owner's vault is synced by git, so the server keeps its own clone in a named
volume instead (like another app's clone of the same notes), owned by the image's `node` user; no host folder
and no UID:GID to configure.

**Alternatives**: deploying by hand in Portainer (Delivery Workflow forbids it); a git-backed stack
(another of the owner's apps rejected it: the platform could drift from the reviewed file).

## R10. Checks the constitution names

**Decision**: `scripts/check-deployment.ts`, run by `deliver.yml` before publishing: the record
exists, names `private-network` with evidence and the address of the caddy record; `compose.yml`
has no `ports:` and no literal image tag; the server bundle contains no outbound client call
(`fetch(`, `http.request`, `https.request`, `net.connect`, `tls.connect`). Hosted e2e tests run the
server with the page's requests to any other host aborted, as the harness does today.

**Rationale**: Principle V and IX ask for checks, not assumptions; these are cheap greps over
committed files.

## R11. The vault as a git clone that pushes (amended 2026-12-13)

**Context**: the owner syncs the notes vault with git on iOS (git-sync) and the Mac (Obsidian Git plugin)
through the home Gitea. A web page on iOS cannot open a folder, so the phone cannot load the vault
itself; another of the owner's apps already keeps a server-side clone of the same repository, read-only.

**Decision**: `src/server/git-vault.ts`, reusing the pattern of another of the owner's apps (clone into the state
volume on first start, the home lab CA scoped to the repository's origin with `-c
http.<origin>/.sslCAInfo`, `GIT_TERMINAL_PROMPT=0`), with writing added:
- `list` (the board's load and refresh) runs `git fetch` + `merge --ff-only` first; a failed pull
  only logs, so the board still shows the clone.
- A write, inside the existing write queue: fetch + fast-forward (a failure refuses the save as
  "not saved"), the `Vault` write as before, then `git add` + `commit` of that one path and `push`.
  Push refused → fetch and `rebase`; a rebase conflict (another device changed the same file) →
  `rebase --abort`, reset to the remote, and the page gets `ok: false` with the remote's text, the
  same answer as any compare-before-write conflict. Unreachable after commit → reset to the remote,
  "not saved". So the clone never keeps a commit the remote lacks, and the page hears "ok" only for
  pushed changes.
- Never `--force`. Paths the vault ignores (`.trash/`) are written but not committed.
- Credentials: a separate Gitea user's token, sent as a per-command `http.extraHeader` (never in
  `.git/config` or the URL), from the stack env (`GIT_TOKEN`), which delivery fills from the Gitea
  secret `KANBAN_GIT_TOKEN`. Errors carry only git's stderr, never the command line.
- Commit message `YYYY-MM-DD HH:MM: Kanban board: <verb> <file>`, matching the vault's style.

**Alternatives**: a commit every few seconds for grouped writes (a conflict found later could no
longer be reported to the save that caused it); the page loading the vault itself (impossible on
iOS Safari); `isomorphic-git` in the page (a new dependency, and the token would live in the page).

