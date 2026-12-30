import { randomInt, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { allowance, MAX_MESSAGE, publicOrigin, roomLimit, sameSite, trafficLimit } from './policy.ts';
import { site } from './site.ts';
import { PROTOCOL, ROOM_LENGTH, parseClientMsg, type ServerMsg } from '../net/protocol.ts';
import { Room } from '../net/room.ts';
import { MAX_PLAYERS, TICK_RATE, type Campaign } from '../sim/types.ts';
import { dropSilent } from './heartbeat.ts';
import { makeSpace, tickRooms } from './rooms.ts';

const PORT = Number(process.env.PORT ?? 8787);
/** Set it to what the machine can carry: see docs/hosting.md. */
const MAX_ROOMS = roomLimit(process.env.MAX_ROOMS);
const origin = publicOrigin(process.env.PUBLIC_ORIGIN);
const rooms = new Map<string, Room>();

function openRoom(campaign: Campaign): Room {
  // No vowels: codes stay pronounceable-ish and never spell anything.
  const letters = 'BCDFGHJKLMNPQRSTVWXZ';
  let code: string;
  do code = Array.from({ length: ROOM_LENGTH }, () => letters[randomInt(letters.length)]).join('');
  while (rooms.has(code));
  const room = new Room(code, randomInt(2 ** 31), campaign);
  rooms.set(code, room);
  return room;
}

const http = createServer({ headersTimeout: 10_000, requestTimeout: 15_000 }, site(origin));
const wss = new WebSocketServer({
  noServer: true, maxPayload: MAX_MESSAGE, maxFragments: 128, maxBufferedChunks: 512,
  perMessageDeflate: {
    threshold: 1024, zlibDeflateOptions: { level: 3 },
    serverNoContextTakeover: true, clientNoContextTakeover: true,
  },
});

// Keep room for reconnects, including the interval where both sockets exist.
// One budget for the process also works behind an untrusted reverse proxy.
const upgrades = allowance(30, 60);
http.on('upgrade', (req, socket, head) => {
  const reject = (status: string) => {
    socket.on('error', () => socket.destroy());
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  };
  if (req.url !== '/ws' || !sameSite(req.headers.origin, req.headers.host, origin)) return reject('403 Forbidden');
  if (wss.clients.size >= MAX_ROOMS * MAX_PLAYERS + 16 || !upgrades()) return reject('429 Too Many Requests');
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});

wss.on('connection', (ws: WebSocket) => {
  let seat: ReturnType<Room['join']> | null = null;
  const hello = setTimeout(() => ws.terminate(), 10_000);
  const limit = trafficLimit();
  // Sharing one serialised snapshot between peers matters more than anything else here.
  const send = (m: ServerMsg) => {
    if (ws.readyState !== ws.OPEN) return;
    if (ws.bufferedAmount > 1_048_576) return ws.terminate();
    // A peer that cannot keep up skips snapshots instead of building a backlog. Events in them are lost.
    if (m.t === 'snap' && ws.bufferedAmount > 256_000) return;
    ws.send(m.t === 'snap' ? encodeSnap(m) : JSON.stringify(m), { compress: m.t === 'snap' });
    if (m.t === 'replaced') ws.close();
  };
  const refuse = (msg: string) => {
    send({ t: 'error', msg });
    ws.close();
  };

  ws.on('message', (data, binary) => {
    if (ws.readyState !== ws.OPEN) return;
    if (binary || !Buffer.isBuffer(data)) return ws.close(1003, 'Expected text');
    if (!limit.accept(data.length)) return ws.close(1008, 'Message limit');
    const m = parseClientMsg(data.toString('utf8'));
    if (!m) return ws.close(1008, 'Invalid message');
    if (m.t !== 'in' && !limit.commands()) return ws.close(1008, 'Command limit');
    if (seat) {
      if (m.t === 'hello') return ws.close(1008, 'Already joined');
      seat.receive(m);
      if (m.t === 'bye') ws.close();
      return;
    }
    if (m.t !== 'hello') return ws.close(1008, 'Join first');
    clearTimeout(hello);
    if (m.v !== PROTOCOL) return refuse('Your game is out of date. Refresh the page.');
    seat = rooms.get(m.room)?.resume(send, m.token) ?? null;
    if (seat) return;
    // Reconnecting mid-game sends no players: only the ones kept here will do.
    if (!m.players.length) return refuse(m.token ? 'Your place in that game is gone.' : 'No players.');
    if (!m.room && !makeSpace(rooms, MAX_ROOMS)) return refuse('The server is full.');
    const room = m.room ? rooms.get(m.room) : m.campaign && openRoom(m.campaign);
    if (!room) return refuse(`No room called ${m.room}.`);
    if (room.playerCount + m.players.length > MAX_PLAYERS) return refuse('That party is full.');
    seat = room.join(send, m.players, randomUUID());
  });
  ws.on('close', () => {
    clearTimeout(hello);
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

http.listen(PORT, process.env.BIND_ADDRESS, () => console.log(`Orihime server on http://localhost:${PORT}`));

// Hosts stop a server with a signal. Hang up properly so players are told at once.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    for (const ws of wss.clients) ws.close(1001, 'Server restarting');
    http.close();
    setTimeout(() => process.exit(0), 500);
  });
}
