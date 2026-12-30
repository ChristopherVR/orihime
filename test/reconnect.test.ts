import { expect, test } from 'vitest';
import { cleanCampaign, cleanProfile, parseClientMsg, type ServerMsg, type Snapshot } from '../src/net/protocol.ts';
import { HOLD_SECONDS, Room } from '../src/net/room.ts';
import { makeSpace, tickRooms } from '../src/server/rooms.ts';
import { TICK_RATE } from '../src/sim/types.ts';
import { loadStage } from '../src/sim/world.ts';
import { input } from './helpers.ts';

const HOLD = HOLD_SECONDS * TICK_RATE;
const aboard = cleanCampaign({ done: ['harbor'] });
const profile = (name: string) => cleanProfile({ name, hero: 'kaito', scrap: 100 });

/** A server's worth of games, opened the way the server does. */
function server(max: number) {
  const rooms = new Map<string, Room>();
  let n = 0;
  const open = () => {
    if (!makeSpace(rooms, max)) return null;
    const room = new Room(`R${n++}`, 1, aboard);
    rooms.set(room.code, room);
    return room;
  };
  return { rooms, open, tick: () => tickRooms(rooms) };
}
function line() {
  const got: ServerMsg[] = [];
  return {
    got,
    send: (m: ServerMsg) => void got.push(structuredClone(m)),
    pids: () => (got.findLast((m) => m.t === 'welcome') as Extract<ServerMsg, { t: 'welcome' }>).pids,
    last: () => (got.findLast((m) => m.t === 'snap') as { s: Snapshot }).s,
  };
}
function join(room: Room, token: string, names = [token]) {
  const l = line();
  return { ...l, ...room.join(l.send, names.map(profile), token) };
}
function resume(room: Room, token: string) {
  const l = line();
  const c = room.resume(l.send, token);
  return c && { ...l, ...c };
}
const run = (room: Room, ticks: number) => {
  for (let i = 0; i < ticks; i++) room.tick();
};
const find = (room: Room, pid: number) => room.world.players.find((p) => p.id === pid)!;

test('only the original host controls difficulty and repeat voyages, including after a drop', () => {
  const room = new Room('BCDFGH', 1, cleanCampaign({ done: ['harbor', 'gate'] }));
  const host = join(room, 'captain');
  expect(host.got[0]).toMatchObject({t:'welcome',host:true});
  host.leave();
  const guest = join(room, 'visitor');
  expect(guest.got[0]).toMatchObject({t:'welcome',host:false});
  const pid = guest.pids()[0]!;
  guest.receive({t:'act',pid,act:{a:'difficulty',n:2}});
  guest.receive({t:'act',pid,act:{a:'again'}});
  expect(guest.got.filter(m => m.t === 'no')).toHaveLength(2);
  expect(room.world.campaign).toMatchObject({difficulty:1,loop:0});
  const back = resume(room,'captain')!;
  expect(back.got[0]).toMatchObject({t:'welcome',host:true});
  back.receive({t:'act',pid:back.pids()[0]!,act:{a:'difficulty',n:2}});
  back.receive({t:'act',pid:back.pids()[0]!,act:{a:'again'}});
  expect(room.world.campaign).toMatchObject({difficulty:2,loop:1});
});

test('a dropped player gets the same character back', () => {
  const room = new Room('TEST', 1, aboard, 1);
  const a = join(room, 'a');
  const b = join(room, 'b');
  const pid = b.pids()[0]!;
  const p = find(room, pid);
  Object.assign(p, { hp: 41, scrap: 777, cores: 3, x: p.x + 30 });
  const [x, slot] = [p.x, p.slot];
  room.world.bags.get(pid)!.items[0]!.plus = 4;

  b.leave();
  room.tick();
  expect(a.last().players.map((o) => o.id)).toEqual(a.pids());
  expect(room.playerCount).toBe(2);
  run(room, HOLD - 2);

  const back = resume(room, 'b')!;
  expect(back.pids()).toEqual([pid]);
  room.tick();
  expect(back.last().players.find((o) => o.id === pid)).toMatchObject({ name: 'b', hp: 41, scrap: 777, cores: 3, x, slot });
  expect(back.got.find((m) => m.t === 'bag')).toMatchObject({ pid, bag: { items: [{ plus: 4 }, {}, {}] } });
  const from = find(room, pid).x;
  for (let seq = 1; seq <= 20; seq++) {
    back.receive({ t: 'in', pid, i: input({ seq, mx: 1 }) });
    room.tick();
  }
  expect(find(room, pid).x).toBeGreaterThan(from);
});

test('a place is given up when the time runs out, and at once when leaving on purpose', () => {
  const room = new Room('TEST', 1, aboard);
  join(room, 'a');
  const b = join(room, 'b');
  b.leave();
  run(room, HOLD);
  expect(resume(room, 'b')).toBeNull();
  expect(room.playerCount).toBe(1);

  const c = join(room, 'c');
  c.receive({ t: 'bye' });
  c.leave();
  expect(resume(room, 'c')).toBeNull();
  expect(room.playerCount).toBe(1);
  expect(room.world.bags.size).toBe(1);
});

