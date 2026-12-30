# Security

Report a suspected problem through [GitHub’s private reporting form](https://github.com/ChristopherVR/orihime/security/advisories/new). Include the affected version, browser or server, what you observed and a minimal reproduction. Remove room codes, reconnect tokens, private recordings and credentials before attaching logs.

## What the game shares

- **GitHub Pages** runs the simulation in the browser. It loads game assets from the same origin. The static build omits the WebSocket client, development console and recording tools. No account, microphone or voice service is needed to play.
- **Saved voyages** live in browser storage. Settings, officer profiles and unlocked films stay on that device. Other sites on the same origin share the storage boundary. Avoid hosting untrusted scripts alongside the game.
- **Live rooms** send callsigns, selected officers, equipment and inputs to the game server. The host also supplies the active campaign. Players receive shared game state, including other players’ callsigns. The server sends each inventory and reconnect token only to its owner. The simulation keeps no database or message log. Hosting providers may keep their own access logs.
- **Invitations** use a six-letter code in the URL fragment. Anyone with a valid code and a free seat can join. Use a private network or an access gateway when a party needs stronger access control. Names and locally earned gear are player-supplied. The game is designed for cooperative play among friends.

## Live server safeguards

The [server](src/server/main.ts) checks the browser origin before upgrading a connection. Set `PUBLIC_ORIGIN` on an internet-facing server. Use TLS at the reverse proxy, keep the game port private, limit traffic at the edge and avoid logging message bodies. Origin checks protect browser connections. A standalone client can supply its own headers.

The server caps connections, rooms, upgrade bursts, message sizes, fragments and input rates. A new connection has ten seconds to join. Slow or silent connections are dropped. Input queues are bounded and movement is paced by simulation ticks. The [protocol](src/net/protocol.ts) accepts known actions, clamps values and cleans profiles and saves. The [room](src/net/room.ts) checks seat ownership and reserves difficulty and repeat voyages for the host.

Reconnect tokens are random, per connection and stored in session storage when available. A dropped crew can return for up to two minutes, subject to server capacity. Leaving intentionally releases the seat. Reconnecting displaces the old connection without transferring the host role to another player.

## Before publishing

1. Review the commits and all files that will become public. Scan history with [Gitleaks](https://github.com/gitleaks/gitleaks) using `gitleaks git . --log-opts="--all --full-history" --redact=100`. If a credential appears, revoke it before cleaning history. Keep local environment files, provider credentials and studio sessions out of Git.
2. Run `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm audit` and `pnpm check`. The tests cover origin checks, disconnects, ownership, input limits and the public file list.
3. Run `pnpm build:pages` and scan `dist/phone` with `gitleaks dir dist/phone --redact=100`. The [artifact check](scripts/check-pages.ts) verifies paths, same-site resources, audio ranges and the absence of the live client. Inspect the browser’s network panel for unexpected destinations.
4. Review changes to dependencies, [workflows](.github/workflows/pages.yml) and container image pins. Build jobs have read-only repository access. Only the deployment job can request a Pages deployment token. No user or recording credentials belong in Actions.
5. Run the [release checks](docs/development.md) against the staged game. For live play, verify a host and guest can connect, reconnect, vote independently and return to combat. Recheck the deployed revision and browser console after publication.

The [OWASP WebSocket guidance](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html) and [GitHub Actions security reference](https://docs.github.com/en/actions/reference/security/secure-use) cover the deployment controls in more detail.
