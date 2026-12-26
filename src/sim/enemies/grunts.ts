import { addHazard, alarm, between, emit, facing, isLit, random, scale, setEnemy, shoot, strikeArc, strikeCircle } from '../combat.ts';
import { ENEMIES, STEALTH } from '../data.ts';
import { angleDiff, clamp, dist, normalize, segmentDistance } from '../math.ts';
import { isStanding } from '../player.ts';
import { Btn, DT, type Enemy, type EnemyKind, type Player, type World } from '../types.ts';
import { confine, nearestInside, type Env } from '../zone.ts';
import { spawnHook } from './moves.ts';

interface Ctx {
  w: World;
  e: Enemy;
  /** Nearest standing player, and how far. */
  p: Player | null;
  d: number;
  /** Desired velocity, filled in by the brain. */
  vx: number;
  vy: number;
  speed: number;
}
const face = (c: Ctx, max = 9) => {
  if (!c.p) return;
  const a = facing(c.e);
  const n = a + clamp(angleDiff(a, Math.atan2(c.p.y - c.e.y, c.p.x - c.e.x)), -max, max);
  [c.e.dx, c.e.dy] = [Math.cos(n), Math.sin(n)];
};
const go = (c: Ctx, k = 1, ax = c.e.dx, ay = c.e.dy) => {
  c.vx += ax * c.speed * k;
  c.vy += ay * c.speed * k;
};
/** Keep a gun's distance, circling. */
const kite = (c: Ctx, near: number, far: number) => {
  const side = c.e.id % 2 ? 1 : -1;
  if (c.d > far) go(c);
  else if (c.d < near) go(c, -0.9);
  else go(c, 0.55, -c.e.dy * side, c.e.dx * side);
};
const windup = (c: Ctx, move = '') => {
  c.e.mem.struck = [];
  setEnemy(c.e, 'windup', move);
};
const cooled = (c: Ctx, base: number) => c.e.t > base / scale(c.w).tempo + (c.e.id % 5) * 9;
const done = (c: Ctx, recover: number) => {
  if (c.e.t >= recover) setEnemy(c.e, 'stalk', '');
};

