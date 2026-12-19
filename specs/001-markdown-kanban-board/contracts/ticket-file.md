# Contract: Ticket file

This is the format the owner can also write by hand in Obsidian. It becomes `docs/ticket-format.md`
(FR-009).

## Location and name

- In the ticket folder from settings (default `Kanban/Tickets/`), directly, not in subfolders.
- Created by the board as `NNNN <short title>.md`, e.g. `0042 Fix login redirect after password reset.md`; a title over 40 characters is cut at a word boundary, e.g. "Migrate the old invoices archive to the new storage" becomes `0043 Migrate the old invoices archive to the.md`.
- Any `.md` file in the folder is a ticket, whatever its name.

## Example (as the board creates it)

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

## Minimal hand-written ticket (loads fine)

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

## Write guarantees

1. Only keys whose value changed are rewritten; their old lines (including continuation lines of
   a list) are replaced, all other lines stay byte for byte, in their order.
2. A key that did not exist is appended just before the closing `---`.
3. The body is rewritten only when the description changed.
4. A write happens only if the file still has exactly the text last read; otherwise nothing is
   written and the owner is told.
5. A file without a frontmatter block, or with invalid YAML, is never written.
6. The file is never renamed or deleted by the board.
