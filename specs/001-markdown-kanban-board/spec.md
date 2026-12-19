# Feature Specification: Markdown Kanban Board

**Feature Branch**: `001-markdown-kanban-board`

**Created**: 2026-12-12

**Status**: Complete

**Input**: User description: "Create browser based board that enables creation of columns (backlog P2,
backlog P1, backlog P0, doing, review, done). Each ticket is a markdown file. Use Obsidian notation
for parameters (YAML frontmatter, e.g. `type: note`, `created: 2026-04-18`, `tags: ["inbox",
"todos"]`). Each ticket should have the fields Requester, Creation Date, Due Date, State
(corresponding to the columns). Store required settings in a json that also lives in the vault.
When opening the page the vault needs to be selected. Use the design of my other apps. Drag and drop
to move tickets around and sort, with a visual color highlight showing where the ticket will land
while dragging. Create new tickets in the browser with all required text fields. Research if the
page can be integrated into Obsidian."

## Clarifications

### Session 2026-12-16

- Q: When does the panel show the description formatted? → A: By default. A click into it shows the raw
  Markdown to edit; as soon as the focus leaves the box, it is formatted again (FR-032).

### Session 2026-12-14

- Q: What does the panel's pin mean? → A: Pinned, the panel always stays on the right; unpinned, it
  floats while a ticket is open and goes away after (FR-032).
- Q: How does a pinned panel with no ticket look? → A: Draft A of two: the form greyed out in
  place, empty and unusable; the next ticket's text fades in (FR-032).
- Q: Where do Clone and Delete go in the panel? → A: Next to the pin, bordered like it; Open in
  Obsidian, Cancel and Save share one footer row under the Description (FR-032).
- Q: How is the Backlog sorted by due date? → A: Per priority section, one button after the
  overdue count cycling board order ⇅, earliest first ↑, latest first ↓; view only (FR-044).
- Q: What does a click on "N overdue" do? → A: Blinks the column's overdue cards twice (FR-045).
- Q: What stays on top while scrolling? → A: Draft B of two: the column headings and the current
  priority label under them; about 10px between a heading and its first label (FR-046).

### Session 2026-12-12

- Q: When a ticket's title changes in the browser, should its file be renamed? → A: No. The file
  name is a continuously increasing ticket number followed by a shortened headline, set once at
  creation; the full title lives in a `title` property.
- Q: Where is a ticket's position inside its column saved? → A: As an `order` number in each
  ticket; a drop picks a value between the neighbours so usually only the moved file changes.
- Q: How are the backlog and priorities organised? → A: Backlog P2, P1 and P0 merge into one
  Backlog column; the columns are Backlog, Doing, Review, Done. Every column shows its tickets in
  P0, P1 and P2 sections stacked top to bottom, each tinted with its own shade of one colour (P0
  strongest). Sections are per column and need not line up across columns.
- Q: What marks a ticket's priority? → A: The tags `priority/p0`, `priority/p1`, `priority/p2`.
  A ticket without one counts as P2.
- Q: What does dropping a card into another priority section do? → A: It sets that section's
  priority tag (replacing any other priority tag, keeping all other tags), as well as column and
  order. Changed 2026-12-16: only within the ticket's own column; a drag to another column keeps
  the priority.
- Q: Which layout? → A: Columns with shaded priority sections (mockup A), foldable cards (from C),
  a side panel for viewing, editing and creating tickets instead of a dialog (from D), and search
  and filters in a left sidebar (from B) that folds away to the left with « and ».
- Q: When does an open board show changes made in Obsidian? → A: It re-reads the tickets when
  its tab regains focus, and on a Refresh button.
- Q: Which UI changes made after the redesign belong in the spec? → A: All of them, as built:
  theme switch (FR-025), priority sections (FR-029), card footer with icons and short dates (FR-011,
  FR-031), Markdown preview and field order (FR-032), clone icon (FR-037), tag filter (FR-033),
  keyboard shortcuts and their overlay (FR-039, FR-040).
- Q: Which look, after comparing seven redesigns on the canvas? → A: Version 3: open columns of
  large cards, columns that fold to a rail of one-line rows and then to a strip of numbers,
  priority chips instead of tinted sections, no lane bands, search in the header (FR-011,
  FR-029, FR-031, FR-033).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open my vault and see the board (Priority: P1)

the owner opens the board page in the browser. The page asks them to select their Obsidian vault. After they
picks it, the board shows one column per configured state (by default: Backlog, Doing, Review,
Done), each split into P0, P1 and P2 sections, and one card per ticket file, in the column matching
the ticket's state, the section matching its priority, and in its saved order. Each card shows the title, requester, creation date and due date.
On later visits, and on a reload, the page opens the same vault by itself while the browser still
grants access; otherwise it offers to reopen it with one confirmation instead of a full picker.

