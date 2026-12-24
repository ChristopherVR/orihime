import { describe, expect, test } from 'vitest';
import { LINT, PLAYER, maxHp } from '../src/sim/data.ts';
import { random, setEnemy } from '../src/sim/combat.ts';
import { dist } from '../src/sim/math.ts';
import { setState } from '../src/sim/player.ts';
import { Btn } from '../src/sim/types.ts';
import { ZONE, createWorld, stepWorld } from '../src/sim/world.ts';
import { boss, bot, input, intoArena, party, run } from './helpers.ts';

const lintNear = (w: ReturnType<typeof party>['w'], x: number, y: number) => {
  const e = w.enemies.find((o) => o.kind === 'lint')!;
  w.enemies = [e];
  Object.assign(e, { x, y, homeX: x, homeY: y });
  return e;
};

describe('movement', () => {
  test('nobody leaves the floor, even dodging at walls', () => {
    const { w, ps } = party('bobbin');
    run(w, 600, (_p, t) => ({ mx: 1, my: 1, buttons: t % 2 ? Btn.Dodge : 0 }));
    expect(ps[0]!.x).toBeLessThanOrEqual(640 - PLAYER.radius);
    expect(ps[0]!.y).toBeLessThanOrEqual(1560 - PLAYER.radius);
  });

  test('the lamp room connects to the arena', () => {
    const { w, ps } = party('bobbin');
    w.enemies = w.enemies.filter((e) => e.kind === 'baron');
    run(w, 700, (p) => ({ mx: -Math.sign(p.x) * 0.2, my: -1 }));
    expect(ps[0]!.inArena).toBe(true);
    expect(w.fight).toBe('active');
  });
});

describe('combat', () => {
  test('one swing hits an enemy once', () => {
    const { w, ps } = party('bobbin');
    const e = lintNear(w, ps[0]!.x, ps[0]!.y - 60);
    run(w, 14, (_p, t) => ({ ay: -1, buttons: t === 0 ? Btn.Attack : 0 }));
    expect(LINT.hp - e.hp).toBe(15);
  });

  test('dodge frames beat a blow that would otherwise land', () => {
    const swipe = (dodge: boolean) => {
      const { w, ps } = party('bobbin');
      intoArena(w);
      run(w, 1);
      const e = boss(w);
      Object.assign(e, { x: ps[0]!.x, y: ps[0]!.y - 130, dx: 0, dy: 1, target: ps[0]!.id });
      setEnemy(e, 'windup', 'swipe');
      run(w, 48, (_p, t) => ({ mx: 1, buttons: dodge && t === 32 ? Btn.Dodge : 0 }));
      return maxHp(ps[0]!) - ps[0]!.hp;
    };
    expect(swipe(false)).toBe(20);
    expect(swipe(true)).toBe(0);
  });

  test('parrying a pink attack gives meter and costs the boss poise', () => {
    const { w, ps } = party('thimble');
    intoArena(w);
    run(w, 1);
    const p = ps[0]!;
    const e = boss(w);
    Object.assign(e, { x: p.x, y: p.y - 200, dx: 0, dy: 1, target: p.id });
    setEnemy(e, 'windup', 'thrust');
    run(w, 56, (_p, t) => ({ buttons: t === 41 ? Btn.Parry : 0 }));
    expect(p.hp).toBe(maxHp(p));
    expect(p.meter).toBe(PLAYER.parry.meter);
    expect(e.poise).toBeLessThan(e.maxPoise);
  });

  test('lag grace lets a dodge cancel a blow that already landed', () => {
    const { w, ps } = party('bobbin');
    const p = ps[0]!;
    p.grace = 10;
    const e = lintNear(w, p.x, p.y - 10);
    Object.assign(e, { dx: 0, dy: 0 });
    setEnemy(e, 'active');
    run(w, 1);
    expect(p.pending).not.toBeNull();
    run(w, 5, (_p, t) => ({ mx: 1, buttons: t === 2 ? Btn.Dodge : 0 }));
    expect(p.pending).toBeNull();
    expect(p.hp).toBe(maxHp(p));
  });
});

