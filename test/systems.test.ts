import { expect, test } from 'vitest';
import { damageEnemy, hitPlayer } from '../src/sim/combat.ts';
import { SHIP } from '../src/sim/data.ts';
import { derive, rollItem } from '../src/sim/items.ts';
import { FIRST, STAGES, fleetLeft } from '../src/sim/stages.ts';
import { JUMP } from '../src/sim/jump.ts';
import { setState } from '../src/sim/player.ts';
import { Btn, type Player, type World } from '../src/sim/types.ts';
import { act, addPlayer, foresee, loadStage, newCampaign, createWorld, removePlayer, spawnEnemy } from '../src/sim/world.ts';
import { cleanProfile } from '../src/net/protocol.ts';
import { enter, party, run, seeded } from './helpers.ts';

const fell = (w: World, p: Player) => {
  p.iframes = 0;
  setState(p, 'free');
  hitPlayer(w, p, hit(9999));
};
const hit = (damage: number, parryable = false) => ({ damage, knock: 100, x: 0, y: 0, parryable, enemy: 0 });

test('a new game opens on the battle at Saturn and waits for everyone', () => {
  const w = createWorld(1, newCampaign());
  const a = addPlayer(w, cleanProfile({ name: 'A' }))!;
  const b = addPlayer(w, cleanProfile({ name: 'B' }))!;
  expect(w.scene?.id).toBe('saturn');
  act(w, a.id, { a: 'ready', scene: 'saturn' });
  run(w, 30);
  expect(w.scene).not.toBeNull();
  act(w, b.id, { a: 'ready', scene: 'saturn' });
  run(w, 1);
  expect(w.scene).toBeNull();
  expect(w.stage).toBe('saturn');
});

test('the next mission can be foreseen without touching this one', () => {
  for (const next of ['saturn', 'mars', 'jupiter'] as const) {
    const { w, ps } = party('orihime', ['kaito', 'juno']);
    const before = JSON.stringify([w.players, w.enemies, w.stage]);
    const seen = foresee(w, next);
    expect(JSON.stringify([w.players, w.enemies, w.stage])).toBe(before);
    loadStage(w, next);
// Who turns up where is partly luck, but the kinds are the mission's own
    expect(new Set(seen.enemies.map((e) => e.kind))).toEqual(new Set(w.enemies.map((e) => e.kind)));
    expect(seen.players.map((p) => [p.id, p.craft, p.x, p.y])).toEqual(ps.map((p) => [p.id, p.craft, p.x, p.y]));
  }
});

test('until there is a ship, each mission leads straight to the next', () => {
  const { w, ps } = party('saturn', ['kaito', 'mira'], { done: [] });
  const watch = () => { while (w.scene) { for (const p of ps) w.scene?.ready.push(p.id); run(w, 1); } };
  const leave = (id: 'saturn' | 'mars' | 'harbor') => {
    const out = STAGES[id].exits[0]!;
    w.complete = true;
    for (const p of ps) Object.assign(p, { x: out.x, y: out.y });
    run(w, 1);
    const seen = [w.scene!.id, ...w.scene!.queue];
    watch();
    return seen;
  };
  w.done = 0b1111;
  expect(leave('saturn')).toEqual(['alone', 'prologue']);
  expect(w.stage).toBe('mars');
  w.done = 0b111;
  expect(leave('mars')).toEqual(['message', 'homecoming']);
  expect(w.stage).toBe('harbor');
  w.done = 0b111;
  expect(leave('harbor')).toEqual(['launch']);
  expect(w.stage).toBe('orihime');
});

