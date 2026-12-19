# Data Model: Automatic Versions and Open-Source Releases

Nothing here is stored in a database or the vault. Every entity is a git object, a file in the repository, or an
object on a forge (the local git server, GitHub).

## Version

| Field | Form | Rule |
|-------|------|------|
| number | `vMAJOR.MINOR.PATCH` | semver; derived, never typed (FR-003, FR-004) |
| tag | git tag, same name as the number | on the merge commit that made it, local repository |
| made from | the non-merge commits since the previous version's tag | [contracts/versioning.md](contracts/versioning.md) |

- **Baseline**: if no `v*` tag exists, the first run makes `v1.0.0` on the current `main` (FR-001).
- **States**: none → tagged (local) → released (local) → published (GitHub, once publishing is on). Each state is
  checked for before it is made (FR-007, FR-014).
- **Invariants**: numbers only go up; one version per tag; a merge commit has at most one version.

## Release

One per version and forge.

| Field | Local git server | GitHub |
|-------|------------------|--------|
| tag | the version's tag on the merge commit | the version's tag on that version's public commit |
| title | the version | the version |
| notes | the merged commits' subjects, grouped by type (breaking, features, fixes, other) | the same text, after the private-data check |
| assets | the three archives + `SHA256SUMS` | byte-identical copies |

## Artifact

| Field | Value |
|-------|-------|
| name | `kanban-board-<version>-standalone.tar.gz` · `-hosted.tar.gz` · `-server.tar.gz` |
| content | `dist/` · `dist-hosted/` · `dist-server/`, built with `VERSION=<version>` |
| checksum | SHA-256, listed in `SHA256SUMS` |

See [contracts/release-artifacts.md](contracts/release-artifacts.md).

## Public selection

A committed, private file `.gitea/publish/public-files`: one path or glob per line, `#` comments. The published tree
of a version is `git ls-files` at that version ∩ the list. Not listed ⇒ private. See
[contracts/public-selection.md](contracts/public-selection.md).

## Private patterns

| Source | Content | Published |
|--------|---------|-----------|
| built into `scripts/release/check-private.ts` | generic shapes: private IPv4 ranges, private host-name suffixes, PEM blocks, token prefixes, non-no-reply e-mail addresses | no (the script is private) |
| `.gitea/publish/private-patterns` | the home network's names, ports and repositories, the owner's full name and e-mail addresses | no |

Each pattern has a label, so a finding names what kind of private value was found, never echoing a secret in full.

## Public commit

One per published version on GitHub `main`.

| Field | Value |
|-------|-------|
| parent | the previous public commit (none for the first) |
| tree | the public selection at the version |
| author / committer | `ddvogt` with the account's GitHub no-reply e-mail (FR-020) |
| message | `chore(release): <version>`, blank line, the release notes, then one `Co-authored-by:` per outside contributor |

## Contribution

| Field | Value |
|-------|-------|
| GitHub pull request | number, head commits, base = a public commit |
| local branch | `gh-<number>`, the head commits re-applied on local `main` with author, date and message unchanged |
| state | open (GitHub) → taken in (local branch + local PR) → merged (local) → released (version) → closed on GitHub with a note naming the version |
