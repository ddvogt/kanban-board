# Security

## The hosted board has no sign-in

By design, the hosted server (`dist-server/`) has no accounts and no sign-in. Anyone who can reach it can
read, change and delete tickets and their files in the vault, and those changes are pushed to the vault's git
repository.

- Run it only on a private network: your home network or a VPN. Never make it reachable from the internet.
- Put it behind a TLS proxy; the server itself speaks plain HTTP.
- Give it a git token that can reach the vault repository and nothing else.

## The standalone page

The standalone page (`dist/`) makes no network request. It reads and writes only the folder you pick in the
browser.

## Reporting a vulnerability

Please report it privately through a
[security advisory](https://github.com/ddvogt/kanban-board/security/advisories/new) on
`ddvogt/kanban-board`, not in a public issue.
