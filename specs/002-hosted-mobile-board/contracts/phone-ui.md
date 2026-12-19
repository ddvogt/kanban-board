# Contract: phone layout (both modes, screens up to 700 px wide)

## Board

- Header in two rows: vault name, then Undo, + (new ticket), Redo; below them the search field
  (shrinks to fit), the sidebar's fold button, Refresh, "⋯" and help. Theme and Archive move into the "⋯" menu (main.ts moves
  the two elements when the width crosses 700 px). Every control ≥ 44 × 44 px. *Amended 2026-12-19
  (T063)*: the version (feature 005) and, standalone, the folder button share row 1; the vault name
  shrinks to the room left, and row 2 always starts at the search field, so Help never wraps.
- Sidebar above the board (so the carousel has the full width), folded by default. Its fold button
  sits in the header, next to the search field, turned to point down (unfold) or up (fold). A
  folded sidebar takes no room at all: a strip holding only the button cost a whole row (amended
  2026-12-13). A choice stored on this device wins over the default.
- Columns are a horizontal carousel: each column 85% of the width, the next one peeking in, CSS
  scroll snap to the centre. Under the carousel, one dot per column (accessible name "Column 2 of 4:
  Doing"); tapping a dot scrolls to that column. Fold levels do not apply: every column shows full
  cards. Only the carousel scrolls sideways; the page never does.
- Pull-to-refresh: the browser's own gesture (reload) re-reads the vault.

## Ticket sheet

- Tapping a card opens the side panel full screen (a sheet from the bottom), with every field of the
  desktop panel.
- New on both desktop and phone, editing only: a "Move to" group (`fieldset`, legend "Move to")
  with a row of column buttons and a row P0, P1, P2, the current ones `aria-pressed`. A tap sets the
  matching field and saves the form: the same single write and Undo step as changing the Column or
  Priority field and pressing Save (the card keeps its `order`, so it is placed among the cards of
  the new section by that number, not always at the end).
- Clone and Delete in the heading row (no pin on a phone); actions row: Open in Obsidian, Cancel,
  Save (feature 001 T095, 2026-12-14). Delete closes the sheet, then asks
  (FR-038 dialog); Clone reopens the sheet as the copy. Both refuse while the form has unsaved
  changes.
- *Amended 2026-12-19 (FR-011)*: on phones a full card always shows its tools (previous column, Done,
  next column, Clone, Delete) as one row of 44 × 44 icon buttons at its foot, not only on hover; a
  tap acts as the desktop icons do and does not open the sheet.

## Touch drag (dropped 2026-12-13, T046, T060)

- None: it did not work on the owner's phone. Holding a card does nothing; a tap opens the ticket sheet,
  whose Column and Priority buttons move it. Screen readers keep the keyboard move of feature 001.
