# ADR 0002: Ticket file format

- **Status**: Accepted
- **Date**: 2026-12-12

## Context

Tickets must stay readable and editable in Obsidian without the board (constitution II), links from
other notes must keep working, and a drag should change as few files as possible.

## Decision

- One Markdown file per ticket with YAML frontmatter: `type`, `id`, `title`, `requester`, `created`,
  `due`, `state`, `order`, `tags`; the description is the body. Format: [docs/ticket-format.md](../ticket-format.md).
- File name `NNNN <title shortened to ≤ 40 characters at a word boundary>.md`, set at creation and
  never renamed; the full title lives in `title` (clarification Q1).
- Ticket numbers: one higher than both the settings counter and the highest `id` in the folder.
- Position in a column: a number `order` in each ticket; a drop takes the midpoint of its neighbours,
  so usually one file changes; a column is renumbered only when no midpoint fits (clarification Q2).
- Writes splice only the lines of changed keys; nothing else is re-serialized.
- Priority (added 2026-12-12, research R13): the tags `priority/p0`, `priority/p1`, `priority/p2`
  (Obsidian nested tags); none means P2; the highest wins. Changing a priority replaces every
  `priority/*` tag and keeps the other tags. Columns are Backlog, Doing, Review, Done; the former
  Backlog P0–P2 columns became priority sections inside every column.

## Alternatives considered

- Title as file name, renamed on edit: breaks `[[links]]` from other notes, since Obsidian only updates
  links for renames made inside Obsidian.
- Order list in the settings file: every drag would change the shared settings file.
- Sorting by due date only: the user asked to sort by drag and drop.
- A `priority` property instead of tags: the user asked for tags; tags also show in Obsidian's tag pane.
- One column per backlog priority (the first layout): priority then only existed in the backlog.
- String order keys ("fractional indexing"): never need a renumber, but are unreadable in Properties.
- Re-serializing the whole frontmatter with a YAML library: changes quoting and list style of keys
  the user never touched.

## Consequences

- A rare drag renumbers one column (one write per ticket in it).
- Hand-written tickets without `order` sort after the ordered ones until a drag gives them one.
- If the settings counter write fails and the highest ticket is then deleted before the next create,
  its number can be issued again (marked `shortcut:` in `src/main.ts`).
