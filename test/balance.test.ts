import { expect, test } from 'vitest';
import { isBoss } from '../src/sim/data.ts';
import { STAGES, type StageId } from '../src/sim/stages.ts';
import type { HeroId } from '../src/sim/types.ts';
import { bot, enter, party, run, seeded } from './helpers.ts';

/** One boss encounter with party gear at about the level of the mission. */
export function duel(stage: StageId, room: number, heroes: HeroId[], skill: number, seed: number, difficulty = 1) {
  const { w } = party(stage, heroes, { difficulty }, seed, STAGES[stage].level);
  enter(w, room);
  const brain = bot(w, skill, seeded(seed + 11));
  let t = 0;
  while (!(w.done & (1 << room)) && !w.wipe && t < 60 * 60 * 6) {
    run(w, 6, brain);
    if (w.scene) for (const p of w.players) w.scene.ready.push(p.id);
    t += 6;
  }
  const b = w.enemies.find((e) => isBoss(e.kind));
  return { won: !!(w.done & (1 << room)), secs: t / 60, left: b ? b.hp / b.maxHp : 0 };
}

const FIGHTS = Object.entries(STAGES).flatMap(([id, s]) => s.rooms.flatMap((r, i) => (r.waves.flat().some((q) => isBoss(q.k)) ? [[id as StageId, i, r.waves.flat().find((q) => isBoss(q.k))!.k] as const] : [])));
const PAIRS: HeroId[][] = [['kaito', 'mira'], ['juno', 'reyes'], ['kaito', 'reyes'], ['mira', 'juno']];
const SOLO: HeroId[][] = [['kaito'], ['mira'], ['juno'], ['reyes']];

test('bosses are beatable but not free, alone and together', () => {
  const N = 8;
  const rows: string[] = [];
  const bad: string[] = [];
  const rate = (f: (typeof FIGHTS)[number], teams: HeroId[][], skill: number, difficulty = 1) => {
    const r = Array.from({ length: N }, (_, n) => duel(f[0], f[1], teams[n % teams.length]!, skill, n * 7 + 3, difficulty));
    const wins = r.filter((x) => x.won);
    const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
    return { win: wins.length / N, secs: mean(r.map((x) => x.secs)), left: mean(r.map((x) => x.left)) };
  };
  const show = (x: ReturnType<typeof rate>) => `${String(Math.round(x.win * 100)).padStart(4)}% ${String(Math.round(x.secs)).padStart(4)}s ${String(Math.round(x.left * 100)).padStart(3)}%`;
  for (const f of FIGHTS) {
    const good = rate(f, SOLO, 0.88);
    const mid = rate(f, SOLO, 0.6);
    const duo = rate(f, PAIRS, 0.75);
    const cadet = rate(f, SOLO, 0.6, 0);
    const legend = rate(f, SOLO, 0.92, 3);
    rows.push(`${f[2].padEnd(10)} solo88 ${show(good)} | solo60 ${show(mid)} | duo75 ${show(duo)} | cadet60 ${show(cadet)} | legend92 ${show(legend)}`);
    // At Saturn nobody can win; what is measured is whether they last.
    const last = !!STAGES[f[0]].rooms[f[1]]!.siege;
    if (last ? cadet.win < 0.8 || mid.win < 0.4 : cadet.win < 0.5 || duo.win < 0.12 || (mid.win > 0.95 && good.win > 0.95) || legend.win > 0.6) bad.push(f[2]);
  }
  console.log(rows.join('\n'));
  expect(bad).toEqual([]);
}, 120_000);
