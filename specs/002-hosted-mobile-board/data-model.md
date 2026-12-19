# Data Model: Hosted Board for the Phone

No new data in the vault. Ticket files, the settings file, `.trash/` and `Archive/` are unchanged
from feature 001 (`docs/ticket-format.md`, feature 001 `data-model.md`). This feature adds runtime
and deployment entities only.

## Hosted board (process)

| Field | Source | Rule |
|---|---|---|
| `VAULT_DIR` | env, fixed `/vault` in the image | Must exist and be readable at start, else exit non-zero (Platform Constraints) |
| `VAULT_NAME` | committed in `deploy/compose.yml` | Used only for `obsidian://` links |
| `PORT` | env, `3009` | Listens on the container network only; no published port |
| `GIT_SHA` | image build arg | Reported by `/api/health`; the revision the pipeline verifies |

State: none kept between requests except the write queue (R3). Restarting loses nothing.

## Vault operation (request)

One `Vault` method call: `op` ∈ {`read`, `list`, `modified`, `writeIfUnchanged`, `createNew`,
`removeIfUnchanged`} plus its arguments (`path`, `folder`, `expected`, `next`, `text`). See
[contracts/vault-api.md](contracts/vault-api.md).

Validation (server, before the op): `op` in the list; arguments are strings of at most 1 MB in
total; the ticket folder is set from the settings file, never from the request; the `Vault` path
check refuses anything outside the settings file, the ticket folder, `.trash/` and `Archive/`.

## Undo step (page, unchanged)

Feature 001's `Change` (`path`, `before`, `after`) is recorded by `RemoteVault` exactly as by
`Vault`: on a successful write, and never for the settings file. History stays per page (FR-016).

## Deployment record (committed)

`deploy/deployment-record.yml`: `version`, `targets[]` with `name`, `address`
(`https://<home-server>:<port>/`), `control: private-network`, `vaultRepository`, and `evidence`
(`confirmedBy`, `confirmedOn`, `method`, `notes`). Re-confirmed whenever `address` or the host
changes (Principle IX). Checked by `scripts/check-deployment.ts`.
