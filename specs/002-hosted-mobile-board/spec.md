# Feature Specification: Hosted Board for the Phone

**Feature Branch**: `002-hosted-mobile-board`

**Created**: 2026-12-13

**Status**: Complete

**Input**: User description: "Network hosted variant of the standalone ticketing systems that I can open on my phone. I will mount the vault from obsidian that is already synced on the phone"

## Clarifications

### Session 2026-12-13

- Q: From where can the hosted board be reached? → A: The home network, and from outside through
  a private tunnel or VPN into it that the owner already uses; never the open internet.
- Q: How does the board know it is the owner? → A: No check beyond the network: being on the home
  network (or the VPN into it) is the access control.
- Q: How is it hosted? → A: Like every other web app on the owner's home network, with the same
  deployment principles; these are now part of the constitution (2.0.0: Principle IX, Deployment
  Target, Delivery Workflow).
- Q: How does the vault copy on the home server stay in step with Obsidian? → A: ~~A file sync
  that watches the folder~~ (superseded, see below).
- Q: (2026-12-13, after the first build) the owner syncs the vault with git (git-sync on iOS, the Git
  plugin on the Mac) through the home Gitea; a web page on iOS cannot open the vault folder
  itself. How does the hosted board reach the vault? → A: The server keeps its own clone of the
  vault repository, as another of the owner's apps does, but may push: it pulls before the board loads, and
  commits and pushes every change before the page hears "saved", with its own Gitea user. Never a
  force push; a change that collides with another device's commit to the same file is refused as
  "changed elsewhere".
- Q: How are the columns laid out on the phone? → A: A peek carousel (draft C): columns side by
  side, each about 85% of the screen wide so the next one peeks in; a swipe snaps to a column, and
  dots show which column is in view.
- Q: Can cards be dragged on the phone? → A: Yes, full drag and drop: press and hold lifts a card,
  dragging moves it within the column and across its P0/P1/P2 sections, and holding it at the
  screen's left or right edge carries it into the neighbouring column; the sheet's buttons remain.
- Q: What if touch dragging turns out not to work on the phone? → A: the owner sets the column (and
  priority) in the ticket sheet instead; touch dragging is wanted but MUST NOT block the feature.

## User Scenarios & Testing *(mandatory)*

The standalone board (feature 001) runs in a desktop browser and reads the vault through the
browser's own folder picker. Phone browsers cannot open a folder that way, so on the phone the owner
cannot use the board at all. This feature adds a second way to run the same board: on a machine
the owner already runs at home, which keeps its own clone of the vault's git repository on the home
Gitea and pushes every change back, so iOS git-sync and the Mac pick it up like any other commit. The owner opens the board's address in the phone's browser
and works with the same tickets, in the same files, as on the desktop.

### User Story 1 - Open the board on the phone (Priority: P1)

The hosted board is deployed on the owner's home server like the other web apps, and clones the vault
repository on first start.
On the phone they open its address in the browser and see the same columns and tickets as on the
desktop, read from the same ticket files and settings file.

**Why this priority**: Without seeing the board on the phone nothing else in this feature has
value. A read-only board on the phone is already useful for checking what is due.

**Independent Test**: Start the hosted board on a copy of the fixture vault, open its address in
a phone-sized browser, and compare columns, sections and cards with the standalone board on the
same vault.

**Acceptance Scenarios**:

1. **Given** the hosted board is deployed with a vault folder, **When** the owner opens its address on
   the phone, **Then** the board shows every column of the settings file and every ticket in it,
   without asking to pick a folder.
2. **Given** the settings file is missing, **When** the hosted board starts, **Then** it creates it
   with the same defaults as the standalone board; a malformed settings file is left untouched and
   the page says what is wrong.
3. **Given** the vault repository cannot be cloned (unreachable, wrong address, no access), **When**
   the hosted board first starts, **Then** it fails loudly, naming the repository and the problem,
   instead of serving an empty board, and writes nothing.

---

### User Story 2 - Change tickets from the phone (Priority: P1)

On the phone the owner creates a ticket, edits one, changes its priority, moves it to another column,
deletes or archives it, and undoes a change. Each change lands in the ticket files exactly as the
standalone board would write it and is pushed to the vault repository as one commit, so after
git-sync pulls, Obsidian on the phone shows the change.

