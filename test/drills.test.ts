import { expect, it } from 'vitest';
import { cleanProfile } from '../src/net/protocol.ts';
import { COURSES, Trial, type Course } from '../src/sim/drills.ts';
import { HERO_IDS } from '../src/sim/items.ts';
import { normalize, dist } from '../src/sim/math.ts';
import { SIGNALS } from '../src/sim/rescue.ts';
import { Btn, type HeroId } from '../src/sim/types.ts';
import { createWorld, addPlayer, newCampaign } from '../src/sim/world.ts';
import { bot, input, seeded } from './helpers.ts';

function launch(course: Course, hero: HeroId = 'kaito') {
  const w = createWorld(7017, newCampaign());
  const p = addPlayer(w, cleanProfile({ hero }))!;
  const run = new Trial(course);
  run.begin(w);
  return { run, w, p };
}

for (const course of COURSES) {
  it(`${course.title} is winnable at gold by all four officers using starter kit and normal input`, () => {
    for (const hero of HERO_IDS) {
      const { run, w, p } = launch(course, hero);
      const fight = bot(w, .75, seeded(8));
      const pod = SIGNALS[course.stage][0];
      expect(p.craft).toBe(course.craft);
      while (!run.outcome && w.tick < course.seconds * 60) {
        w.events = [];
        const i = input({ seq: w.tick + 1, ...fight(p) });
        if (!run.saves && w.tick < 700) {
          const [x, y] = normalize(pod.x - p.x, pod.y - p.y);
          const move = dist(p.x, p.y, pod.x, pod.y) > 45 ? 1 : 0;
          i.mx = x * move;
          i.my = y * move;
          if (p.craft === 'ship' && w.tick < 200) Object.assign(i, { buttons: Btn.Special, ax: 1, ay: 0 });
          if (p.craft === 'skiff' && w.tick < 44) Object.assign(i, { buttons: Btn.Dodge, mx: 0, my: -1 });
          if (p.craft === 'strider' && w.tick < 36) Object.assign(i, { buttons: Btn.Dodge, mx: -.9, my: -.38 });
        }
        // Align the landing with a live target once the pod is secure.
        const ready = p.craft === 'skiff' || (p.craft === 'strider' && !p.jumpCool);
        if (ready && w.tick > 230 && !run.skilled && p.state === 'free' && p.stamina > 25 && !(p.prevButtons & Btn.Dodge)) {
          const target = w.enemies.filter(e => e.hp > 0 && e.state !== 'sleep')
            .sort((a,b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
          if (target && dist(target.x, target.y, p.x, p.y) < 435) {
            const [mx, my] = normalize(target.x - p.x, target.y - p.y);
            Object.assign(i, { mx, my, buttons: Btn.Dodge });
          }
        }
        run.tick(w, new Map([[p.id, [i]]]));
      }
      expect(run.outcome, hero).toBe('clear');
      expect(run.medal, hero).toBe(3);
      expect(run.kills).toBe(course.waves.flat().length);
      expect(run.score).toBeGreaterThanOrEqual(100 * run.kills + 1750);
      expect(run.ticks).toBe(w.tick);
      expect(w.campaign.records).toEqual({});
      const score = run.score;
      run.tick(w, new Map());
      expect(run.score).toBe(score);
      expect(run.ticks).toBe(w.tick);
    }
  }, 20_000);
}

it('failure never awards a medal, even if a goal was met', () => {
  const {run, w, p} = launch(COURSES[0]!);
  run.saves = 1;
  run.left = 1;
  run.tick(w, new Map());
  expect(run.outcome).toBe('expired');
  expect(run.medal).toBe(0);
  const another = launch(COURSES[1]!);
  another.p.hp = 0;
  another.run.tick(another.w, new Map());
  expect(another.run.outcome).toBe('down');
  expect(another.run.medal).toBe(0);
  expect(p.hp).toBeGreaterThan(0);
});

it('the first pulse earns a target once and a miss earns none', () => {
  for (const hit of [false, true]) {
    const { run, w, p } = launch(COURSES[0]!);
    w.enemies = [w.enemies[0]!];
    for (let i = 0; i < 200; i++) {
      const aim = input({ seq: i + 1, ax: hit ? 1 : 0, ay: hit ? 0 : 1, buttons: Btn.Special });
      run.tick(w, new Map([[p.id, [aim]]]));
    }
    expect(run.hits).toBe(Number(hit));
    expect(run.skilled).toBe(false);
  }
});
