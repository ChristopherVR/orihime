import { randomInt, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { PROTOCOL, parseClientMsg, type ServerMsg } from '../net/protocol.ts';
import { Room } from '../net/room.ts';
import { MAX_PLAYERS, TICK_RATE, type Campaign } from '../sim/types.ts';
import { dropSilent } from './heartbeat.ts';
import { makeSpace, tickRooms } from './rooms.ts';

const PORT = Number(process.env.PORT ?? 8787);
/** Set it to what the machine can carry: see docs/hosting.md. */
const MAX_ROOMS = Number(process.env.MAX_ROOMS ?? 200);
const HEARTBEAT_MS = 30_000;
const DIST = join(import.meta.dirname, '../../dist');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary', '.gz': 'application/gzip', '.woff': 'font/woff', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ogg': 'audio/ogg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg',
};

const squeeze = promisify(gzip);
const rooms = new Map<string, Room>();

function openRoom(campaign: Campaign): Room {
  // No vowels: codes stay pronounceable-ish and never spell anything.
  const letters = 'BCDFGHJKLMNPQRSTVWXZ';
  let code: string;
  do code = Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('');
  while (rooms.has(code));
  const room = new Room(code, randomInt(2 ** 31), campaign);
  rooms.set(code, room);
  return room;
}

const http = createServer(async (req, res) => {
  const path = pathOf(req.url ?? '/');
  if (path === '/healthz') return void res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end('ok');
  const file = normalize(join(DIST, path === '/' ? 'index.html' : path));
  if (!file.startsWith(DIST + sep)) return void res.writeHead(403).end();
  try {
    let body: Buffer = await readFile(file);
    const headers: Record<string, string> = { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': cacheFor(path) };
    // The game decodes its audio in memory. Some download managers otherwise
    // intercept the first music request and leave the player with an empty 204.
    if (headers['content-type']!.startsWith('audio/')) headers['content-disposition'] = 'inline';
    if (/^(text|application\/json)/.test(headers['content-type']!)) {
      headers.vary = 'accept-encoding';
      if (/\bgzip\b/.test(String(req.headers['accept-encoding']))) {
        body = await squeeze(body);
        headers['content-encoding'] = 'gzip';
      }
    }
    headers['content-length'] = String(body.byteLength);
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return void res.end();
    res.end(body);
  } catch {
    if (res.headersSent) return void res.destroy();
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found. Run "pnpm build" first, or use "pnpm dev".');
  }
});
/** Never throws: anyone can send any request line, and an error here would end every game on the server. */
function pathOf(url: string): string {
  try {
    return decodeURIComponent(url.split('?', 1)[0]!);
  } catch {
    return '/';
  }
}
function cacheFor(path: string): string {
  // Vite puts a hash of the contents in these names, so they never change.
  if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  // Recordings keep their names when they are redone.
  if (path.startsWith('/audio/')) return 'public, max-age=86400';
  return 'no-cache';
}

// Snapshots repeat themselves: compression cuts a full party from about 270 to 50 KB/s each.
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 65_536, perMessageDeflate: { threshold: 1024, zlibDeflateOptions: { level: 3 } } });

wss.on('connection', (ws: WebSocket) => {
  let seat: ReturnType<Room['join']> | null = null;
  // A laptop that sleeps or a phone that loses signal never says goodbye. Without this its seat would stay taken.
  let alive = true;
  ws.on('pong', () => (alive = true));
  const heartbeat = setInterval(() => {
    if (!alive || !seat) return ws.terminate();
    alive = false;
    ws.ping();
  }, HEARTBEAT_MS);
  // Sharing one serialised snapshot between peers matters more than anything else here.
  const send = (m: ServerMsg) => {
    if (ws.readyState !== ws.OPEN) return;
    // A peer that cannot keep up skips snapshots instead of building a backlog. Events in them are lost.
    if (m.t === 'snap' && ws.bufferedAmount > 256_000) return;
    ws.send(m.t === 'snap' ? encodeSnap(m) : JSON.stringify(m));
  };
  const refuse = (msg: string) => {
    send({ t: 'error', msg });
    ws.close();
  };

  ws.on('message', (data) => {
    const m = parseClientMsg(String(data));
    if (!m) return;
    if (seat) return seat.receive(m);
    if (m.t !== 'hello') return;
    if (m.v !== PROTOCOL) return refuse('Your game is out of date. Refresh the page.');
    seat = rooms.get(m.room)?.resume(send, m.token) ?? null;
    if (seat) return;
    // Reconnecting mid-game sends no players: only the ones kept here will do.
    if (!m.players.length) return refuse(m.token ? 'Your place in that game is gone.' : 'No players.');
    if (!m.room && !makeSpace(rooms, MAX_ROOMS)) return refuse('The server is full.');
    const room = m.room ? rooms.get(m.room) : openRoom(m.campaign);
    if (!room) return refuse(`No room called ${m.room}.`);
    if (room.playerCount + m.players.length > MAX_PLAYERS) return refuse('That party is full.');
    seat = room.join(send, m.players, randomUUID());
  });
  ws.on('close', () => {
    clearInterval(heartbeat);
    seat?.leave();
  });
  ws.on('error', () => ws.terminate());
});

dropSilent(wss);

let lastSnap: ServerMsg | null = null;
let lastText = '';
function encodeSnap(m: ServerMsg): string {
  if (m !== lastSnap) {
    lastSnap = m;
    lastText = JSON.stringify(m);
  }
  return lastText;
}

// Fixed-step loop that corrects for timer drift and drops time after a long stall.
const step = 1000 / TICK_RATE;
let next = performance.now();
setInterval(() => {
  const now = performance.now();
  if (now - next > 250) next = now;
  while (next <= now) {
    tickRooms(rooms);
    next += step;
  }
}, 4);

http.listen(PORT, () => console.log(`Orihime server on http://localhost:${PORT}`));

// Hosts stop a server with a signal. Hang up properly so players are told at once.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    for (const ws of wss.clients) ws.close(1001, 'Server restarting');
    http.close();
    setTimeout(() => process.exit(0), 500);
  });
}