**Why this priority**: Without reading the vault there is no board. This alone already replaces
browsing ticket notes by hand.

**Independent Test**: Point the page at a fixture vault containing ticket files in several states;
every ticket appears once, in the right column, in the right order.

**Acceptance Scenarios**:

1. **Given** a vault with no board settings file, **When** the owner selects it, **Then** the board
   creates the settings file with the four default columns and the default ticket folder, and
   shows an empty board.
2. **Given** a vault with 40 ticket files, **When** the owner selects it, **Then** 40 cards appear, each
   in the column named by its `state` field.
3. **Given** a ticket whose `state` matches no configured column, **When** the board loads,
   **Then** the ticket is shown in a visible "Unknown state" area with its file name, not hidden.
4. **Given** a ticket file with broken frontmatter, **When** the board loads, **Then** the board
   lists it as unreadable with its file name and leaves the file untouched.
5. **Given** the board is open and the owner edits a ticket's state in Obsidian, **When** they switch
   back to the board's tab (or presses Refresh), **Then** the card shows in the new column.

---

### User Story 2 - Move and sort tickets by drag and drop (Priority: P1)

the owner drags a card to another column, or to another position in the same column. While dragging, a
colored highlight shows exactly where the card will land (the target column and the gap between
the two cards it will sit between). When they drop, the card stays there, and the ticket file's
state and order are saved to the vault.

**Why this priority**: Moving work across the board is the core of a Kanban board.

**Independent Test**: Drag a card from Backlog to between the first and second card in Doing;
the highlight marks that gap during the drag; after drop and reload, the card is second in Doing
and its file says `state: doing`.

**Acceptance Scenarios**:

1. **Given** a card in Backlog, **When** the owner drags it over Doing, **Then** the insertion point
   in Doing is highlighted in color before they drop.
2. **Given** a drag in progress, **When** the owner drops the card, **Then** the highlight disappears,
   the card sits at the highlighted spot, and the ticket file's state and order are updated.
3. **Given** three cards in Doing, **When** the owner drags the third above the first, **Then** the
   order is saved and survives a reload.
4. **Given** a drag in progress, **When** the owner presses Escape or drops outside any column,
   **Then** nothing changes and no file is written.
5. **Given** the ticket file was changed in Obsidian after the board loaded it, **When** the owner
   drops the card, **Then** the board does not overwrite the file, reloads the ticket, and tells
   them the move was not saved.
6. **Given** the owner uses only the keyboard, **When** they focus a card, **Then** they can move it to
   another column and position without a mouse.

---

### User Story 3 - Create a ticket in the browser (Priority: P2)

the owner clicks "New ticket", fills in title, requester, due date, state and description, and saves.
A new Markdown file appears in the vault's ticket folder, readable in Obsidian, and the card
appears in the chosen column.

**Why this priority**: Tickets can be created in Obsidian by hand, so the board is useful without
this, but creating them here is faster and gets the format right.

**Independent Test**: Create a ticket in the browser, then open the file in Obsidian: the
Properties view shows requester, created, due and state, and the body shows the description.

**Acceptance Scenarios**:

1. **Given** the new-ticket form, **When** the owner saves with a title and requester, **Then** a file
   named with the next ticket number and the shortened title (e.g. `0042 Fix login page.md`) is
   created in the ticket folder, with `id: 42`, the full `title`, and `created` set to today.
2. **Given** the new-ticket form, **When** the title is empty, **Then** saving is blocked
   and the field is marked; an empty requester is saved as an empty `requester:` line.
3. **Given** a ticket file with the same name already exists, **When** the owner saves, **Then** the
   existing file is not overwritten; the new file gets a distinct name.
4. **Given** a due date earlier than the creation date, **When** the owner saves, **Then** they are warned
   but may still save.
5. **Given** a new ticket saved in Doing with priority P1, **When** the board refreshes, **Then**
   the card is last in Doing's P1 section.

---

### User Story 4 - Edit an existing ticket in the browser (Priority: P3)

the owner opens a card to see all its fields and description, changes any of them, and saves. Only the
changed fields are written; everything else in the file stays exactly as it was.

**Why this priority**: Editing in Obsidian works without this; it is convenience.

**Independent Test**: Edit a fixture ticket's due date in the browser; the file differs only in
the `due` line.

**Acceptance Scenarios**:

