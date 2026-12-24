import { expect, test } from 'vitest';
import { cleanProfile, parseClientMsg, type ServerMsg, type Snapshot } from '../src/net/protocol.ts';
import { Room } from '../src/net/room.ts';
import { stepPlayer } from '../src/sim/player.ts';
import { Btn } from '../src/sim/types.ts';
import { envOf } from '../src/sim/world.ts';
import { input } from './helpers.ts';

const hero = cleanProfile({ name: 'A', hero: 'bobbin' });

function connect(room: Room) {
  const got: ServerMsg[] = [];
  const link = room.join((m) => got.push(structuredClone(m)), [hero]);
  const pid = (got[0] as Extract<ServerMsg, { t: 'welcome' }>).pids[0]!;
  const last = () => (got.findLast((m) => m.t === 'snap') as { s: Snapshot }).s;
  return { ...link, pid, last, got };
}

test('hostile messages are defused', () => {
  expect(parseClientMsg('{')).toBeNull();
  expect(parseClientMsg('null')).toBeNull();
  expect(parseClientMsg('{"t":"in","pid":1,"i":{"mx":1e99,"my":"x","buttons":-5}}')).toMatchObject({ i: { mx: 1, my: 0, buttons: 0 } });
  expect(cleanProfile({ name: '<img src=x>', hero: '__proto__', stats: { edge: 9999 }, buttons: NaN })).toMatchObject({
    name: 'img srcx', hero: 'bobbin', stats: { edge: 20 }, buttons: 0,
  });
});

test('client prediction lands exactly where the server does', () => {
  const room = new Room('TEST', 1, 1);
  const c = connect(room);
  room.tick();
  const mine = structuredClone(c.last().players[0]!);
  for (let seq = 1; seq <= 200; seq++) {
    const i = input({ seq, mx: Math.sin(seq / 9), my: 1, buttons: seq % 40 === 0 ? Btn.Dodge : seq % 17 === 0 ? Btn.Attack : 0 });
    stepPlayer(mine, i, envOf('none'));
    c.receive({ t: 'in', pid: c.pid, i });
    room.tick();
  }
  const real = c.last().players[0]!;
  expect([mine.x, mine.y, mine.state, mine.stamina]).toEqual([real.x, real.y, real.state, real.stamina]);
});

test('flooding inputs does not make you faster', () => {
  const travel = (perTick: number) => {
    const room = new Room('TEST', 1, 1);
    const c = connect(room);
    let seq = 0;
    for (let t = 0; t < 60; t++) {
      for (let k = 0; k < perTick; k++) c.receive({ t: 'in', pid: c.pid, i: input({ seq: ++seq, mx: 1 }) });
      room.tick();
    }
    return c.last().players[0]!.x;
  };
  expect(travel(4) - travel(1)).toBeLessThan(5);
});

test('you cannot drive someone else', () => {
  const room = new Room('TEST', 1, 1);
  const a = connect(room);
  const b = connect(room);
  a.receive({ t: 'in', pid: b.pid, i: input({ seq: 5, mx: 1 }) });
  room.tick();
  expect(b.last().players.find((p) => p.id === b.pid)!.lastSeq).toBe(0);
});

test('leaving frees the seat', () => {
  const room = new Room('TEST', 1);
  const a = connect(room);
  a.leave();
  expect(room.empty).toBe(true);
  expect(room.playerCount).toBe(0);
});
