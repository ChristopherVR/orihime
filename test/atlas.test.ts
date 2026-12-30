import { expect, test } from 'vitest';
import { berth, contact, daysLeft, destination, PLACES, primary, reach, requests, satellites } from '../src/client/atlas.ts';
import { cleanCampaign } from '../src/net/protocol.ts';
import { isUnlocked } from '../src/sim/errands.ts';
import { FIRST, MISSIONS, needsJump, nextMission, STAGES, type StageId } from '../src/sim/stages.ts';
import { act } from '../src/sim/world.ts';
import { party, run } from './helpers.ts';

test('the captain opens both navigation and the voyage log, independent of crew errands', () => {
  const c = cleanCampaign({ done: FIRST });
  expect(isUnlocked(c, 'journal')).toBe(false);
  c.told.maro1 = 0;
  expect(isUnlocked(c, 'journal')).toBe(true);
  expect(isUnlocked(c, 'chart')).toBe(true);
  expect(nextMission(c)).toBe('moon');
  expect(destination(c, 'nightforge')).toBeNull();
  expect(destination(c, 'moon')).toBe('moon');
  expect(destination(c, 'mars')).toBe('mars');
});

test('every chart address is spatial, and a hidden landing follows its actual entrance', () => {
  const c = cleanCampaign({ done: MISSIONS.filter((k) => !STAGES[k].hidden) });
  const unique = new Set<string>();
  for (const id of MISSIONS) {
    const p = PLACES[id];
    expect(p.r).toBeGreaterThan(0);
    expect(Number.isFinite(p.at.length())).toBe(true);
    const key = p.scale + p.at.toArray().join('/');
    expect(unique.has(key)).toBe(false);
    unique.add(key);
    if (!STAGES[id].hidden) continue;
    const parent = primary(id)!;
    expect(STAGES[parent].exits.some((e) => e.to === id)).toBe(true);
    expect(satellites(parent)).toContain(id);
    expect(contact(c, id)).toBe('signal');
    expect(destination(c, id)).toBe(parent);
    c.found.push(id);
    expect(contact(c, id)).toBe('open');
    expect(destination(c, id)).toBe(id);
  }
});

test('a crew request can locate a signal while the actual side mission still needs discovery', () => {
  const { w, ps } = party('orihime', ['kaito'], { done: [...FIRST, 'moon'] });
  const c = w.campaign;
  expect(contact(c, 'penelope')).toBe('hidden');
  c.errands.penelope = 0;
  expect(requests(c, 'penelope')[0]?.who).toBe('maro');
  expect(contact(c, 'penelope')).toBe('signal');
  expect(destination(c, 'penelope')).toBe('jupiter');
  expect(act(w, ps[0]!.id, { a: 'travel', to: 'penelope' })).toMatch(/no course/i);
  c.found.push('penelope');
  expect(act(w, ps[0]!.id, { a: 'travel', to: 'penelope' })).toBeNull();
  expect(w.scene?.next).toBe('penelope');
});

test('revisiting an earlier region moves the ship, preserving the log and the countdown', () => {
  const done: StageId[] = [...FIRST, 'moon', 'jupiter', 'nightforge', 'reef'];
  const { w, ps } = party('moon', ['mira'], { done });
  const exit = STAGES.moon.exits[0]!;
  w.done = (1 << STAGES.moon.rooms.length) - 1;
  w.complete = true;
  w.active = -1;
  Object.assign(ps[0]!, { x: exit.x, y: exit.y });
  run(w, 1);
  expect(w.campaign.done).toEqual(done);
  expect(berth(w.campaign)).toBe('moon');
  const restored = cleanCampaign(w.campaign);
  expect(berth(restored)).toBe('moon');
  expect(daysLeft(restored)).toBe(STAGES.reef.days);
  expect(daysLeft(restored, 'mars')).toBe(STAGES.reef.days);
  expect(berth(cleanCampaign({ done, berth: 'gate' }))).toBe('reef');
  expect(berth(cleanCampaign({ done }))).toBe('reef');
});
test('local engines serve moons and nearby wrecks, while distant returns require a plotted jump', () => {
  expect(needsJump('jupiter', 'penelope')).toBe(false);
  expect(needsJump('moon', 'harbor')).toBe(false);
  expect(needsJump('reef', 'moon')).toBe(true);
  expect(reach('moon', 'harbor')).toBe('1.3 light seconds');
  expect(reach('mars', 'box')).toBe('Same orbit');
  expect(reach('mars', 'jupiter')).toBe(reach('jupiter', 'mars'));
  const { w, ps } = party('orihime', ['kaito'], { done: [...FIRST, 'moon', 'jupiter'], seen: ['firstJump'], berth: 'jupiter' });
  expect(act(w, ps[0]!.id, { a: 'travel', to: 'moon' })).toBeNull();
  expect(w.scene).toMatchObject({ id: 'jump', next: 'moon' });
});
