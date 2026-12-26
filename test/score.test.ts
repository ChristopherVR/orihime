import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { calmOf, HUSH, LINGER, Score } from '../src/client/score.ts';
import type { View } from '../src/client/session.ts';
import { STAGE_IDS, STAGES, type StageId, type TrackId } from '../src/sim/stages.ts';
import { SCENES } from '../src/story/scenes.ts';

const FILES = join(import.meta.dirname, '../public/audio/music');
/** Samples in an Ogg Opus file, from the position written on its last page. */
const length = (id: TrackId) => {
  const b = readFileSync(join(FILES, `${id}.ogg`));
  return Number(b.readBigUInt64LE(b.lastIndexOf('OggS') + 6));
};
const scored = STAGE_IDS.flatMap((id) => {
  const d = STAGES[id];
  return [d.music, d.fight, ...d.rooms.flatMap((r) => r.music ?? []), ...(d.barrage?.music ? [d.barrage.music] : [])];
});
/** The jukebox's list, read as text because the panels need a page to stand in. */
const list = readFileSync(join(import.meta.dirname, '../src/client/panels.ts'), 'utf8').match(/export const TRACKS[^=]*= \[([^]*?)\n\];/)![1]!;
const jukebox = [...list.matchAll(/\['(\w+)', /g)].map((m) => m[1] as TrackId);
const used = new Set<TrackId>([...scored, ...Object.values(SCENES).map((s) => s.music), ...jukebox, 'theme']);

const view = (stage: StageId, over: Partial<View> = {}) =>
  ({ stage, scene: null, wipe: 0, active: -1, wave: 0, done: 0, alarm: false, complete: false, players: [{ id: 1, x: 0, y: 200 }], ...over }) as unknown as View;

describe('the score', () => {
  it('has every piece it asks for, and nothing else', () => {
    const files = readdirSync(FILES).map((f) => f.replace('.ogg', ''));
    expect([...used].filter((id) => !existsSync(join(FILES, `${id}.ogg`)))).toEqual([]);
    expect(files.filter((f) => !used.has(f as TrackId))).toEqual([]);
  });

  it('keeps every family the same length, to the sample', () => {
    for (const id of used) if (calmOf(id) !== id) expect(length(id), id).toBe(length(calmOf(id)));
  });

  it('pairs every mission with its own fight, and leaves the club tracks to the club', () => {
    for (const id of STAGE_IDS) expect(calmOf(STAGES[id].fight), id).toBe(STAGES[id].music);
    for (const id of [...scored, ...Object.values(SCENES).map((s) => s.music)]) expect(id).not.toMatch(/club|skirmish|swarm|pursuit/);
  });

  it('carries a fight over the gap to the next one', () => {
    const s = new Score();
    expect(s.pick(view('mars'), 1, 'club1', 0)).toBe('mars');
    expect(s.pick(view('mars', { active: 0 }), 1, 'club1', 1)).toBe('mars_fight');
    expect(s.pick(view('mars', { done: 1 }), 1, 'club1', 20)).toBe('mars_fight');
    expect(s.pick(view('mars', { done: 1, active: 1 }), 1, 'club1', 20 + LINGER - 1)).toBe('mars_fight');
    expect(s.pick(view('mars', { done: 3 }), 1, 'club1', 50)).toBe('mars_fight');
    expect(s.pick(view('mars', { done: 3 }), 1, 'club1', 50 + LINGER + 0.1)).toBe('mars');
  });

  it('falls silent when a boss dies, then comes back quietly', () => {
    const s = new Score();
    expect(s.pick(view('mars', { active: 2 }), 1, 'club1', 0)).toBe('boss');
    expect(s.pick(view('mars', { done: 7, complete: true }), 1, 'club1', 60)).toBeNull();
    expect(s.pick(view('mars', { done: 7, complete: true }), 1, 'club1', 60 + HUSH + 0.1)).toBe('mars');
  });

  it('does not give away a crew nobody has noticed', () => {
    const s = new Score();
    expect(s.pick(view('nightforge', { active: 0 }), 1, 'club1', 0)).toBe('forge');
    expect(s.pick(view('nightforge', { active: 0, alarm: true }), 1, 'club1', 1)).toBe('forge_fight');
    expect(s.pick(view('nightforge', { active: 0, wave: 1, alarm: true }), 1, 'club1', 2)).toBe('forge_fight');
  });

  it('chases the Magpie all the way home, then mourns', () => {
    const s = new Score();
    expect(s.pick(view('saturn', { active: 1, done: 1 }), 1, 'club1', 0)).toBe('menace_siege');
    expect(s.pick(view('saturn', { done: 3 }), 1, 'club1', 1)).toBe('lament_run');
    expect(s.pick(view('saturn', { done: 3, active: 2 }), 1, 'club1', 2)).toBe('lament_run');
    expect(s.pick(view('saturn', { done: 15, complete: true }), 1, 'club1', 3)).toBe('lament');
  });

  it('plays the jukebox in the club and nowhere else aboard', () => {
    const s = new Score();
    expect(s.pick(view('orihime'), 1, 'club2', 0)).toBe('home');
    expect(s.pick(view('orihime', { players: [{ id: 1, x: 590, y: 950 }] } as unknown as Partial<View>), 1, 'club2', 1)).toBe('club2');
  });
});