**Why this priority**: A board the owner can only look at on the phone still sends them to the desktop
for every change; capturing a ticket when it comes up is the main reason to have it on the phone.

**Independent Test**: On a copy of the fixture vault, make each kind of change from a phone-sized
browser and compare the resulting files byte for byte with the same change made in the standalone
board.

**Acceptance Scenarios**:

1. **Given** the board on the phone, **When** the owner creates, edits, moves, re-prioritises, deletes,
   archives or undoes, **Then** the files in the vault change exactly as the same action in the
   standalone board changes them (same file names, frontmatter, order values, trash and archive
   folders).
2. **Given** a ticket was changed in Obsidian (and synced) since the phone loaded it, **When** the owner
   saves a change to it from the phone, **Then** the file is not overwritten and the page says so,
   as on the desktop.
3. **Given** the board is open on the phone and on the desktop at the same time, **When** the owner
   changes the same ticket in both, **Then** the second save is refused with the same message, and
   no file is lost or half-written.

---

### User Story 3 - A board that fits the phone (Priority: P2)

On a phone screen the owner sees one column at a time at a readable size, with the edge of the next
column peeking in, and swipes between columns. Every action that needs a mouse or keyboard on the desktop (drag and drop,
shortcuts, hover) has a touch way to do it.

**Why this priority**: The desktop layout shrunk onto a phone is technically usable but slow and
error-prone; this story makes the phone the quick capture tool it is meant to be.

**Independent Test**: In a browser at phone size (360 × 740) and with touch input only, reach
every action of User Story 2 without zooming or horizontal scrolling of the page.

**Acceptance Scenarios**:

1. **Given** a phone-sized screen, **When** the board loads, **Then** the first column takes about
   85% of the width with the next one peeking in; a swipe snaps to the neighbouring column, dots
   show which column is in view, and nothing but the column carousel scrolls sideways.
2. **Given** a card on the phone, **When** the owner taps it, **Then** the ticket opens full screen with
   all fields and the actions: move to a column, set priority, clone, delete, open in Obsidian.
3. **Given** no card is lifted, **When** the owner swipes sideways, **Then** the carousel changes column
   and no card moves.
4. **Given** the phone layout, **When** the owner measures any control, **Then** it is at least 44 × 44
   points, and text needs no zoom to be read.

---

### User Story 4 - See changes made elsewhere (Priority: P2)

When the owner changes a ticket in Obsidian (on the phone or the desktop) and the change has been pushed
to the vault repository, the board on the phone shows it when the owner comes back to the board or pulls to
refresh.

**Why this priority**: Without it the phone shows stale tickets and the owner stops trusting it; it is
second only because the conflict check of User Story 2 already prevents damage.

**Independent Test**: With the board open on the phone, push a change to a ticket from another
clone, return to the board, and see the change without reloading the page by hand.

**Acceptance Scenarios**:

1. **Given** a ticket file changed in a commit pushed to the vault repository, **When** the phone's board becomes visible
   again or the owner pulls down to refresh, **Then** the board shows the change.
2. **Given** a ticket added or removed in a pushed commit, **When** the board refreshes, **Then**
   the card appears or disappears.

---

### User Story 5 - Only reachable from home (Priority: P1)

The hosted board can be opened only from the owner's home network, or from outside through the VPN
into it, because the tickets hold private plans and the board can change and delete files. There
is no sign-in: the network is the access control, as for the owner's other private apps.

**Why this priority**: A hosted board reachable from the internet is a leak and a way to destroy
the vault; it must be safe before it is convenient.

**Independent Test**: Check the committed deployment record and its evidence, then try to open the
board from outside the home network without the VPN: nothing loads.

**Acceptance Scenarios**:

1. **Given** a device outside the home network and not on the VPN, **When** it requests the board,
   **Then** it gets no answer, no tickets, and can change nothing.
2. **Given** the phone on the home Wi-Fi, or away with the VPN connected, **When** the owner opens the
   board, **Then** it loads with no sign-in step.
3. **Given** the board is reached, **When** the owner uses it, **Then** the traffic between the phone and
   the board is encrypted.
4. **Given** a deployment, **When** it is delivered, **Then** a committed record names its address
   and the confirmed evidence that it is reachable only from the private network; a deployment
   without that record is not delivered.

---

### User Story 6 - The desktop board stays as it is (Priority: P3)

The standalone board keeps working exactly as before: opened on the desktop, offline, reading the
vault through the browser's folder picker, with no server running.

