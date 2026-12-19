# Data Model: Paste Images and Documents into the Description

The ticket format (001 [data-model](../001-markdown-kanban-board/data-model.md)) does not change.

## Attachment

| Aspect | Rule |
|---|---|
| Place | directly in the ticket folder; after a delete, or after its last reference was removed, in `.trash/` (under the next free name), after an archive in `Archive/` |
| Name, image | `Pasted image YYYYMMDDHHmmss[ n].<ext>` |
| Name, document | `<its own name>[ n].<ext>`, cleaned as in [research R2](research.md) |
| Uniqueness | within the ticket folder |
| Size | at most 10 × 1024 × 1024 bytes when pasted |
| Content | exactly the pasted bytes; never changed afterwards |

| Kind | Extensions (any case) | Preview |
|---|---|---|
| image | `png`, `jpg`, `jpeg`, `gif`, `webp` | shown |
| document, readable in the browser | `pdf`, `txt`, `csv` | link, opens in a new tab |
| document, other | `rtf`, `doc`, `docx`, `xls`, `xlsx`, `ppt`, `pptx`, `odt`, `ods`, `odp` | link, downloads |

An image gets its extension from its type (`image/png` → `png`, `image/jpeg` →
`jpg`, `image/gif` → `gif`, `image/webp` → `webp`). Every other extension, `.md` included, is refused.

## Reference

The board writes `![[<file name>]]` for an image and `[[<file name>]]` for a document. Written by hand,
either form with `|<text or width>` counts too. A name containing `/` is not an attachment of the ticket folder.

## Pending attachment (panel only, never stored by itself)

File name → pasted file. Lives from paste until it is stored or the panel closes.

```text
pasted ──Save, still referenced──▶ stored in ticket folder ──last ticket deleted──▶ .trash/
   │                                   ▲        └──────────last ticket archived──▶ Archive/
   └─ Cancel, or reference removed ─▶ dropped   └───────────────── Undo ◀──────────────┘
```

## Undo step (in memory)

| Entry | Fields | Undo | Redo |
|---|---|---|---|
| Ticket change (as today) | `path`, `before`, `after` | write `before` | write `after` |
| Attachment move (new) | `from`, `to` | move `to` → `from` | move `from` → `to`, unless now in use elsewhere |

## Result of a panel save

| Result | Panel |
|---|---|
| saved | closes |
| failed | stays open, message with the reason, pending attachments kept |
| changed | stays open, message, "Save anyway" |
| changed, file gone or unreadable | stays open, message, no "Save anyway" |