test('at Saturn the Carrion cannot be hurt, only outlasted, and then she shoots at your back', () => {
  const { w, ps } = party('saturn', ['kaito']);
  const p = ps[0]!;
  // The old cruiser has no Dawn Cannon: half a bar buys a full salvo.
  expect(p.d.cannon).toBe(false);
  expect(fleetLeft(w)).toBe(31);
  enter(w, 1);
  run(w, 1);
  Object.assign(w, { scene: null });
  const c = w.enemies.find((e) => e.kind === 'carrion')!;
  Object.assign(c, { state: 'stalk' });
  damageEnemy(w, c, 5000, 100, p, p);
  expect(c.hp).toBe(c.maxHp);
  const tick = (n: number) => { for (let i = 0; i < n; i++) { p.hp = p.d.maxHp; run(w, 1); } };
  const before = fleetLeft(w)!;
  tick(STAGES.saturn.rooms[1]!.siege! * 30);
  expect(fleetLeft(w)).toBeLessThan(before);
  tick(STAGES.saturn.rooms[1]!.siege! * 30);
  expect(w.scene?.id).toBe('rearguard');
  expect(w.enemies.some((e) => e.kind === 'carrion')).toBe(false);
  expect(fleetLeft(w)).toBe(1);
  w.scene = null;
  run(w, 201);
  expect(w.hazards.some((h) => h.kind === 'beam' && h.delay > 0)).toBe(true);
});

test('gear changes your numbers, and the bench and scrap pay for upgrades', () => {
  const { w, ps } = party('orihime', ['kaito'], { told: { maro1: 0, mira1: 0 } });
  const p = ps[0]!;
  const bag = w.bags.get(p.id)!;
  bag.items.push({ uid: 50, base: 'anvil', rarity: 3, level: 9, plus: 0, affixes: [['melee', 1], ['hp', 1], ['crit', 1]] });
  bag.nextUid = 51;
  const before = p.d.melee;
  expect(act(w, p.id, { a: 'equip', uid: 50, slot: 'suit' })).toBeTruthy();
  expect(act(w, p.id, { a: 'equip', uid: 50, slot: 'weapon' })).toBeNull();
  expect(p.d.weapon).toBe('maul');
  expect(p.d.melee).toBeGreaterThan(before + 0.4);
  expect(act(w, p.id, { a: 'salvage', uid: 50 })).toBeTruthy();
  expect(act(w, p.id, { a: 'upgrade', uid: 50 })).toMatch(/scrap/);
  p.scrap = 5000;
  expect(act(w, p.id, { a: 'upgrade', uid: 50 })).toBeNull();
  expect(bag.items.find((i) => i.uid === 50)!.plus).toBe(1);
  const hp = p.d.maxHp;
  expect(act(w, p.id, { a: 'level', stat: 'vigor' })).toBeNull();
  expect(p.d.maxHp).toBeGreaterThan(hp);
  p.cores = 5;
  expect(act(w, p.id, { a: 'part', part: 'hull' })).toBeNull();
  expect(derive('kaito', p.stats, bag, 'ship', w.campaign).maxHp).toBeGreaterThan(derive('kaito', p.stats, bag, 'ship', newCampaign()).maxHp);
});

test('courses open one at a time, and secrets only once found', () => {
  const { w, ps } = party('orihime', ['kaito'], { told: { maro1: 0, mira1: 0 } });
  const id = ps[0]!.id;
  expect(act(w, id, { a: 'travel', to: 'gate' })).toBeTruthy();
  expect(act(w, id, { a: 'travel', to: 'box' })).toBeTruthy();
  w.campaign.found.push('box');
  expect(act(w, id, { a: 'travel', to: 'box' })).toBeNull();
  // The first course that needs the loom explains it; then the jump, then the place itself.
  expect(w.scene).toMatchObject({ id: 'firstJump', queue: ['jump', 'secretBox'], next: 'box' });
});

/** Set off for Jupiter and wait until the jump has begun. */
const jumping = (heroes: Parameters<typeof party>[1]) => {
  const { w, ps } = party('orihime', heroes);
  Object.assign(w.campaign, { done: ['harbor', 'moon'], seen: ['firstJump'] });
  expect(act(w, ps[0]!.id, { a: 'travel', to: 'jupiter' })).toBeNull();
  expect(w.scene).toMatchObject({ id: 'jump', next: 'jupiter' });
  return { w, ps };
};

test('short hops run on engines, and everything further takes a jump', () => {
  const { w, ps } = party('orihime', ['kaito'], { told: { maro1: 0, mira1: 0 } });
  w.campaign.done = ['harbor'];
  expect(act(w, ps[0]!.id, { a: 'travel', to: 'moon' })).toBeNull();
  expect(w.stage).toBe('moon');
});

