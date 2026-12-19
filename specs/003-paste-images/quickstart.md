# Quickstart: check pasted images and documents

## Automatic

```sh
npm run verify
```

Expected: typecheck, unit tests, both builds, the browser tests of `desktop`, `hosted` and `phone`, and
`check:deployment` pass. For this feature alone:

```sh
npm run build && npx playwright test attachments attachment-move edit
```

## By hand, standalone board, on a copy of the vault

1. Take a screenshot to the clipboard (Ctrl+Cmd+Shift+4), open a ticket, click into the middle of the
   description, paste. A reference appears at the cursor; Cmd+Z removes it; paste again.
2. Press Preview: the screenshot shows. Cancel twice: no new file in the ticket folder.
3. Paste again and save. The image is in the ticket folder and Obsidian shows it in the note.
4. Copy a PDF, then an image **file**, in Finder and paste each. Expected: a link and an image reference,
   not just the name as text. Save, open the ticket and click the PDF: it opens in a new tab and the ticket
   stays open. Do the same with a Word document: it downloads. Click the PDF link in Obsidian too.
5. Drag two files from Finder onto the description box: it lights up, and both references appear. Drop one
   beside the box: nothing happens and the board stays open.
6. Edit a ticket on the board, change it in Obsidian, save on the board: refused, the panel stays. "Save
   anyway", then Undo: the Obsidian version is back.
7. Remove a reference and save: the file is in `.trash/` and a message names it. Undo: both are back.
8. Delete the ticket with its attachments: all are in `.trash/`. Undo: all are back.

## By hand, hosted board, after deployment

1. Repeat step 3 with an image of about 5 MB: Preview within 1 s, saved within 5 s. Check that the vault
   repository has the image's commit before the ticket's.
2. On the phone, open that ticket: the image shows and a tap on the PDF opens it.
   Try to paste an image and record
   whether the browser offers it (not required).
