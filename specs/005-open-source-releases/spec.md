# Feature Specification: Automatic Versions and Open-Source Releases

**Feature Branch**: `005-open-source-releases`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "Open-source release pipeline (assessment github-release-mirror, decision: go, Option A;
constitution v3.0.0 Principle X). Step 1 (P1) internal versioning; step 2 (P2) publishing to GitHub. Full handoff:
`.specify/assessments/github-release-mirror/decision.md`."

## Clarifications

### Session 2026-12-18

- Q: Which public author identity? → A: The GitHub user `ddvogt`; the public repository is
  `github.com/ddvogt/kanban-board` (FR-020).
- Q: Which project folders are public? → A: Only what is needed to build and test on GitHub. Private parts are not
  separated out: the local repository keeps everything, and GitHub receives a selection (FR-017, FR-022).
- Q: Where does the public history start? → A: At the version current when publishing starts (FR-023).

## User Scenarios & Testing *(mandatory)*

Today the board has no versions: what runs is named only by a commit. Nothing is published, and private details of
the owner's home network sit in the same repository as the code, where they stay. This feature gives the board automatic
versions, shows the version in the board, and then publishes a selection of each version as open source on GitHub,
without anything private ever leaving the local git server (constitution Principle X).

In this specification:
- the **local git server** is the owner's Gitea;
- **`kanban-board`** is the board's repository there, the one source of truth, private parts included;
- the **public repository** is `github.com/ddvogt/kanban-board`;
- the **public selection** is the committed list of files that are published: only what is needed to build, test
  and use the board, plus the license and the public documents. Every other file is private;
- a **code change** is a merged commit whose type is `feat`, `fix`, `perf` or `revert`, or that is marked breaking;
- the **artifacts** of a version are the three built outputs: the standalone page, the hosted page and the server.

### User Story 1 - Versions happen by themselves (Priority: P1)

the owner merges a pull request on the local git server as usual. If it changes code, a new version appears a few minutes
later: its number follows from what was merged, it has a release on the local git server with the artifacts
attached, and the home-network board runs it. The owner never chooses, types or tags a version number.

**Why this priority**: Every other part (publishing, showing the version) needs versions to exist. It is useful on
its own: "what is running" gets a name, and every version's artifacts are kept.

**Independent Test**: Merge one pull request each with a `fix`, a `feat`, a breaking change and only `docs`/`test`
commits; check the version made (patch, minor, major, none) and the release with its artifacts.

**Acceptance Scenarios**:

1. **Given** the latest version is v1.0.0, **When** a pull request whose commits include a `fix` and no `feat` or
   breaking change is merged, **Then** v1.0.1 is created with a release on the local git server carrying the three
   artifacts.
2. **Given** the latest version is v1.0.1, **When** a pull request with a `feat` (and maybe `fix`) commits is
   merged, **Then** v1.1.0 is created.
3. **Given** the latest version is v1.1.0, **When** a pull request with a commit marked breaking is merged,
   **Then** v2.0.0 is created.
4. **Given** any latest version, **When** a pull request with only `docs`, `test`, `ci`, `chore`, `style` or
   spec commits is merged, **Then** no version and no release are created.
5. **Given** a code change was merged, **When** the home-network board is delivered, **Then** it is built from the
   new version and delivery happens only after the version exists.

---

### User Story 2 - The board shows its version (Priority: P1)

Wherever the owner opens the board (standalone on the desktop, hosted on the phone), the version it was built from is
shown next to the vault name.

**Why this priority**: It is how the owner (and later any user) answers "which version am I running", and how a bug
report names a version. It is small and depends only on Story 1.

**Independent Test**: Build a version, open it standalone and hosted, and read the version next to the vault name.

**Acceptance Scenarios**:

1. **Given** the board was built as v1.2.3, **When** the owner opens it in either mode, **Then** "v1.2.3" is shown next
   to the vault name.
2. **Given** a build that is not a released version (for example a local development build), **When** it is
   opened, **Then** it shows a marker that it is not a release instead of a version number, and never a wrong
   version.

---

### User Story 3 - Commit messages stay in the right form (Priority: P1)

Versions are derived from commit messages, so they must be right without the owner having to remember the rules. When
the owner or an agent commits, a project skill writes the message in the required form. A pull request with a commit
in another form fails its check and cannot be merged.

**Why this priority**: A wrong message gives a wrong version (Story 1). The check also covers outside contributors,
who do not have the skill.