/** Every regular enemy is one small state machine: stalk, windup, active, recover. */
const BRAINS: Partial<Record<EnemyKind, (c: Ctx) => void>> = {
  // Keeps its distance and fires bursts of three.
  trooper: (c) => {
    const { e, w } = c;
    if (e.state === 'stalk') {
      face(c, 0.12);
      kite(c, 240, 430);
      if (c.d < 560 && cooled(c, 80)) windup(c);
    } else if (e.state === 'windup') {
      if (e.t < 26) face(c, 0.1);
      if (e.t >= 34) setEnemy(e, 'active');
    } else if (e.state === 'active') {
      if (e.t % 9 === 1) {
        shoot(w, e, facing(e) + between(w, -0.05, 0.05), 520, { k: 0.8, pink: e.elite && e.t > 18 });
        emit(w, { e: 'shoot', x: e.x, y: e.y, a: facing(e), kind: 'bolt', who: 0 });
      }
      if (e.t >= 27) setEnemy(e, 'recover');
    } else done(c, 30);
  },
  // Walks you down, then a long magenta thrust.
  lancer: (c) => {
    const { e, w } = c;
    if (e.state === 'stalk') {
      face(c, 0.12);
      go(c);
      if (c.d < 250 && cooled(c, 30)) windup(c);
    } else if (e.state === 'windup') {
      if (e.t < 30) face(c, 0.08);
      if (e.t >= 40) setEnemy(e, 'active');
    } else if (e.state === 'active') {
      if (e.t < 12) go(c, 4.4);
      strikeArc(w, e, 120, 0.35, { k: 1, knock: 380, pink: true });
      if (e.t >= 16) setEnemy(e, 'recover');
    } else done(c, 48);
  },
  // Hovers, darts sideways, single aimed shots.
  drone: (c) => {
    const { e, w } = c;
    e.z = 24 + Math.sin(w.tick * 0.07 + e.id) * 7;
    face(c);
    if (e.state === 'stalk') {
      kite(c, 200, 330);
      if (c.d < 520 && cooled(c, 70)) windup(c);
    } else if (e.state === 'windup') {
      if (e.t >= 26) {
        shoot(w, e, facing(e), 430, { pink: random(w) < 0.4 });
        emit(w, { e: 'shoot', x: e.x, y: e.y, a: facing(e), kind: 'bolt', who: 0 });
        setEnemy(e, 'recover');
      }
    } else {
      go(c, 1.6, -e.dy, e.dx);
      done(c, 26);
    }
  },
  // Crouch, pounce, pant.
  hound: (c) => pounce(c, 30, 20, 2.8, 42),
  lint: (c) => pounce(c, 30, 20, 2.9, 42),
  // Turtles behind the shield. Get round it, parry the bash, or line it up in the thread.
  shield: (c) => {
    const { e, w } = c;
    if (e.state === 'stalk') {
      face(c, 0.035);
      if (c.d > 80) go(c);
      if (c.d < 125 && cooled(c, 26)) windup(c);
    } else if (e.state === 'windup') {
      if (e.t >= 32) setEnemy(e, 'active');
    } else if (e.state === 'active') {
      go(c, 3.5);
      strikeArc(w, e, 82, 0.8, { k: 1, knock: 620, pink: true });
      if (e.t >= 10) setEnemy(e, 'recover');
    } else done(c, 62);
  },
  // Lobs shells at wherever you are about to regret standing.
  mortar: (c) => {
    const { e, w, p } = c;
    face(c, 0.05);
    if (e.state === 'stalk') {
      if (c.d < 800 && cooled(c, 105)) windup(c);
    } else if (e.state === 'windup') {
      if (e.t >= 24 && p) {
        for (let i = 0; i < 3; i++) addHazard(w, { kind: 'blast', x: p.x + p.vx * 0.3 + between(w, -1, 1) * 80 * i, y: p.y + between(w, -1, 1) * 80 * i, r: 78, damage: e.mem.damage, delay: 62 + i * 9 });
        emit(w, { e: 'shoot', x: e.x, y: e.y, a: -1.57, kind: 'shell', who: 0 });
        setEnemy(e, 'recover');
      }
    } else done(c, 40);
  },
  // Runs at you. Beeps. You know the rest.
  crawler: (c) => {
    const { e, w } = c;
    if (e.state === 'stalk') {
      face(c, 0.1);
      go(c);
      if (c.d < 74) windup(c);
    } else if (e.state === 'windup') {
      if (e.t >= 34) {
        e.hp = 0;
        addHazard(w, { kind: 'blast', x: e.x, y: e.y, r: 105, damage: e.mem.damage, delay: 1 });
      }
    } else done(c, 20);
  },
  // Scuttles sideways, snaps wide, leaves splinters.
  crab: (c) => {
    const { e, w } = c;
    if (e.state === 'stalk') {
      face(c, 0.08);
      if (c.d > 130) {
        const s = Math.sin(w.tick * 0.04 + e.id) > 0 ? 1 : -1;
        go(c, 0.75);
        go(c, 0.9, -e.dy * s, e.dx * s);
      }
      if (c.d < 145 && cooled(c, 24)) windup(c);
    } else if (e.state === 'windup') {
      if (e.t < 24) face(c, 0.06);
      if (e.t >= 34) setEnemy(e, 'active');
    } else if (e.state === 'active') {
      strikeArc(w, e, 140, 1.25, { k: 1, knock: 380, pink: e.elite });
      if (e.t === 1) for (let i = -1; i <= 1; i++) shoot(w, e, facing(e) + i * 0.4, 330, { kind: 'shard', life: 50, k: 0.5 });
      if (e.t >= 7) setEnemy(e, 'recover');
    } else done(c, 50);
  },
  // Blinks closer when you look away from it.
  wraith: (c) => {
    const { e, w, p } = c;
    // Lamplight pins them: slow, solid, and unable to blink.
    const lit = isLit(w.players, e);
    if (lit) c.speed *= 0.45;
    if (e.state === 'stalk') {
      face(c, 0.2);
      go(c);
      if (!lit && p && c.d > 210 && c.d < 460 && cooled(c, 100)) {
        emit(w, { e: 'warp', x: e.x, y: e.y });
        e.x = p.x - p.dx * 105;
        e.y = p.y - p.dy * 105;
        face(c);
        windup(c);
      } else if (c.d < 105 && cooled(c, 20)) windup(c);
    } else if (e.state === 'windup') {
      if (e.t >= 34) setEnemy(e, 'active');
    } else if (e.state === 'active') {
      strikeArc(w, e, 118, 0.9, { k: 1, knock: 320 });
      if (e.t >= 7) setEnemy(e, 'recover');
    } else done(c, 48);
  },

  // ---- in space
  // Attack run, break off, come round again.
  fighter: (c) => {
    const { e, w } = c;
    if (e.state === 'stalk') {
      face(c, 0.05);
      go(c);
      if (c.d < 620 && e.t % 13 === 0 && Math.abs(angleDiff(facing(e), c.p ? Math.atan2(c.p.y - e.y, c.p.x - e.x) : 0)) < 0.3) {
        shoot(w, e, facing(e), 700, { k: 0.75, life: 80 });
        emit(w, { e: 'shoot', x: e.x, y: e.y, a: facing(e), kind: 'bolt', who: 0 });
      }
      if (c.d < 190) setEnemy(e, 'recover');
    } else {
      const a = facing(e) + (e.id % 2 ? 0.035 : -0.035);
      [e.dx, e.dy] = [Math.cos(a), Math.sin(a)];
      go(c, 1.25);
      done(c, 85);
    }
  },
  // Stands off and sends torpedoes. They can be shot down.
  bomber: (c) => {
    const { e, w } = c;
    face(c, 0.05);
    kite(c, 480, 760);
    if (e.state === 'stalk' && c.d < 950 && cooled(c, 130)) windup(c);
    else if (e.state === 'windup' && e.t >= 40) {
      shoot(w, e, facing(e), 260, { kind: 'torpedo', homing: 0.024, k: 1, life: 420, r: 13 });
      emit(w, { e: 'shoot', x: e.x, y: e.y, a: facing(e), kind: 'torpedo', who: 0 });
      setEnemy(e, 'recover');
    } else if (e.state !== 'windup' && e.state !== 'stalk') done(c, 30);
  },
  destroyer: (c) => {
    const { e, w, p } = c;
    if (!p) return;
    line(c, 560);
    if (e.state === 'stalk' && c.d < 1100 && cooled(c, 95)) windup(c);
    else if (e.state === 'windup' && e.t >= 36) setEnemy(e, 'active');
    else if (e.state === 'active') {
      if (e.t % 12 === 1) {
        for (const at of [6, 36]) {
          const ox = e.dx < 0 ? -at : at;
          shoot(w, e, Math.atan2(p.y - e.y, p.x - e.x - ox) + between(w, -0.05, 0.05), 480, { ox, oy: 0, k: 0.7, pink: e.elite && e.t > 24 });
        }
        emit(w, { e: 'shoot', x: e.x, y: e.y, a: 0, kind: 'bolt', who: 0 });
      }
      if (e.t >= 40) setEnemy(e, 'recover');
    } else if (e.state === 'recover') done(c, 40);
  },
  carrier: (c) => {
    const { e, w } = c;
    line(c, 950);
    if (e.state === 'stalk' && cooled(c, 260)) windup(c);
    else if (e.state === 'windup' && e.t >= 60) {
      if (w.enemies.length < 16) for (const s of [-1, 1]) spawnHook(w, 'fighter', e.x, e.y + s * 60, e.room);
      emit(w, { e: 'ping', x: e.x, y: e.y });
      setEnemy(e, 'recover');
    } else if (e.state === 'recover') done(c, 60);
  },
  mine: (c) => {
    const { e, w } = c;
    if (e.state === 'stalk') {
      face(c);
      go(c, 1.4);
      if (c.d < 130) windup(c);
    } else if (e.state === 'windup' && e.t >= 40) {
      e.hp = 0;
      addHazard(w, { kind: 'blast', x: e.x, y: e.y, r: 165, damage: e.mem.damage, delay: 1 });
    }
  },
  platform: (c) => gunnery(c, 110, 5, 0.24, 380),
  turret: (c) => gunnery(c, 120, 3, 0.14, 470),
  spore: (c) => {
    const { e, w } = c;
    face(c, 0.04);
    const s = Math.sin(w.tick * 0.05 + e.id * 2);
    go(c, 0.8);
    go(c, 0.9 * s, -e.dy, e.dx);
    if (e.state === 'stalk' && c.d < 480 && cooled(c, 120)) windup(c);
    else if (e.state === 'windup' && e.t >= 34) {
      for (let i = 0; i < 6; i++) shoot(w, e, (i / 6) * 6.283 + e.id, 240, { k: 0.6, life: 130, pink: i === e.id % 6 });
      setEnemy(e, 'recover');
    } else if (e.state === 'recover') done(c, 40);
    if (c.d < e.radius + 26) strikeCircle(w, e, e.radius + 8, { k: 0.8, knock: 200 });
    if (e.t % 60 === 0) e.mem.struck = [];
  },
};

