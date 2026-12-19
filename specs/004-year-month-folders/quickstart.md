# Quickstart: check month folders and the migration

## Automatic

```sh
npm run verify
```

For this feature alone:

```sh
npm run build && npx vitest run tests/unit && npx playwright test months migrate scale
```

Expected: all pass, including the scale checks for SC-004 and SC-005.

## By hand, standalone board, on a copy of the vault

1. Before: `(cd <copy> && find Kanban/Tickets Archive -type f -exec shasum {} + | sed 's| .*/| |' | sort) > before.txt`
2. Open the copy. Create a ticket and paste an image: both are in this month's folder. Undo the creation.
3. Press **v1.1 migration** next to Archive, check the numbers, cancel: nothing moved. Press it again and confirm.
4. Make the same list as `after.txt`. `diff before.txt after.txt` shows only what step 2 left behind (the image).
5. The board looks the same; dateless tickets are named. Open a moved ticket with an image: the description shows it,
   and so does Obsidian. A link by name from another note still opens the ticket.
6. Undo: the files are flat again. Redo: sorted again.
7. Archive a done ticket: it is in `Archive/<year>/<month>` of its created date. Undo.
8. Start again from a fresh copy, close the tab while sorting, reopen: every ticket shows once, and
   sorting again finishes.

## The real vault, once

1. The hosted board runs this version and the standalone board is rebuilt.
2. Archive old done tickets. Sync the Mac and the phone; no device has unsynced changes.
3. Sort on **one** board only. On the hosted board note the time (SC-005: under 2 minutes).
4. Sync the Mac and phone again and check that a moved ticket opens in Obsidian on both.
5. In the vault repository, `git log --stat -M -15` shows the groups as renames.
