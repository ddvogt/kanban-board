# Quickstart: Validating Feature 005

Each scenario names the spec story it proves. Run from the repository root.

## 0. Before anything (research R1)

- The `deliver` job can create a release with an attachment on the local git server, and push a tag, with the job's
  token or `RELEASE_TOKEN`: try once on a scratch repository and keep whichever works.
- The runner reaches `https://api.github.com` and `https://github.com`.

## 1. Versions happen by themselves (US1)

```sh
npm test -- tests/unit/release/next-version.test.ts   # the rules table of contracts/versioning.md
```

On the local git server, merge in turn (scratch branch protection off, or real changes):

| Merge | Expected |
|-------|----------|
| first merge after the feature lands | tag and release `v1.0.0` (baseline) with 3 archives + `SHA256SUMS` |
| a PR with `fix:` | `v1.0.1` |
| a PR with `feat:` | `v1.1.0` |
| a PR with only `docs:`/`test:` | no tag, no release; delivery runs as today |
| re-run the `release` job of the last merge | no new tag, no duplicate release |

Check the delivered home-network board: it shows the version (scenario 2) and `/api/health` reports it.

## 2. The board shows its version (US2)

```sh
npm run build && npx playwright test version          # dev build: "dev build" in desktop, hosted, phone
VERSION=v9.9.9 npm run build && grep -c 'v9.9.9' dist/board.js dist-hosted/board.js dist-server/server.js
```

Open `dist/index.html`, pick the fixture vault: `v9.9.9` next to the vault name.

## 3. Commit format (US3)

```sh
git switch -c try-format && git commit --allow-empty -m "Update stuff"
COMMIT_RANGE=main..HEAD node scripts/check-commits.ts   # exit 1, names the commit: missing type
git commit --amend --allow-empty -m "chore: try the check"
COMMIT_RANGE=main..HEAD node scripts/check-commits.ts   # exit 0
```

Ask an agent to commit a docs-only change: the message starts with `docs`.

## 4. Preparing the public selection (US5)

```sh
node scripts/release/select-public.ts --list                         # what would be published
node scripts/release/select-public.ts /tmp/kb-public
node scripts/release/check-private.ts /tmp/kb-public                 # exit 0, nothing found
cd /tmp/kb-public && git init -q && npm ci && npm run verify         # builds and passes without private files
```

Negative check: put a home-network address in a selected file on a scratch branch: `check-private` names file and
line and exits 1. Add a new file that is not in the list: `--list` does not show it.

## 5. Publishing (US4)

- Create the empty `github.com/ddvogt/kanban-board`, the fine-grained token (that repository only, Contents: read
  and write) as `GH_RELEASE_TOKEN`, and the variables of [contracts/publish-pipeline.md](contracts/publish-pipeline.md).
- Set `PUBLISH_TO_GITHUB=true` and merge a code change: GitHub shows one commit `chore(release): vX.Y.Z` by
  `ddvogt`, the tag, and a release whose `SHA256SUMS` equals the local release's.
- Re-run the `publish` job: nothing new appears.
- Block GitHub (wrong token) and merge a code change: the local release and the home-network delivery succeed;
  `publish` fails; fix the token and re-run: it completes.
- Merge a `docs:`-only change: GitHub receives nothing.
- Search everything published for the private patterns:
  `git clone https://github.com/ddvogt/kanban-board /tmp/kb-gh && node scripts/release/check-private.ts /tmp/kb-gh`
  plus the downloaded archives: nothing found (SC-004).

## 6. Outside contribution (US6)

- From a second GitHub account, fork and open a PR with a `fix:` commit: the GitHub check runs `npm run verify`.
- `scripts/release/take-in.sh <n>`: a local branch `gh-<n>` with the contributor as author; merge its local PR.
- After the release: the public commit has `Co-authored-by:` the contributor, and the GitHub PR is closed with
  "Shipped in vX.Y.Z".
