# Contract: attachment operations of the vault

Extends 002 [vault-api.md](../../002-hosted-mobile-board/contracts/vault-api.md). Same endpoint, same
errors, same write lock.

## In code (`Vault` and `RemoteVault`)

| Method | Result |
|---|---|
| `readAttachment(path)` | the bytes, or `null` if the file does not exist |
| `createAttachment(path, bytes)` | `true`; `false` if the file exists (nothing written) |
| `moveAttachment(from, to)` | `true`; `false` if `from` is missing or `to` exists (nothing changed) |

Every path must lie directly in the ticket folder, `.trash/` or `Archive/`, or in a month folder of the ticket folder or
`Archive/` (feature 004), **and** end in an accepted
extension ([data-model.md](../data-model.md)); anything else throws `Outside the board's files: …`. `createAttachment` throws for more than
10 MB. A failed write leaves no file behind. `moveAttachment` is recorded in the undo journal;
`createAttachment` is not.

## `POST /api/vault`

| op | arguments | 200 response body |
|---|---|---|
| `readAttachment` | `path` | `{"data": "<base64>" \| null}` |
| `createAttachment` | `path`, `data` (base64) | `{"created": true \| false}` |
| `moveAttachment` | `from`, `to` | `{"moved": true \| false}` |

- Body limit: 14 MB for `createAttachment`, 1 MB for every other operation; `400` beyond it. `data` that is not
  base64 is a `400`.
- `createAttachment` and `moveAttachment` pull first, commit and push before answering, like the other writes. A move
  is two commits, the copy and then the removal, so the file exists at every moment; paths the vault ignores
  (`.trash/`) are not committed.
- A failed push leaves the source in place and takes the new file back.

## Page policy

`Content-Security-Policy: default-src 'self'; img-src 'self' blob:`
