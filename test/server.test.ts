import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { connect, createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { WebSocket } from 'ws';
import { PROTOCOL, type ServerMsg } from '../src/net/protocol.ts';

let server: ChildProcess;
let port = 0;

beforeAll(async () => {
  const probe = createServer().listen(0);
  await once(probe, 'listening');
  port = (probe.address() as AddressInfo).port;
  probe.close();
  server = spawn(process.execPath, ['--experimental-strip-types', join(import.meta.dirname, '../src/server/main.ts')], { env: { ...process.env, PORT: String(port), MAX_ROOMS: '1' } });
  await once(server.stdout!, 'data');
});
afterAll(() => void server.kill());

const healthy = () => fetch(`http://localhost:${port}/healthz`).then((r) => r.ok, () => false);

/** Host a party and return the first thing the server says. */
async function host(): Promise<{ ws: WebSocket; first: ServerMsg }> {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  await once(ws, 'open');
  ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, room: '', players: [{ hero: 'kaito' }], campaign: {} }));
  const [data] = await once(ws, 'message');
  return { ws, first: JSON.parse(String(data)) };
}

test('no request line can bring the server down', async () => {
  for (const target of ['//', '/%', '/%00', '/../package.json', '/..%2f..%2fpackage.json', 'http://']) {
    const s = connect(port, 'localhost');
    s.end(`GET ${target} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
    let reply = '';
    for await (const chunk of s) reply += chunk;
    expect(reply).not.toContain('"orihime"');
    expect(await healthy(), target).toBe(true);
  }
});

test('hosts parties up to MAX_ROOMS, and stopping hangs up on them', async () => {
  const a = await host();
  expect(a.first).toMatchObject({ t: 'welcome', room: expect.stringMatching(/^[A-Z]{4}$/) });
  const b = await host();
  expect(b.first).toMatchObject({ t: 'error', msg: 'The server is full.' });
  const hungUp = once(a.ws, 'close');
  const stopped = once(server, 'exit');
  server.kill('SIGTERM');
  const [code] = await hungUp;
  const [exit] = await stopped;
  // Windows has no signals: there the process just ends.
  if (process.platform !== 'win32') expect([code, exit]).toEqual([1001, 0]);
});
