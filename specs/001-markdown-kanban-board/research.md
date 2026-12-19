# Research: Markdown Kanban Board

**Feature**: [spec.md](spec.md) | **Date**: 2026-12-12

Each entry: Decision, Rationale, Alternatives considered. Items marked **Verify** are decisions
whose key fact could not be checked during planning; the first tasks check them.

## R1. Reading and writing the vault with no backend

- **Decision**: The browser's File System Access API. The owner picks the vault folder with
  `showDirectoryPicker({ mode: 'readwrite' })`; the handle is kept in IndexedDB so later visits
  only need `requestPermission()` (one click, FR-001). Files are read with `getFile().text()` and
  written with `createWritable()` + `close()`.
- **Rationale**: It is the only browser-native way to read and write a local folder without a
  server (constitution Principle IV, rung 4 of Principle VII). `createWritable()` writes to a
  swap file and replaces the target only on `close()`, so a failed write leaves the old file
  intact (FR-023) without extra code.
- **Alternatives considered**: A local server or Electron app (rejected: a backend, Principle
  IV); `<input type="file" webkitdirectory>` plus downloads (rejected: read-only, cannot write back
  into the vault); Origin Private File System (rejected: not visible to Obsidian).

## R2. Supported browsers

- **Decision**: Desktop Chrome and Edge, current versions. Any browser without
  `window.showDirectoryPicker` gets a plain "this browser cannot open a folder for writing"
  screen and nothing else. Recorded in ADR 0001.
