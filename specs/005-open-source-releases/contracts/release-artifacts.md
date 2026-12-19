# Contract: Release Artifacts

Built once per version in the local pipeline's `release` job, with `VERSION=<version> npm run build`, and uploaded
unchanged to the local release and the GitHub release.

| File | Content | For |
|------|---------|-----|
| `kanban-board-<version>-standalone.tar.gz` | `dist/` (`index.html`, `board.js`, `board.css`) | opening the board from disk in a desktop browser |
| `kanban-board-<version>-hosted.tar.gz` | `dist-hosted/` | serving the page with the hosted process |
| `kanban-board-<version>-server.tar.gz` | `dist-server/server.js` | the hosted process (Node 24, `git` installed) |
| `SHA256SUMS` | `<sha256>  <file>` per archive, `sha256sum` format | checking a download |

## Rules

- Each archive unpacks into one folder named as its source (`dist/`, `dist-hosted/`, `dist-server/`).
- Archives are made with fixed metadata (`--owner=0 --group=0 --numeric-owner --mtime=<commit time>`, entries
  sorted, `gzip -n`), so a rebuild of the same version gives the same bytes.
- The same bytes go to both forges; `SHA256SUMS` is identical on both (SC-006).
- Each archive's text content passes the private-data check before it is published.
- `board.js` in every archive carries the version as its `VERSION` constant ([ui.md](ui.md)).
