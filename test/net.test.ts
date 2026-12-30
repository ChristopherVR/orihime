import { expect, test } from 'vitest';
import { cleanAction, cleanCampaign, cleanProfile, isRoomCode, parseClientMsg, type ServerMsg, type Snapshot } from '../src/net/protocol.ts';
import { mergeCampaign } from '../src/client/save.ts';
import { Room } from '../src/net/room.ts';
import { stepPlayer } from '../src/sim/player.ts';
import { Btn } from '../src/sim/types.ts';
import { envOf } from '../src/sim/zone.ts';
import { input } from './helpers.ts';

const hero = cleanProfile({ name: 'A', hero: 'kaito' });
const aboard = cleanCampaign({ done: ['harbor'] });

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
  expect(cleanProfile({ name: '<img src=x>', hero: '__proto__', stats: { edge: 9999 }, scrap: NaN })).toMatchObject({
    name: 'img srcx', hero: 'kaito', stats: { edge: 20 }, scrap: 0,
  });
});

test('a guest cannot submit a campaign or assign themselves host privileges', () => {
  const guest = { t:'hello', room:'bcdfgh', host:true, campaign:{done:['gate']} };
  const msg = parseClientMsg(JSON.stringify(guest));
  expect(msg).toMatchObject({ t:'hello', room:'BCDFGH' });
  expect(msg).not.toHaveProperty('host');
  expect(msg).not.toHaveProperty('campaign');
  for (const room of ['123456','BCDF','BCDFGHJ','/BCDFG',' BCDFGH ']) {
    expect(isRoomCode(room)).toBe(false);
    expect(parseClientMsg(JSON.stringify({ ...guest, room }))).toBeNull();
  }
});

test('a repeat voyage on another ship preserves this browser’s own campaign', () => {
  const saved = cleanCampaign({done:['harbor','moon'],ship:{hull:3},difficulty:2});
  const later = cleanCampaign({done:['harbor'],loop:1,ship:{hull:1}});
  expect(mergeCampaign(saved,later)).toEqual(saved);
  expect(mergeCampaign(later,saved)).toEqual(later);
});

test('saves are repaired, not trusted', () => {
  const bag = cleanProfile({
    hero: 'mira',
    bag: {
      items: [
        { uid: 5, base: 'maul', rarity: 99, level: 1e9, plus: 50, affixes: [['crit', 40], ['crit', 1], ['constructor', 1]] },
        { uid: 5, base: 'scatter', rarity: 0, level: 1, plus: 0, affixes: [['hp', 1]] },
        { uid: 6, base: 'scatter' }, { base: '__proto__' }, null, 'x',
      ],
      worn: { weapon: 5, sidearm: 6, suit: 5 },
    },
  }).bag;
  expect(bag.items).toHaveLength(3);
  expect(bag.items[0]).toMatchObject({ rarity: 4, level: 30, plus: 5, affixes: [['crit', 1]] });
  expect(bag.items[1]!.affixes).toEqual([]);
  expect(new Set(bag.items.map((i) => i.uid)).size).toBe(3);
  expect(bag.worn).toMatchObject({ weapon: 1, sidearm: 3, suit: 0 });
  // Nothing usable at all: back to the issued kit.
  expect(cleanProfile({ hero: 'juno', bag: 7 }).bag.items.map((i) => i.base)).toEqual(['claws', 'repeater', 'jacket']);
  expect(cleanCampaign({ done: ['harbor', 'nowhere'], ship: { hull: 900 }, difficulty: -3 })).toMatchObject({ done: ['saturn', 'mars', 'harbor'], ship: { hull: 5, guns: 0 }, difficulty: 0 });
  expect(parseClientMsg('{"t":"act","pid":1,"act":{"a":"travel","to":"heaven"}}')).toBeNull();
});

test('client prediction lands exactly where the server does', () => {
  const room = new Room('TEST', 1, aboard, 1);
  const c = connect(room);
  room.tick();
  const mine = structuredClone(c.last().players[0]!);
  for (let seq = 1; seq <= 200; seq++) {
    const i = input({ seq, mx: Math.sin(seq / 9), my: 1, buttons: seq % 40 === 0 ? Btn.Dodge : seq % 17 === 0 ? Btn.Attack : seq % 60 > 40 ? Btn.Shoot : 0 });
    stepPlayer(mine, i, envOf(room.world));
    c.receive({ t: 'in', pid: c.pid, i });
    room.tick();
  }
  const real = c.last().players[0]!;
  expect([mine.x, mine.y, mine.state, mine.stamina, mine.heat]).toEqual([real.x, real.y, real.state, real.stamina, real.heat]);
});

test('flooding inputs does not make you faster', () => {
  const travel = (perTick: number) => {
    const room = new Room('TEST', 1, aboard, 1);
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
  const room = new Room('TEST', 1, aboard, 1);
  const a = connect(room);
  const b = connect(room);
  a.receive({ t: 'in', pid: b.pid, i: input({ seq: 5, mx: 1 }) });
  room.tick();
  expect(b.last().players.find((p) => p.id === b.pid)!.lastSeq).toBe(0);
});

test('leaving frees the seat', () => {
  const room = new Room('TEST', 1, aboard);
  const a = connect(room);
  a.leave();
  expect(room.empty).toBe(true);
  expect(room.playerCount).toBe(0);
});

test('a pull on the thread must be a whole moment within the jump', () => {
  expect(cleanAction({ a: 'pull', t: 400, extra: 1 })).toEqual({ a: 'pull', t: 400 });
  for (const t of [-1, 1e9, 1.5, NaN, '400', null, undefined]) expect(cleanAction({ a: 'pull', t })).toBeNull();
});
