import { expect, test } from 'vitest';
import { hitPlayer } from '../src/sim/combat.ts';
import { derive, rollItem } from '../src/sim/items.ts';
import { STAGES } from '../src/sim/stages.ts';
import { setState } from '../src/sim/player.ts';
import { Btn, type Player, type World } from '../src/sim/types.ts';
import { act, addPlayer, loadStage, newCampaign, createWorld, removePlayer } from '../src/sim/world.ts';
import { cleanProfile } from '../src/net/protocol.ts';
import { enter, party, run, seeded } from './helpers.ts';

const fell = (w: World, p: Player) => {
  p.iframes = 0;
  setState(p, 'free');
  hitPlayer(w, p, hit(9999));
};
const hit = (damage: number, parryable = false) => ({ damage, knock: 100, x: 0, y: 0, parryable, enemy: 0 });

test('a new game opens on the prologue and waits for everyone', () => {
  const w = createWorld(1, newCampaign());
  const a = addPlayer(w, cleanProfile({ name: 'A' }))!;
  const b = addPlayer(w, cleanProfile({ name: 'B' }))!;
  expect(w.scene?.id).toBe('prologue');
  act(w, a.id, { a: 'ready', scene: 'prologue' });
  run(w, 30);
  expect(w.scene).not.toBeNull();
  act(w, b.id, { a: 'ready', scene: 'prologue' });
  run(w, 1);
  expect(w.scene).toBeNull();
  expect(w.stage).toBe('harbor');
});

test('gear changes your numbers, and the bench and scrap pay for upgrades', () => {
  const { w, ps } = party('orihime', ['kaito']);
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
  const { w, ps } = party('orihime', ['kaito']);
  const id = ps[0]!.id;
  expect(act(w, id, { a: 'travel', to: 'gate' })).toBeTruthy();
  expect(act(w, id, { a: 'travel', to: 'box' })).toBeTruthy();
  w.campaign.found.push('box');
  expect(act(w, id, { a: 'travel', to: 'box' })).toBeNull();
  expect(w.scene).toMatchObject({ id: 'secretBox', next: 'box' });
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
  expect(w.campaign).toMatchObject({ loop: 1, done: ['harbor'] });
  expect(p.stats.edge).toBe(9);
  loadStage(w, 'moon');
  expect(w.complete).toBe(false);
});
