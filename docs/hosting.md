# Hosting Orihime

[Play in your browser](https://christophervr.github.io/orihime/) · [Player guide](guide.md) · [Security](../SECURITY.md)

## GitHub Pages

The [Pages workflow](../.github/workflows/pages.yml) publishes solo and same-screen co-op. The browser runs the simulation and saves progress locally. The site serves static files and needs no accounts or studio API keys.

A push to the public `main` branch builds and tests the game and the co-op container. To redeploy a revision already on `main`, choose **Actions → Check and publish Orihime → Run workflow**. Pull requests run checks only. Deployment uses GitHub Actions as the Pages source, with no extra branch.

Run `pnpm build:pages` with Node.js 24, pnpm 10.28.0 and FFmpeg to build the same edition locally. Serve `dist/phone/` from a static HTTP server. The folder includes desktop controls, touch controls, the 3D renderer and MP3 packs. In CI, `revision.txt` identifies the deployed commit. The game fetches audio on demand.

For a fork, set **Settings → Pages → Source** to **GitHub Actions** and use the fork’s Pages URL. Check the [Pages usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) before promoting a large launch.

## Online co-op

Each party lives in the memory of a single Node process. Run one instance per address and allow long-lived WebSocket connections at `/ws`. Everyone must open the same server URL. Players choose **Online co-op**, then host or join by code. Keep invitations within the group.

For a trusted LAN, `pnpm start` builds the game and serves it on port 8787. Use HTTPS and a secure WebSocket for internet play. Deploying or restarting the server ends active games. Progress stays in each player’s browser.

### Docker and HTTPS

Point a domain at a server with Docker Compose and allow inbound TCP ports 80 and 443. Replace the example domain with yours.

```sh
DOMAIN=play.example.org docker compose up -d --build
```

Caddy obtains and renews the certificate. The [Compose configuration](../compose.yaml) keeps the game port inside the Docker network and pins the public origin. The Node container runs as an unprivileged user with a read-only filesystem. Run the command again to update when the crew has finished playing.

### Other hosts

Build the [Dockerfile](../Dockerfile), set the public origin and route requests to the game port. Preserve WebSocket upgrades and set a health check for `GET /healthz`. It returns `ok`. Use an edge service with per-client connection limits before opening a server to untrusted traffic.

| Setting | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | HTTP and WebSocket listener |
| `BIND_ADDRESS` | All interfaces | Set to `127.0.0.1` when a local proxy handles all incoming traffic. The development launcher uses localhost. |
| `PUBLIC_ORIGIN` | Match the browser origin to the HTTP host | Set to the exact external HTTPS origin, such as `https://play.example.org`. Include a nonstandard port when needed. |
| `MAX_ROOMS` | `200` directly, `20` in Compose | Concurrent parties, from 1 to 1,000. Start small and measure CPU and bandwidth during a four-player fight. |

When serving audio separately, keep `Content-Disposition: inline` and include the `?v=` query in your cache key. That lets a new recording replace an older cut of the same track. See the [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) for deployment permissions and environment settings.
