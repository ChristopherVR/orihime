import { expect, test } from 'vitest';
import { swingOf, weaponOf } from '../src/sim/data.ts';
import { followThrough, stepPlayer } from '../src/sim/player.ts';
import { Btn, type HeroId } from '../src/sim/types.ts';
import { envOf } from '../src/sim/zone.ts';
import { input, party } from './helpers.ts';

function fighter(hero: HeroId = 'kaito') {
  const { w, ps } = party('harbor', [hero]);
  const p = ps[0]!;
  const tick = (buttons = 0) => stepPlayer(p, input({ buttons, ax: 1 }), envOf(w));
  return { p, tick };
}

for (const hero of ['kaito','juno','reyes','mira'] as const) {
  test(hero + ' can hold through the full chain and release just before the next hit', () => {
    const { p, tick } = fighter(hero);
    const lights = weaponOf(p).light;
    for (let i = 0; i < lights.length; i++) {
      tick(Btn.Attack);
      expect([p.state, p.combo, p.t]).toEqual(['attack', i, 0]);
      for (let t = 1; t < followThrough(lights[i]!); t++) tick(Btn.Attack);
      expect(p.queued).toBe(0);
    }
    for (let t = 0; t < 60; t++) tick();
    expect([p.swing, p.state, p.queued]).toEqual([lights.length, 'free', 0]);
  });
}

test('a tap ends cleanly and a second tap stays buffered through early release', () => {
  const { p, tick } = fighter();
  tick(Btn.Attack);
  for (let i = 0; i < 60; i++) tick();
  expect([p.swing, p.state]).toEqual([1, 'free']);
  tick(Btn.Attack);
  const next = followThrough(swingOf(p));
  for (let i = 1; i < next - 4; i++) tick();
  tick(Btn.Attack);
  for (let i = 0; i < 4; i++) tick();
  expect([p.swing,p.combo,p.t]).toEqual([3, 1, 0]);
});

test('held attacks yield to a buffered dodge or parry and stop for a rescue', () => {
  for (const [key,state] of [[Btn.Dodge,'dodge'],[Btn.Parry,'parry'],[Btn.Interact,'attack']] as const) {
    const { p, tick } = fighter();
    tick(Btn.Attack);
    const next = followThrough(swingOf(p));
    for (let i = 1; i <= next; i++) tick(Btn.Attack | (i >= next - 3 ? key : 0));
    expect(p.state).toBe(state);
    if (key === Btn.Interact) {
      for (let i = 0; i < 45; i++) tick(Btn.Attack | Btn.Interact);
      expect([p.swing, p.state]).toEqual([1, 'free']);
    }
  }
});

test('holding leaves stamina for evasions, but a tap can still exhaust the officer', () => {
  const { p,tick } = fighter();
  tick(Btn.Attack);
  const next = followThrough(swingOf(p));
  p.stamina = 1;
  for(let t = 0; t < next; t++) tick(Btn.Attack);
  expect([p.swing, p.stamina]).toEqual([1, 1]);
  tick();
  tick(Btn.Attack);
  expect([p.swing, p.combo, p.stamina]).toEqual([2, 1, 0]);
});
