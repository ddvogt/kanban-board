# Contract: Board UI

What the owner sees and does. Browser tests are written against this. Layout: canvas version 3 (open
columns of large cards, folded columns as rails or strips, priority chips), foldable columns, the side panel from D, search and filters from B.

## Screens

1. **Unsupported browser**: no `showDirectoryPicker` → message naming Chrome or Edge. Nothing else.
2. **Open vault**: button "Select vault". If a vault was used before and the browser still grants
   access, this screen is skipped and the board opens by itself; otherwise "Reopen <name>" (one
   click to grant permission) plus "Select another vault".
3. **Error**: settings file malformed or invalid → names the problem and the file; "Retry".
4. **Board**: header (vault name, right of it icon button "Open another vault" with an open-folder
   icon, not in the hosted build; in the middle icon buttons "Undo", "New ticket" (a + only) and "Redo"
   (FR-042, Undo/Redo disabled when empty); on the right the search box, icon button "Refresh", icon button "Archive done tickets older than 30 days", the Light / Dark / Auto
   theme switch kept in `localStorage` key `kanban-board.theme`, "Keyboard shortcuts"); left sidebar; columns in settings order;
   then, only if non-empty, "Unknown state" and "Unreadable" lists with file names; right side
   panel when a ticket is open.

Screens 1–3 are centered in the window, horizontally and vertically. Switching screens fades: the
one shown fades out (250 ms), then the next fades in (300 ms), e.g. "Reopen" → the board; under
reduced motion the switch is instant.

When the board redraws and a card's place changed (a drop, a keyboard move, a sort, a refresh),
the card slides from where it was to its new place (350 ms), the one that travels farthest above
the ones making room, so the move can be followed; none of this under reduced motion.

## Sidebar (left)

- Search box ("Search tickets", in the header): filters as the owner types; matches number (`#12` or `12`), title,
  requester, tags and description, any case.
- Priority filter: P0, P1, P2 checkboxes, each with its count. Requester filter: one checkbox per
  requester, with count. Tag filter: one checkbox per tag (not `priority/*`), with count. OR within
  a group, AND across groups and with the search.
- "Clear filters" appears while anything is active.
- « (accessible name "Fold sidebar") folds the filters to a narrow strip holding only » ("Unfold sidebar").
  The state is kept in `localStorage` key `kanban-board.sidebar` (`folded`/`open`); unreadable
  storage = open.

## Columns and priority sections

- Each column: heading with name, count (`3` or, while filtering, `1 of 3`) and, unfolded, "N
  overdue" when any, a borderless button (accessible name "Highlight N overdue in <column>") that
  blinks the column's overdue cards twice (FR-045); the Backlog adds a sort button right after it (FR-044): icon-only, accessible
  name "Sort Backlog by due date: board order" / "…: earliest due first" / "…: latest due first",
  grey ⇅ for the board order, blue ↑ / ↓ while sorted, a click moves to the next state, kept in
  `localStorage` key `kanban-board.backlog-sort`; while sorted, drags and keyboard moves target a
  Backlog section as a whole (no drop line; announced "Backlog, P1, sorted by due date"); then three sections P0, P1, P2 in that order, each a slim label ("P0 ·
  Urgent", "P1 · Important", "P2 · Normal") with a dot in `--p0-dot`, `--p1-dot`, `--p2-dot` and its
  count. Empty sections stay visible (small) as drop targets.
- About 10px between a column heading and its first priority label.
- Scrolling down (FR-046): the column headings stay at the top, each unfolded column as tall as the
  longest; the label of the section in view sticks right under its heading until the next one
  pushes it out; a folded column (rail or strip) stays on top as a whole.
- Unfolded columns are open (no box); folded once, a white rail of one-line rows (the last column
  dashed, with check icons); folded twice, a strip.
- Each section is a list (`ul`) with accessible name "<column> P0" etc.

## Card

- The column decides the card's form (FR-031); its header has icon buttons "Fold Doing" (not when
  folded twice) and "Unfold Doing" (not when unfolded).
- Folded twice: `#12` (or • without a number), the full name as tooltip, red and ", overdue" in
  its accessible name if overdue.