**Independent Test**: Open a pull request with one wrongly formed commit message: its check fails and names the
commit. Fix the message: the check passes. Ask an agent to commit a change: the message is in the right form.

**Acceptance Scenarios**:

1. **Given** a pull request with a commit whose message does not follow the format, **When** its checks run,
   **Then** they fail and name that commit and what is wrong.
2. **Given** a pull request whose commits all follow the format, **When** its checks run, **Then** the format
   check passes.
3. **Given** the owner asks an agent to commit, **When** the skill writes the message, **Then** it follows the format and
   its type matches the change (a docs-only change is never `feat`).

---

### User Story 4 - Every version is published as open source (Priority: P2)

Once publishing is switched on, each version created on the local git server is also published on GitHub: one commit
holding the public selection at that version, its tag, and a release with the same artifacts. GitHub sees nothing
else, and nothing private: not the private files, not the local history, not the local commit messages. Anyone can
download the board, build and test it from the public repository alone, read its license, and learn how to run it,
including that the hosted mode has no sign-in and must stay on a private network.

**Why this priority**: It is the open-source goal, but it needs Stories 1–3 and the preparation (Story 5) first.

**Independent Test**: Merge a code change; check that GitHub has one new commit, the tag and the release, that the
artifacts' checksums equal the local release's, that a fresh clone of the public repository builds and passes its
tests, and that a search of everything published finds no private value.

**Acceptance Scenarios**:

1. **Given** publishing is switched on, **When** a version is created on the local git server, **Then** one commit
   with the public selection at that version, its tag and a release with byte-identical artifacts appear on GitHub
   without any manual step.
2. **Given** a version is about to be published, **When** a file, commit message, release note or artifact to be
   published contains private data, **Then** nothing is published, the run fails naming what was found and where,
   and the local release is unaffected.
3. **Given** publishing failed part-way (for example GitHub was unreachable), **When** the run is repeated,
   **Then** it completes what is missing without creating a second version, commit or release.
4. **Given** daily development (branches, commits, pull requests, merges without code changes), **When** it
   happens, **Then** GitHub receives nothing.
5. **Given** a fresh clone of the public repository, **When** someone builds it and runs its checks, **Then** they
   succeed without any file from the local repository that is not published.
6. **Given** a visitor on GitHub, **When** they open the repository, **Then** they find the license (MIT), a README
   for outside users, contribution rules (including the commit format) and a security note on the hosted mode.

---

### User Story 5 - Preparing the code for publishing (Priority: P2)

Before the first publication, the files to publish are chosen and made safe: the public selection is written down,
every selected file that still names the home network reads that value from configuration or loses the mention, and
the checks a public clone runs no longer need private files. The local repository keeps all its files and its full
history; the home-network board keeps being delivered exactly as before.

**Why this priority**: Story 4 cannot start before it. Most of it happens once; afterwards the private-data check
keeps it true.

**Independent Test**: Run the private-data check over the public selection: nothing found. Build and test the public
selection on its own: it passes. Deliver the home-network board: it works and passes its checks as before.

**Acceptance Scenarios**:

1. **Given** the public selection, **When** the private-data check runs over it, **Then** it finds nothing.
2. **Given** a file that is not in the public selection, **When** a version is published, **Then** that file is not
   on GitHub, in any version.
3. **Given** the preparation is done, **When** a code change is merged, **Then** the home-network board is built,
   checked (including its private-network deployment check) and delivered as before.
4. **Given** a new file is added to the local repository, **When** nobody adds it to the public selection, **Then**
   it stays private.

---

### User Story 6 - Outside contributions reach the board (Priority: P3)

A person outside opens a pull request on GitHub. Its checks run there. When the owner accepts it, the change is taken into
the local git server, reviewed, checked and merged there with its author kept, and it reaches GitHub with the next
version, which credits the contributor; the GitHub pull request is closed with a note naming that version.

**Why this priority**: The project is meant to be fully open source, but contributions only matter once it is
published, and they can be taken in by hand at first.

**Independent Test**: From a second account, open a pull request on GitHub; take it in; merge it on the local git
server; after the next version, check the credit on GitHub and the pull request's state.

**Acceptance Scenarios**:

1. **Given** a pull request on GitHub, **When** it is opened or updated, **Then** the board's checks (typecheck,
   unit, build, browser tests, commit format) run on GitHub and report on it.
