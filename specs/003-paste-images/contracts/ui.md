# Contract: images and documents in the ticket panel

Extends 001 [ui.md](../../001-markdown-kanban-board/contracts/ui.md), "Side panel".

## Description box

- Paste of files: one reference per file at the cursor, several separated by line breaks:
  `![[Pasted image ….ext]]` for an image, `[[<name>]]` for a document. The selection is replaced.
  Cmd/Ctrl+Z takes it back.
- Paste with text on the clipboard: unchanged browser behaviour, unless the text is only the files' names.
- Files dragged over the box: the box is highlighted (as a section is while a card is dragged over it);
  dropping them does the same as pasting them, at the last cursor position. The formatted description takes
  a drop the same way and goes into edit (001 FR-032, amended 2026-12-16). Dropped anywhere else on the page, a file does nothing.
- Refused files insert nothing; the panel message says
  `<name> was not added: files can be at most 10 MB.` or
  `<name> was not added: only images (PNG, JPEG, GIF, WebP) and documents (PDF, text, CSV, RTF, Office,
  OpenDocument) can be added.` Other files of the same paste or drop are still added.

## Preview

- `![[name.png]]` of the ticket folder or just pasted: the picture, `alt` = file name, at most as wide
  as the panel. Until loaded, and if it cannot be loaded, the text shown today.
- `[[name.pdf]]` or `![[name.pdf]]` of the ticket folder or just pasted: a link with the name (or the text
  after `|`), reachable with Tab and activated with Enter, at least 44 points high on a phone.
  - PDF, text, CSV: opens in a new tab. Others: download under the file's name.
  - Not readable: `<name> could not be opened: it is not in the ticket folder.` or the reason given.
- Links to notes (`[[Some note]]`) and files outside the ticket folder stay text.

## Saving

- While saving, the form is inert and the message reads "Saving…". Escape, a click on the board and opening
  another ticket do nothing.
- Failure: `Not saved: <reason>`; the form is usable again with everything in it.
- Changed in Obsidian: `<file> was changed in Obsidian; your edit is not saved. "Save anyway" replaces that
  version with yours.` A button **Save anyway** appears in the footer next to Cancel, reachable with Tab,
  at least 44 × 44 points on a phone. Cancel asks before discarding, as for any unsaved edit.
- Deleted or moved in the meantime: `<file> is no longer in the ticket folder; your edit is not saved.`,
  without the button.

## Removing a reference

- After the save: `<name> was moved to the vault's trash.` with **Undo**; several names are separated by commas.
  A file still in use is not mentioned.

## Delete and archive

- The messages stay as they are. If attachments could not move, they add
  ` <name> stayed in the ticket folder.`; attachments kept because another ticket uses them are not mentioned.