- Folded once: a priority dot (a check in the last column), the title on one line (full name as
  tooltip), the due date.
- Unfolded: one flow, no columns. A top row with the priority chip, `#12`, checklist progress `1/2`
  (green when all done) and the tags as pills (not `priority/*`), flowing inline and wrapping only
  when the line is full; when another order needs fewer lines (longest first into the first line
  with room), the tags are shown in that order, recomputed when the column's width changes; the
  file and the screen-reader text keep the file's order; the title; the description's first lines, formatted as in the panel's
  Preview but with links as plain text (the card itself is the click target), clipped to two lines.
  The due date and, under it, the requester's full name in a blue pill (nothing when there is
  none) float at the top right: the top row's lines stop short of them, and the tags, title and
  description use the card's full width below them; the tag packing counts each line's own width.
  The move arrows with the Done check between them and, under them, clone and delete sit at the right of the description's two lines
  (of the title when there is no description), the text wrapping around them, never under them.
  There is no footer and no initials.
- Due date: clock icon, screen-reader text "Due 1 Nov, " then `3d late` / `today` / `tomorrow` /
  `in 5d` / `28 Dec` (FR-011); overdue in `--danger`, pulsating unless reduced motion is requested.
- The last column starts folded once, the others unfolded; kept in localStorage per column.
- Click on the card or Enter opens it in the side panel.
- Move arrows with the Done check between them, and clone and delete under them, sit three over
  two in the lower right corner of a full card, shown on
  hover or focus; not on folded cards or the phone.
- Move arrows (left above clone, right above delete; accessible name "Move #12 Title to Review",
  tooltip "Move to Review") move the ticket to the end of its priority section in the previous or
  next column (FR-047). Both arrows are always there; in the first column the left one, in the last
  the right one is disabled (30% opacity, tooltip "No column to the left/right"). Arrows and check:
  15px, stroke 3; the tools sit in 19px cells. Pressed with the keyboard, the card keeps the focus.
