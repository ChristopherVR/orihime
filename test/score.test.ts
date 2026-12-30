import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { calmOf, HUSH, LINGER, Score } from '../src/client/score.ts';
import type { View } from '../src/client/session.ts';
import { STAGE_IDS, STAGES, type StageId, type TrackId } from '../src/sim/stages.ts';
import { JUMP } from '../src/sim/jump.ts';
import { RECORDS } from '../src/story/records.ts';
import { SCENES } from '../src/story/scenes.ts';

const FILES = join(import.meta.dirname, '../public/audio/music');
/** Samples in an Ogg Opus file, from the position written on its last page. */
const length = (id: TrackId) => {
  const b = readFileSync(join(FILES, `${id}.ogg`));
  return Number(b.readBigUInt64LE(b.lastIndexOf('OggS') + 6));
};
const scored = STAGE_IDS.flatMap((id) => {
  const d = STAGES[id];
  return [d.music, d.fight, ...d.rooms.flatMap((r) => r.music ?? []), ...[d.barrage?.music, d.barrage?.coda].filter((t) => t !== undefined)];
});
const jukebox = RECORDS.map(t=>t.id);
const used = new Set<TrackId>([...scored, ...Object.values(SCENES).map((s) => s.music), ...jukebox, 'theme']);

const view = (stage: StageId, over: Partial<View> = {}) =>
  ({ stage, scene: null, wipe: 0, active: -1, wave: 0, done: 0, alarm: false, complete: false, players: [{ id: 1, x: 0, y: 200 }], ...over }) as unknown as View;

describe('the score', () => {
  it('has every piece it asks for, and nothing else', () => {
    const files = readdirSync(FILES).map((f) => f.replace('.ogg', ''));
    expect([...used].filter((id) => !existsSync(join(FILES, `${id}.ogg`)))).toEqual([]);
    expect(files.filter((f) => !used.has(f as TrackId))).toEqual([]);
  });

  it('gives every recording exactly one sleeve, a unique title and its running time', ()=>{
    const files=readdirSync(FILES).map(n=>n.slice(0,-4)).sort();
    expect([...jukebox].sort()).toEqual(files);
    expect(new Set(RECORDS.map(t=>t.title)).size).toBe(files.length);
    for(const t of RECORDS) {
      const data=readFileSync(join(FILES,t.id+'.ogg'));
      const skip=data.readUInt16LE(data.indexOf('OpusHead')+10);
      expect(t.seconds,t.id).toBe(Math.round((length(t.id)-skip)/48000));
      expect(existsSync(join(import.meta.dirname,'../src/client/art/',t.sleeve+'.webp')),t.sleeve).toBe(true);
    }
  });

  it('scores the jump through arrival on the gameplay clock', () => {
    const song = SCENES.jump.music;
    expect(jukebox).toContain(song);
    expect(song).not.toBe(STAGES.vault.music);
    // The last granule includes the encoder's pre-skip in the OpusHead.
    const file = readFileSync(join(FILES, `${song}.ogg`));
    const preSkip = file.readUInt16LE(file.indexOf('OpusHead') + 10);
    expect(length(song) - preSkip).toBe(JUMP.end * (48000 / 60));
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
    expect(s.pick(view('harbor', { active: 2 }), 1, 'club1', 0)).toBe('boss');
    expect(s.pick(view('harbor', { done: 7, complete: true }), 1, 'club1', 60)).toBeNull();
    expect(s.pick(view('harbor', { done: 7, complete: true }), 1, 'club1', 60 + HUSH + 0.1)).toBe('harbor');
  });

  it('does not give away a crew nobody has noticed', () => {
    const s = new Score();
    expect(s.pick(view('nightforge', { active: 0 }), 1, 'club1', 0)).toBe('forge');
    expect(s.pick(view('nightforge', { active: 0, alarm: true }), 1, 'club1', 1)).toBe('forge_fight');
    expect(s.pick(view('nightforge', { active: 0, wave: 1, alarm: true }), 1, 'club1', 2)).toBe('forge_fight');
  });

  it('chases the Magpie all the way home, then mourns', () => {
    const s = new Score();
    expect(s.pick(view('saturn', { active: 0 }), 1, 'club1', 0)).toBe(SCENES.saturn.segue);
    expect(s.pick(view('saturn', { active: 1, done: 1 }), 1, 'club1', 0)).toBe(SCENES.carrionCome.segue);
    expect(s.pick(view('saturn', { done: 3 }), 1, 'club1', 1)).toBe(SCENES.rearguard.segue);
    expect(s.pick(view('saturn', { done: 3, active: 2 }), 1, 'club1', 2)).toBe('breakout');
    expect(s.pick(view('saturn', { done: 15, complete: true }), 1, 'club1', 3)).toBe('lament');
  });

  it('plays through the defence of the crater, with the break after extraction', () => {
    const s = new Score();
    expect(s.pick(view('mars', { recovery: -1 }), 1, 'club1', 0)).toBe(SCENES.descent.segue);
    expect(s.pick(view('mars', { active: 2, recovery: -1 }), 1, 'club1', 1)).toBe('wardens');
    expect(s.pick(view('mars', { done: 7, recovery: 80 }), 1, 'club1', 45)).toBe('wardens');
    expect(s.pick(view('mars', { done: 7, recovery: 240, complete: true }), 1, 'club1', 51)).toBeNull();
    expect(s.pick(view('mars', { done: 7, recovery: 240, complete: true }), 1, 'club1', 51 + HUSH + .1)).toBe('mars');
  });

  it('plays the jukebox in the club and nowhere else aboard', () => {
    const s = new Score();
    expect(s.pick(view('orihime'), 1, 'club2', 0)).toBe('home');
    expect(s.pick(view('orihime', { players: [{ id: 1, x: 590, y: 950 }] } as unknown as Partial<View>), 1, 'club2', 1)).toBe('club2');
  });
});
