# ADR 0005: Year/month folders for tickets

- **Status**: Accepted
- **Date**: 2026-12-16
- **Changes**: the folder layout of [ADR 0002](0002-ticket-file-format.md) and [ADR 0004](0004-attachments-in-the-ticket-folder.md); the file format stays

## Context

All tickets, images and documents lay directly in one folder, and archived ones directly in `Archive/`. Both
lists only grow. The user wants them sorted by year and month (feature 004).

## Decision

- **Layout**: `<folder>/<YYYY>/<MM>/<file>` in the ticket folder and in `Archive/`. `.trash/` stays flat.
  Flat files keep working, so a ticket can still be added by hand. Any other subfolder is ignored.
- **Month**: that of the ticket's `created` date when its file is stored. Changing the date later moves nothing.
  A ticket without a valid date lies flat.
- **Found by name**: references and links hold only names, so names are unique across all months. An attachment lies
  beside the ticket it was added to and is looked up in its ticket's folder first.
- **Migration**: started by the user with the button "v1.1 migration", with Undo. Files move in groups of at most 50
  through one new vault operation, `moveFiles`: bytes are copied, then the original is removed. On the hosted
  board a group is one commit and one push, so the remote never holds a file twice or not at all.
- **Constitution 2.4.0** allows the month folders inside `Archive/` and these moves.

## Alternatives rejected

- Month of the last change: files would keep moving.
- Moving file by file with the existing operations: two commits and two pushes per file, about 1200 for 600 files.
- A script in the vault repository: no Undo, no use for the standalone board, and past the checks of Principle III.
- A setting for the layout, or an index of months: more to keep right, for one user.

## Consequences

- A board version from before this decision does not show tickets in month folders.
- Links that name a ticket's full path break when it moves; links by name keep working.
- Moving may renew a file's date of last change, so Archive can wait another 30 days for it.
- A device with unsynced changes may get a conflict on its next sync after the migration.
- After an interruption of the standalone board one file can exist twice; the board hides an identical copy
  and the next migration removes it.