- Done check (between the arrows; accessible name "Move #12 Title straight to Done", tooltip "Move
  to Done"; green on hover) moves the ticket to the end of its priority section in the last column
  (FR-048). Not on cards in the last column; the place stays empty.
- Clone control (copy icon, accessible name "Clone #12 Title", tooltip "Clone (C)") opens the
  panel as "Clone #12" prefilled from the ticket (FR-037).
- Trash control (button, accessible name "Delete #12 Title") opens a modal dialog "Delete ticket?"
  with Cancel (default, also Escape) and Delete. Delete moves the file to the vault's `.trash/`
  (a numbered name if taken) and shows a message "Deleted #12 Title." with Undo, which moves it back.
  A file changed in Obsidian is not deleted; a message says so.

## Archive (FR-041)

- Header icon button (box icon, accessible name and tooltip "Archive done tickets older than 30
  days", tooltip adds "(A)"), next to Refresh; `A` on the board does the same.
- It picks the tickets in the last column whose file has not changed for over 30 days. None: a
  message "No ticket has been done for longer than 30 days." and nothing is written.
- Otherwise the delete dialog opens as "Archive done tickets?", listing the tickets, with Cancel
  (default, also Escape) and Archive. Archive moves each file to the vault's `Archive/` (a numbered
  name if taken) and shows "Archived n of m tickets." with Undo, which moves them back. Tickets
  changed in Obsidian stay where they are; the message adds how many were skipped.

## Drag and drop (mouse)

- While dragging over a section: its column gets the drop-zone outline, the section a stronger
  outline, and exactly one colored insertion line shows the drop position. Over nothing: none.
- Over another column the target is always the section of the card's own priority, whichever
  section the pointer is over; only within its own column can a drag change the priority (FR-030).
- Drop: card placed at the line; `state`, `order` and, if the section's priority differs, the
  priority tag written (FR-015, FR-030); highlight cleared.
- Escape or drop outside columns: nothing written.
- Write refused (file changed in Obsidian): message "<file> was changed in Obsidian; the move was
  not saved."; board re-read.

## Keyboard

- Space picks up the focused card; ←/→ previous/next column (same priority section, clamped
  position); ↑/↓ move within the column, crossing from the end of one section into the next;
  Space or Enter drops; Escape cancels. Each step is announced, e.g. "Doing, P1, position 2 of 3".

## Shortcuts and help overlay

The keys and the overlay are specified in `shortcuts-concept.md`. A help button ("Keyboard
shortcuts", top right of the header) or `?` opens a full-screen dialog of the same name on a
near-black backdrop; Escape, `?`, Close or a click on the backdrop closes it and focus returns.
Single-key shortcuts do nothing while typing in a field, while a dialog is open or during a
keyboard move.

## Side panel (right; create, view, edit)

- Opens beside the board (board stays visible and usable for reading), heading "New ticket" or
  "Edit #12" / "Edit <title>". Top right: Clone, Delete and the pin; closing is Cancel (✕) in the
  footer, Escape, Save or a click on the board.
- Pin button ("Pin panel", `aria-pressed`, `Alt+D`), kept in `localStorage` key
  `kanban-board.panel`. Unpinned: the panel floats over the board while a ticket is open and goes
  away when it closes. Pinned: the panel is always docked on the right and the board narrows; with
  no ticket open it shows the heading "No ticket open", the hint "Click a card to open it, or press
  N for a new ticket.", the pin, and the form greyed out: every field in place, empty, `inert` (not
  focusable or clickable), no Clone, Delete or Open in Obsidian. Opening a ticket fades its text and
  the fields in (off under reduced motion). No pin on a phone (the sheet only shows a ticket).
- Fields, in this order: Title*, Column (default `defaultState`) and Priority (P0, P1, P2; default
  P2), Requester (suggestions), Created (editable, today when creating) and Due date, Tags
  (comma-separated, without `priority/*`; used tags listed below as buttons that add them), then
  Description (the largest element).
- The panel is 560px wide by default; its left edge is a draggable separator ("Resize ticket
  panel", also ←/→ when focused), 360px up to the window width minus 80px, kept in `localStorage`
  key `kanban-board.panel-width`; no handle on a phone. The "Move to" buttons show on a phone only.
- Description shows the formatted text unless its textarea has the focus. Click, tap or Tab into it, the
  Preview button (`aria-pressed`) or `Alt+P` start editing the raw Markdown; on blur the formatted text is
  back. Links, selecting text and switching windows keep the view. Formatted: (headings, bold, italic, strike, highlight, code, lists, task lists, quotes, rules,
  http(s)/mailto links). Links to notes and web images show as text; Preview writes nothing.
  Images and documents, pasting, dropping and "Save anyway": feature 003
  [ui.md](../../003-paste-images/contracts/ui.md).
- Save with empty Title: blocked, field marked and described (an empty Requester is saved empty). Due before created:
  inline warning, Save still allowed.
- Close, Cancel or Escape with unsaved changes: first shows "You have unsaved changes. Press Cancel
  or Escape again to discard them."; second time closes without writing.
- Edit mode adds "Open in Obsidian" (`obsidian://open?vault=<vault name>&file=<vault-relative
  path without .md>`).
- A new ticket goes last in its column's section for the chosen priority.

## Refresh

Re-read settings and tickets on `visibilitychange` to visible, on window `focus`, and on
"Refresh". Deferred while a drag, keyboard move or the side panel is open; runs once they end. No
timers. Filters, search, fold states and the sidebar state survive a refresh.

## Errors

Every failed read or write shows a dismissible message naming the file and what was not saved. Messages rise in
at the bottom centre with a time-left bar and go by themselves after 6 seconds, held while hovered
or focused (FR-043).
Nothing fails silently.

## Ticket panel layout

Top to bottom: title (large), Column and Priority, Requester / Created / Due date in one row, Tags with the used-tag pills, Description (takes all remaining height, resizable, with Preview), then a sticky footer right under the description: "Open in Obsidian" on the left and Cancel (✕) and Save (✓) icon buttons on the right of one row (on hover Cancel turns red, Save green). Clone and Delete sit in the heading row next to the pin, bordered icon buttons like the pin (the card's icons; Clone blue and Delete red on hover), and are hidden in a pinned panel with no ticket open. Every button has an accessible name and tooltip.