- **Rationale**: Only Chromium-based browsers ship the folder picker with write access; Firefox
  and Safari do not ([MDN](https://developer.mozilla.org/docs/Web/API/Window/showDirectoryPicker)
  flags it as limited availability). Brave ships it disabled by default.
- **Alternatives considered**: A read-only fallback for other browsers (rejected: not asked for;
  more code paths to test).

## R3. How the page is opened

- **Decision**: The build produces `dist/index.html`, `dist/board.js` (one classic, non-module
  script) and `dist/board.css`. The owner opens `dist/index.html` directly (`file://`). Fallback if the
  check below fails: `npx serve dist` or `python3 -m http.server -d dist` on localhost. Recorded
  in ADR 0001.
- **Rationale**: A classic script loads from `file://`, where ES modules are blocked by CORS.
  Chrome treats `file://` as a secure context, which the folder picker requires.
- **Verify**: That `showDirectoryPicker` and IndexedDB handle storage work on a `file://` page in
  current Chrome. This could not be run during planning (headless Chromium does not start in the
  planning sandbox), so it is the first implementation task. If it fails, the localhost fallback
  becomes the documented way and the ADR says so.
- **Alternatives considered**: Inlining everything into one HTML file (rejected: needs a plugin,
  harder to debug, no gain); a PWA with a service worker (rejected: service workers do not run on
  `file://` and nothing here needs caching; the files are already local).

## R4. Language, build and dependencies

- **Decision**: TypeScript, no UI framework, bundled by esbuild. Runtime dependency: `yaml`
  (read side only). Dev dependencies: `typescript`, `esbuild`, `vitest`, `@playwright/test`,
  `@axe-core/playwright`.
- **Rationale**: Matches the owner's other apps (TypeScript, `yaml`, vitest, Playwright, axe). The UI
  is one board and one dialog; DOM APIs plus `<dialog>` and native drag events cover it, so a
  framework would be a dependency for nothing (Principle VII). esbuild is one binary that bundles
  TypeScript and `yaml` into the single classic script R3 needs.
- **Alternatives considered**: Astro (used by the other apps, but built for multi-page sites with
  a server; a static single page gains nothing); Vite (more machinery than one bundle needs);
  plain JavaScript without a build (rejected: `yaml` must be bundled for offline use anyway).

## R5. Frontmatter that survives byte for byte

- **Decision**: Read with `yaml.parse` on the frontmatter block. Write by splicing lines: only the
  lines of a changed key (the `key:` line plus its indented or `- ` continuation lines) are
  replaced with a freshly serialized `key: value`; a missing key is appended before the closing
  `---`; the body is replaced only when the description changed. Nothing else is re-serialized.
- **Rationale**: Re-serializing the whole YAML document (including `yaml`'s Document API) can
  change quoting, flow vs block lists and line wrapping of keys the owner never touched, which breaks
  FR-007 and constitution Principle II. A line splice touches exactly what changed.
- **Alternatives considered**: Obsidian-style full rewrite (rejected, above); a hand-written YAML
  parser (rejected: `yaml` is already the house choice and parsing is the risky half).

## R6. Detecting edits made in Obsidian (conflicts)

- **Decision**: The board keeps the exact text it last read for each file. Before any write it
  reads the file again; if the text differs, it does not write, reloads that ticket and shows a
  message (FR-022). The same applies to the settings file.
- **Rationale**: Comparing text is exact and needs no clock; `lastModified` alone can miss a
  same-second edit by a sync tool.
- **Alternatives considered**: Locks or lock files (rejected: Obsidian ignores them; writes a
  file into the vault).

## R7. Order within a column

- **Decision**: `order` is a number. A drop between neighbours `a` and `b` gets `(a + b) / 2`;
  at the top `first - 1000`, at the end `last + 1000`, into an empty column `1000`. If the
  midpoint is not strictly between (or would need more than 6 decimals), that column is
  renumbered `1000, 2000, …` in display order, each ticket written once (FR-015). Tickets without
  `order` sort after ordered ones by `created`, then file name; ties by file name.
- **Rationale**: Clarified answer Q2: usually one file changes per drag.
- **Alternatives considered**: Order list in settings (rejected in clarification); string keys
  ("fractional indexing") avoid renumbering entirely but are unreadable in Obsidian's Properties.

## R8. Drag and drop and keyboard moves

- **Decision**: Native HTML drag events (`dragstart`/`dragover`/`drop`/`dragend`). On `dragover`
  the board finds the insertion index from the pointer's Y against card midpoints, and shows one
  colored insertion line plus a tinted column (FR-014). Escape or a drop outside a column cancels
  (`dragend` without `drop`). Keyboard: Space picks up the focused card, arrow keys move it
  (left/right between columns, up/down within), Space or Enter drops, Escape cancels; each step is
  announced in an `aria-live` region (FR-017).
- **Rationale**: Desktop-only target (R2) so the native API is enough (rung 4); no library.
- **Alternatives considered**: SortableJS (rejected: a dependency for what about 80 lines do);
  pointer events from scratch (rejected: more code, same result on desktop).

## R9. Ticket numbers and file names

- **Decision**: Next number = 1 + max(`lastTicketNumber` in settings, highest `id` in the ticket
  folder). File name: number zero-padded to 4 digits, a space, the title with
  `/ \ : * ? " < > | # ^ [ ]` removed, whitespace collapsed, cut to 40 characters at the last
  word boundary, plus `.md`. Create with `getFileHandle(name, { create: true })` only after
  checking it does not exist; if it does, take the next number. The ticket is written first, then
  `lastTicketNumber` in settings.
- **Rationale**: Clarified answer Q1. Taking the max of both sources means a failed settings
  write, a hand-made ticket or a sync merge can never cause a reused number.
- **Alternatives considered**: Counter only in settings (rejected: a lost settings write would
  reuse numbers); date-based ids (not what was asked).

## R10. Design of the owner's other apps

- **Decision**: Copy the shared tokens block of `money-tracker/src/styles/tokens.css` (the travel
  app's palette, radius, blue-tinted shadows, motion, system font, light and dark) into
  `src/styles/tokens.css`, with the source commit noted in a comment. Board-specific colors
  (drop highlight, overdue) are added from that palette (`--accent`, `--accent-soft`, `--danger`)
  and checked for contrast. Motion sits behind `prefers-reduced-motion`.
- **Rationale**: Same way money-tracker took the travel app's design: copied, not loaded, so
  nothing is fetched (Principle IV) and neither app depends on the other.
- **Alternatives considered**: Loading the CSS from the other repo at build time (rejected: couples
  the repos; the values change rarely).

## R11. Integrating the board into Obsidian (FR-027)

| Option | Offline | One file per ticket | Writes vault | Effort | Notes |
|---|---|---|---|---|---|
| A. Obsidian Bases, Kanban layout | yes | yes | yes (frontmatter) | none | Reported as native in Obsidian 1.14; manual order within a column via the "Bases Kanban Toolbox" plugin. Not confirmed in official docs. |
| B. Community plugins (TaskNotes, Simple Kanban, Property Kanban, Base Board) | yes | yes | yes | install | Group by a frontmatter property; drag updates it. No ticket numbering or this create form. |
| C. Open this page in Obsidian's Web viewer core plugin | needs a localhost server | yes | unverified | low | Web viewer opens web links; folder-picker access inside it is undocumented. A server conflicts with "no backend" in spirit. |
| D. Wrap this board as an Obsidian plugin | yes | yes | yes, through Obsidian's vault API | medium | Board UI reused; only the vault module is swapped. Must use raw read/write, not `processFrontMatter`, which re-serializes YAML (R5). |

- **Decision**: Build the browser board as specified. Keep all file access in one module
  (`src/vault.ts`) so option D needs only a second implementation of that module. Because the
  tickets are plain frontmatter grouped by `state`, options A and B work on the same files today
  with no code: try A first before building D.
- **Rationale**: The spec asks for research, not an integration. A and B cost nothing to try and
  may make D unnecessary; C adds a server and an untested permission path.
- **Verify** (by the owner, outside this feature): whether Obsidian's native Bases Kanban layout covers
  in-Obsidian use. If D is wanted later, it is a separate feature with its own ADR.
- **Sources**: [Obsidian Web viewer](https://obsidian.md/help/plugins/web-viewer);
  [Base Board](https://community.obsidian.md/plugins/base-board) (mentions the 1.14 native layout);
  [Bases Kanban Toolbox](https://community.obsidian.md/plugins/bases-kanban-toolbox);
  [manual order request](https://forum.obsidian.md/t/bases-kanban-manual-card-ordering-within-a-column-drag-and-drop-persisted-to-a-property/119092);
  [TaskNotes](https://community.obsidian.md/plugins/tasknotes);
  [Simple Kanban](https://community.obsidian.md/plugins/simple-kanban);
  [Property Kanban](https://community.obsidian.md/plugins/property-kanban);
  [Local Web Page Viewer](https://community.obsidian.md/plugins/local-web-page-viewer).

## R13. Layout (2026-12-12, after the mockups)

- **Decision**: Mockup A's columns with shaded P0/P1/P2 sections per column; cards fold (C); a
  non-modal side panel replaces the dialog (D); search and filters in a left sidebar that folds
  with « / » (B). Priority shades are three tints of the accent hue (`--p0` strongest), checked for
  text contrast in light and dark.
- **Rationale**: The owner picked this combination from the four mockups
  (https://claude.ai/artifact/PddkB33hM2mkwirG41APvs).
- **Alternatives considered**: B's list as the main view, C's rails, D's tinted cards and dark-only
  look (kept only the parts named above); full-board horizontal swimlanes (rejected in
  clarification: sections need not align).

## R12. Testing without a real folder picker

- **Decision**: Unit tests (vitest) run the vault module against an in-memory fake of the
  directory and file handle interfaces. Browser tests (Playwright, Chromium) replace
  `showDirectoryPicker` in an init script with one that returns an Origin Private File System
  directory (`navigator.storage.getDirectory()`) seeded from `tests/fixtures/vault/`. OPFS hands
  out real `FileSystemDirectoryHandle`s, so the same code paths run. Every browser test blocks all
  non-local requests and fails on any attempt (Principles IV and V); axe runs on the board and the
  dialog.
- **Rationale**: The native picker cannot be automated; OPFS is the browser's own implementation
  of the same interface, so no app code is test-only.
- **Manual check** (written in the pull request, Principle VIII): the real picker, the permission
  prompt on reopen, and opening a created ticket in Obsidian.