2. **Given** the owner accepts a pull request, **When** it is taken in, **Then** it becomes a branch and pull request on
   the local git server with the contributor's changes, commit messages and authorship unchanged.
3. **Given** a taken-in contribution was merged locally and released, **When** the version is published, **Then**
   the version's GitHub commit credits the contributor as a co-author, and the GitHub pull request is closed with a
   note naming the version.

---

### Edge Cases

- Two pull requests are merged in quick succession: each code change gets its own version in merge order, or the
  second run includes both; no version number is skipped or used twice.
- A merge contains both `feat` and breaking commits: the highest bump wins (major).
- The release step runs again for a merge that already has a version: it creates no second version.
- A change is reverted: the revert is a new commit and makes a new, higher version (a patch, unless it is marked
  breaking). Version numbers never go down.
- Merge commits created by the local git server (`Merge pull request …`) are not judged by the format check and do
  not affect the bump; only the commits of the pull request do.
- A contributor's commits break the format: the check fails on GitHub before the owner takes it in; the contributor fixes
  them, or the owner rewords them on taking it in while keeping the author.
- The private-data check finds a value in a contributor's change: the release fails as for any private value
  (Story 4, scenario 2).
- GitHub is unreachable or its limits are hit: the local release and the home-network delivery still succeed; only
  publishing fails and is repeated later (Story 4, scenario 3).
- A local development build has no version: it says so (Story 2, scenario 2).

## Requirements *(mandatory)*

### Functional Requirements

**Versions (Stories 1, 3)**

- **FR-001**: The current state of `main` MUST be the baseline version v1.0.0.
- **FR-002**: When a pull request is merged into `main` on the local git server, the pipeline MUST create a new
  version if and only if the merged commits contain a code change.
- **FR-003**: The new version MUST follow semantic versioning from the latest version: major if any merged commit is
  marked breaking, else minor if any is a `feat`, else patch (`fix`, `perf`, `revert`).
- **FR-004**: A version MUST NOT be set or tagged by hand. The version a build carries MUST come only from FR-003.
- **FR-005**: Each version MUST get a tag and a release on the local git server carrying the three artifacts and the
  list of merged commits that made it.
- **FR-006**: Version creation MUST happen before the home-network delivery of the same merge, and that delivery MUST
  build the board from that version. A merge without a version is delivered as today.
- **FR-007**: Running the version step again for the same merge MUST NOT create a second version or a duplicate
  release.
- **FR-008**: Every pull request's checks MUST include a commit-format check over its commits (not the merge commit
  the local git server makes), failing with the commit and the reason. The format is Conventional Commits as the
  constitution's Development Standards define it.
- **FR-009**: A project skill MUST write commit messages in that format, choosing the type from the change.

**Showing the version (Story 2)**

- **FR-010**: The board MUST show the version it was built from next to the vault name, in standalone and hosted
  mode.
- **FR-011**: A build that is not a released version MUST show that it is not a release instead of a number.

**Publishing (Stories 4, 5)**

- **FR-012**: Once publishing is switched on, every version created on the local git server MUST be published to the
  public repository as one commit holding the public selection at that version, its tag, and a GitHub release with
  byte-identical artifacts. No other branch, tag or commit is pushed.
- **FR-013**: Before publishing, the pipeline MUST check the files, the commit message, the release notes and the
  artifacts to be published for the private data Principle X lists, and MUST publish nothing if any is found,
  naming what and where.
- **FR-014**: A publish that failed part-way MUST be safe to repeat and MUST complete only what is missing.
- **FR-015**: Daily development MUST cause no request to GitHub.
- **FR-016**: The credentials for publishing MUST be stored only in the local pipeline's secret store and MUST allow
  writing to the public repository only.
- **FR-017**: The local repository MUST keep all its files, private ones included, and its full history. The public
  selection MUST be one committed list naming the files to publish; any file it does not name MUST NOT be published.
- **FR-018**: Every file in the public selection MUST be free of private data. Code in it that needs a private value
  MUST read it from configuration.
- **FR-019**: The home-network delivery MUST keep its current behavior: build, tests, private-network deployment check,
  deployment, health verdict and rollback.
- **FR-020**: Published commits MUST carry the public author identity, the GitHub user `ddvogt`, with a no-reply
  e-mail address; the license names `ddvogt` as copyright holder. Contributors appear only as credited co-authors
  with the identity they used on GitHub.
