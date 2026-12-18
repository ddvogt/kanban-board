# ADR 0007: Remove the v1.1 migration

- **Status**: Accepted
- **Date**: 2026-12-18
- **Supersedes**: the "Migration" decision of [ADR 0005](0005-year-month-folders.md); its layout stays
- **Changes**: how the board writes the vault: the vault operation `moveFiles` is gone, also from the hosted
  server's API

## Context

ADR 0005 added the button "v1.1 migration" to sort tickets and their files that still lay directly in the ticket
folder or in `Archive/` into year and month folders. The user's vault has been migrated; nothing is left to move,
and the migration is not needed anymore.

## Decision

- The button, its dialog, its progress banner and its Undo steps are removed.
- The vault operation `moveFiles` is removed from the standalone vault, the hosted server's API
  (`POST /api/vault` answers 400 for it) and the server's git clone (one commit per group of moves).
- The year/month layout of ADR 0005 stays: new tickets are stored in their month, archived ones too, and tickets
  lying directly in the ticket folder or in `Archive/` (added by hand) still load. They are no longer moved.

## Alternatives rejected

- Keeping the button hidden unless there is something to move: it already was, and the code, the server operation
  and their tests would stay to maintain for nothing.

## Consequences

- A vault with flat tickets from before ADR 0005 is no longer sorted by the board; it still works as it is.
- The hosted server accepts one write operation less.