test('only the right token brings a player back', () => {
  const room = new Room('TEST', 1, aboard);
  const a = join(room, 'a');
  join(room, 'b').leave();
  expect(resume(room, '')).toBeNull();
  expect(resume(room, 'x')).toBeNull();
  run(room, 3);
  expect(JSON.stringify(a.got.filter((m) => m.t !== 'welcome'))).not.toContain('token');
  expect(parseClientMsg('{"t":"hello","token":{"a":1}}')).toMatchObject({ token: '' });
});

test('a new connection takes over from one the server still thinks is alive', () => {
  const room = new Room('TEST', 1, aboard, 1);
  const old = join(room, 'a');
  const pid = old.pids()[0]!;
  const now = resume(room, 'a')!;
  expect(now.pids()).toEqual([pid]);
  expect(old.got.at(-1)).toEqual({ t: 'replaced' });
  old.receive({ t: 'add', profile: profile('ghost') });
  old.receive({ t: 'bye' });
  old.leave();
  room.tick();
  expect(now.last().players.map((p) => p.id)).toEqual([pid]);
});

test('everyone on one screen comes back together, and nobody takes their places', () => {
  const room = new Room('TEST', 1, aboard);
  const a = join(room, 'a', ['a1', 'a2', 'a3']);
  const b = join(room, 'b');
  a.leave();
  b.receive({ t: 'add', profile: profile('extra') });
  expect(b.got.at(-1)).toMatchObject({ t: 'error' });
  const back = resume(room, 'a')!;
  expect(back.pids()).toEqual(a.pids());
  expect(room.world.players.map((p) => p.slot)).toEqual([0, 1, 2, 3]);
});

test('the party plays on: the wheel changes hands and missions change without the missing player', () => {
  const room = new Room('TEST', 1, aboard);
  const a = join(room, 'a');
  const b = join(room, 'b');
  loadStage(room.world, 'moon');
  const [pa, pb] = [a.pids()[0]!, b.pids()[0]!];
  expect(find(room, pa).craft).toBe('ship');
  find(room, pa).hp *= 0.5;
  a.leave();
  expect([room.world.helm, find(room, pb).craft]).toEqual([pb, 'ship']);
  resume(room, 'a');
  const p = find(room, pa);
  expect(p.craft).toBe('wing');
  expect(p.hp / p.d.maxHp).toBeCloseTo(0.5, 1);

  resume(room, 'a')!.leave();
  loadStage(room.world, 'orihime');
  resume(room, 'a');
  expect(find(room, pa)).toMatchObject({ craft: 'foot', hp: find(room, pa).d.maxHp });
});

test('an abandoned game waits, then is cleaned up', () => {
  const { rooms, open, tick } = server(5);
  const room = open()!;
  const a = join(room, 'a');
  tick();
  a.leave();
  const at = room.world.tick;
  for (let i = 0; i < HOLD - 1; i++) tick();
  expect(room.world.tick).toBe(at);
  expect(rooms.get(room.code)).toBe(room);
  tick();
  expect(rooms.size).toBe(0);

  const next = open()!;
  const b = join(next, 'b');
  b.receive({ t: 'bye' });
  tick();
  expect(rooms.size).toBe(0);
});

test('coming back to an abandoned game carries on where it stopped', () => {
  const { rooms, open, tick } = server(5);
  const room = open()!;
  join(room, 'a').leave();
  for (let i = 0; i < HOLD - 1; i++) tick();
  const back = resume(room, 'a')!;
  const at = room.world.tick;
  for (let i = 0; i < HOLD + 10; i++) tick();
  expect(rooms.get(room.code)).toBe(room);
  expect(room.world.tick).toBe(at + HOLD + 10);
  expect(room.world.helm).toBe(back.pids()[0]);
});

test('a full server drops abandoned games before turning anyone away', () => {
  const { rooms, open } = server(2);
  const busy = open()!;
  join(busy, 'a');
  const left = open()!;
  join(left, 'b').leave();
  const fresh = open()!;
  join(fresh, 'c');
  expect(rooms.get(left.code)).toBeUndefined();
  expect(rooms.get(busy.code)).toBe(busy);
  expect(open()).toBeNull();
});

test('a missing player loses nothing when the rest of the party falls', () => {
  const room = new Room('TEST', 1, aboard);
  const a = join(room, 'a');
  const b = join(room, 'b');
  const w = room.world;
  loadStage(w, 'mars');
  const [pa, pb] = [a.pids()[0]!, b.pids()[0]!];
  w.pickups.push({ id: w.nextId++, kind: 'grave', player: pb, x: 0, y: 0, amount: 55 });
  b.leave();
  // Away from the start, or they would land on their own pile.
  Object.assign(find(room, pa), { state: 'dead', y: find(room, pa).y - 600 });
  run(room, 300);
  expect(find(room, pa)).toMatchObject({ state: 'free', scrap: 0 });
  resume(room, 'b');
  expect(find(room, pb)).toMatchObject({ state: 'free', scrap: 100 });
  expect(w.pickups.filter((g) => g.kind === 'grave').map((g) => [g.player, g.amount])).toEqual([[pa, 100], [pb, 55]]);
});
