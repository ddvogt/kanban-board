# Contributing

Issues and pull requests are welcome on GitHub.

## Before you open a pull request

- `npm run verify` must pass. It runs the typecheck, the unit tests, the build, the browser tests (desktop,
  hosted and phone) and the commit-format check, and it runs on every pull request.
- A change in behavior comes with a test that shows it.
- The standalone page makes no network request, and nothing may be added that does.

## References in the code

Comments and test names cite IDs from the [feature specs](specs/), one folder per feature (`feature 004` is
`specs/004-*`): requirements (`FR-042`) and success criteria (`SC-004`) in `spec.md`, design notes (`research R7`)
in `research.md`, contracts (`contracts/ui.md`), and the project's principles (`constitution IV`, `Principle III`)
in [the constitution](.specify/memory/constitution.md). Task IDs (`T020`) point to task lists that stay private.
The reasoning behind each larger decision is in the [decision records](docs/adr/). New code does not need such IDs.

## Commit messages

Versions are made from commit messages, so every commit follows
[Conventional Commits](https://www.conventionalcommits.org):

```
<type>(<optional scope>)!: <description>
```

| Type | For | Version |
|------|-----|---------|
| `feat` | a new feature | minor |
| `fix` | a bug fix | patch |
| `perf` | faster, same behavior | patch |
| `revert` | undoing an earlier commit | patch |
| `docs`, `test`, `ci`, `build`, `refactor`, `style`, `chore` | everything else | none |

A `!` after the type or scope, or a body line starting `BREAKING CHANGE:`, marks a breaking change (major).
The subject is at most 100 characters, the scope is lowercase, and the description starts right after `: `.

```
feat(phone): swipe a card to move it
fix: keep the panel open when a save is refused
docs: explain the GIT_CA_CERT variable
feat!: store priorities as a property instead of a tag
```

`npm run check:commits` checks the commits of your branch.

## What happens to an accepted pull request

The project is developed in the maintainer's own repository; this GitHub repository receives each released
version. An accepted pull request is taken into that repository with your commits and authorship kept, ships
in the next version, and you are credited as co-author of that version's commit here. The pull request is
then closed with a note naming the version. It will show as closed, not as merged
([details](docs/releasing.md#what-happens-to-your-pull-request)).

## License

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
