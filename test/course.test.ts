import { expect, test } from 'vitest';
import { decks, DeckRoute, distance, walkable, type Point } from '../src/client/course.ts';
import { BRIDGE, COMMAND, HATCH, NAVIGATION, STEPS, onDeck } from '../src/sim/bridge.ts';
import { STAGES } from '../src/sim/stages.ts';
import { TALK_RANGE } from '../src/sim/world.ts';
import { party } from './helpers.ts';

test('deck bearings lead down open corridors and stop within reach of the right station', () => {
  const { w } = party('orihime',['kaito']);
  const list = decks(w);
  expect(list).toHaveLength(9);
  const start = STAGES.orihime.start;
  const routes = list.map(d => new DeckRoute({ ...d.to, pid: 1 }));
  const endpoints = routes.map(r => r.path(start).at(-1)!);
  for (const r of routes) {
    for (const p of [start,...endpoints]) {
      const path = r.path(p);
      expect(distance(path.at(-1)!,r.pin), r.pin.what).toBeLessThan(TALK_RANGE);
      expect(path.length).toBeLessThan(20);
      let prev: Point = p;
      for (const at of path) {
        const m = Math.ceil(distance(prev,at)/12);
        for (let i = 1; i <= m; i++) {
          const inside = walkable({ x: prev.x + i*(at.x-prev.x)/m, y: prev.y+i*(at.y-prev.y)/m });
          if (!inside) throw Error('Blocked route to '+r.pin.what+' near '+JSON.stringify(at));
        }
        prev = at;
      }
    }
  }
});

test('a player taking the place of a named crew member leaves a valid room destination', () => {
  const { w } = party('orihime',['kaito','mira','juno','reyes']);
  for (const { to } of decks(w)) {
    const path = new DeckRoute({ ...to, pid: 1 }).path(STAGES.orihime.start);
    expect(distance(path.at(-1)!,to),to.what).toBeLessThan(TALK_RANGE);
  }
});

test('the hatch, raised watch, steps and navigation remain in the same order on both sets', () => {
  const stations = STAGES.orihime.spots!;
  expect(stations.find(p => p.who === 'maro')).toMatchObject(COMMAND);
  expect(stations.find(p => p.kind === 'helm')).toMatchObject(NAVIGATION);
  expect(COMMAND.x).toBeLessThan(HATCH.x);
  expect(COMMAND.y).toBeLessThan(HATCH.y);
  expect(STEPS.y).toBeLessThan(COMMAND.y);
  expect(NAVIGATION.y).toBeLessThan(STEPS.y);
  for (const post of [BRIDGE.chair,BRIDGE.pilot,BRIDGE.engineer,BRIDGE.navigator]) {
    expect(distance(onDeck(post), HATCH)).toBeCloseTo(Math.hypot(post.x-BRIDGE.hatch.x,post.z-BRIDGE.hatch.z), 6);
  }
  for (let y=HATCH.y+275; y>NAVIGATION.y+80; y-=5) expect(walkable({x:0,y})).toBe(true);
});