**Why this priority**: It already works and the owner relies on it; the hosted board must not take
anything away from it.

**Independent Test**: Run the full test suite of feature 001 unchanged after this feature is built.

**Acceptance Scenarios**:

1. **Given** this feature is built, **When** the owner opens the standalone board on the desktop with the
   network off, **Then** it behaves exactly as in feature 001, and every test of feature 001 passes.

---

### Edge Cases

- The home machine or the board is not running, or the phone is off the allowed network: the
  page says the board cannot be reached and offers to retry; it never shows a change as saved that
  was not written.
- The connection drops while a change is being saved: the page says the change may not have been
  saved, then re-reads the ticket; a write either lands completely or not at all.
- The sync tool updates a ticket file at the moment the board writes it: the conflict check refuses
  the board's write; the synced version wins and the page says so.
- Another device pushed a change to the same ticket between the board's read and its save: the
  save is refused as "changed in Obsidian" and the board shows the other device's text; nothing is
  force-pushed. A change to a different file is rebased and both stay.
- The vault repository is unreachable (Gitea down): the board shows its clone as it was last
  pulled, and every save fails with "not saved" until the repository is back.
- The board's trash copies stay only in the server's clone, because the vault repository ignores
  `.trash/`; Undo of a delete still works from the board.
- The board is opened on two phones or tabs at once: each works; conflicting saves are refused as
  in User Story 2.
- "Open in Obsidian" on the phone opens the ticket in the Obsidian app if it is installed, using the
  vault name of the phone's vault.

## Requirements *(mandatory)*

### Functional Requirements

**Running the hosted board**

- **FR-001**: The hosted board MUST be deployed like the owner's other home-network web apps
  (constitution: Deployment Target, Delivery Workflow): built and deployed only by the pipeline
  from `main`, from committed definitions, with the vault repository and branch named in the
  deployment definition; the page MUST NOT ask for or change them.
- **FR-002**: The hosted board MUST read and write the same settings file, ticket folder, trash
  folder and archive folder as the standalone board, with the same ticket file format, and MUST NOT
  touch any other file in the vault (feature 001, FR-004).
- **FR-003**: Every write MUST keep the standalone board's guarantees: the file is checked against
  what was loaded before writing, a changed file is not overwritten, and a failed write leaves the
  old file intact (feature 001, FR-022, FR-023).
- **FR-004**: The hosted board MUST offer every board action of the standalone board: view, search,
  filter, create, edit, clone, move, set priority, delete, archive, undo, redo, open in Obsidian,
  theme, refresh.
- **FR-005**: The standalone board MUST keep working with no server and no network, unchanged; both
  ways of running MUST show the same board from the same vault.

**Access and privacy**

- **FR-006**: The hosted board MUST be reachable only from the owner's home network and, from outside,
  through the private VPN into it; it MUST NOT be published to the internet. The deployment MUST
  carry a committed record with the confirmed evidence (constitution Principle IX).
- **FR-007**: There MUST be no sign-in: any device that reaches the board over the allowed network
  may use it fully. If the deployment becomes reachable from the internet, it MUST stop serving
  until the exposure is closed.
- **FR-008**: Traffic between the phone and the hosted board MUST be encrypted.
- **FR-009**: The hosted board MUST NOT send ticket content, file names or usage data to anyone but
  the page that asked for it: no telemetry, analytics, error reporting or update checks; the page
  MUST NOT load anything from any host other than the board itself.

**Phone layout and touch**

- **FR-010**: On a screen narrower than a tablet, the board MUST show the columns as a carousel:
  each column about 85% of the screen wide with the next one peeking in, its name and count at its
  top; a swipe snaps to a column, and a row of dots shows which column is in view.
- **FR-011**: Opening a ticket on a phone MUST show it full screen with all fields of the side
  panel, plus actions to move it to any column, set its priority, clone, delete and open it in
  Obsidian, so no action depends on drag and drop, hover or a keyboard. *Amended 2026-12-19*: on a
  phone every full card also always shows its move arrows, Done check, Clone and Delete (feature 001
  FR-047) as a row of 44 × 44 buttons at its foot, since there is no hover and dragging across the
  carousel's columns does not work well; one tap moves, clones or deletes without opening the sheet.
- **FR-012**: Every control in the phone layout MUST be at least 44 × 44 points; text MUST be
  readable without zoom; apart from the column carousel, nothing MUST scroll sideways.