test('a clean stitch, pulled by different hands, charges everyone', () => {
  const { w, ps } = jumping(['kaito', 'mira']);
  JUMP.pulls.forEach((at, i) => {
    run(w, at - w.scene!.t);
    act(w, ps[i % 2]!.id, { a: 'pull', t: at + 3 });
    act(w, ps[(i + 1) % 2]!.id, { a: 'pull', t: at + 30 });
  });
  expect(w.scene!.stitch!.best).toEqual([2, 2, 2]);
  run(w, JUMP.end - w.scene!.t);
  expect(w.stage).toBe('jupiter');
  expect(ps.every((p) => p.meter >= 50)).toBe(true);
});

test('each hand gets one pull a knot, judged at a moment the jump has really reached', () => {
  const { w, ps } = jumping(['kaito']);
  const id = ps[0]!.id;
  const at = JUMP.pulls[0];
  act(w, id, { a: 'pull', t: at });
  expect(w.scene!.stitch!.best[0]).toBe(0);
  run(w, at - w.scene!.t);
  act(w, id, { a: 'pull', t: at - 12 });
  act(w, id, { a: 'pull', t: at });
  expect(w.scene!.stitch!.best[0]).toBe(1);
  run(w, JUMP.lag + 5);
  act(w, id, { a: 'pull', t: at });
  expect(w.scene!.stitch!.best).toEqual([1, 0, 0]);
  // Nobody is stranded by a jump they do not touch.
  run(w, JUMP.end);
  expect(w.stage).toBe('jupiter');
});

test('striking the wall on Mars opens the way to the Sewing Box', () => {
  const { w, ps } = party('mars', ['kaito']);
  const p = ps[0]!;
  w.done = 1;
  w.enemies = [];
  const s = STAGES.mars.secrets[0]!;
  Object.assign(p, { x: s.x + 60, y: s.y });
  run(w, 30, (_p, t) => ({ ax: -1, buttons: t === 2 ? Btn.Attack : 0 }));
  expect(w.open).toBe(1);
  const door = STAGES.mars.exits.find((x) => x.to === 'box')!;
  Object.assign(p, { x: door.x, y: door.y });
  run(w, 2);
  expect(w.campaign.found).toContain('box');
  expect(w.scene?.next).toBe('box');
});

test('in space the captain flies the ship, fighters relaunch, and the helm passes on', () => {
  const { w, ps } = party('moon', ['kaito', 'juno']);
  const [a, b] = [ps[0]!, ps[1]!];
  expect([a.craft, b.craft]).toEqual(['ship', 'wing']);
  w.enemies = [];
  fell(w, b);
  expect(b.state).toBe('dead');
  run(w, 60 * 7 + 5);
  expect(b.state).toBe('free');
  removePlayer(w, a.id);
  expect(b.craft).toBe('ship');
  fell(w, b);
  run(w, 3);
  expect(w.wipe).toBeGreaterThan(0);
});

test('the Dawn Cannon needs a full charge, then melts a line of ships', () => {
  const { w, ps } = party('moon', ['kaito']);
  const p = ps[0]!;
  enter(w, 0);
  p.meter = 60;
  run(w, 3, (_p, t) => ({ ax: 1, buttons: t % 2 ? Btn.Special : 0 }));
  expect(p.state).toBe('free');
  p.meter = 100;
  let fired = false;
  run(w, 260, (_p, t) => {
    p.hp = p.d.maxHp;
    fired ||= p.state === 'beam';
    return { ax: 1, buttons: t % 2 ? Btn.Special : 0 };
  });
  expect(fired).toBe(true);
});

test('a fallen friend can be raised; a lost party drops its scrap once', () => {
  const { w, ps } = party('harbor', ['kaito', 'reyes']);
  const [a, b] = [ps[0]!, ps[1]!];
  w.enemies = [];
  Object.assign(b, { x: a.x + 40, y: a.y });
  fell(w, a);
  expect(a.state).toBe('down');
  run(w, 60, (p) => (p === b ? { buttons: Btn.Interact } : {}));
  expect(a.state).toBe('free');
  a.scrap = 200;
  // Away from where they will wake up, or they would land on the pile.
  Object.assign(a, { x: 0, y: 800 });
  Object.assign(b, { x: 40, y: 800 });
  for (const p of [a, b]) fell(w, p);
  const [gx, gy] = [a.x, a.y];
  run(w, 300);
  expect(a.scrap).toBe(0);
  expect(a.hp).toBe(a.d.maxHp);
  Object.assign(a, { x: gx, y: gy });
  run(w, 2);
  expect(a.scrap).toBe(200);
});

