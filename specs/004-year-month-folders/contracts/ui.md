# Contract: migration on the board

Extends 001 [ui.md](../../001-markdown-kanban-board/contracts/ui.md).

## Button

A text button **v1.1 migration** in the header, directly after the Archive button (`#purge`); on a phone it is
in the **⋯** menu after Archive. Pressing it opens the dialog below. It is shown only while the migration has
something to move, so it goes away once everything is sorted and returns if a flat ticket appears. It has no
keyboard shortcut; it is reachable with Tab.

## Dialog

The existing confirm dialog, title "v1.1 migration", button **Migrate**:

> `<t>` tickets and `<a>` images and documents will move into folders by the month the ticket was created, for
> example `Kanban/Tickets/2026/12`. Their names and contents stay the same.
>
> Before you start: sync all devices, archive old done tickets (moving may restart their 30 days), and update
> both the standalone and the hosted board; an older version does not show moved tickets. Links that name a
> ticket's full path will break; links by name keep working.

The numbers come from a fresh read when the button is pressed. Cancel changes nothing.

## Running

- A status bar under the header (`.banner`, region "v1.1 migration"), hidden until the migration starts, reads
  `Moving… <done> of <n> files`, announced politely at the start and end. The rest of the board is
  inert; nothing can be changed, and returning to the tab does not refresh.
- If the vault or repository cannot be reached, it stops after the last completed group.

## Result

- Message: `Moved <m> files into month folders.` with **Undo**.
- If files stayed, the status bar lists all of them until **Dismiss**, scrolling when long:
  `<k> files stayed where they are:` then `<file>: <reason>`, with the reasons "no valid created date", "its
  properties cannot be read", "changed meanwhile", "a file with this name is already there", "no longer there",
  or the error's text.
- Stopped early: `Stopped after <m> of <n> files (<reason>). Press "v1.1 migration" again to continue.` The button stays.
- Undo and Redo show the same progress. Files that could not move back are named in the same list.

## Elsewhere

- Messages that name a ticket file show its path in the ticket folder, e.g. `2026/12/0042 Fix login.md`.
- The panel shows the full path, as today.
