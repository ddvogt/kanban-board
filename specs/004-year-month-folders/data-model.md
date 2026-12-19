# Data Model: Year/Month Folders for Tickets

## Layout

```text
Kanban/Tickets/                     ticket folder (from the settings)
├── 2026/12/0042 Fix login.md       month folder: NNNN / 01–12
├── 2026/12/Pasted image ….png
└── Call plumber.md                 flat: still a ticket
Archive/
├── 2026/10/0007 Review budget.md
└── Some note.md                    not a ticket: never touched
.trash/                             flat, unchanged
```

## Month of a ticket

| `created` | Folder for a new, cloned, archived or migrated ticket |
|---|---|
| starts with `YYYY-MM-DD`, month 01–12 | `YYYY/MM` |
| anything else, or missing | flat (the migration does not move it) |

Used only when a file is stored or migrated. Changing `created` later moves nothing.

## Ticket (changed)

| Field | Change |
|---|---|
| `fileName` | relative to the ticket folder, with the month folder if it has one; unique. A new ticket's base name is also free in every month |
| `type` | new, read only: the `type` property; tells tickets from notes in `Archive/` |

- Ties in the order: base name, then `fileName`.
- Title without a `title` property: base name without `.md`.
- A flat ticket with the same base name and text as the file in its month folder is a leftover copy: not
  shown, still part of the migration.

## Attachment (changed)

- Lies flat or in a month folder; name unique across the whole ticket folder and across all of `Archive/`.
- Stored in the folder of the ticket it is added to.
- Resolved by name: the ticket's folder, then the first match in sorted order.
- Archiving: goes with the earliest created ticket in the group that refers to it. Name taken anywhere in
  `Archive/`: stays, and is named.

## File move

| Field | Meaning |
|---|---|
| `from`, `to` | vault paths; same base name, both in the ticket folder or both in `Archive/` |
| `text` | tickets only: the exact text last read |

Result per move: done, or failed with a reason: `missing`, `changed`, `taken`, or the error's text.

## Migration plan (for the ticket folder and for `Archive/`)

1. Tickets: flat, readable, valid date. In `Archive/` also: `type: ticket` or a state of one of the columns.
2. Attachments: flat and referred to by name by a ticket of the same folder that has a valid date. They go to
   the month of the earliest created one (then first by base name), whether or not that ticket is flat.
3. Reported as not movable: flat tickets that are unreadable, have no valid date, or whose name is taken in
   their month folder by a file with another text (an identical copy still counts as a move);
   and flat attachments from step 2 whose name is taken there by a file with other bytes, likewise.
4. Attachments go before tickets, in groups of at most 50 moves.

States: offered → confirmed → running (group by group) → result shown. Interrupted at any point: offered
again, with what is left.
