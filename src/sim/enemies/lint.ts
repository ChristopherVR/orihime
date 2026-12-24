import { setEnemy, strikeCircle } from '../combat.ts';
import { LINT } from '../data.ts';
import { dist, normalize } from '../math.ts';
import { isStanding } from '../player.ts';
import { DT, type Enemy, type World } from '../types.ts';
import { confine, type Zone } from '../zone.ts';

/** Lint bunny: hops after the nearest player, crouches, pounces, then needs a breather. */
export function stepLint(w: World, e: Enemy, zone: Zone): void {
  e.t++;
  let near = null;
  let nearD = Infinity;
  for (const p of w.players) {
    const d = dist(p.x, p.y, e.x, e.y);
    if (isStanding(p) && d < nearD) {
      near = p;
      nearD = d;
    }
  }
  let vx = 0;
  let vy = 0;
  switch (e.state) {
    case 'sleep':
      if (nearD < LINT.sight) setEnemy(e, 'stalk');
      break;
    case 'stalk': {
      // Lose interest if dragged too far from home.
      const lost = !near || nearD > LINT.sight * 1.8 || dist(e.x, e.y, e.homeX, e.homeY) > 900;
      const gx = lost ? e.homeX : near!.x;
      const gy = lost ? e.homeY : near!.y;
      if (lost && dist(e.x, e.y, gx, gy) < 12) {
        setEnemy(e, 'sleep');
        break;
      }
      [e.dx, e.dy] = normalize(gx - e.x, gy - e.y);
      if (!lost && nearD < LINT.range) {
        e.mem.struck = [];
        setEnemy(e, 'windup');
        break;
      }
      const v = LINT.speed * (e.bound > 0 ? 0.2 : 1);
      vx = e.dx * v;
      vy = e.dy * v;
      break;
    }
    case 'windup':
      if (e.t >= LINT.windup) setEnemy(e, 'active');
      break;
    case 'active':
      vx = e.dx * LINT.leapSpeed;
      vy = e.dy * LINT.leapSpeed;
      strikeCircle(w, e, e.radius, { damage: LINT.damage, knock: 260, parryable: true });
      if (e.t >= LINT.leap) setEnemy(e, 'recover');
      break;
    case 'recover':
      if (e.t >= LINT.recover) setEnemy(e, 'stalk');
      break;
    case 'stagger':
      if (e.t >= e.stun) setEnemy(e, 'stalk');
      break;
  }
  for (const o of w.enemies) {
    if (o === e || o.kind !== 'lint') continue;
    const d = dist(o.x, o.y, e.x, e.y);
    if (d > 0.1 && d < e.radius * 2) {
      vx += ((e.x - o.x) / d) * 90;
      vy += ((e.y - o.y) / d) * 90;
    }
  }
  [e.x, e.y] = confine(zone, e.x + vx * DT, e.y + vy * DT, e.radius, false);
}
