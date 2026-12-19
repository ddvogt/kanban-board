# Feature Specification: Paste Images and Documents into the Description

**Feature Branch**: `003-paste-images`

**Created**: 2026-12-15

**Status**: Complete

**Input**: User description: "The description box should allow pasting images that are stored next to the ticket and references," (vault ticket #51, "add image pasting in description field"); extended 2026-12-15: "I also want to add documents not only
images. Images should be shown documents should open when clicked on"

## Clarifications

### Session 2026-12-15

- Q: When a ticket is deleted or archived, what happens to the images pasted into it? → A: They move
  with the ticket to the trash or `Archive/`, unless another ticket still uses them; Undo brings them
  back (FR-008, FR-014).
- Q: What happens to the text and pasted images when the ticket was changed in Obsidian while being
  edited on the board? → A: The save is refused and the panel stays open with everything in it, plus
  a "Save anyway" button that replaces the Obsidian version with the owner's (FR-015).
- Q: Should the phone get a button to add an image from photos or camera? → A: No; pasting only,
  wherever the phone's browser supports it (FR-013).
- Q: Only images? → A: No, documents too. Preview shows images, and a click on a document opens it
  (FR-003, FR-016, FR-017). Wherever the answers above say image, they cover documents as well.
- Q: Pasting only? → A: No, files can also be dragged into the description box (FR-018). There is still
  no "add file" button.
- Q: What happens to a file when its reference is removed from a ticket? → A: It is deleted too: saving
  moves it to the vault's trash unless another ticket uses it, and Undo brings both back (FR-019).

## User Scenarios & Testing *(mandatory)*

Today the owner can only type text into a ticket's description. To add a screenshot or a document they have
to open the ticket in Obsidian and paste it there. This feature lets them paste it into the description
box on the board: the file is stored in the same folder as the ticket, and the description refers to it.

In this specification an **attachment** is an image or document added by pasting or dragging;
"pasted" below covers both ways.

### User Story 1 - Paste an image into a ticket (Priority: P1)

the owner copies a screenshot, clicks into the description of a new or existing ticket and pastes. A
reference to the image appears at the cursor. When they save, the image file is in the vault next to
the ticket, and Obsidian shows the image in the note.

**Why this priority**: This is the request. Without anything else, the image is kept with the ticket
and visible in Obsidian.

**Independent Test**: Paste an image into a ticket's description, save, and check that the ticket
folder holds the identical image and the ticket file refers to it by name.

**Acceptance Scenarios**:

1. **Given** an open ticket with the cursor in the middle of the description, **When** the owner pastes an
   image, **Then** a reference to it appears at the cursor and the text around it is unchanged.
2. **Given** a pasted image, **When** the owner saves, **Then** the image file is in the ticket folder, the
   saved description contains the reference, and Obsidian shows the image in the note.
3. **Given** a new ticket that was never saved, **When** the owner pastes an image and saves, **Then** the
   ticket and the image are both stored, as for an existing ticket.
4. **Given** a pasted image, **When** the owner cancels and discards the changes, **Then** no image file
   was added to the vault.
5. **Given** copied text, **When** the owner pastes it, **Then** it is inserted as text, as today.
6. **Given** two images pasted one after the other, **When** the owner saves, **Then** there are two files
   with different names and each reference points to its own image.

---

### User Story 2 - See the images in Preview (Priority: P2)

the owner switches the description to Preview and sees the pictures themselves instead of their file names.

**Why this priority**: It confirms that the right image was pasted and makes the board usable for
tickets built around a screenshot. Story 1 is useful without it, because Obsidian shows the image.

**Independent Test**: Open a ticket whose description refers to an image in the ticket folder, switch
to Preview, and see the image.

**Acceptance Scenarios**:

1. **Given** a saved ticket that refers to an image in the ticket folder, **When** the owner opens Preview,
   **Then** the image is shown at its place in the text, no wider than the panel.
2. **Given** an image pasted but not yet saved, **When** the owner opens Preview, **Then** it is shown too.
3. **Given** a reference to an image that is missing, outside the ticket folder or on the internet,
   **When** the owner opens Preview, **Then** it shows as text, as today, and nothing is loaded from
   outside the board.

---

### User Story 3 - Add a document and open it (Priority: P2)

the owner copies a PDF in Finder and pastes it into the description. A link with the document's name
appears. After saving, the document is next to the ticket; in Preview a click on the link opens it.

**Why this priority**: the owner asked for documents as well as images. It builds on pasting and storing
from story 1.

**Independent Test**: Paste a PDF and a Word document, save, open Preview and click both links.

**Acceptance Scenarios**:

1. **Given** a PDF copied as a file, **When** the owner pastes it into the description, **Then** a link with
   its name appears at the cursor, and saving stores the identical file in the ticket folder.
2. **Given** a ticket that links to a PDF or text document, **When** the owner clicks the link in Preview,
   **Then** it opens in a new browser tab and the ticket stays open on the board.
3. **Given** a ticket that links to a Word, Excel or PowerPoint document, **When** the owner clicks the
   link, **Then** the browser downloads it under its name, to be opened in its own app.
4. **Given** a document pasted but not yet saved, **When** the owner clicks it in Preview, **Then** it opens too.
5. **Given** an open ticket, **When** the owner drags one or more files from Finder onto the description box,
   **Then** the box is highlighted while they are over it, and dropping them adds them as pasting does.
6. **Given** a link to a document that is no longer there, **When** the owner clicks it, **Then** a message
   names the missing file.

---

### User Story 4 - Keep an edit when the ticket changed in Obsidian (Priority: P2)

the owner edits a ticket on the board while it also changes in Obsidian. Saving is refused, but nothing
they typed or pasted is lost, and they can decide which version wins.

**Why this priority**: A lost screenshot often cannot be pasted again. It also fixes the same loss for
plain text edits today.

**Independent Test**: Open a ticket, change its file on disk, edit and save on the board, and check
the panel, the file, "Save anyway" and Undo.

**Acceptance Scenarios**:

1. **Given** a ticket changed in Obsidian while open on the board, **When** the owner saves, **Then** the
   file is untouched and the panel still shows their text and attachments, a message and "Save anyway".
2. **Given** that refusal, **When** the owner presses "Save anyway", **Then** the ticket has the panel's
   values, its attachments are stored, and Undo brings the Obsidian version back.
3. **Given** that refusal, **When** the owner cancels and discards, **Then** the board shows the Obsidian
   version and no attachment was stored.

---

### User Story 5 - Attachments go where their ticket goes (Priority: P3)

the owner deletes or archives a ticket with attachments. They move with it, so the ticket folder holds
only attachments that are still in use.

**Why this priority**: It keeps the folder tidy over time. Pasting and viewing work without it.

**Independent Test**: Delete one ticket with its own attachment and one that shares an attachment with a clone,
and check which attachments moved to the trash; then undo.

**Acceptance Scenarios**:

1. **Given** a ticket with an attachment no other ticket uses, **When** the owner deletes it, **Then** the ticket
   and the attachment are both in the vault's trash.
2. **Given** a done ticket with an attachment, **When** the owner archives it, **Then** both are in `Archive/` and
   Obsidian still finds it from the note.
3. **Given** a ticket and its clone that use the same attachment, **When** the owner deletes one, **Then** the
   attachment stays; **When** they then delete the other, **Then** the attachment moves to the trash with it.
4. **Given** a ticket deleted or archived with its attachment, **When** the owner uses Undo, **Then** both are
   back in the ticket folder; Redo moves both again.
5. **Given** a ticket with an attachment no other ticket uses, **When** the owner removes its reference and
   saves, **Then** the file is in the trash, and Undo brings the reference and the file back.

### Edge Cases

- The clipboard holds both text and an image (a copied spreadsheet range, for example): the text is
  pasted, as today. If the text is only the names of the copied files, as Finder adds them, the files
  are pasted.
- The clipboard holds several files: each is stored and gets its own reference, in clipboard order.
- Files are dropped beside the description box, or with no ticket open: nothing is added, and the browser
  does not leave the board to show the file.
- A folder is dropped: refused like an unsupported type.
- A document's name contains characters Obsidian links cannot hold: they are left out of the stored name.
- A Markdown file is pasted: refused, because it would become a ticket.
- A file with the chosen name already exists: the new one gets a distinct name; nothing is
  overwritten.
- The owner removes the reference again before saving: the attachment is not stored.
- The owner removes the reference from a ticket saved earlier: saving moves the file to the trash (FR-019).
- Several tickets are archived at once and share an attachment: it moves with them if no other ticket uses it.
- The trash already has a file with the attachment's name: the attachment gets the next free name there, and
  Undo its own name back. In `Archive/`, where the ticket finds it by name, it stays in the ticket folder
  instead and a message says so; the ticket still moves.
- An attachment cannot be moved: it stays where it is, the ticket still moves, and a message says so.
- A cloned ticket refers to the same files as the original; no copies are made.
- The file is larger than the limit or of an unsupported type: nothing is inserted and a message says why.
- Storing an attachment fails (disk full, hosted board unreachable): the ticket is not saved either, and
  the description and pasted attachments stay in the panel so the owner can try again.
- The attachments were stored but the ticket itself could not be, and the owner then cancels: the stored
  files stay in the ticket folder.
- The ticket was changed in Obsidian in the meantime: the save is refused, the panel keeps the text
  and attachments, and "Save anyway" is offered (FR-015).
- The ticket changes yet again before the owner presses "Save anyway": that save is refused the same way.
- The ticket was deleted or moved away in the meantime: the save is refused and the panel keeps the
  text and attachments, but "Save anyway" is not offered, because there is nothing to replace.
- Undo after saving an attachment: the ticket text goes back, the file stays, and Redo gives a
  working reference again.

## Requirements *(mandatory)*

### Functional Requirements

**Pasting**

- **FR-001**: Pasting images or documents into the description box MUST insert a reference to each at
  the cursor, replacing any selected text, when creating, editing or cloning a ticket. It counts as an
  unsaved change like typing.
- **FR-002**: When the clipboard contains text, pasting MUST insert the text exactly as today, even
  if it also contains an image. The only exception is text that consists of the names of the files on
  the clipboard: then the files MUST be pasted.
- **FR-003**: These files of up to 10 MB each MUST be accepted: images (PNG, JPEG, GIF, WebP) and
  documents (PDF, plain text, CSV, RTF, Word, Excel, PowerPoint, OpenDocument). Anything else MUST
  insert nothing and show a message naming the file and the reason.

- **FR-018**: Dragging files from outside the page onto the description box MUST highlight it, and
  dropping them MUST add them at the cursor position under the same rules as pasting (FR-001, FR-003). A
  file dropped anywhere else on the page MUST change nothing and MUST NOT make the browser leave the
  board. Dragging cards MUST keep working as today.

**Storing**

- **FR-004**: Saving the ticket MUST store each pasted attachment that the description still refers to
  as its own file beside its ticket in the ticket folder (feature 004: its month folder), with its content unchanged. Until then nothing is
  written; cancelling before a save stores nothing.
- **FR-005**: The reference MUST be an Obsidian image embed for an image, so that Obsidian shows it, and
  an Obsidian link for a document, so that a click in Obsidian opens it. The file's data MUST NOT be
  written into the ticket file.
- **FR-006**: File names MUST be readable: for an image the form Obsidian uses ("Pasted image" plus date
  and time), for a document its own name without characters Obsidian links cannot hold. They MUST be
  unique in the ticket folder, all months included. An existing file MUST NOT be overwritten.
- **FR-007**: A ticket MUST NOT be saved with a reference to a pasted attachment that could not be
  stored. In that case an error MUST be shown, and the description and pasted attachments MUST stay in
  the panel for another try, which MUST NOT store an attachment twice.
- **FR-015**: When a save is refused because the ticket file changed since it was opened, the panel
  MUST stay open with the typed values and pasted attachments, say that the ticket was changed in Obsidian,
  and offer "Save anyway" next to Cancel. "Save anyway" MUST write all values shown in the panel,
  including the description, over the changed file; properties the panel does not show MUST keep the
  value they have in the file. Undo MUST bring the Obsidian version back. It MUST replace only the
  version the refusal was about. This applies to every edit in the panel, with or without attachments, and
  amends feature 001, FR-022, for the panel only; moves and other actions are refused as today.
- **FR-008**: The board MUST NOT change or permanently remove a stored attachment, and MUST NOT move
  it except as FR-014 and FR-019 say. Undoing the edit that added it leaves it in place, so that Redo works.
- **FR-009**: Attachments in the ticket folder MUST NOT appear as tickets or as unreadable files on
  the board.
- **FR-014**: Deleting or archiving a ticket MUST move its attachments from the ticket folder to the
  same place as the ticket (`.trash/` or `Archive/`, there into the ticket's month, feature 004), unless another ticket in the
  ticket folder still refers to them. When deleting, tickets in `Archive/` count as well. Undo and Redo MUST move ticket and attachments together. A move MUST NOT
  overwrite an existing file.

- **FR-019**: Saving an edit that removes a reference MUST move the file from the ticket folder to the vault's
  trash, unless this or another ticket, on the board or in `Archive/`, still refers to it. A message MUST
  name the file and offer Undo. Undo MUST bring back the reference and the file together, Redo MUST repeat
  it. Nothing moves before the save succeeds.

**Showing and opening**

- **FR-010**: Preview MUST show images that the description embeds from the ticket folder, scaled
  down to fit the panel, including pasted images not yet saved. The file name MUST be the image's
  text alternative. This amends feature 001, FR-032, where images show as text.
- **FR-011**: An image that is missing, outside the ticket folder or on another host MUST show as
  text, as today. Preview MUST NOT load anything from outside the board and MUST write nothing.
- **FR-016**: Preview MUST show each document of the ticket folder that the description refers to, pasted
  ones included, as a link with its name, usable by mouse, touch and keyboard.
- **FR-017**: Activating that link MUST open a PDF, text or CSV document in a new browser tab and
  download any other document under its name. The ticket MUST stay open as it is. A document that cannot
  be read MUST give a message naming it. Opening MUST NOT change the file in the vault.
- **FR-012**: Cards MUST keep showing references as text; a click on a card opens the ticket.

**Both boards**

- **FR-013**: Pasting, storing, showing and opening attachments MUST work the same on the standalone board, offline,
  and on the hosted board (feature 002). The hosted board MUST push the attachment to the vault repository
  before or together with the ticket that refers to it, so no device receives the reference alone.
  There is no other way to add an attachment than pasting and dragging; on a phone, pasting works only
  where the browser offers it.

### Key Entities

- **Attachment**: an image or document file in the ticket folder, beside its ticket (feature 004), with a readable unique name.
  Tickets refer to it by name, and several may refer to the same one. It moves with the last ticket using it.
- **Reference**: the image embed or document link in a ticket's description that names the file.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With a ticket open, the owner adds an image or document with one paste or one drop, and one
  save, without opening Obsidian.
- **SC-002**: In all tests, every stored attachment is identical to the pasted one, and every reference
  written by the board leads to an existing file.
- **SC-003**: In all tests, including failed and refused saves, no existing file is overwritten and no
  stored attachment is lost; after a failed or refused save the typed text and pasted attachments are still in the panel. A
  version changed in Obsidian is replaced only after "Save anyway".
- **SC-004**: A pasted 5 MB image appears in Preview within 1 second, a 5 MB PDF opens within
  3 seconds of the click, and a save that includes either finishes within 5 seconds on the home network.
- **SC-005**: Opening a board of 500 tickets takes no longer when the ticket folder also holds 100 attachments.

## Assumptions

- "Next to the ticket" means in the ticket's own folder (since feature 004 a month folder of the ticket folder), not in the vault's
  shared attachments folder. The constitution already allows the board to write there.
- "References" means the description refers to the image; showing it in Preview is added because a
  pasted image that cannot be seen on the board would be hard to check.
- "Opens when clicked" means the link in Preview. The description box itself is plain text that is being
  edited, and a click on a card already opens the ticket.
- If another note's attachment elsewhere in the vault has the same name as a document, Obsidian may open
  that one from its link. The board always opens the one in the ticket folder.
- Only tickets are checked for other uses of an attachment. A normal note that refers to a file of the
  ticket folder loses it when the file goes to the trash; after archiving it still works,
  because Obsidian finds a file by name anywhere in the vault except the trash.
- Constitution 2.2.0 (Principle III, amended 2026-12-15 for this feature) allows a ticket's images and documents to
  move with it to `.trash/` and `Archive/` and back, and "Save anyway" to replace a file changed in
  Obsidian.
- Every attachment stored through the hosted board stays in the vault repository's history for good; the
  10 MB limit keeps single files reasonable.
- Whether the owner's phone browser offers Paste for images or documents is untested. If it does not, they
  cannot be added on the phone, which the owner accepts; Preview still shows and opens them there.
- Out of scope: an "add file" button or file picker, resizing or
  editing attachments, showing documents inside the panel, other file types, attachments on cards, and
  cleaning up unused attachments.
