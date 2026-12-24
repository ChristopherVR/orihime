import { cleanProfile } from '../src/net/protocol.ts';
import { BARON_MOVES } from '../src/sim/enemies/baron.ts';
import { angleDiff, dist, normalize } from '../src/sim/math.ts';
import { Btn, type HeroId, type Player, type PlayerInput, type World } from '../src/sim/types.ts';
import { ZONE, addPlayer, createWorld, stepWorld } from '../src/sim/world.ts';

export const input = (o: Partial<PlayerInput> = {}): PlayerInput => ({ seq: 0, mx: 0, my: 0, ax: 0, ay: 0, buttons: 0, ...o });

export function party(...heroes: HeroId[]): { w: World; ps: Player[] } {
  const w = createWorld(7);
  const ps = heroes.map((hero, i) => addPlayer(w, cleanProfile({ name: `P${i}`, hero }))!);
  return { w, ps };
}

export function run(w: World, ticks: number, brain: (p: Player, t: number) => Partial<PlayerInput> = () => ({})): void {
  for (let t = 0; t < ticks; t++) {
    stepWorld(w, new Map(w.players.map((p) => [p.id, [input({ seq: p.lastSeq + 1, ...brain(p, t) })]])));
  }
}

export const boss = (w: World) => w.enemies.find((e) => e.kind === 'baron')!;

export function intoArena(w: World): void {
  w.enemies = w.enemies.filter((e) => e.kind === 'baron');
  w.players.forEach((p, i) => {
    p.x = ZONE.arena.x + (i - 1) * 90;
    p.y = ZONE.arena.y + 420;
  });
}

/**
 * A middling player: spaces, rolls most telegraphs a little late, punishes recovery, heals when safe.
 * `skill` is the chance of reacting to any given threat.
 */
export function bot(w: World, skill: number, rand: () => number) {
  const read = new Map<number, string>();
  const press = new Map<number, boolean>();
  return (p: Player): Partial<PlayerInput> => {
    // Buttons are edge-triggered, so tap on alternate ticks.
    const tap = (b: number) => {
      const on = !press.get(p.id);
      press.set(p.id, on);
      return on ? b : 0;
    };
    const e = boss(w);
    const [ax, ay] = normalize(e.x - p.x, e.y - p.y);
    const d = dist(p.x, p.y, e.x, e.y);

    const fallen = w.players.find((o) => o.state === 'down');
    if (fallen && e.state !== 'windup' && e.state !== 'active') {
      const [mx, my] = normalize(fallen.x - p.x, fallen.y - p.y);
      const close = dist(p.x, p.y, fallen.x, fallen.y) < 70;
      return close ? { buttons: Btn.Interact } : { mx, my };
    }

    const react = (key: string, act: Partial<PlayerInput>): Partial<PlayerInput> | null => {
      if (read.get(p.id) !== key) {
        read.set(p.id, key);
        if (rand() < skill) return { ...act, buttons: tap(Btn.Dodge) || Btn.Dodge };
      }
      return null;
    };
    const m = BARON_MOVES[e.move];
    const aimed = Math.abs(angleDiff(Math.atan2(e.dy, e.dx), Math.atan2(p.y - e.y, p.x - e.x))) < 1.5;
    const side = { mx: -ay, my: ax };
    if (m && e.state === 'windup' && aimed && ['swipe', 'backhand', 'thrust', 'roll'].includes(e.move) && e.t > m.windup * 0.86 - 7) {
      const r = react(`${e.move}${w.tick - e.t}`, side);
      if (r) return r;
    }
    if (e.state === 'active' && e.move === 'slam' && e.t > 42) {
      const r = react(`slam${w.tick - e.t}`, { mx: -ax, my: -ay });
      if (r) return r;
    }
    for (const r of w.rings) {
      const gap = dist(p.x, p.y, r.x, r.y) - r.r;
      if (r.delay === 0 && gap > 0 && gap < 60) {
        const a = react(`ring${r.id}`, { mx: ax, my: ay });
        if (a) return a;
      }
    }
    for (const b of w.projectiles) {
      if (!b.owner && dist(p.x, p.y, b.x, b.y) < 85) {
        const a = react(`pin${Math.floor(b.id / 5)}`, side);
        if (a) return a;
      }
    }

    const safe = e.state === 'recover' || e.state === 'stagger' || e.state === 'roar' || e.state === 'wake';
    if (p.hp < 50 && p.flasks > 0 && (safe || d > 380)) return { buttons: tap(Btn.Heal) };
    if (safe || e.state === 'stalk') {
      if (d > e.radius + 70) return { mx: ax, my: ay, ax, ay };
      if (p.stamina > 30) return { ax, ay, buttons: tap(e.state === 'stagger' ? Btn.Heavy : Btn.Attack) };
    }
    return d < 260 ? { mx: -ax, my: -ay, ax, ay } : { ax, ay };
  };
}
