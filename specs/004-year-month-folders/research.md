# Research: Year/Month Folders for Tickets

## R1. How a ticket in a month folder is identified

- **Decision**: `Ticket.fileName` is the path relative to the ticket folder. Display order and the title
  fallback use the base name.
- **Rationale**: `${ticketFolder}/${fileName}` is how every read, write and Obsidian link is built today, so
  these stay as they are, and two equal names in different months stay separate cards. Messages then show
  the month as well, which helps to find the file.
- **Consequence**: `order.ts` breaks ties by `fileName`; comparing base names first keeps the order the same
  before and after the migration (SC-002).
- **Alternatives**: a separate `folder` field: every lookup by name would need both values.

## R2. Reading the folders

- **Decision**: `list(folder)` returns the flat `.md` files and those in `NNNN/01`–`12`, as relative paths. One
  request when hosted, as today. Other subfolders are not entered.
- **Rationale**: 24 extra directory listings on a local disk; the number of file reads does not change.
- **Not measured**: SC-004 on the board itself; `scale.spec` will compare both layouts.
- **Alternatives**: a list of months in the settings file: a second truth that can be wrong.

## R3. Finding attachments by name

- **Decision**: `listAttachments(folder)` returns the relative paths of accepted attachments, names only, without
  reading them. A reference resolves to the ticket's own folder first, then the first match in sorted order.
  New names are compared with all of them, ignoring case.
- **Rationale**: references hold only names (feature 003), and names are unique across the folder unless
  someone adds a duplicate by hand.
- **Alternatives**: trying every month with `readAttachment`: one request per month and image when hosted.

## R4. Moving many files when hosted

- **Decision**: one operation, `moveFiles`, with up to 50 moves. The server pulls once, moves the files in its
  clone, and makes one commit and one push. The page sends group after group and shows progress in between.
- **Rationale**: with the existing operations each file needs two pulls, two commits and two pushes, 1200 of each for
  600 files, which cannot meet SC-005. A group is also safer: one commit holds both the new and the
  old place, so a refused push takes back the whole group.
- **Tried** (2026-12-16, throwaway repositories on the local disk): 500 tickets and 100 files of 500 KB in 12
  groups took 4.7 s including fetch, rebase and push. Network time to Gitea comes on top and is not measured.
- **Another device's edit**: in the same trial a second clone had edited a ticket and pushed before the move.
  Git's rename detection put the edit into the moved file, and nothing was lost.
- **Directory renames**: when most files of a folder move, git may guess that a new file added there by another
  device belongs in the new folder too, and reports a conflict. The server passes
  `merge.directoryRenames=false`. Other devices run their own git, so the dialog says to sync them first.
- **Alternatives**: migrating by a script in the vault repository: would not serve the standalone board, has no
  Undo, and bypasses the checks of Principle III.

## R5. Not losing a file

- **Decision**: per file: compare the text with what the page read, copy the bytes, then remove the original; if
  removing fails, take the copy back. If the target already exists with identical bytes, only the original is
  removed; with other bytes the move is refused.
- **Rationale**: copying text would drop a byte order mark and break "contents unchanged". The identical-copy
  rule finishes an interrupted move.
- **Interruption**: standalone, at most one file can exist twice, because files move one after the other.
  The board hides a flat copy whose text equals the file of the same name in its month folder. Hosted, the
  server's start already resets its clone to the last pushed state.
- **Limit**: if the owner edits that one ticket before migrating again, the copies differ, both show, and the
  migration names the flat one. No content is lost.
- **Alternatives**: `FileSystemHandle.move()`: support for files in a picked folder is uncertain, and it would
  need a second path for the server.

## R6. What can be migrated, and when it is offered

- **Decision**: `planMoves` takes the tickets and attachment paths of one folder and returns the moves plus the
  tickets without a valid date. The ticket folder is checked on every load from data the board already has,
  plus one attachment listing. `Archive/` is checked once when a vault opens, after the board shows, and again after a
  migration, its undo or redo.
- **Rationale**: the check in `Archive/` must read its flat notes to recognise tickets. Doing that on each return
  to the tab would cost one request per note when hosted.
- **Valid date**: `created` starts with `YYYY-MM-DD`, with month 01 to 12.

## R7. Undo

- **Decision**: each group is one undo entry holding its completed moves; `apply` sends it through `moveFiles` in
  the other direction. Files that changed since stay and are named. Groups belong to one undo step.
- **Rationale**: writing 500 tickets back one by one would take as long as R4 describes.
- **Limit**: as for every action, the history ends when the page reloads. Empty month folders may remain.

## R8. Archive's 30 days

- **Decision**: accept that moving renews a file's date of last change; the dialog advises archiving first.
- **Rationale**: the browser cannot set that date. A "done since" property would change the ticket format.
