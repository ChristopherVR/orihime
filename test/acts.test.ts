import { expect, test } from 'vitest';
import { FIRST, MISSIONS, nextMission, STAGES, type StageId } from '../src/sim/stages.ts';
import { ACTS, actOf, currentAct, finale, VOYAGE_END } from '../src/story/acts.ts';
import { ARCHIVE_ORDER, filmAct, REELS } from '../src/story/films.ts';

test('The ten missions cross Luna, Nightforge and the Rim in their playable order', () => {
  const route = MISSIONS.filter(id => !STAGES[id].hidden);
  expect(ACTS.flatMap(act => [...act.missions])).toEqual(route);
  expect(ACTS.map(finale)).toEqual(['moon', 'nightforge', 'gate']);
  expect(ACTS.map(act => act.missions.length)).toEqual([4, 2, 4]);
  expect(VOYAGE_END).toBe('gate');
  const log = {done: [] as StageId[], found: [] as StageId[]};
  expect(currentAct(null)).toBe(ACTS[0]);
  for (const act of ACTS) for (const id of act.missions) {
    expect(currentAct(log)).toBe(act);
    expect(nextMission(log)).toBe(id);
    log.done.push(id);
  }
  expect(nextMission(log)).toBeUndefined();
  expect(currentAct(log)).toBe(ACTS[2]);
  // "Begin again" resets the main route to the ship after the three opening missions.
  expect(currentAct({done: [...FIRST]})).toBe(ACTS[0]);
});

test('Legacy clears, recoveries and visits to earlier orbits keep the right act', () => {
  expect(currentAct({done:['reef','mars']})).toBe(ACTS[2]);
  expect(currentAct({done:['jupiter','box']})).toBe(ACTS[1]);
  expect(currentAct({done:['gate']})).toBe(ACTS[2]);
  expect(currentAct({done:['moon','box','mars']})).toBe(ACTS[1]);
  expect(currentAct({done:['nightforge','penelope','moon']})).toBe(ACTS[2]);
  expect(currentAct({done:['box','penelope','vault']})).toBe(ACTS[0]);
  expect(ACTS.map(a => a.detour)).toEqual(MISSIONS.filter(id => STAGES[id].hidden));
  for (const act of ACTS) expect(actOf(act.detour)).toBe(act);
  expect(actOf('orihime')).toBeUndefined();
});

test('Every film belongs to one of the three acts, including optional recoveries', () => {
  const groups = ACTS.map(a => REELS.filter(id => filmAct(id) === a));
  expect(groups.flat().sort()).toEqual([...REELS].sort());
  expect(ARCHIVE_ORDER).toEqual(groups.flat());
  expect(ARCHIVE_ORDER.slice(11,15)).toEqual(['dawn','secretBox','actTwo','firstJump']);
  expect(groups[0]).toEqual(expect.arrayContaining(['saturn','dawn','secretBox']));
  expect(groups[1]![0]).toBe('actTwo');
  expect(groups[2]![0]).toBe('actThree');
  expect(groups[1]).toEqual(expect.arrayContaining(['firstJump','twoKnocks','forgeOut','secretPenelope','penelopeLog']));
  expect(groups[2]).toEqual(expect.arrayContaining(['reefIn','crossing','afterglow','secretVault']));
});