- **FR-021**: The public selection MUST include an MIT license, a README for outside users (what the board is, the two
  modes, how to build and run each, how to self-host the hosted mode), contribution rules (commit format, how pull
  requests are taken in, tests required) and a security note (hosted mode has no sign-in and must be reachable only
  from a private network). These public documents MAY differ from the local repository's own README.
- **FR-022**: The public selection MUST contain exactly what is needed to build the three artifacts and run the board's
  checks on GitHub, plus FR-021's documents and the GitHub check definition. It MUST NOT contain specs, spec tooling,
  agent tooling, deployment definitions, the deployment record or check, certificates, or the local pipeline's
  definitions.
- **FR-023**: The public history MUST start with the version current when publishing is switched on; nothing earlier
  is published.

**Outside contributions (Story 6)**

- **FR-024**: Pull requests on GitHub MUST run the board's checks (typecheck, unit tests, build, browser tests, commit
  format) on GitHub; nothing else runs there.
- **FR-025**: Taking in an accepted pull request MUST keep the contributor's changes and authorship unchanged, and the
  change MUST be reviewed, checked and merged on the local git server like any other.
- **FR-026**: A contribution released in a version MUST be credited in that version's published commit, and its GitHub
  pull request MUST be closed with a note naming the version.

### Key Entities

- **Version**: a semantic version number, made from the latest version and the merged commits' types; has a tag and a
  release.
- **Release**: one per version, on the local git server and (once publishing is on) on GitHub; carries the three
  artifacts and release notes listing the merged changes.
- **Public selection**: the committed list of files that are published; everything else is private.
- **Artifact**: one packed built output (standalone page, hosted page, server) of a version; identical wherever
  published.
- **Private data**: the categories Principle X lists (vault content, home-network addresses and names, private
  repository URLs, home-network certificates, deployment records, credentials, personal data beyond the public
  author identity, the local history and commit messages).
- **Contribution**: a pull request opened on GitHub; taken in as a branch on the local git server with its changes and
  authors unchanged; credited in the version that ships it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Over the first 20 merges after Story 1, 100% of merges with a code change get the version FR-003
  predicts, and 0 merges without one get a version.
- **SC-002**: 0 versions are set or tagged by hand.
- **SC-003**: In both modes, the version shown equals the release the board was built from, in 100% of checks.
- **SC-004**: 0 private values are found by a full search of everything ever published (commits, files, tags,
  releases, artifacts).
- **SC-005**: From a merge with a code change to its GitHub release takes no manual step, and completes within
  15 minutes of the local release when GitHub is reachable.
- **SC-006**: For every published version, the artifacts' checksums are identical on the local git server and GitHub.
- **SC-007**: GitHub receives 0 pushes or requests caused by anything but a version or an outside pull request.
- **SC-008**: Home-network delivery succeeds as often as before the change (no new failure caused by versioning or
  publishing), and a GitHub outage never blocks it.
- **SC-009**: An accepted outside pull request ships in the next version, credited to its author on GitHub.
- **SC-010**: A fresh clone of the public repository builds and passes its checks on the first try, for every
  published version.

## Assumptions

- Pull requests on the local git server keep being merged with merge commits, as today; the bump is read from the
  pull request's own commits. If squash merges were used instead, the pull request title would have to follow the
  format.
- Artifacts are one archive per built output (standalone page, hosted page, server).
- The local pipeline runner can create releases with attachments and reach GitHub over the internet; this is checked
  first during planning.
- The public repository `github.com/ddvogt/kanban-board` exists (empty) before publishing is switched on.
- The home-network image keeps being built on the local git server and stays in the home-network registry; no image
  is published (Principle X).
- Hosted mode's lack of sign-in is disclosed, not changed.
- A generated changelog is out of scope; the release lists its merged commits instead.
- Published commits are one per version, so GitHub's history is a list of versions, not of individual changes; the
  release notes say what changed. GitHub cannot show a taken-in pull request as merged, so it is closed with a note.
- The release notes are built from the merged commit messages, so they pass the private-data check too; a message
  that names a private value blocks publishing until reworded in the notes.
- Out of scope: public container images, GitHub as the source of truth, mirrors, publishing the local history,
  community work beyond the basic files.
- The constitution's "Enforced by" lines for the new checks are filled in by a PATCH amendment when they exist
  (constitution v3.0.0 follow-ups).