1. **Given** a ticket with extra properties and wikilinks, **When** the owner changes the due date,
   **Then** only the `due` value changes in the file.
2. **Given** an open ticket, **When** the owner clicks "Open in Obsidian", **Then** Obsidian opens that
   note.

---

### User Story 5 - Columns follow my settings (Priority: P3)

The columns, their order and names come from the board settings file in the vault. The owner changes
columns only by editing that file (in Obsidian or any text editor) and reloading the board; the
board has no column editor.

**Why this priority**: The four default columns cover the stated need; changing them is rare.

**Independent Test**: Change the column list in the settings file, reload; the board shows the
new columns in the new order.

**Acceptance Scenarios**:

1. **Given** the settings file lists five columns, **When** the board loads, **Then** exactly five
   columns appear in that order.
2. **Given** the settings file is missing or malformed, **When** the board loads, **Then** a
   missing file is created with defaults, and a malformed one is left untouched with a clear error.

---

### User Story 6 - Research: use the board inside Obsidian (Priority: P3)

Find out whether the board can be used from inside Obsidian (for example in an Obsidian pane), and
record the options, what each needs, and a recommendation. This story delivers a written
decision, not a working integration.

**Why this priority**: Explicitly requested as research; the browser board stands on its own.

**Independent Test**: The research note lists at least three options with what works offline,
whether the vault can still be written, the effort, and a recommendation.

**Acceptance Scenarios**:

1. **Given** the research is done, **When** the owner reads it, **Then** each option states whether it
   keeps tickets as one-file-per-ticket and works with no network.

### User Story 7 - See and change priority by section (Priority: P1)

Each column shows its tickets in three sections, P0, P1 and P2, stacked top to bottom, each under a
slim label; each card carries a chip, P0 orange, P1 blue, P2 grey. A ticket's section comes from its priority tag
(`priority/p0`, `priority/p1`, `priority/p2`; no tag means P2). The owner drags a card into another
section of the same column, and the ticket's priority tag changes with it; a drag to another
column keeps the priority.

**Why this priority**: Priority was the reason for the three backlog columns; the sections keep
it visible on the whole board with one Backlog column.

**Independent Test**: In the fixture vault, drag a P2 card into Backlog's P0 section; the card is
there after reload and its file's tags show `priority/p0` with its other tags unchanged.

**Acceptance Scenarios**:

1. **Given** a ticket tagged `priority/p1`, **When** the board loads, **Then** it is in its
   column's P1 section.
2. **Given** a ticket with no priority tag, **When** the board loads, **Then** it is in the P2
   section and its file is not changed.
3. **Given** a P1 ticket with tags `web` and `priority/p1`, **When** the owner drops it into its
   column's P0 section, **Then** its tags become `web` and `priority/p0` and nothing else changes
   in the file except `order`; dropped anywhere in another column, it lands in that column's P1
   section with its tags unchanged.
4. **Given** a column with no P0 tickets, **When** the owner drags one of its cards, **Then** the empty
   P0 section is still a visible drop target.
5. **Given** a ticket tagged both `priority/p0` and `priority/p2`, **When** the board loads,
   **Then** it shows as P0 (the highest wins).

---

### User Story 8 - Fold and unfold columns (Priority: P2)

Each column folds in two steps. Unfolded, its cards are full: number, title, the start of the
description, requester, tags and date. Folded once, each card is one line: number, title and due
date. Folded twice, the column is a narrow strip with its name and count written upright and only
the ticket numbers, still in their priority sections. Each column header has a fold and an unfold
control. The last column (Done) starts folded once, all others start unfolded; the choice is
remembered.

**Why this priority**: Finished work stays out of the way while open work shows its details.

**Independent Test**: Load the fixture vault with one ticket in Done: it shows one line; fold Doing
twice and it shows only numbers; unfold it and requester and due date appear; no file changes.

**Acceptance Scenarios**:

1. **Given** the board just loaded, **When** the owner looks at Done, **Then** its cards are one line
   each, and Backlog's and Doing's cards are full.
2. **Given** a column, **When** the owner activates its fold control (mouse or keyboard), **Then** it
   folds one step; its unfold control unfolds it one step; after a reload it is folded as it was left.

---

### User Story 9 - Search and filter in a foldable sidebar (Priority: P2)

A sidebar on the left has a search box and filters for priority and requester, each with counts.
Typing narrows the board to matching cards at once. The sidebar folds away to the left with a «
control and comes back with a » control; the board takes the freed width.

**Why this priority**: With all backlog priorities in one column, finding a ticket needs search.