function pounce(c: Ctx, wind: number, leap: number, k: number, rest: number): void {
  const { e, w } = c;
  if (e.state === 'stalk') {
    face(c);
    go(c);
    if (c.d < 175 && cooled(c, 12)) windup(c);
  } else if (e.state === 'windup') {
    if (e.t >= wind) setEnemy(e, 'active');
  } else if (e.state === 'active') {
    go(c, k);
    strikeCircle(w, e, e.radius, { k: 1, knock: 260, pink: true });
    if (e.t >= leap) setEnemy(e, 'recover');
  } else done(c, rest);
}

/** Capital ships slide into line rather than chase. */
function line(c: Ctx, keep: number): void {
  const { e, p } = c;
  if (!p) return;
  face(c);
  const wantX = p.x + (e.x >= p.x ? keep : -keep);
  c.vx += clamp((wantX - e.x) * 2, -c.speed, c.speed);
  c.vy += clamp((p.y + ((e.id % 5) - 2) * 130 - e.y) * 2, -c.speed, c.speed);
}

function gunnery(c: Ctx, every: number, n: number, spread: number, speed: number): void {
  const { e, w } = c;
  face(c, 0.06);
  if (e.state === 'stalk' && c.d < 1300 && cooled(c, every)) windup(c);
  else if (e.state === 'windup' && e.t >= 34) {
    const pink = Math.floor(random(w) * n);
    for (let i = 0; i < n; i++) shoot(w, e, facing(e) + (i - (n - 1) / 2) * spread, speed, { k: 0.7, pink: i === pink });
    emit(w, { e: 'shoot', x: e.x, y: e.y, a: facing(e), kind: 'bolt', who: 0 });
    setEnemy(e, 'recover');
  } else if (e.state === 'recover') done(c, 30);
}