describe('co-op', () => {
  test('a taut thread between two players breaks the boss', () => {
    const { w, ps } = party('bobbin', 'thimble');
    intoArena(w);
    run(w, 1);
    const e = boss(w);
    setEnemy(e, 'recover', 'burst');
    Object.assign(ps[0]!, { x: e.x - 200, y: e.y });
    Object.assign(ps[1]!, { x: e.x + 200, y: e.y });
    run(w, 30, () => ({ buttons: Btn.Thread }));
    expect(e.bound).toBeGreaterThan(0);
    expect(e.poise).toBeLessThan(e.maxPoise - 10);
  });

  test('one player holding thread does nothing', () => {
    const { w, ps } = party('bobbin', 'thimble');
    intoArena(w);
    run(w, 1);
    const e = boss(w);
    setEnemy(e, 'recover', 'burst');
    Object.assign(ps[0]!, { x: e.x - 200, y: e.y });
    Object.assign(ps[1]!, { x: e.x + 200, y: e.y });
    run(w, 30, (p) => ({ buttons: p === ps[0] ? Btn.Thread : 0 }));
    expect(e.poise).toBe(e.maxPoise);
  });

  test('a downed friend can be stitched back up', () => {
    const { w, ps } = party('bobbin', 'thimble');
    w.enemies = [];
    const [a, b] = [ps[0]!, ps[1]!];
    a.hp = 0;
    setState(a, 'down');
    a.bleed = PLAYER.bleed;
    // Away from the lamp, where Interact would mean "rest".
    Object.assign(a, { x: 0, y: 600 });
    Object.assign(b, { x: 40, y: 600 });
    run(w, PLAYER.revive.ticks + 2, (p) => ({ buttons: p === b ? Btn.Interact : 0 }));
    expect(a.state).toBe('free');
    expect(a.hp).toBe(Math.round(maxHp(a) * PLAYER.revive.hp));
  });

  test('a wipe sends everyone to the lamp, drops buttons, and resets the boss', () => {
    const { w, ps } = party('bobbin', 'thimble');
    intoArena(w);
    ps[0]!.buttons = 77;
    run(w, 1);
    for (const p of ps) {
      p.hp = 0;
      setState(p, 'dead');
    }
    run(w, 300);
    expect(w.fight).toBe('none');
    expect(boss(w).state).toBe('sleep');
    expect(ps.every((p) => p.state === 'free' && dist(p.x, p.y, ZONE.lamp.x, ZONE.lamp.y) < 250)).toBe(true);
    expect(ps[0]!.buttons).toBe(0);
    expect(w.graves).toMatchObject([{ player: ps[0]!.id, amount: 77 }]);
  });

  test('the boss toughens up with party size', () => {
    const hp = (n: 1 | 2) => {
      const { w } = n === 1 ? party('bobbin') : party('bobbin', 'thimble');
      intoArena(w);
      run(w, 1);
      return boss(w).maxHp;
    };
    expect(hp(2)).toBeGreaterThan(hp(1) * 1.5);
  });
});

test('levelling at the lamp spends buttons', () => {
  const { w, ps } = party('bobbin');
  Object.assign(ps[0]!, { x: ZONE.lamp.x, y: ZONE.lamp.y + 60, buttons: 50 });
  run(w, 2, (_p, t) => ({ buttons: t === 1 ? Btn.Edge : 0 }));
  expect(ps[0]!.stats.edge).toBe(1);
  expect(ps[0]!.buttons).toBe(10);
});

test('same seed and inputs give the same world', () => {
  const play = () => {
    const { w } = party('bobbin', 'thimble');
    intoArena(w);
    const dice = createWorld(3);
    run(w, 1500, bot(w, 0.7, () => random(dice)));
    return JSON.stringify(w);
  };
  expect(play()).toBe(play());
});

/** Balance guard rail: bots of rising skill should win more, and neither always nor never. */
test('the Baron is beatable but bites', () => {
  const winRate = (skill: number, n: 1 | 2) => {
    let wins = 0;
    let ticks = 0;
    const runs = 40;
    for (let s = 0; s < runs; s++) {
      const { w } = n === 1 ? party('bobbin') : party('bobbin', 'thimble');
      w.rng = s * 7919;
      const dice = createWorld(s + 1);
      intoArena(w);
      const brain = bot(w, skill, () => random(dice));
      let t = 0;
      while (t++ < 60 * 300 && w.fight !== 'won' && w.wipe === 0) {
        stepWorld(w, new Map(w.players.map((p) => [p.id, [input({ seq: t, ...brain(p) })]])));
      }
      if (w.fight === 'won') wins++;
      ticks += t;
    }
    return { rate: wins / runs, seconds: Math.round(ticks / runs / 60) };
  };
  const table = { soloLow: winRate(0.4, 1), soloHigh: winRate(0.95, 1), duoLow: winRate(0.4, 2), duoHigh: winRate(0.95, 2) };
  console.log(table);
  expect(table.soloLow.rate).toBeLessThan(0.5);
  expect(table.soloHigh.rate).toBeGreaterThan(table.soloLow.rate);
  expect(table.duoHigh.rate).toBeGreaterThan(0.3);
});