**Independent Test**: Type "login" in the search box: only the matching cards stay, column counts
show matches of total; clear it and all cards return. Fold the sidebar: only » remains; reload:
it is still folded.

**Acceptance Scenarios**:

1. **Given** the board, **When** the owner types "login", **Then** only cards whose number, title,
   requester, tags or description contain "login" (any case) are shown.
2. **Given** filters P0 and requester Ben are on, **When** the board shows, **Then** only P0
   tickets requested by Ben are shown.
3. **Given** a filter is active, **When** the owner drags a visible card, **Then** the move works and
   hidden cards keep their places.
4. **Given** the sidebar is open, **When** the owner activates «, **Then** it folds to a narrow strip
   with », and stays folded after a reload.

---

### Edge Cases

- Ticket files elsewhere in the vault (outside the ticket folder) are ignored.
- Two tickets claim the same position in a column: the board orders them by order value, then by
  file name, and never drops either.
- A ticket has no order value (written by hand in Obsidian): it appears after the ordered tickets
  of its column, by creation date.
- A title contains characters not allowed in file names (`/ \ : * ? " < > |`, `#`, `^`, `[`, `]`):
  they are removed from the file name; the full title is kept in the `title` property.
- The ticket with the highest number is deleted in Obsidian: its number is not reused.
- A hand-written ticket has no `id` or `title`: it loads with its file name as title and no
  number. The board never assigns a number to an existing ticket, also not when it is edited.
- The browser cannot write files, or the owner denies folder access: the board says so plainly and does
  not pretend to save.
- A save fails midway (disk full, permission revoked): no half-written ticket remains and the
  error is shown.
- A ticket has a due date in the past and is not done: the card marks it as overdue with a pulsating red due date.
- A column has many tickets: the board scrolls under the column headings (FR-046); the board stays usable with 500
  tickets.

## Requirements *(mandatory)*

### Functional Requirements

**Vault and settings**

- **FR-001**: On opening, the page MUST ask the owner to select their vault folder before showing any
  board. On later visits and reloads it MUST open the last vault by itself while the browser still
  grants access, and otherwise offer to reopen it with one click. A folder button right of the
  vault's name in the header MUST open another vault (an open ticket is closed first; with unsaved
  changes the panel asks to discard them and the vault stays); the search and filters are cleared.
- **FR-002**: The board MUST keep its settings in one JSON file inside the vault. Settings hold at
  least: the ticket folder (relative to the vault), the ordered list of columns (each with a
  display name and the state value written to tickets), the default column for new tickets, and the highest ticket number issued.
- **FR-003**: If the settings file is missing, the board MUST create it with the defaults: ticket
  folder `Kanban/Tickets`, columns Backlog, Doing, Review, Done, default column Backlog. A malformed settings file MUST NOT be overwritten.
- **FR-004**: The board MUST read and write only inside the selected vault, only the settings
  file, the ticket folder and files directly in the vault's `.trash/` (FR-038) and `Archive/` (FR-041),
  and MUST NOT touch `.obsidian/`. Images and documents of tickets live in the same places (feature 003). The ticket folder
  and `Archive/` are sorted into folders by year and month (feature 004).

**Ticket format**

- **FR-005**: Each ticket MUST be one Markdown file in the ticket folder (in a month folder, feature 004), with YAML frontmatter
  that Obsidian's Properties view shows, and the description as the Markdown body.
