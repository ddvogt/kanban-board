# ADR 0004: Images and documents in the ticket folder

- **Status**: Accepted
- **Date**: 2026-12-15

## Context

The user wants to paste or drag images and documents into a ticket's description, see the images and open
the documents (feature 003). Until now the board wrote only Markdown and its settings file, and dropped an
edit when the ticket had changed in Obsidian, which would also drop a pasted screenshot.

## Decision

- **Files next to the ticket**: an attachment is a file directly in the ticket folder, stored on Save before
  the ticket. The ticket refers to it with an Obsidian embed (`![[image.png]]`) or link (`[[plan.pdf]]`). The
  accepted types and the 10 MB limit are in `src/attachments.ts`.
- **No HTML or SVG**: a document opened from the board belongs to the board's origin, and these types can run
  scripts there, with access to the vault. The content type comes from the board's list, never from the file.
- **Three more vault operations** (`readAttachment`, `createAttachment`, `moveAttachment`) over the existing
  endpoint, as base64, inside the same confinement, write queue and git push.
- **Attachments follow their ticket** to `.trash/` or `Archive/` and back, unless another ticket uses them. A
  move copies, then removes, as two commits, so the file exists at every moment.
- **A removed reference deletes the file**: saving moves it to `.trash/` unless a ticket still uses it, never
  removes it for good, and Undo brings it back (constitution 2.3.0).
- **"Save anyway"**: a refused save keeps the panel open. Only the user's explicit choice replaces the version
  they were told about, and Undo brings it back (constitution 2.2.0, Principle III).

## Alternatives rejected

- The vault's shared attachments folder: outside the board's write scope, and the files would not move with
  their ticket.
- Images encoded inside the Markdown: unreadable in Obsidian (Principle II).
- A separate upload route: a second place to check paths and sizes, to save a third of the traffic at home.
- One commit per move: a failed push while undoing a delete could lose a file that exists only in the
  git-ignored trash.

## Consequences

- Attachments saved through the hosted board stay in the vault repository's history for good.
- If a file is stored but its ticket then is not, and the user cancels, the file stays in the ticket folder.
- A normal note that refers to an attachment loses it when the ticket is deleted; only tickets are checked.
