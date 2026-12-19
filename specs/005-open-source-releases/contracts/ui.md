# Contract: Version in the Board

- The build defines `VERSION` (a string; empty when the environment variable `VERSION` is not set), next to
  `HOSTED` in `scripts/build.mjs`, for `dist/`, `dist-hosted/` and `dist-server/`.
- The board header shows, after the vault name (`#vault-name`) and the folder button `#open-vault` where there is one
  (standalone; 001 keeps that button right beside the name), an element `#version`:
  - `v1.2.3` when `VERSION` is set (it already starts with `v`);
  - `dev build` when it is empty (FR-011): local and test builds. Delivered builds always carry a version, the
    current one when a merge made none (contracts/publish-pipeline.md, `release` job).
- Same in standalone, hosted and the phone layout; it is plain text, muted, smaller than the vault name, and is not a
  button. Its accessible name is "Version v1.2.3" (or "Development build").
- `/api/health` adds `"version": "<VERSION>"` beside `revision`; the delivery verdict keeps comparing `revision`.
- Tests: an e2e spec in the `desktop`, `hosted` and `phone` projects reads `#version`; the build under test has no
  `VERSION`, so it expects `dev build`, and a unit test of the label function covers both forms.