- **FR-006**: The board MUST write these frontmatter properties when it creates a ticket: `type: ticket`, `requester` (text), `created`
  (date, YYYY-MM-DD), `due` (date, YYYY-MM-DD, may be empty), `state` (the column's state value),
  `order` (number, position within the column), `tags` (list, may be empty), `id` (the ticket
  number) and `title` (the full headline). Which properties a ticket needs to load is set by FR-008.
- **FR-006a**: Each new ticket MUST get the next ticket number: one higher than both the highest
  number ever issued (kept in the settings file) and the highest `id` found in the ticket folder.
  Numbers MUST never be reused, even after a ticket is deleted.
- **FR-006b**: A new ticket's file name MUST be the ticket number, zero-padded to four digits,
  a space, and the title shortened to at most 40 characters at a word boundary with file-name
  characters removed (e.g. `0042 Fix login page.md`). The file name MUST NOT change after
  creation; cards show the number and the full title.
- **FR-007**: Saving a ticket MUST change only the fields that changed. Other frontmatter keys,
  their order, and the body MUST stay byte for byte.
- **FR-008**: Ticket files written by hand in Obsidian that follow FR-006 (with `order` or `tags`
  missing) MUST load without error.
- **FR-009**: The ticket format MUST be documented in the repository so a ticket can be written
  by hand.

**Board**

- **FR-010**: The board MUST show one column per configured column, in settings order, each with
  its ticket count, and one card per ticket in its column, ordered by `order`.
- **FR-011**: Each card MUST show its number and title; unfolded (FR-031) also a priority chip
  (P0 orange, P1 blue, P2 grey), the requester's full name in a blue pill, checklist progress (`1/2`), the
  tags as pills (reordered when that needs fewer lines, the file's order untouched) and the due date. Due dates read in days when late or near (`3d late`, `today`,
  `tomorrow`, `in 5d`), else short (`1 Nov`, with the year only when it is not the current year);
  the last column shows the short date. Overdue tickets (due date in the past, not in the last
  column) show the due date with a clock icon in `--danger`, pulsating (a glowing halo; static
  with reduced motion), and the column heading counts them.
- **FR-011a**: The board MUST re-read the ticket folder and settings file each time its browser
  tab regains focus, and when the owner presses a Refresh button. It MUST NOT re-read while a drag or
  an unsaved form is in progress; it re-reads once that ends. It does not poll in the background.
- **FR-012**: Tickets the board cannot place (unknown state) or read (broken frontmatter) MUST be
  listed visibly with their file names.

**Drag and drop**

- **FR-013**: The owner MUST be able to drag a card to any column, to any position in its priority
  section there, and to any position in its own column (FR-030).
- **FR-014**: While dragging, the board MUST highlight in color the target column and the exact
  insertion point; only one insertion point is highlighted at a time.
- **FR-015**: On drop, the board MUST set the moved ticket's `state` and give it an `order` value
  between its new neighbours, so that normally only the moved ticket's file is written. Only
  when no value fits between the neighbours MAY the board renumber that one column, writing
  each of its tickets once. Order MUST NOT be stored anywhere else.
- **FR-016**: Escape or dropping outside a column MUST cancel the move with no file written.
- **FR-017**: Cards MUST be movable between and within columns by keyboard alone.

**Create and edit**

- **FR-018**: The owner MUST be able to create a ticket with title (required), requester (optional),
  due date, state (defaults to the default column), tags and description. `created` defaults to
  today and can be changed. The requester and tags fields suggest values already used in the vault.
- **FR-019**: Creating a ticket MUST NOT overwrite an existing file; a name clash MUST yield a
  distinct file name.
- **FR-020**: The owner MUST be able to open a ticket on the board, in a side panel, to see all its fields and
  description, and to open it in Obsidian.
- **FR-021**: The owner MUST be able to edit an existing ticket's title, requester, due date, state,
  tags and description in the browser, using the same form as creation. `created` can be changed too.
  Saving follows FR-007 and FR-022. Changing the title changes only the `title` property; the
  file is never renamed, so links from other notes keep working.

**Safety**

- **FR-022**: Before any write, the board MUST check the file on disk still matches what it
  loaded; if not, it MUST NOT overwrite, MUST reload the ticket and tell the owner. An edit in the panel
  stays open instead and can be saved anyway (amended 2026-12-15, feature 003 FR-015).
- **FR-023**: A failed write MUST leave no partial file and MUST show an error.
- **FR-024**: The board MUST work with no network connection and make no network requests.

**Design**

- **FR-025**: The board MUST use the visual design of the owner's other apps (money-tracker,
  worktime-tracker and others): their shared color palette, the platform's system font,
  radius, shadow and motion scales, and light and dark themes. A Light / Dark / Auto switch in the
  header, as in money-tracker, picks the theme; Auto follows the system setting. The choice is
  kept in browser storage (a convenience; losing it means Auto).
- **FR-026**: Motion (drag animations) MUST respect the system's reduced-motion setting, and the
  board MUST have no serious or critical accessibility violations.

**Priority sections, folding, side panel, sidebar**

- **FR-028**: A ticket's priority MUST come from its tags: `priority/p0`, `priority/p1`,
  `priority/p2` (any case, with or without a leading `#`); with several, the highest wins; with
  none, it is P2.
- **FR-029**: Each column MUST show three sections in the order P0, P1, P2, each a slim label
  with the priority's dot, name and count (no tinted box; canvas version 3). Empty sections stay
  visible as drop targets. Sections need not line up across columns.
- **FR-030** (changed 2026-12-16): Dragging a card to another column MUST keep its priority and
  tags: wherever it is over that column, the target is the section of its own priority. Dropping it
  into a section of another priority within its own column MUST remove every `priority/*`
  tag from the ticket and add the section's tag, keeping all other tags in their order. A drop
  within the ticket's own priority MUST NOT change its tags.
