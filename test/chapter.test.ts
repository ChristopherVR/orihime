import { expect, test } from 'vitest';
import { chapterCampaign, chapterProfile, startChapter } from '../src/client/chapter.ts';
import { scale } from '../src/sim/combat.ts';
import { BOSSES, bossTempo, windupTicks } from '../src/sim/enemies/bosses.ts';
import { HERO_IDS } from '../src/sim/items.ts';
import { Btn, type Player, type PlayerInput, type World } from '../src/sim/types.ts';
import { act, addPlayer, createWorld, stepWorld } from '../src/sim/world.ts';
import { envOf, inside } from '../src/sim/zone.ts';
import { bot, input, party, run, seeded } from './helpers.ts';

test.each([[1, 2], [2, 1]])('the north bridge unlocks once, taking key %i before %i', (first, last) => {
  const { w, ps } = party('nightforge', ['kaito']);
  const bridge = () => envOf(w).floor.some(f => inside(f, 0, 200, 24));
  const patrol = () => w.enemies.filter(e => e.room < 0);
  expect(bridge()).toBe(false);
  for (const room of [0, first, last]) {
    Object.assign(ps[0]!, { x:[0, 1400, -1400][room], y:960 });
    run(w, 1);
    expect(w.active).toBe(room);
    for (const e of w.enemies) e.hp = 0;
    run(w, 2);
    expect(w.active).toBe(-1);
    expect(bridge()).toBe(room === last);
    expect(patrol()).toHaveLength(room === last ? 4 : 0);
  }
  expect(w.done).toBe(7);
});

// The pilot normally dodges melee. Close for pink cuts and press parry in the last five ticks.
function duelist(w: World, p: Player) {
  const fallback = bot(w, .77, seeded(8));
  return (): Partial<PlayerInput> => {
    const e = w.enemies.find(e => e.kind === 'tessaly' && e.state === 'windup');
    if (e) {
      const move = BOSSES.tessaly.moves[e.move]!;
      const left = windupTicks(move, bossTempo(scale(w).tempo, e.phase)) - e.t;
      if (move.tell?.kind === 'fan' && move.tell.pink && left <= 20) {
        const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
        const ax = (e.x - p.x) / d, ay = (e.y - p.y) / d;
        if (left <= 5) return { ax, ay, buttons:Btn.Parry };
        return { ax, ay, mx:d > 140 ? ax : 0, my:d > 140 ? ay : 0 };
      }
    }
    return fallback(p);
  };
}

for (const point of ['approach', 'duel'] as const) for (const difficulty of [0, 1]) {
  test.each(HERO_IDS)(`Nightforge ${point}, rank ${difficulty}, %s reaches the report with rehearsal equipment`, hero => {
    const w = createWorld(7017, chapterCampaign(difficulty));
    startChapter(w, point);
    expect(w.campaign.convoy ?? 0).toBe(0);
    expect(w.campaign.seen.includes('inTow')).toBe(point==='approach');
    const p = addPlayer(w, chapterProfile(hero))!;
    const fly = duelist(w, p);
    const scenes: string[] = [];
    const rooms = new Set<number>();
    // No teleports, free damage or stat changes. Only skip cinematics and dismiss the report.
    for (let n = 0; n < 20000; n++) {
      const id = w.scene?.id;
      if (id) {
        scenes.push(id);
        if (id === 'firstCut') expect(w.done).toBe(7);
        if (id === 'rollCall') {
          expect(w.done).toBe(15);
          expect(w.sortie.result).toBeDefined();
          if (point === 'duel') expect(w.sortie.signals).toBe(0);
        }
        act(w, p.id, { a:'ready', scene:id });
      }
      if (w.active >= 0) rooms.add(w.active);
      w.events.length = 0;
      stepWorld(w, new Map([[p.id, [input({ seq:p.lastSeq + 1, ...(id ? {} : fly()) })]]]));
      if (id === 'rollCall') break;
    }
    expect([...rooms]).toEqual(point === 'duel' ? [3] : [0, 1, 2, 3]);
    const film = ['firstCut', 'forgeOut', 'rollCall'];
    expect(scenes).toEqual(point === 'duel' ? film : ['forgeIn', 'atGate', ...film]);
    expect(w.campaign.done).toContain('nightforge');
    expect(w.stage).toBe('orihime');
  });
}
