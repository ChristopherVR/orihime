import { expect, test } from 'vitest';
import { MISSIONS, STAGES } from '../src/sim/stages.ts';
import { inside } from '../src/sim/zone.ts';
import { SCENES } from '../src/story/scenes.ts';
import { bot, party, run, seeded } from './helpers.ts';

test.each(MISSIONS)('%s can be played from start to exit', (id) => {
  const { w } = party(id, ['kaito', 'mira'], { done: [] }, 5, STAGES[id].level * 2);
  const brain = bot(w, 0.9, seeded(3));
  let t = 0;
  while (w.stage === id && !w.scene?.next && t < 60 * 60 * 6) {
    run(w, 60, brain);
    // Checking the way through, not the fight.
    for (const p of w.players) if (p.state !== 'dead' && p.state !== 'down') p.hp = p.d.maxHp;
    if (w.scene) for (const p of w.players) w.scene.ready.push(p.id);
    t += 60;
  }
  const where = w.players.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ');
  expect(w.campaign.done, `rooms ${w.done.toString(2)} active ${w.active} at ${where} foes ${w.enemies.map((e) => `${e.kind}:${e.state}@${Math.round(e.x)},${Math.round(e.y)}`)}`).toContain(id);
  console.log(`${id}: ${Math.round(t / 3600 * 10) / 10} min`);
}, 60_000);

test('everything placed in a stage is on its floor, and every scene it names exists', () => {
  const off: string[] = [];
  for (const [id, s] of Object.entries(STAGES)) {
    const on = (x: number, y: number, what: string) => {
      const clear = s.props.every((p) => !p.r || Math.hypot(p.x - x, p.y - y) > p.r + 10);
      if (!clear || !s.floor.some((f) => inside(f.shape, x, y, 10))) off.push(`${id} ${what} ${x},${y}`);
    };
    on(s.start.x, s.start.y, 'start');
    for (const l of s.lamps) on(l.x, l.y, 'lamp');
    for (const c of s.chests) on(c.x, c.y, 'chest');
    for (const x of s.exits) on(x.x, x.y, 'exit');
    for (const c of s.secrets) on(c.x, c.y, 'secret');
    for (const q of [...s.roam, ...s.rooms.flatMap((r) => r.waves.flat())]) on(q.x, q.y, q.k);
    for (const c of [s.intro, s.outro, ...s.rooms.map((r) => r.scene)]) if (c) expect(SCENES[c]).toBeDefined();
  }
  expect(off).toEqual([]);
});
