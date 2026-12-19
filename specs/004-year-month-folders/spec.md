# Feature Specification: Year/Month Folders for Tickets

**Feature Branch**: `004-year-month-folders`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Migrate data layout to year/month partitioning."

## Clarifications

### Session 2026-12-16

- Q: Which folders get month folders? → A: Both the ticket folder and `Archive/`; the trash stays flat (FR-007).
- Q: How is the migration started? → A: With a button named "v1.1 migration" next to the Archive button (FR-009).

## User Scenarios & Testing *(mandatory)*

Today every ticket, image and document lies directly in one folder (`Kanban/Tickets/`), and archived
tickets lie directly in `Archive/`. Both lists only grow. This feature sorts the files into a folder per
year and month, for example `Kanban/Tickets/2026/12/0042 Fix login redirect.md`, and moves the existing
files there once, when the owner starts it.

In this specification a **month folder** is `<year>/<month>` (four and two digits) inside a folder the
board keeps tickets in, and an **attachment** is an image or document a ticket refers to (feature 003).

### User Story 1 - The board works with month folders (Priority: P1)

the owner opens the board and sees all their tickets, whether a file is in a month folder or still directly in
the ticket folder. A new ticket is stored in the folder of its month. Everything else works as before.

**Why this priority**: Without it, a moved ticket would vanish from the board. It must work before any
file is moved, and already keeps new tickets sorted.

**Independent Test**: Open a vault with tickets in two month folders and directly in the ticket folder;
check that all show, then create, edit, move, clone, delete, archive and undo.

**Acceptance Scenarios**:

1. **Given** tickets in several month folders and directly in the ticket folder, **When** the owner opens the
   board, **Then** every ticket shows once, in its column and order.
2. **Given** a new ticket created on 2026-12-16, **When** the owner saves it, **Then** its file and its pasted
   attachments are in `2026/12` inside the ticket folder.
3. **Given** a ticket in a month folder, **When** the owner edits it or moves its card, **Then** the same file
   changes and stays in its folder.
4. **Given** a ticket that refers to an attachment in another month folder, **When** the owner opens Preview,
   **Then** the image shows and a document opens, as today.
5. **Given** a done ticket created in October 2026, **When** the owner archives it, **Then** it and its attachments
   are in `Archive/2026/10`, and Undo brings them back to the folders they came from.

---

### User Story 2 - Move the existing files (Priority: P2)

the owner presses "v1.1 migration" next to the Archive button, sees how many files will move, and confirms. Afterwards the files are in
their month folders, with their names and contents unchanged.

**Why this priority**: This is the migration asked for. It depends on story 1.

**Independent Test**: Migrate a vault with flat tickets and attachments, compare every file's name and
content before and after, then undo.

**Acceptance Scenarios**:

1. **Given** tickets directly in the ticket folder and in `Archive/`, **When** the owner presses "v1.1 migration", **Then** a dialog
   says how many files will move and where, and nothing moves before they confirm.
2. **Given** that confirmation, **When** the migration ends, **Then** each ticket is in the folder of its
   created month, inside the ticket folder or `Archive/` as before, the board looks the same as before, and a message gives the number moved.
3. **Given** a ticket that cannot be moved, **When** the migration ends, **Then** that file is untouched,
   the others have moved, and the message names it and the reason.
4. **Given** a finished migration, **When** the owner uses Undo, **Then** the files are back where they were;
   Redo moves them again.
5. **Given** a migration that was interrupted, **When** the owner opens the board, **Then** every ticket shows
   once, and starting the migration again moves the rest.

### Edge Cases

- A ticket has no valid created date, or cannot be read: it stays where it is and works, or shows as an
  error, as today. The migration names it.
- The owner changes a ticket's created date later: the file stays in its folder.
- The owner adds a ticket by hand directly in the ticket folder: it shows, and the migration is offered again.
- The target folder already has a file with that name: nothing is overwritten; the file stays and is named.
- Two tickets in different month folders have the same file name: both show and stay separate.
- An attachment is used by several tickets: it goes to the month folder of the one created first.
- No ticket refers to an attachment: it stays where it is.
- A ticket changes in Obsidian or on another device during the migration: it is not moved, and is named.
- An interruption leaves a file in both places: no content is lost, the ticket shows once, and the next
  migration removes the extra copy only if both are identical.
- Other subfolders of the ticket folder or `Archive/`: ignored, as today.
- `Archive/` directly holds a note that is not a ticket of the board: it is not moved or named. Only notes with
  `type: ticket` or a state of one of the board's columns count as archived tickets.
- An attachment's name is already taken anywhere in `Archive/` when its ticket is archived: it stays in the
  ticket folder and a message says so, as today.
- Another device still has changes it has not synced when the files move: its next sync may end in a
  conflict there. The dialog says to sync all devices first.
