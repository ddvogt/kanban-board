# Data Model: Markdown Kanban Board

**Feature**: [spec.md](spec.md) | **Date**: 2026-12-12

Everything that persists lives in the vault (constitution Principle I). File formats are fixed in
[contracts/ticket-file.md](contracts/ticket-file.md) and
[contracts/settings-file.md](contracts/settings-file.md); this file describes the entities and
their rules.

## Vault

The folder the owner picks. The board stores its handle in IndexedDB (a convenience; losing it only
means picking again).

- `name`: the folder name, used as the Obsidian vault name in `obsidian://open` links.
- Access rule: the board reads and writes only the settings file and files directly inside the
  ticket folder (FR-004). Paths are resolved by walking handles from the vault root, so `..` and
  absolute paths cannot escape it; a path segment `.obsidian` is refused.

## Board settings — `Kanban/kanban-settings.json`

| Field | Type | Rule |
|---|---|---|
| `version` | integer | `1`. Unknown higher version: board shows an error, writes nothing. |
| `ticketFolder` | string | Vault-relative path, no `..`, not inside `.obsidian`. Default `Kanban/Tickets`. |
| `columns` | array of Column | At least one; `state` values unique. |
| `defaultState` | string | Must equal one column's `state`. Default `backlog`. |
| `lastTicketNumber` | integer ≥ 0 | Highest number ever issued. Only ever increases. |

Missing file: created with defaults (FR-003). Malformed JSON or a failed rule: error screen, file
untouched. Unknown extra keys are kept when the board writes `lastTicketNumber`.

## Column

| Field | Type | Rule |
|---|---|---|
| `name` | string | Shown as the column heading. |
| `state` | string | Value written to a ticket's `state`. Lowercase slug recommended. |

Order = position in `columns`. The **last column** counts as finished: its tickets are never
marked overdue. Defaults: Backlog `backlog`, Doing `doing`, Review `review`, Done `done`.

## Ticket — one `.md` file in the ticket folder

| Property | Type | Required | Rule |
|---|---|---|---|
| `type` | text | written on create | Always `ticket`. Not required to load. |
| `id` | number | written on create | Ticket number; unique; never changes. Missing on hand-made tickets. |
| `title` | text | yes, on create/edit | Non-empty. Missing: file name (without `.md`) is shown. |
| `requester` | text | yes, on create/edit | Non-empty. |
| `created` | date `YYYY-MM-DD` | yes | Set to today on create; read-only afterwards. |
| `due` | date `YYYY-MM-DD` or empty | no | Earlier than `created`: warning, still saved. |
| `state` | text | yes | Matches a column's `state`, else the ticket is listed as "Unknown state". |
| `order` | number | no | Position in column (see Ordering). |
| `tags` | list of text | no | Default `[]`. |
| (any other key) | any | — | Kept byte for byte. |
| body | Markdown | no | The description. |

Derived, not stored: `priority` (0, 1 or 2: the highest of the tags `priority/p0`, `priority/p1`,
`priority/p2`, any case, optional leading `#`; none = 2), `fileName`, `loadedText` (exact text last read, for conflict checks),
`overdue` (= `due` < today and `state` ≠ last column's state).

**File name** (set once at creation, never renamed): `NNNN <short title>.md` — see R9.

**Load outcomes** per file in the ticket folder (`.md` only, no subfolders):

- `ok`: frontmatter parses, `state` matches a column → card.
- `unknown-state`: parses, `state` missing or matches no column → listed in "Unknown state".
- `unreadable`: no frontmatter block or YAML error → listed in "Unreadable", file never written.

## Priority

A ticket shows in its column's section for its `priority`. Setting a priority (drop into another
section of the same column, or the Priority field) removes every `priority/*` tag and appends `priority/pN`, keeping
the other tags in order. A drop or edit that keeps the priority leaves `tags` untouched, so a
hand-written ticket without a priority tag stays without one until its priority is changed.

## Ordering

Within a column's priority section, sort by `order` ascending; tickets without `order` follow, by `created`, then file
name; ties broken by file name. Drop placement and renumbering follow research R7.

## State transitions

A ticket's `state` may change from any column to any column (drag, keyboard move, or edit form);
there are no forbidden transitions. Each change writes `state` and `order` of that ticket only,
except a column renumber (R7).

## Ticket number issuance

`next = 1 + max(settings.lastTicketNumber, max(id of tickets in folder))`. Write the ticket file
first, then set `lastTicketNumber = next` in settings (conflict-checked like any write). If a
file with the generated name already exists, increment and retry. Numbers are never reused (R9).