test('a friend can cut you loose from a hold', () => {
  const { w, ps } = party('harbor', ['kaito', 'mira']);
  const [a, b] = [ps[0]!, ps[1]!];
  w.enemies = [];
  Object.assign(a, { state: 'held', t: 0 });
  Object.assign(b, { x: a.x + 50, y: a.y });
  run(w, 40, (p, t) => (p === b ? { ax: -1, buttons: t === 1 ? Btn.Attack : 0 } : {}));
  expect(a.state).toBe('free');
});

test('sparing the Choir pays better than killing it', () => {
  const spare = (shoot: boolean) => {
    const { w, ps } = party('choir', ['kaito'], { difficulty: 0 });
    const p = ps[0]!;
    enter(w, 2);
    run(w, 1);
    w.scene = null;
    const e = w.enemies.find((o) => o.kind === 'leviathan')!;
    Object.assign(e, { hp: e.maxHp * 0.1, phase: 3, state: 'stalk', t: 5, pause: 999 });
    w.enemies = [e];
    run(w, 600, () => {
      p.hp = p.d.maxHp;
      if (shoot && e.state !== 'dead') e.hp = Math.max(0, e.hp - 20);
      return {};
    });
    expect(w.complete).toBe(true);
    return p.cores;
  };
  expect(spare(false)).toBeGreaterThan(spare(true));
});

test('drops respect luck, level and slot, and never exceed their rarity', () => {
  const rand = seeded(5);
  const items = Array.from({ length: 4000 }, () => rollItem(rand, 1, 6, 1));
  for (const i of items) expect(i.affixes.length).toBe(i.rarity);
  const share = (r: number) => items.filter((i) => i.rarity === r).length / items.length;
  expect(share(0)).toBeGreaterThan(share(2));
  expect(share(4)).toBeLessThan(0.03);
  expect(rollItem(rand, 1, 6, 1, 3).rarity).toBeGreaterThanOrEqual(3);
});

test('finishing the act offers a harder voyage that keeps your gear', () => {
  const { w, ps } = party('orihime', ['kaito'], { done: ['harbor', 'gate'] });
  const p = ps[0]!;
  p.stats.edge = 9;
  expect(act(w, p.id, { a: 'again' })).toBeNull();
  expect(w.campaign).toMatchObject({ loop: 1, done: [...FIRST] });
  expect(p.stats.edge).toBe(9);
  loadStage(w, 'moon');
  expect(w.complete).toBe(false);
});

test('deck guns shoot at small craft up close, never at bosses, and not while the cannon charges', () => {
  const { w, ps } = party('moon', ['kaito']);
  const p = ps[0]!;
  const foe = spawnEnemy(w, 'fighter', p.x + 150, p.y, 0, false);
  const boss = spawnEnemy(w, 'picket', p.x + 200, p.y, 0, false);
  const near = () => { Object.assign(foe, { x: p.x + 150, y: p.y, hp: foe.maxHp }); w.shots = []; w.events = []; };
  const flak = () => { let n = 0; for (let i = 0; i < SHIP.flak.cool; i++) { run(w, 1); n += w.events.filter((e) => e.e === 'flak').length; } return n; };
  near();
  expect(flak()).toBeGreaterThan(0);
  expect(foe.hp).toBeLessThan(foe.maxHp);
  expect(boss.hp).toBe(boss.maxHp);
  near();
  setState(p, 'charge');
  p.iframes = 999;
  const quiet = w.tick - (w.tick % SHIP.flak.cool) + SHIP.flak.cool;
  while (w.tick < quiet) { setState(p, 'charge'); run(w, 1); expect(w.events.some((e) => e.e === 'flak')).toBe(false); }
});
