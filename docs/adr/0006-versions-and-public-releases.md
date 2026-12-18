# ADR 0006: Versions and public releases

- **Status**: Accepted
- **Date**: 2026-12-18
- **Changes**: how the board is delivered (`.gitea/workflows/deliver.yml`); adds the build constant `VERSION` to both
  modes; the hosted deployment's target and access control stay as in [ADR 0003](0003-hosted-mode.md)

## Context

The board had no versions: what ran was named only by a commit. The user wants it published as open source on GitHub
without anything private leaving the local git server (constitution 3.0.0, Principle X) and without putting daily
development under GitHub's limits (feature 005, assessment `github-release-mirror`).

## Decision

- **Versions from commits**: after each merge to `main`, `scripts/release/next-version.ts` reads the non-merge commits
  since the latest `v*` tag: breaking → major, `feat` → minor, `fix`/`perf`/`revert` → patch, anything else → no
  version. No tag yet → `v1.0.0`. Nobody sets a version by hand.
- **Commit format enforced**: `scripts/check-commits.ts` runs in `npm run verify`, on every pull request, locally and
  on GitHub; a project skill writes the messages.
- **Release before delivery**: a `release` job between `verify` and `deliver` tags the merge, builds the three outputs
  with `VERSION`, packs reproducible archives and creates the local release. `deliver` builds the image with the same
  version (the image stays named by its full commit). A merge without a code change is delivered with the current
  version.
- **Version in the board**: `VERSION` is a build-time constant like `HOSTED`, shown next to the vault name
  (`dev build` when empty); `/api/health` reports it.
- **Publishing**: a `publish` job, separate from `deliver` and off until the variable `PUBLISH_TO_GITHUB` is `true`,
  sends each version to `github.com/ddvogt/kanban-board` as one commit holding only the files a committed allowlist
  names, after a private-data check over the files, message and archives; then the tag and a release with the same
  archives. It catches up on missed versions oldest first and never publishes one older than GitHub's latest.
- **Contributions**: pull requests on GitHub are checked there, re-applied locally with their authors, merged locally,
  credited as co-authors in the next public commit, and closed with a note naming the version.
- **Tokens**: the job's own token for local tags and releases (enough, checked on Gitea 1.27.3); a fine-grained GitHub
  token for the one public repository, only in the local secret store.

## Alternatives rejected

- semantic-release with a community Gitea plugin: new dependencies, unknown upkeep, and still custom code for GitHub.
- GitHub as the source of truth: all daily work under GitHub's limits and in public.
- A Gitea push mirror: pushes every branch and commit, including private files.
- Splitting private files into a second repository and restarting the history: the user keeps one repository; an
  allowlist and a check before every push keep private files local instead.
- Publishing the filtered history (`git filter-repo`): publishes local commit messages, and changing the list would
  rewrite public history.
- A denylist of private files: a new private file would be published by default.

## Consequences

- GitHub's history is one commit per version; release notes say what changed.
- A taken-in pull request is closed on GitHub, not shown as merged.
- The private-data check and the allowlist must be kept current; a new file is private until it is listed.
- `npm run verify` no longer runs the deployment check; the delivery pipeline runs it as its own step.
