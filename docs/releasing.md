# Versions and releases

## Where development happens

The board is developed in the maintainer's own git repository, which also runs its build, tests and releases.
This GitHub repository receives each released version. Pull requests here are checked by
`.github/workflows/verify.yml`; nothing else runs on GitHub.

## Versions

Nobody sets a version by hand. Every change merged into `main` that changes code gets a version, worked out
from its commit messages ([Conventional Commits](https://www.conventionalcommits.org), see
[CONTRIBUTING.md](../CONTRIBUTING.md)):

| The merged commits contain | Next version |
|----------------------------|--------------|
| a breaking change (`feat!:`, `fix(x)!:`, or a `BREAKING CHANGE:` line) | major: `v2.0.0` |
| a `feat` | minor: `v1.1.0` |
| a `fix`, `perf` or `revert` | patch: `v1.0.1` |
| only `docs`, `test`, `ci`, `build`, `refactor`, `style`, `chore` | no new version |

The first version was `v1.0.0`. The board shows the version it was built from next to the vault's name
(`dev build` for a local build), and the hosted server reports it in `GET /api/health`.

## What a release contains

Each version is one commit on `main` here, named `chore(release): <version>`, with the release notes (the
version's commit subjects, grouped into breaking changes, features, fixes and other) and a `Co-authored-by:` line
for every outside contributor. The tag `<version>` points at it, and its
[GitHub release](https://github.com/ddvogt/kanban-board/releases) carries:

| File | Holds |
|------|-------|
| `kanban-board-<version>-standalone.tar.gz` | `dist/`: the standalone page |
| `kanban-board-<version>-hosted.tar.gz` | `dist-hosted/`: the page the hosted server serves |
| `kanban-board-<version>-server.tar.gz` | `dist-server/`: the hosted server |
| `SHA256SUMS` | the archives' checksums |

The archives are reproducible: building the same version again gives the same bytes. Check a download with
`sha256sum -c SHA256SUMS`.

## What happens to your pull request

1. `verify` runs on it here. It must pass.
2. When it is accepted, the maintainer takes its commits into their repository with your name, e-mail and dates
   unchanged, and merges them there.
3. The next version contains them: its commit here credits you with `Co-authored-by:`, and its release notes list
   your commit subjects.
4. Your pull request is closed with a comment naming that version. It shows as closed, not as merged, because
   the commit here is the version's, not yours.

Use an e-mail address you are happy to see published, such as GitHub's no-reply address: the credit line shows it.