- **FR-013**: *Dropped 2026-12-13*: touch dragging did not work on the owner's phone (T046). The ticket sheet's
  Column and Priority buttons (FR-011) are the way to move a card.

**Freshness and failure**

- **FR-014**: The board MUST re-read tickets when the page becomes visible again, on a refresh
  control, and on pull-to-refresh on the phone.
- **FR-015**: When the hosted board or the vault cannot be reached, the page MUST say so plainly
  and offer Retry; it MUST NOT show a change as saved unless it was written.
- **FR-016**: The undo history (feature 001, FR-042) MUST cover changes made from the page it was
  made on; it MUST NOT undo a change made on another device or in Obsidian.
- **FR-017**: The hosted board MUST keep its own clone of the vault repository: pull before the
  board loads or refreshes and before every save, and commit and push every save (one commit per
  changed file, message `YYYY-MM-DD HH:MM: Kanban board: <create|update|delete> <file>`, author
  "Kanban board") before reporting it saved. It MUST NOT force-push or rewrite history; a save
  that collides with another device's commit to the same file MUST be refused like any conflict,
  and a save the repository does not accept MUST be reported as not saved.

### Key Entities

- **Hosted board**: the board running on the owner's home machine, bound to one vault repository;
  serves the page and does the reading and writing of files for it.
- **Vault clone**: the hosted board's own clone of the vault's git repository on the home Gitea,
  in a volume on the home machine; the board's only data. The repository stays the source of truth.
- **Ticket, Settings file**: unchanged from feature 001 (same file format, same rules).
- **Deployment record**: the committed statement of where the hosted board runs and the evidence
  that it is reachable only from the private network (constitution Principle IX).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From tapping a home-screen bookmark to seeing the board of 500 tickets takes under 3
  seconds on the home network.
- **SC-002**: Capturing a new ticket on the phone (title, priority, column) takes under 20 seconds
  and three taps after the title is typed.
- **SC-003**: A change saved on the phone is pushed to the vault repository within 3 seconds of the
  save on the home network; how quickly it reaches Obsidian then depends only on git-sync.
- **SC-004**: Zero tickets lost or overwritten in all tests, including concurrent saves from two
  devices and a commit pushed by another device during a save.
- **SC-005**: Every action of FR-004 is reachable with touch alone on a 360 × 740 screen, with no
  zoom and no sideways scrolling other than the column carousel.
- **SC-006**: A device outside the home network and not on the VPN receives no ticket content in
  100% of attempts; the deployment record's evidence is confirmed before every change of target.
- **SC-007**: Every test of the standalone board (feature 001) still passes unchanged.
- **SC-008**: *Dropped 2026-12-13* with FR-013.

## Assumptions

- The owner's home server already hosts the other web apps behind the home network's TLS front door,
  with a registry and a pipeline; the hosted board uses the same. The vault is the
  the notes vault repository on the home Gitea, synced by git on iOS and the Mac. The owner creates a
  Gitea user for the board with write access and stores its token as a Gitea secret.
- The owner already has a VPN into the home network for the phone; setting it up is outside this
  feature.
- One user, the owner; no accounts, sign-in, sharing or multi-user features (constitution Principle VI).
- The phone's browser is a current mobile Safari or Chrome; installing the page to the home screen
  is welcome but not required.
- The board works on the vault through the hosted board only while it is reachable; offline use on
  the phone (saving changes while disconnected) is out of scope. Obsidian on the phone stays the
  way to work offline.
- Commits pushed by the hosted board are pulled by git-sync like any other; the board never merges
  conflicting content, it refuses its own change instead.
- Ticket file format, settings, columns, priorities, trash, archive and undo behave as in feature
  001; this feature adds a way to run the board, not new ticket features.

## Dependencies

- **Constitution 2.1.0** (amended 2026-12-13 for this feature): Principle IV allows one small hosted
  mode beside the offline standalone board, whose data is its clone of the vault repository;
  Principle V limits the hosted page to its own server and the hosted process to that one
  repository; Principle IX, Deployment Target and Delivery Workflow carry
  over the deployment rules of the owner's other apps. The plan MUST name the tests and files their
  "Enforced by" lines describe.
- git-sync on the phone and the Git plugin on the Mac push and pull the same repository; the board
  sees others' changes once they are pushed.
