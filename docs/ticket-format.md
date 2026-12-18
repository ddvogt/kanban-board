# Ticket and settings file format

What the board reads and writes, so tickets can also be written by hand in Obsidian.

## Ticket: Location and name

- In the ticket folder from settings (default `Kanban/Tickets/`), in a folder for the year and month it was
  created: `Kanban/Tickets/2026/12/`. Directly in the ticket folder works too, for
  tickets added by hand. Other subfolders are ignored.
- The month comes from `created` (`YYYY-MM-DD`) when the board stores the file. Changing the date later does not
  move it. Without a valid date the file lies directly in the folder.
- Archived tickets lie in `Archive/` in the same way, deleted ones directly in `.trash/`.
- File names are unique across all months, because links find a ticket by its name.
- Created by the board as `NNNN <short title>.md`, e.g. `0042 Fix login redirect after password reset.md`; a title over 40 characters is cut at a word boundary, e.g. "Migrate the old invoices archive to the new storage" becomes `0043 Migrate the old invoices archive to the.md`.
- Any `.md` file in these folders is a ticket, whatever its name.

## Ticket: Example (as the board creates it)

```markdown
---
type: ticket
id: 42
title: Fix login redirect after password reset
requester: Anna
created: 2026-12-12
due: 2026-12-20
state: doing
order: 3000
tags:
  - web
  - priority/p1
---
After resetting the password the user lands on a blank page.

See [[Login flow]].
```

- `due` with no date is written as `due:` (empty).
- `tags` with no entries is written as `tags: []`.
- Priority is the tag `priority/p0`, `priority/p1` or `priority/p2`; no such tag means P2. The board
  always writes one when it creates a ticket or changes its priority.
- Values are written with the `yaml` library's scalar quoting (quotes only where YAML needs them).

## Ticket: Minimal hand-written ticket (loads fine)

```markdown
---
requester: Sam
created: 2026-12-01
state: backlog
---
Call the plumber.
```

Shown with the file name as title, no number, in Backlog's P2 section (no priority tag) after its
ordered tickets.

## Ticket: Write guarantees

1. Only keys whose value changed are rewritten; their old lines (including continuation lines of
   a list) are replaced, all other lines stay byte for byte, in their order.
2. A key that did not exist is appended just before the closing `---`.
3. The body is rewritten only when the description changed.
4. A write happens only if the file still has exactly the text last read; otherwise nothing is
   written and the user is told.
5. A file without a frontmatter block, or with invalid YAML, is never written.
6. The file is never renamed or deleted by the board; Delete and Archive move it, its name and content unchanged.

## Images and documents

Files in the ticket folder, beside the ticket they were added to, that the description refers to by name: `![[Pasted image
20261215102030.png]]` for an image, `[[Plan.pdf]]` for a document; `|text` may follow the name. Accepted: png,
jpg, jpeg, gif, webp; pdf, txt, csv, rtf, doc(x), xls(x), ppt(x), odt, ods, odp.

Path: `Kanban/kanban-settings.json` in the vault. Edited by hand to change columns (clarified:
no column editor in the browser). Reload the board after editing.

## Settings: Default (created when missing)

```json
{
  "version": 1,
  "ticketFolder": "Kanban/Tickets",
  "defaultState": "backlog",
  "lastTicketNumber": 0,
  "columns": [
    { "name": "Backlog", "state": "backlog" },
    { "name": "Doing", "state": "doing" },
    { "name": "Review", "state": "review" },
    { "name": "Done", "state": "done" }
  ]
}
```

## Settings: Validation (on every load)

- Valid JSON, `version` = 1.
- `ticketFolder`: non-empty, vault-relative, no `..` segment, no `.obsidian` segment.
- `columns`: non-empty; each has non-empty `name` and `state`; `state` values unique.
- `defaultState` equals one column's `state`.
- `lastTicketNumber`: integer ≥ 0.

Any failure: an error screen naming the field, and the file is not written.

## Settings: Writes by the board

Only `lastTicketNumber`, after creating a ticket. Written as 2-space-indented JSON with all other
keys kept (unknown keys included). Conflict-checked like ticket writes.
