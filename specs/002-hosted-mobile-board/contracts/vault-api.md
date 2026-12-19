# Contract: the hosted board's HTTP interface

Served by one process on the container network (port 3009), reached only through the front door at
`https://<home-server>:<port>/`. No authentication (constitution IX: the private network is the
control). Nothing else is served; every other path is 404, every other method 405. Every answer
carries `Cache-Control: no-cache`, `Content-Security-Policy: default-src 'self'; img-src 'self' blob:` and
`X-Content-Type-Options: nosniff`.

The process exits with code **2** at start when `VAULT_DIR` cannot be read (message names the
folder): the pipeline reads that as "the vault, not this version" and does not roll back.

## GET /, /board.js, /board.css

The hosted build of the page (`dist-hosted/`). `Cache-Control: no-cache` so a new deployment shows
on the next load. The policy lets the page load nothing else; `blob:` is for attached images it read itself.

## GET /api/health

`200 {"revision":"<40-hex sha>","vault":"ok","vaultName":"<name>"}` when the vault folder can be
read; `503 {"revision":…,"vault":"unreadable","error":"<message>"}` otherwise. Used by the page
(vault name), the container healthcheck and the pipeline's rollout verdict.

## POST /api/vault

Request `Content-Type: application/json`, body at most 1 MB (14 MB for
`createAttachment` and `moveFiles`):

```json
{ "op": "writeIfUnchanged", "path": "Kanban/Tickets/0001 Write onboarding notes.md",
  "expected": "<text last read>", "next": "<new text>" }
```

| op | arguments | 200 response body |
|---|---|---|
| `read` | `path` | `{"text": "<file text>" \| null}` |
| `list` | `folder` | `{"names": ["0001 ….md", …]}` (sorted, `.md` only, month folders as `2026/12/….md`, no other subfolders) |
| `modified` | `path` | `{"ms": <last modified, ms since 1970>}` |
| `writeIfUnchanged` | `path`, `expected`, `next` | `{"ok": true}` or `{"ok": false, "current": "<text>" \| null}` |
| `createNew` | `path`, `text` | `{"created": true \| false}` |
| `removeIfUnchanged` | `path`, `expected` | `{"ok": true}` or `{"ok": false, "current": …}` |
| `readAttachment`, `createAttachment`, `moveAttachment` | see feature 003 | [vault-attachments.md](../../003-paste-images/contracts/vault-attachments.md) |
| `listAttachments`, `moveFiles` | see feature 004 | [vault-months.md](../../004-year-month-folders/contracts/vault-months.md) |

Errors: `400 {"error": "<message>"}` for an unknown `op`, a missing argument, a body over 1 MB or
a path the `Vault` check refuses (`Outside the board's files: …`, `Not allowed: …`); `500
{"error": …}` for a file-system failure (the old file is intact: temp file + rename). The page's
`RemoteVault` turns any non-200 into a thrown `Error(error)`, the same as a failing `Vault` call, so
`main.ts` shows the same messages in both modes.

Semantics are those of `src/vault.ts`, run on the server: the ticket folder comes from the settings
file at each request; writes are serialised; compare and write happen in one step.
