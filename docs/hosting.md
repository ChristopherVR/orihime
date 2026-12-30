# Hosting

One Node process serves the page, the audio and the live games from one port. It keeps parties in memory and saves nothing, so there is no database and no disk to back up.

## What a host must offer

- WebSockets that may stay open for hours.
- **Exactly one instance.** Parties live in that process: a second copy would answer "No room called ..." to half the guests. Turn autoscaling off.
- HTTPS. The game then uses `wss://` by itself, and some browsers only allow gamepads on secure pages.
- A region near the players.

A deploy or restart ends every game in progress. Progress is saved in each player's browser.

The game server sets `Content-Disposition: inline` for audio. If you serve the assets separately, keep that header on the Ogg tracks and the phone build’s MP3 packs. Some desktop download managers intercept music requests and return an empty response. Preserve the `?v=` query in your cache key so a replacement score stays in sync with its film.

## Settings

| Variable | Default | |
| --- | --- | --- |
| `PORT` | 8787 | The port to listen on. Most hosts set it themselves. |
| `MAX_ROOMS` | 200 (20 in `compose.yaml`) | Parties at once. Further hosts are told the server is full. |

`GET /healthz` answers `ok` while the server is up.

## On a host that runs containers

Point it at the repository; it builds the `Dockerfile`. Set the health check path to `/healthz`, the instance count to 1 and `MAX_ROOMS` to 20.

## On your own server

With Docker installed, ports 80 and 443 open, and a domain pointing at the machine:

```sh
DOMAIN=play.example.com docker compose up -d --build
```

Caddy fetches and renews the certificate. Run the same command again to update. Leave `DOMAIN` out to try it at https://localhost, where the browser will warn about the certificate.

## What a party costs to run

Measured in December 2026 with four players fighting on Mars, on one cloud machine that also ran the simulated players:

| Parties of four | CPU (100% = one core) | Memory |
| --- | --- | --- |
| 1 | 11% | 106 MB |
| 10 | 59% | 143 MB |
| 25 | 121% | 231 MB |
| 50 | 139%, and updates arrive late | 320 MB |

Each player receives about 120 MB an hour, so a party of four uses about 0.5 GB an hour. A first visit downloads up to 23 MB more, mostly music.

## Hosts compared

Prices looked up on 24 December 2026, before tax. Check them before signing up.

| Host | Monthly | Traffic out | Notes |
| --- | --- | --- | --- |
| [Railway](https://railway.com/pricing) Hobby | $5, which includes $5 of use | $0.05/GB | WebSockets [stay open indefinitely](https://docs.railway.com/networking/public-networking/specs-and-limits). Beyond the $5: about $20 per core and $10 per GB of memory a month, by the second. |
| [Render](https://render.com/pricing) | $7 (under one core, 512 MB) | 5 GB free, then $0.15/GB | [No time limit](https://render.com/docs/websocket) on WebSockets. |
| [Fly.io](https://docs.fly.io/about/pricing) | $3.69 (shared core, 512 MB) | $0.02/GB in Europe and North America, $0.12/GB in Africa and India | Shared cores are [held to 6.25%](https://docs.fly.io/machines/cpu-performance) once a burst allowance runs out, less than one busy party needs. A full core is $33. |
| [Hetzner](https://www.hetzner.com/cloud/cost-optimized/) CX23 | €5.99 (2 shared cores, 4 GB) | 20 TB included | You look after the server yourself. Marked as unavailable to order when checked. |

**Recommended: Railway Hobby.** It is the least work, bills by use and has no limit on connection time. An idle server uses roughly $1 to $2 of the included $5, and a party-hour about 3 cents, nearly all of it traffic, so $5 covers something like 100 party-hours a month. These are estimates from the measurements above, not a bill. Set a usage limit there before sharing the link widely. If the game gets busy, a server with traffic included, such as Hetzner's, becomes much cheaper; the same container runs there.