- **FR-031**: Every column MUST have three fold levels, set with fold and unfold controls in its
  header. Unfolded: full cards with number, title, the first lines of the description, formatted
  as Markdown (as in the panel's Preview, FR-032, but links as plain text), then a top row with
  priority chip, number, checklist progress and tags; the due date and under it the requester's
  full name in a blue pill sit at the top right, and the tags, title and description wrap around
  them and use the card's full width below; the move arrows (FR-047) with the Done check between
  them (FR-048) above the clone and delete icons sit in the lower right
  corner, the text wrapping around them (FR-011). Folded once: one line per card, number,
  title and due date (overdue in red). Folded twice: a narrow strip with the column's name and
  count upright and each ticket's number in its priority section (overdue in red); cards still
  open, drag and move from there. The last column starts folded once, the others unfolded; the
  level is kept in the browser per column.
- **FR-032**: Opening, editing and creating a ticket MUST happen in a side panel on the right.
  Unpinned, it floats over the board (fading in) while a ticket is open and goes away when the
  ticket is closed. Pinned, it stays docked beside the board at all times (the board narrows), and
  with no ticket open shows "No ticket open", a hint and the empty fields greyed out and unusable;
  the text of the next ticket fades in; the pin choice is remembered (amended
  2026-12-14: the pin used to switch between floating and docked only). A click on the board (not
  on a card) closes the ticket in both modes, like Cancel; so do Escape and Save. Motion is off under reduced motion. Used tags
  are listed under the tags field and added with a click. The panel has the fields of FR-018 plus Priority (P0, P1, P2; default
  P2), and the behaviour of FR-018–FR-021 (validation, Open in Obsidian,
  discard confirmation). Fields run Title, Column and Priority, Requester / Created / Due date, Tags, then
  Description, which takes the remaining height. The panel is 560px wide by default and resizable
  by dragging its left edge (360px up to the window width minus 80px, remembered; keyboard ←/→; no
  handle on a phone). Clone and Delete are bordered icon buttons with the card's icons in the
  heading row next to the pin (blue / red on hover); a sticky footer right under the Description
  holds Open in Obsidian and the ✕ Cancel and ✓ Save icon buttons (red / green on hover). The page has an inline SVG icon. The Description shows the Markdown
  formatted whenever its box does not have the focus, so also when a ticket opens; a click or tap into it,
  Tab, the Preview button or `Alt+P` shows the raw Markdown to edit, and leaving the box formats it
  again. A click on a link, selecting text and switching to another window do not change the view
  (amended 2026-12-16: it used to open as raw text with a Preview toggle). Formatted are headings, emphasis, code, lists, task lists, quotes, rules and http(s)/mailto links;
  links to notes and web images show as text, nothing is loaded from outside the vault, and Preview
  writes nothing. Images and documents next to the ticket are shown and opened (amended 2026-12-15,
  feature 003 FR-010, FR-016, FR-017).
- **FR-037**: Each card MUST have a clone control (copy icon, accessible name "Clone #12 Title")
  that opens the panel as a new ticket prefilled
  with that ticket's title, requester, priority, column, due date, tags and description; saving
  creates a new numbered ticket (FR-018, FR-019) and leaves the original unchanged.
- **FR-038**: Each card MUST have a trash control. It MUST ask for confirmation in a dialog, then
  move the ticket file to the vault's `.trash/` (Obsidian's trash) instead of removing it, and offer
  Undo, which moves it back. A ticket changed in Obsidian since loading MUST NOT be deleted.
- **FR-033**: The header MUST offer a search box (matching number, title, requester,
  tags and description, any case, as the owner types), and a sidebar on the left a priority filter, a requester filter and a
  tag filter (every tag except `priority/*`), each option with its count, and a "Clear filters" control. Options combine with OR inside a group and
  AND across groups. Hidden cards are only hidden; column and section counts show "shown of total"
  while a filter is active.
- **FR-034**: The sidebar MUST fold to the left with a « control and unfold with a » control. Its
  folded state is remembered in browser storage (a convenience; losing it unfolds the sidebar).
- **FR-035**: While a search or filter is active, moves MUST still work; a dropped card's order is
  computed between its visible neighbours.
- **FR-036**: A vault set up with the first layout (columns `backlog-p0`, `backlog-p1`,
  `backlog-p2`) MUST show an offer to merge them. On confirmation, every ticket in one of those
  states gets `state: backlog` and the matching priority tag, then the settings file gets one
  Backlog column in their place; nothing is written without the confirmation, and a file changed
  since it was read stops the merge before anything is written.
