import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { PROTOCOL, parseClientMsg, type ServerMsg } from '../net/protocol.ts';
import type { Connection } from '../net/room.ts';
import { MAX_PLAYERS, TICK_RATE } from '../sim/types.ts';
import { Rooms } from './rooms.ts';

const PORT = Number(process.env.PORT ?? 8787);
const MAX_ROOMS = 200;
/** A connection silent for this long is dead, even if nobody closed it (wifi lost, laptop shut). */
const HEARTBEAT_MS = 5000;
const DIST = join(import.meta.dirname, '../../dist');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ogg': 'audio/ogg',
};

const rooms = new Rooms(MAX_ROOMS);

const http = createServer(async (req, res) => {
  const path = decodeURIComponentSafe(new URL(req.url ?? '/', 'http://x').pathname);
  const file = normalize(join(DIST, path === '/' ? 'index.html' : path));
  if (!file.startsWith(DIST + sep)) return void res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found. Run "pnpm build" first, or use "pnpm dev".');
  }
});
function decodeURIComponentSafe(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return '/';
  }
}

// Snapshots repeat themselves: compression cuts a full party from about 270 to 50 KB/s each.
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 65_536, perMessageDeflate: { threshold: 1024, zlibDeflateOptions: { level: 3 } } });

const alive = new WeakSet<WebSocket>();
setInterval(() => {
  for (const ws of wss.clients) {
    if (!alive.delete(ws)) ws.terminate();
    else ws.ping();
  }
}, HEARTBEAT_MS);

wss.on('connection', (ws: WebSocket) => {
  alive.add(ws);
  ws.on('pong', () => alive.add(ws));
  let seat: Connection | null = null;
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
    const room = m.room ? rooms.get(m.room) : rooms.open(m.campaign);
    if (!room) return refuse(m.room ? `No room called ${m.room}.` : 'The server is full.');
    if (room.playerCount + m.players.length > MAX_PLAYERS) return refuse('That party is full.');
    seat = room.join(send, m.players, randomUUID());
  });
  ws.on('close', () => seat?.leave());
  ws.on('error', () => ws.terminate());
});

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
    rooms.tick();
    next += step;
  }
}, 4);

http.listen(PORT, () => console.log(`Orihime server on http://localhost:${PORT}`));
