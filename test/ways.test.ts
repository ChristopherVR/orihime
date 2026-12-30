import { expect, test } from 'vitest';
import { ENEMIES } from '../src/sim/data.ts';
import { damageEnemy } from '../src/sim/combat.ts';
import { STAGES } from '../src/sim/stages.ts';
import { Btn } from '../src/sim/types.ts';
import { enter, party, run } from './helpers.ts';

test('Mars is fought in Strider frames, and landing on things hurts them', () => {
  const { w, ps } = party('mars', ['kaito']);
  const p = ps[0]!;
  expect(p.craft).toBe('strider');
  expect(p.d.maxHp).toBeGreaterThan(150);
  w.enemies = [];
  enter(w, 0);
  run(w, 2);
  const e = w.enemies[0]!;
  Object.assign(e, { x: p.x + 60, y: p.y - 60 });
  const hp = e.hp;
  run(w, 40, (_, t) => (t === 0 ? { buttons: Btn.Dodge, mx: 0, my: -1 } : {}));
  expect(e.hp).toBeLessThan(hp);
});

test('skiffs carry you across the sand, and stop at the rocks', () => {
  const { w, ps } = party('kharis', ['juno']);
  const p = ps[0]!;
  expect(p.craft).toBe('skiff');
  w.done = 3;
  w.enemies = [];
  Object.assign(p, { x: 1000, y: -560, state: 'free' });
  run(w, 1);
  expect(p.craft).toBe('skiff');
  Object.assign(p, { x: 640, y: -560 });
  run(w, 1);
  expect(p.craft).toBe('foot');
  Object.assign(p, { x: 1000, y: -560 });
  run(w, 1);
  expect(p.craft).toBe('skiff');
});

test('the Nightforge rewards being quiet and punishes being loud', () => {
  const quiet = party('nightforge', ['kaito']);
  enter(quiet.w, 0);
  quiet.w.tick = 0;
  run(quiet.w, 1);
  const foes = quiet.w.enemies.filter((e) => e.room === 0);
  expect(foes.length).toBeGreaterThan(3);
  expect(foes.every((e) => e.state === 'sleep')).toBe(true);
  // One stab from behind settles a trooper.
  const mark = foes.find((e) => e.kind === 'trooper')!;
  damageEnemy(quiet.w, mark, 18, 0, quiet.ps[0]!, quiet.ps[0]!);
  expect(mark.hp).toBe(0);
  for (const e of foes) e.hp = 0;
  run(quiet.w, 2);
  expect(quiet.w.done & 1).toBe(1);

  const loud = party('nightforge', ['kaito']);
  enter(loud.w, 0);
  run(loud.w, 1);
  run(loud.w, 3, () => ({ ax: 1, ay: 0, buttons: Btn.Shoot }));
  expect(loud.w.alarm).toBe(true);
  for (const e of loud.w.enemies) e.hp = 0;
  run(loud.w, 2);
  expect(loud.w.done & 1).toBe(0);
  expect(loud.w.wave).toBe(1);
});

test('aboard the Penelope only lamplight makes the crew solid', () => {
  const { w, ps } = party('penelope', ['kaito']);
  const p = ps[0]!;
  enter(w, 0);
  run(w, 1);
  const e = w.enemies[0]!;
  Object.assign(e, { x: p.x + 200, y: p.y, state: 'stalk', hp: e.maxHp });
  Object.assign(p, { dx: -1, dy: 0 });
  damageEnemy(w, e, 20, 0, null, p);
  const dark = e.maxHp - e.hp;
  p.dx = 1;
  damageEnemy(w, e, 20, 0, null, p);
  expect(e.maxHp - e.hp - dark).toBeGreaterThan(dark * 4);
});

test('no two missions running are fought the same way, and never three in a row in space', () => {
  const main = (['saturn', 'mars', 'harbor', 'moon', 'jupiter', 'nightforge', 'reef', 'kharis', 'choir', 'gate'] as const).map((id) => STAGES[id]);
  for (let i = 1; i < main.length; i++) {
    expect(main[i]!.style).not.toBe(main[i - 1]!.style);
    // The courier's fold gets the Magpie through in minutes. The countdown starts at drydock.
    if (i <= 2) expect(main[i]!.days).toBe(main[i - 1]!.days);
    else expect(main[i]!.days).toBeLessThan(main[i - 1]!.days);
    if (i > 1) expect(main.slice(i - 2, i + 1).every((s) => s.mode === 'space')).toBe(false);
  }
  expect(ENEMIES.mirage.boss).toBe('mini');
});
