# ADR 0001: Browser file access, supported browsers, how the page is opened

- **Status**: Accepted
- **Date**: 2026-12-12

## Context

The board runs in the browser with no backend (constitution IV) and must read and write ticket files
in the user's Obsidian vault (constitution I). A browser page can only write a local folder through the
File System Access API, which ships with write access only in Chromium-based browsers.

## Decision

1. **Access**: `showDirectoryPicker({ mode: 'readwrite' })`. The handle is kept in IndexedDB so later
   visits need one click (`requestPermission`). Writes use `createWritable()`; the file is replaced
   only on `close()`, so a failed write leaves it intact.
2. **Browsers**: desktop Chrome and Edge, current versions. Any other browser gets a screen saying so
   and nothing else. Brave ships the API disabled.
3. **Opening**: `npm run build`, then open `dist/index.html` directly (`file://`). The script is one
   classic (non-module) file so it loads from `file://`.
   **Fallback**: `npx serve dist` (or `python3 -m http.server -d dist`) and open the printed
   `http://localhost` address. Still no backend: a static file server only.
4. **Vault-wide grant**: the user selects the vault folder (constitution 1.0.1, Platform Constraints): the
   board needs the vault name for `obsidian://` links and the vault-relative settings path. Writes are
   confined in code (`src/vault.ts`) to `Kanban/kanban-settings.json` and files directly inside the
   ticket folder; `..` and `.obsidian` paths are refused (`tests/unit/vault.test.ts`).

## Check on first use

The picker and IndexedDB handle storage on a `file://` page could not be run while building (no
browser could start in the build environment). The user checked them by hand on 2026-12-13 (T004): they
work, so decision 3 stands. The browser tests serve the page from `http://localhost` either way
(`tests/e2e/harness.ts`).

## Alternatives considered

- A local server or Electron app with Node file access: a backend, against constitution IV.
- `<input webkitdirectory>` plus downloads: read-only; cannot write back into the vault.
- Origin Private File System: invisible to Obsidian.
- A read-only fallback for Firefox and Safari: not asked for; another code path to test.
- A PWA with a service worker: service workers do not run on `file://`, and the files are already local.

## Consequences

- Only Chrome and Edge on desktop; no phone use.
- The browser's grant covers the whole vault; the confinement is the board's code, checked by tests.
- If Chrome changes how `file://` pages are treated, the fallback above still works.