/** A patrol that has not noticed anybody: strolls, looks about, and gets suspicious before it shouts. */
function watch(w: World, e: Enemy, env: Env): void {
  const def = ENEMIES[e.kind];
  const leg = (w.tick + e.id * 97) % 420;
  const side = Math.floor((w.tick + e.id * 97) / 420) % 2 ? -1 : 1;
  const a = e.id * 2.1;
  const want = leg < 260 ? Math.atan2(Math.sin(a) * side, Math.cos(a) * side) : a + Math.sin((leg - 260) / 25) * 1.3;
  const now = facing(e);
  const n = now + clamp(angleDiff(now, want), -0.05, 0.05);
  [e.dx, e.dy] = [Math.cos(n), Math.sin(n)];
  if (leg < 260 && def.speed) {
    [e.x, e.y] = confine(env, e.x + e.dx * 48 * DT, e.y + e.dy * 48 * DT, e.radius, e.room >= 0 ? env.stage.rooms[e.room]!.area : null);
    if (dist(e.x, e.y, e.homeX, e.homeY) > 230) [e.x, e.y] = [e.x + (e.homeX - e.x) * 0.02, e.y + (e.homeY - e.y) * 0.02];
  }
  let seen = 0;
  for (const p of w.players) {
    if (!isStanding(p)) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    const near = p.state === 'free' && (!p.moving || p.prevButtons & Btn.Interact) ? STEALTH.tiptoe : STEALTH.close;
    const looking = d < def.sight * 0.72 && Math.abs(angleDiff(n, Math.atan2(p.y - e.y, p.x - e.x))) < STEALTH.cone;
    if (d > near && !looking) continue;
    // Pillars and crates hide you.
    if (env.solid.some((o) => segmentDistance(o.x, o.y, p.x, p.y, e.x, e.y) < o.r * 0.9)) continue;
    seen = Math.max(seen, d < 200 ? 2.4 : 1);
  }
  e.pause = clamp(e.pause + (seen || -0.5), 0, STEALTH.notice);
  if (e.pause >= STEALTH.notice) alarm(w, e.x, e.y, STEALTH.shout);
}

