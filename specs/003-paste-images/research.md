# Research: Paste Images and Documents into the Description

Items marked *probed* were tried in the project's Playwright Chromium on 2026-12-15.

## R1. Reading the clipboard

- **Decision**: handle `paste` on the textarea. If `getData('text/plain')` is not empty, do nothing
  (FR-002), unless the text is just the names of the files in `clipboardData.files`. Otherwise take every entry of `clipboardData.files`. Insert the reference with
  `document.execCommand('insertText')`.
- **Rationale**: works offline without a permission prompt. *Probed*: the text lands at the cursor, one
  `input` event fires (so the form counts as changed), and Cmd+Z removes it again.
- **Alternatives**: `navigator.clipboard.read()` asks for permission and needs its own button;
  `setRangeText` fires no event and breaks Cmd+Z.
- **Why the exception**: a file copied in Finder may carry its name as text too. Without it, pasting a
  document would insert only its name. What Chrome delivers there is checked by hand (quickstart).

## R2. File name

- **Decision**: images: `Pasted image YYYYMMDDHHmmss.<ext>` in local time, extension from the image
  type. Documents: their own name, in Unicode NFC (Finder may deliver decomposed umlauts), without
  `/ \ : * ? " < > | # ^ [ ]` and leading dots; the extension must be on the list. If the
  name is already pending or in the description, add ` 1`, ` 2`, …. If the file exists at Save, take the
  next free name and change the reference in the description before the ticket is written.
- **Rationale**: for images Obsidian's own pattern, already in the owner's vault. Checking at Save is the only check
  that also catches another device.
- **Alternatives**: for images, a name with the ticket number: a new ticket has none until it is saved.

## R3. When attachments are written, and in which order

- **Decision**: at Save: (1) compare the ticket file with the loaded text; (2) write the pending
  attachments still named in the description; (3) write the ticket. Each stored attachment leaves the pending
  list, so a retry does not store it again.
- **Rationale**: step 1 means a refused save stores nothing. Attachment before ticket means no device sees a
  reference without its file (FR-013). Each hosted operation pushes before it answers, so the order holds.
- **Limit**: if the attachments were stored and only then the ticket write fails, and the owner cancels instead of
  retrying, the file stays. Nothing is lost and the board never deletes it for good (FR-008).
- **Alternatives**: one "save ticket with attachments" operation: atomic on the server, but the standalone
  board cannot do it, so there would be two save paths.

## R4. Attachment operations and the hosted transport

- **Decision**: `readAttachment`, `createAttachment`, `moveAttachment` on `Vault`, using `Uint8Array`. Hosted: the
  same `POST /api/vault`, bytes as base64. Text operations keep the 1 MB limit; `createAttachment` allows a
  14 MB body (10 MB as base64 is 13.4 MB). See [contracts/vault-attachments.md](contracts/vault-attachments.md).
- **Rationale**: one endpoint, one lock, one confinement check. *Probed*: encoding and decoding 6.7 MB
  took under 0.2 s.
- **Alternatives**: a binary upload route and a `GET` route: a third less traffic, but a second
  route with its own checks, for a home network.

## R5. Moving a file

- **Decision** (changed during implementation): copy the bytes to a new file, then remove the source;
  refuse if the target exists. On the server each half is its own commit and push. If the removal or its push
  fails, the copy is taken back.
- **Rationale**: the file exists at every moment. With one commit for both paths, a failed push during an
  undo could lose a file that exists only in the ignored `.trash/`. `FileSystemFileHandle.move()` across
  folders is not available in every supported browser.

## R6. Which attachments move

- **Decision**: candidates are the bare-name references of the moved ticket
  (`![[name.png]]`, `[[name.pdf]]`, with or without `|…`) that exist in the ticket folder. After the ticket has moved, read the remaining
  ticket files as text; an attachment whose name occurs anywhere in one of them stays. For a delete, the
  tickets in `Archive/` count too. For an archive they do not: they find the file in `Archive/` just
  as well. Tickets archived together are all moved first, then their attachments.
- **Rationale**: searching for the plain name also catches Markdown links, paths and unreadable
  tickets. A false match only leaves a file in place. The files are read only when the ticket has
  attachments. If one cannot be read, nothing more moves.
- **Alternatives**: the tickets in memory: they lack unreadable and archived files and Obsidian's latest edits.

## R7. Undo