- **FR-041**: The header MUST have an Archive button next to Refresh ("Archive done tickets older
  than 30 days"). It finds the tickets in the last column whose file has not changed for over 30
  days; if there are none it says so and writes nothing. Otherwise it MUST ask in the FR-038 dialog,
  listing them, then move each file to the vault's `Archive/` folder, into its month (feature 004; a free name if one is taken)
  and offer Undo, which moves them back. A ticket changed in Obsidian since loading MUST be skipped
  and counted in the message.
- **FR-042**: The header MUST have Undo and Redo icon buttons (icons only, accessible names "Undo"
  and "Redo") centred in the header, either side of the New ticket button (a + icon only);
  the search box stays on the right. Undo reverts the board's
  last action (move, priority, create, edit, delete, archive; attachments that moved with a ticket go
  back too, feature 003 FR-014) by putting back every ticket file it
  wrote; Redo repeats an undone action. Each is disabled when there is nothing to undo or redo; a
  new action clears Redo. Before writing, every file is checked: if one changed since (in Obsidian
  or elsewhere), nothing is written and a message names it. The settings file is never undone (a
  ticket number is not issued twice), nor is the one-time backlog merge (FR-036). The history
  lasts until the page is reloaded. Actions run one after the other: pressing a move twice while it
  is still being saved counts once. A message's Undo button (FR-038, FR-041) undoes the same step
  and stays only on the newest message.
- **FR-043**: Every message (errors and messages with Undo alike) MUST rise in at the bottom
  centre and vanish by itself after 6 seconds, sinking back out; a thin bar along its bottom edge
  (red for errors) shrinks to show the time left and stops while the message is held. While the pointer is on it or
  focus is in it, it stays; when both leave, the rest of its time runs (at least 1.5 seconds).
  Dismiss and Undo close it at once. With reduced motion it appears and goes without moving,
  and the bar stays full.
- **FR-044** (added 2026-12-14): The Backlog column MUST offer a sort by due date within each
  priority section: one button in its heading, right after the overdue count, cycles board order
  (arrows up and down) → earliest due first (arrow up) → latest due first (arrow down) → board
  order. Tickets without a due date come last either way; equal dates keep the board order. The
  sort only changes the view: it writes no file and no `order`; it is remembered in the browser.
  Shown unfolded and folded once, not as the narrow strip. While sorted, a drag or keyboard move
  targets a Backlog section as a whole (highlighted, no in-between line), the card takes its
  due-date place there, a move within its own section writes nothing, and the keyboard steps
  from section to section.
- **FR-045** (added 2026-12-14): A click on a column's "N overdue" MUST blink that column's
  overdue cards twice in red, like the overdue date's pulse (about 3 seconds), and scroll the first
  into view; with reduced motion they get a steady red ring for that time instead.
- **FR-046** (added 2026-12-14): While the board scrolls down, every column heading MUST stay at
  the top (also of a column shorter than the others), with the label of the priority section in
  view right under it until the next section pushes it out; a folded column stays on top as a
  whole. Desktop only: on a phone each column is its own carousel page.
- **FR-047** (added 2026-12-15, changed 2026-12-18): A full card MUST have an arrow button to the
  previous column and one to the next, above Clone and Delete; where there is no such column the
  arrow stays in its place, disabled (faded, not clickable, out of the tab order, tooltip "No
  column to the left/right"). The arrows and the Done check (FR-048) are drawn bolder than Clone
  and Delete, and the five icons sit close together. The ticket keeps
  its priority and goes to the end of that section (its due-date place in a sorted Backlog); Undo
  takes it back like any move.
- **FR-048** (added 2026-12-18): A full card outside the last column MUST have a check button
  between its move arrows that moves the ticket to the last column (Done, whatever its name) in one
  click, keeping its priority and going to the end of that section, like FR-047; Undo takes it back.
  Grey like the other card icons, green (`--ok`) on hover; tooltip "Move to Done", accessible name
  "Move #12 Title straight to Done". On cards in Done the check's place stays empty; in the column
  before Done the check and the right arrow both stay. No shortcut and no confirmation.

**Keyboard shortcuts**

- **FR-039**: Every board action MUST be reachable by keyboard shortcut, as listed in
  [shortcuts-concept.md](shortcuts-concept.md): single keys on the board (`N` new ticket, `/`
  search, `R` refresh, `A` archive (FR-041), `S` sidebar, `Shift+1/2/3` priority filter, `X` clear filters, `T` theme),
  `H J K L` or the arrows to move focus between cards, and on the focused card `Enter`/`O` open,
  `F` fold its column one step, `Shift+F` unfold it one step, `C` clone, `D`/Delete delete (with the FR-038 dialog),
  `1/2/3` set the priority, `Shift+H J K L` move, `Shift+O` open in Obsidian; `Cmd/Ctrl+Z` undoes
  the last change and `Cmd/Ctrl+Shift+Z` redoes it (FR-042). In the side panel `Cmd/Ctrl+Enter` or `Cmd/Ctrl+S`
  saves, `Alt+P` toggles Preview, `Alt+D` the pin, `Alt+O` opens in Obsidian. Single keys do
  nothing while typing in a field, while a dialog is open or during a keyboard move; letters and
  `?` `/` follow the typed character, digits and `Alt` keys the physical key, so a German layout
  works. Browser shortcuts (Cmd/Ctrl+N, T, W, R, F, L, P) are not taken. The Backlog sort (FR-044),
  "N overdue" (FR-045) and "Open another vault" (FR-001) have no key of their own: they are reached
  with Tab and pressed with Enter or Space.
- **FR-040**: `?` or a help button at the top right of the header ("Keyboard shortcuts") MUST
  open a full-screen overlay on a near-black backdrop, in both themes, listing every shortcut by
  group, with ⌘/⌥ on a Mac and Ctrl/Alt elsewhere. Escape, `?`, its Close button or a click on the
  backdrop closes it, and focus returns where it was. Buttons with a shortcut name it in their
  tooltip.

**Research**

- **FR-027**: The project MUST record a written assessment of integrating the board into Obsidian,
  covering at least: embedding the page in an Obsidian pane, running the board as an Obsidian
  plugin, and existing Obsidian plugins or core features that offer a similar board, with a
  recommendation.

### Key Entities

- **Vault**: The owner's Obsidian vault folder, selected on opening. Holds the settings file and the
  ticket folder.
- **Board settings**: One JSON file in the vault. Ticket folder, the highest ticket number issued,
  ordered columns (name, state
  value), default column.
- **Column**: A display name and the state value tickets carry to belong to it. Order comes from
  the settings.
- **Ticket**: One Markdown file named `<number> <short title>.md`. Number (`id`), title, requester, created, due, state, order, tags,
  description (body), plus any other properties the owner adds in Obsidian, which the board keeps.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From opening the page to seeing the board of a previously used vault takes under
  5 seconds and at most two clicks.
- **SC-002**: A board of 500 tickets loads in under 3 seconds and dragging stays smooth (no
  visible stutter) on the owner's laptop.
- **SC-003**: Creating a ticket takes under 30 seconds, and the created file opens in Obsidian
  with every field shown in Properties, with no manual fix.
- **SC-004**: In 100 drag-and-drop moves, every card lands where the highlight showed and is in
  the same place after reload.
- **SC-005**: Zero tickets lost or overwritten: in all tests, every file not deliberately changed
  is byte-identical afterwards, including when the same file is changed in Obsidian at the same
  time.
- **SC-006**: Every function works with the network switched off.
- **SC-007**: Side by side with the other apps, the board is recognizably the same family (same
  colors, font, shapes) in both light and dark mode.

## Assumptions

- The owner uses a desktop browser that can read and write a local folder (Chromium-based, e.g. Chrome
  or Edge). Other browsers are out of scope for writing; the board says so when opened in one.
  The exact list is decided in the plan (constitution: Platform Constraints).
- The settings file lives at `Kanban/kanban-settings.json` in the vault; tickets default to
  `Kanban/Tickets/`. Both paths are visible in the Obsidian file explorer (settings files are not
  shown as notes but are synced with the vault).
- Property names are lowercase English (`requester`, `created`, `due`, `state`), matching the
  example's `created`. State values are lowercase slugs (`backlog`,
  `doing`, `review`, `done`); column display names are free text.
- Requester is free text; the form suggests requesters already used.
- Due date is optional; creation date is required and set automatically.
- Columns are changed only in the settings file; there is no column editor in the browser
  (clarified 2026-12-12).
- Done tickets stay in the Done column until the owner archives them (FR-041). "Done for 30 days" is
  read from the file's last change, so editing a done ticket restarts the 30 days.
- One board per vault. Multiple boards, swimlanes, WIP limits and saved filters are out of
  scope (search and filters are in scope since US9).
- "Design of my other apps" means the shared palette and tokens already copied between
  money-tracker, worktime-tracker and others (the money-tracker tokens record that origin).
- Research findings (FR-027) are recorded during planning; implementing an Obsidian integration is
  a separate feature if chosen.
