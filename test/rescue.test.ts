import { expect, test } from 'vitest';
import { cleanAction, cleanCampaign } from '../src/net/protocol.ts';
import { snapshot } from '../src/net/room.ts';
import { mergeCampaign } from '../src/client/save.ts';
import { damageEnemy } from '../src/sim/combat.ts';
import { derive } from '../src/sim/items.ts';
import { ORDER_TICKS, SIGNALS, WINCH, extract, onAir, rescueRadius, stepRescue } from '../src/sim/rescue.ts';
import { MISSIONS, STAGES } from '../src/sim/stages.ts';
import { act, parkPlayer, playScenes, spawnEnemy } from '../src/sim/world.ts';
import { inside } from '../src/sim/zone.ts';
import { party, run } from './helpers.ts';

test('both distress calls can be reached during their battle in every mission', () => {
  expect(new Set(Object.keys(SIGNALS))).toEqual(new Set(MISSIONS));
  for (const id of MISSIONS) {
    if (id === 'orihime') throw new Error('hub in mission list');
    const stage = STAGES[id];
    const radius = rescueRadius(id);
    for (const s of SIGNALS[id]) {
      const what = id + ' / ' + s.name;
      expect(inside(stage.rooms[s.room]!.area, s.x, s.y, radius), what).toBe(true);
      expect(stage.floor.some(f => inside(f.shape, s.x, s.y, 26)), what).toBe(true);
      for (const p of stage.props) expect(Math.hypot(p.x - s.x, p.y - s.y), what).toBeGreaterThan(p.r + radius);
    }
  }
});

test('a call follows mission time, loses progress when left, and pays once even after a rest', () => {
  const { w, ps } = party('saturn', ['kaito']);
  const p = ps[0]!, signal = SIGNALS.saturn[0], call = w.sortie.calls[0]!;
  w.active = 0;
  const advance = (n: number) => { for (let k = 0; k < n; k++) stepRescue(w); };
  advance(signal.delay * 60);
  expect(onAir(call, signal)).toBe(false);
  advance(1);
  expect(onAir(call, signal)).toBe(true);
  const left = call.left;
  playScenes(w, ['alone'], null);
  advance(120);
  expect(call.left).toBe(left);
  w.scene = null;
  p.x = signal.x;
  p.y = signal.y;
  p.hp = 10;
  advance(31);
  expect(call.progress).toBe(31);
  p.x += 420;
  advance(12);
  expect(call.progress).toBe(7);
  p.x = signal.x;
  advance(WINCH - 7);
  expect(w.sortie.signals).toBe(1);
  expect(p.hp).toBe(10 + Math.round(.12 * p.d.maxHp));
  advance(200);
  expect(p.meter).toBe(12);
  expect(w.events.filter(e => e.e === 'rescued')).toHaveLength(1);
  expect(snapshot(w).sortie.signals).toBe(1);
});

test('covering together is faster, the whole party benefits and a missed call cannot block the exit', () => {
  const { w, ps } = party('saturn', ['kaito', 'mira', 'juno']);
  const s = SIGNALS.saturn[0];
  w.active = 0;
  w.sortie.calls[0]!.left = 360;
  for (const p of ps.slice(0, 2)) Object.assign(p, { x: s.x, y: s.y });
  for (let k = 0; k < WINCH / 2; k++) stepRescue(w);
  expect(ps.map(p => p.meter)).toEqual([12, 12, 12]);
  w.active = 1;
  w.sortie.calls[1]!.left = 1;
  stepRescue(w);
  expect(w.events.at(-1)?.e).toBe('lostSignal');
  w.done = 15;
  w.active = -1;
  w.complete = true;
  for (const p of ps) Object.assign(p, STAGES.saturn.exits[0]);
  run(w, 1);
  expect(w.scene?.id).toBe('alone');
  expect(w.campaign.records.saturn).toMatchObject({ signals: 1, stars: 2 });
  expect(ps.map(p => p.scrap)).toEqual([55, 55, 55]);
});

test('the debrief resolves a tied vote at the helm, never duplicating a reward or accepting a second vote', () => {
  const { w, ps: [a, b] } = party('saturn', ['kaito', 'mira']);
  Object.assign(w.sortie, { ticks: 5400, signals: 3 });
  extract(w);
  extract(w);
  expect(w.campaign.records.saturn).toEqual({ signals: 3, stars: 3, ticks: 5400, clears: 1 });
  expect([a!.scrap, b!.cores]).toEqual([110, 1]);
  playScenes(w, ['rollCall'], 'mars');
  act(w, a!.id, { a: 'ready', scene: 'rollCall', order: 'surge' });
  act(w, a!.id, { a: 'ready', scene: 'rollCall', order: 'reserve' });
  run(w, 1);
  expect(w.scene?.id).toBe('rollCall');
  act(w, b!.id, { a: 'ready', scene: 'rollCall', order: 'salvo' });
  run(w, 1);
  expect(w.stage).toBe('mars');
  expect(w.sortie.result).toBeUndefined();
  expect(w.campaign.order).toBe('surge');
  expect(a!.d.meter).toBeCloseTo(1.3);
});

test('a disconnected seat does not veto an order, and an idle crew receives a reserve', () => {
  const { w, ps: [a, b] } = party('saturn', ['kaito', 'mira']);
  extract(w);
  playScenes(w, ['rollCall'], 'mars');
  act(w, a!.id, { a: 'ready', scene: 'rollCall', order: 'salvo' });
  parkPlayer(w, a!.id);
  w.scene!.t = ORDER_TICKS - 1;
  run(w, 1);
  expect(w.campaign.order).toBe('reserve');
  expect(b!.flasks).toBe(derive(b!.hero, b!.stats, w.bags.get(b!.id)!, 'strider', cleanCampaign({})).flasks + 1);
});

test('first strike depends on the health of the pilot who made the hit', () => {
  const { w, ps: [p] } = party('moon', ['kaito'], { order: 'salvo' });
  const e = spawnEnemy(w, 'picket', 0, 0, -1);
  p!.d.crit = 0;
  damageEnemy(w, e, 100, 0, p!, p!);
  expect(e.maxHp - e.hp).toBe(115);
  p!.hp *= .7;
  damageEnemy(w, e, 100, 0, p!, p!);
  expect(e.maxHp - e.hp).toBe(215);
});

test('old saves and untrusted votes are safe and visits cannot erase higher marks', () => {
  expect(cleanCampaign({ done: ['harbor'] }).records).toEqual({});
  expect(cleanAction({ a: 'ready', scene: 'rollCall', order: 'invalid' })).toEqual({ a: 'ready', scene: 'rollCall' });
  const a = cleanCampaign({ records: { mars: { stars: 2, signals: 1, ticks: 7000, clears: 1 } } });
  const b = cleanCampaign({ records: { mars: { stars: 1, signals: 2, ticks: 100, clears: 4 }, orihime: { stars: 99, clears: 1 } }, order: 'bad' });
  expect(b.order).toBeUndefined();
  expect(mergeCampaign(a, b).records).toEqual({ mars: { stars: 2, signals: 3, ticks: 7000, clears: 4 } });
});