- **Decision**: the journal also records attachment moves as `{from, to}`. Undo checks all ticket files as
  today, then moves attachments back, then restores the tickets; Redo restores tickets, then moves attachments.
  An attachment that cannot move is named in a message and the ticket still goes back (the spec's rule for moves).
- **Rationale**: no file bytes in the history. Creating an attachment is not recorded, because Undo leaves it.
- **Redo checks again**: before Redo moves an attachment, it runs the check of R6, because the owner may have
  referred to the file elsewhere in Obsidian since the Undo. A file now in use stays.

## R8. Preview: images

- **Decision**: `renderMarkdown` writes an image embed as `<span data-image="name">…</span>` holding the
  text shown today. After rendering, the panel replaces each span with an `<img>` from the pending image or
  `vault.readAttachment`, through an object URL released on load. Missing or refused: the span stays.
  Cards (`links: false`) get plain text as today.
- **Rationale**: rendering stays synchronous, and "shows as text" is the default, not an error path.
  Code and embeds are split off before emphasis is parsed, so a name like `my_photo_1.png` stays whole.
- **Page policy**: *probed*: the hosted page's `default-src 'self'` blocks object URLs; with
  `img-src 'self' blob:` they show.
- **Not shown**: embeds with a folder path and `![](…)` Markdown images; they stay text.

## R9. Existing faults this feature would make worse

- **Empty file after a failed create**: `Vault.createNew` creates the file, then writes. If the write
  fails, an empty file stays, against Principle III. Tickets and attachments will share one create helper that
  removes it.
- **Broken umlauts in large saves**: `server/main.ts` turns each network chunk into text separately, so
  a character split between two chunks is damaged (reproduced with a 200 KB text). Fix: `req.setEncoding('utf8')`.
- **A second Save while the first still runs**: harmless while saves are instant; with a slow upload it
  would create the ticket twice or report a false conflict. The panel ignores Save, Cancel and opening
  another ticket while saving, and shows "Saving…".

## R10. "Save anyway"

- **Decision**: a refused save returns the file's current text. The panel stays open, counts as changed,
  and shows "Save anyway" beside Cancel. Pressing it runs the normal save with the refused version as its
  starting point, so every panel value that differs is written and the rest stays.
- **Rationale**: no second write path; if the file changed again, the same check refuses again. Undo
  works because the recorded "before" is the Obsidian version.
- **Not offered**: when the file is gone or its properties cannot be read.
- **After Cancel**: the board re-reads the vault, so it shows the Obsidian version.

## R11. Preview: opening documents

- **Decision**: `renderMarkdown` writes a reference to a document of the ticket folder (`[[name.pdf]]` or
  `![[name.pdf]]`) as a button-like link holding the name. A click opens an empty tab at once for PDF, text
  and CSV, reads the file, and points the tab at an object URL with a fixed type (`application/pdf`
  or `text/plain;charset=utf-8`). Other types are read and then downloaded through a link with a `download`
  name. If reading fails, the tab is closed and a message names the file.
- **Rationale**: opening the tab during the click avoids the pop-up blocker on a slow network. *Probed* in
  Chrome under the hosted page's policy: PDF and text showed in the new tab and a `.docx` downloaded under
  its name, each with a 6 s delay between the click and the data.
- **Safety**: an object URL belongs to the board's own origin, so a file that runs scripts could reach
  the vault. HTML and SVG are therefore not accepted types, and the content type comes from the board's
  list, never from the file.
- **Alternatives**: a plain link to the server: the standalone board has none. Opening in Obsidian:
  needs the app and the same vault on the device; it remains available through Open in Obsidian.
- **To check by hand**: opening a PDF on the phone (quickstart).

## R12. Dropping files

- **Decision**: one function adds files, called by both paste and drop. The description box handles
  `dragover` and `drop` only when the drag carries `Files`, shows a highlight, and inserts at its last cursor
  position. On the window, `dragover` and `drop` carrying `Files` are cancelled, so a missed drop does nothing.
- **Rationale**: without the window handler the browser opens a missed file in the board's tab, and the
  unsaved edit is gone. Card dragging carries no `Files`, so it is untouched. On a drop files always win;
  the text rule of FR-002 is for the clipboard only.
- **Alternatives**: inserting at the mouse position inside the text: more code per browser for little
  gain. The whole panel as the target: unclear where the reference goes.