export function stepGrunt(w: World, e: Enemy, env: Env): void {
  e.t++;
  if (e.poiseDelay > 0) e.poiseDelay--;
  else e.poise = Math.min(e.maxPoise, e.poise + 0.2);
  const def = ENEMIES[e.kind];
  let p: Player | null = null;
  let d = Infinity;
  for (const o of w.players) {
    if (!isStanding(o) || (e.room >= 0 && w.active === e.room && o.room !== e.room)) continue;
    const q = dist(o.x, o.y, e.x, e.y);
    if (q < d) [p, d] = [o, q];
  }
  const c: Ctx = { w, e, p, d, vx: 0, vy: 0, speed: def.speed * (e.bound > 0 ? 0.2 : 1) * (e.elite ? 1.1 : 1) };

  if (e.parent) {
    const mother = w.enemies.find((o) => o.id === e.parent);
    if (!mother || mother.state === 'dead') e.hp = 0;
    else {
      [e.x, e.y] = [mother.x + e.ox, mother.y + e.oy];
      if (mother.state === 'wake' || mother.state === 'roar') return;
    }
  }
  if (e.state === 'sleep' && env.stage.rule === 'stealth') return watch(w, e, env);
  if (e.state === 'sleep') {
    if (d < def.sight || (e.room >= 0 && w.active === e.room)) setEnemy(e, 'stalk');
    else return;
  }
  if (e.state === 'stagger') {
    if (e.t >= e.stun) setEnemy(e, 'stalk', '');
  } else if (p) {
    const far = e.room < 0 && (d > def.sight * 1.9 || dist(e.x, e.y, e.homeX, e.homeY) > 1000);
    if (far) {
      // Lose interest if dragged too far from home.
      [e.dx, e.dy] = normalize(e.homeX - e.x, e.homeY - e.y);
      if (dist(e.x, e.y, e.homeX, e.homeY) < 20) setEnemy(e, 'sleep');
      else go(c);
    } else BRAINS[e.kind]?.(c);
  }
  if (e.parent) return;
  if (!def.heavy) {
    for (const o of w.enemies) {
      if (o === e || o.parent) continue;
      const q = dist(o.x, o.y, e.x, e.y);
      if (q > 0.1 && q < e.radius + o.radius) {
        c.vx += ((e.x - o.x) / q) * 90;
        c.vy += ((e.y - o.y) / q) * 90;
      }
    }
  }
  // Ships carry momentum; people do not.
  const glide = env.stage.mode === 'space' ? 0.06 : 0.35;
  e.vx += (c.vx - e.vx) * glide;
  e.vy += (c.vy - e.vy) * glide;
  const area = e.room >= 0 && w.active === e.room ? env.stage.rooms[e.room]!.area : null;
  [e.x, e.y] = confine(env, e.x + e.vx * DT, e.y + e.vy * DT, e.radius, area);
  if (area) [e.x, e.y] = nearestInside(area, e.x, e.y, e.radius);
}