- A note links to a ticket by its full path instead of its name: that link breaks, because the board may not
  change other notes. Links by name keep working. The dialog says so.
- Archive uses the date a file last changed, and moving may renew it: done tickets may then wait another
  30 days. The dialog suggests archiving first.
- A board version from before this feature opens a migrated vault: it does not show the moved tickets.
  The dialog says that both the standalone and the hosted board must be up to date.

## Requirements *(mandatory)*

### Functional Requirements

**Layout**

- **FR-001**: The board MUST load tickets from all month folders of the ticket folder and from directly
  inside it, and show each once. Other subfolders MUST be ignored.
- **FR-002**: A new or cloned ticket MUST be stored in the month folder of its created date, which is
  created when missing.
- **FR-003**: Newly pasted or dragged attachments MUST be stored in the folder of the ticket they are
  added to. Their names MUST be unique across the whole ticket folder.
- **FR-004**: A reference MUST find its attachment anywhere in the ticket folder covered by FR-001. The
  text of references MUST NOT change; they hold the name only.
- **FR-005**: Editing, moving between columns, or changing the created date MUST NOT move a ticket's file.
- **FR-006**: Every rule about "another ticket still uses this attachment" (feature 003, FR-014 and
  FR-019) MUST consider the tickets in all month folders,
  including those in `Archive/` where that rule counts archived tickets.
- **FR-007**: Archiving MUST move a ticket into the month folder of its created date inside `Archive/`, and its
  attachments with it, where their names MUST be unique across all of `Archive/`. A ticket without a valid
  created date goes directly into `Archive/`. The vault's trash stays without subfolders.
- **FR-008**: Undo MUST return a deleted or archived ticket and its attachments to the folders they came from.

**Migration**

- **FR-009**: The board MUST show a button named "v1.1 migration" next to the Archive button while there are files
  it can move, and MUST NOT show it otherwise. It MUST start only when the owner confirms a dialog that gives the number of files, the new
  location and the warnings listed under Edge Cases.
- **FR-010**: The migration MUST move each ticket lying directly in the ticket folder or `Archive/`, with a
  valid created date, into its month folder there, and each attachment lying there into that of the earliest
  created ticket of the same folder that refers to it. Nothing moves between the ticket folder and `Archive/`. Names and contents MUST NOT change.
- **FR-011**: At every moment each file MUST exist in full in at least one place. The migration MUST NOT
  overwrite a file, nor move one that changed since the board read it.
- **FR-012**: A file that cannot be moved MUST NOT stop the others. The result MUST state how many moved
  and name each file that did not, with the reason.
- **FR-013**: An interrupted migration MUST leave a working board, and starting it again MUST complete it.
- **FR-014**: Undo and Redo MUST cover the migration as one change, under the same rules as FR-011.
- **FR-015**: While it runs, the board MUST show progress and accept no other change.

**Both boards**

- **FR-016**: All of this MUST work the same on the standalone and the hosted board. The hosted board
  MUST push the moves before reporting them done, adding commits only.
- **FR-017**: The documented ticket format MUST describe the new layout, so the owner can still add a ticket by hand.

### Key Entities

- **Month folder**: `<year>/<month>`, taken from a ticket's created date when the file is stored. It only
  sorts files; the column, order and fields of a ticket never depend on it.
- **Ticket**, **Attachment**: unchanged in name, content and meaning; only their folder differs.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In all tests, the set of file names and contents is identical before and after the
  migration, including interrupted ones and those with files that could not be moved.
- **SC-002**: The board shows the same tickets in the same columns and order before and after.
- **SC-003**: After migrating a vault where every ticket has a valid created date, no ticket in the
  ticket folder or `Archive/` is left outside a month folder.
- **SC-004**: Opening a board of 500 tickets spread over 24 months takes at most 10% longer than with all
  of them in one folder.
- **SC-005**: Migrating 500 tickets and 100 attachments takes under 2 minutes on either board.

## Assumptions

- "Data layout" means where ticket files and their attachments lie in the vault. The ticket format, file
  names and settings file do not change.
- The month is that of the ticket's `created` date: it is in the file, rarely changes, and a ticket keeps
  the same month wherever it goes. The date of the last change would keep moving files.
- Folders are nested and numeric (`2026/12`), so they sort by date in Obsidian.
- The layout is fixed; there is no setting for it. One person uses the board.
- Links by name keep working because Obsidian finds a note by its name anywhere in the vault.
- Tickets are backed up by the vault's git history, so the migration makes no separate backup.
- Dependencies: a decision record for the new folder layout (it changes ADR 0002 and ADR 0004), and an
  amendment to Principle III of the constitution, which today allows writing only directly inside `Archive/`.
  The owner approves its wording during planning, before any code is written.
- Out of scope: sorting `.trash/`, filtering the board by month, changing links in other notes, and
  moving files automatically.
