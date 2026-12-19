# Contract: vault operations for month folders

Extends 002 [vault-api.md](../../002-hosted-mobile-board/contracts/vault-api.md) and 003
[vault-attachments.md](../../003-paste-images/contracts/vault-attachments.md). Same endpoint, errors and write
lock.

## Allowed paths

`<ticket folder>/<name>`, `<ticket folder>/<YYYY>/<MM>/<name>`, `Archive/<name>`, `Archive/<YYYY>/<MM>/<name>`,
`.trash/<name>` and the settings file. `YYYY` is four digits, `MM` is 01 to 12. Anything else, including
`<YYYY>/<name>` and `.trash/<YYYY>/<MM>/<name>`, throws `Outside the board's files: …`. Missing month folders are
created on write.

## Operations

| op | arguments | 200 response body |
|---|---|---|
| `list` (changed) | `folder` | `{"names": ["2026/12/0042 ….md", "Call plumber.md"]}`: relative, sorted, flat and month folders |
| `listAttachments` | `folder` | `{"names": ["2026/12/Plan.pdf", …]}`: accepted types only; does not pull |
| `moveFiles` | `moves`: 1 to 50 of `{from, to, text?}` | `{"failed": [{"from": "…", "reason": "…"}]}`; every other move is done |

In code: `listAttachments(folder): Promise<string[]>`, `moveFiles(moves): Promise<Failed[]>` on `Vault` and
`RemoteVault`. The journal gets one entry with the completed moves.

## `moveFiles`

- `400`, with nothing moved, if any move has a disallowed path, different base names, crosses between the
  ticket folder and `Archive/`, involves `.trash/`, or is a `.md` file without `text`.
- Per file, in order; one failure does not stop the others:

| Situation | Outcome |
|---|---|
| `from` missing | `missing` |
| ticket's text is not `text` | `changed` |
| `to` exists with other bytes | `taken` |
| `to` exists with the same bytes | `from` is removed; done |
| otherwise | bytes copied, then `from` removed; if that fails the copy is taken back and the error is the reason |

- Body limit 14 MB, as for `createAttachment`.
- With a repository: pull first, then one commit `Kanban board: move <n> files` and one push for the group, never
  forced. An edit another device pushed meanwhile ends up in the
  moved file. Conflict (the other device renamed or deleted the file): the group is taken back and every move fails with `changed`. Repository
  unreachable: the group is taken back and the answer is `500`.
