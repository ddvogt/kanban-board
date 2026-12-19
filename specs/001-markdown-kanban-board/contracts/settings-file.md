# Contract: Board settings file

Path: `Kanban/kanban-settings.json` in the vault. Edited by hand to change columns (clarified:
no column editor in the browser). Reload the board after editing.

## Default (created when missing)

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

## Validation (on every load)

- Valid JSON, `version` = 1.
- `ticketFolder`: non-empty, vault-relative, no `..` segment, no `.obsidian` segment.
- `columns`: non-empty; each has non-empty `name` and `state`; `state` values unique.
- `defaultState` equals one column's `state`.
- `lastTicketNumber`: integer ≥ 0.

Any failure: an error screen naming the field, and the file is not written.

## Writes by the board

Only `lastTicketNumber`, after creating a ticket. Written as 2-space-indented JSON with all other
keys kept (unknown keys included). Conflict-checked like ticket writes.
