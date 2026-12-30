import { addHazard, between, emit, facing, random, setEnemy, shoot, strikeArc, strikeCircle } from '../combat.ts';
import { ENEMIES } from '../data.ts';
import { TAU, clamp, dist, normalize } from '../math.ts';
import { isStanding } from '../player.ts';
import { DT, type Enemy, type EnemyKind, type Player, type ShotKind, type World } from '../types.ts';
import { nearestInside, type Shape } from '../zone.ts';

/** How the artist should pose it. */
export type Pose = 'swing' | 'thrust' | 'shoot' | 'slam' | 'charge' | 'cast' | 'dive';

/**
 * A boss attack: windup (the warning) -> active (where it hurts) -> recover (the players' turn).
 * The functions below build the common shapes, so a new boss is mostly a list of numbers.
 */
export interface Move {
  pose: Pose;
  windup: number;
  active: number;
  /** Active ticks between volleys, also drives the casting motion. */
  cadence?: { gap:number; waves:number };
  recover: number;
  /** Distance to the target at which it is considered. */
  min: number;
  max: number;
  weight: number;
  phase: number;
  cooldown: number;
  /** Turning speed during windup, radians per tick. Locks in for the last few ticks. */
  turn: number;
  /** Shape the client paints on the floor during windup. */
  tell?:
    | { kind: 'fan'; range: number; half: number; pink: boolean; step?: number }
    | { kind: 'charge'; step: number }
    | { kind: 'leap' | 'burrow'; radius: number }
    | { kind: 'beam'; warn: number };
  start?: (w: World, e: Enemy, target: Player | undefined, area: Shape) => void;
  /** Runs every active tick, t starting at 0. */
  tick: (w: World, e: Enemy, t: number, target: Player | undefined, area: Shape) => void;
  /** Often follows straight on from this move once in the follow-up's phase. */
  chain?: string;
  only?: (w: World, e: Enemy) => boolean;
}
/** Active ticks from the windup to the first possible injury. */
export function impactDelay(tell: Move['tell']): number {
  switch (tell?.kind) {
    case 'leap': return LEAP_FLIGHT;
    case 'burrow': return BURROW_TRACK + BURROW_DELAY;
    case 'beam': return tell.warn;
    default: return 0;
  }
}

type Opts = Partial<Omit<Move, 'tick'>>;
const make = (pose: Pose, base: Opts, o: Opts, tick: Move['tick']): Move =>
  ({ pose, windup: 36, active: 7, recover: 44, min: 0, max: 900, weight: 4, phase: 1, cooldown: 90, turn: 0.07, ...base, ...o, tick });

export const sweep = (range: number, half: number, k: number, o: Opts & { pink?: boolean; hold?: boolean } = {}): Move =>
  make('swing', { max: range + 20, turn: 0.05, tell: { kind: 'fan', range, half, pink: !!o.pink } }, o, (w, e) => strikeArc(w, e, range, half, { k, knock: 420, pink: !!o.pink, hold: !!o.hold }));

export const LUNGE_STEPS = 6;
export const thrust = (range: number, k: number, o: Opts & { pink?: boolean; hold?: boolean; dash?: number } = {}): Move => {
  const tell = { kind: 'fan' as const, range: range * 0.86, half: 0.19, pink: o.pink ?? true, step: o.dash ?? 9 };
  return make('thrust', { windup: 42, active: 9, recover: 52, min: 90, max: range + 30, cooldown: 130, turn: 0.08, tell }, o, (w, e, t) => {
    if (t < LUNGE_STEPS) {
      e.x += e.dx * tell.step;
      e.y += e.dy * tell.step;
    }
    strikeArc(w, e, tell.range, tell.half, { k, knock: 520, pink: tell.pink, hold: !!o.hold });
  });
};

/** Aimed fans of shots. One in each fan is magenta unless `pink` is false. */
export const volley = (count: number, spread: number, speed: number, o: Opts & { waves?: number; gap?: number; k?: number; kind?: ShotKind; pink?: boolean; homing?: number; gun?: [number, number][] } = {}): Move => {
  const { waves = 1, gap = 16, k = 0.65, kind, homing = 0, gun } = o;
  return make('shoot', { windup: 34, active: 2 + (waves - 1) * gap, cadence: { gap, waves }, recover: 44, min: 160, max: 1400, cooldown: 150, turn: 0.09 }, o, (w, e, t, target) => {
    if (t % gap || t / gap >= waves) return;
    if (target && t) [e.dx, e.dy] = normalize(target.x - e.x, target.y - e.y);
    const odd = Math.floor(random(w) * count);
    // Guns are given for a ship facing right; the hull turns with her.
    const side = e.dx < 0 ? -1 : 1;
    for (const [gx, oy] of gun ?? [[undefined, undefined]]) {
      const ox = gx === undefined ? undefined : gx * side;
      const a = target && ox !== undefined ? Math.atan2(target.y - e.y - oy!, target.x - e.x - ox) : facing(e);
      for (let i = 0; i < count; i++) {
        const pink = o.pink !== false && i === odd;
        shoot(w, e, a + (i - (count - 1) / 2) * spread, speed, { k, pink, homing, ox, oy, ...(kind && !pink ? { kind } : {}) });
      }
    }
    emit(w, { e: 'pins', x: e.x, y: e.y });
  });
};

export const radial = (count: number, waves: number, speed: number, o: Opts & { gap?: number; k?: number; twist?: number } = {}): Move => {
  const { gap = 24, k = 0.6, twist = 0.5 } = o;
  return make('cast', { windup: 54, active: 2 + (waves - 1) * gap, cadence: { gap, waves }, recover: 72, cooldown: 480, weight: 3, turn: 0 }, o, (w, e, t) => {
    if (t % gap || t / gap >= waves) return;
    const n = t / gap;
    for (let i = 0; i < count; i++) shoot(w, e, ((i + n * twist) / count) * TAU, speed, { k, pink: i % 6 === n % 6 });
    emit(w, { e: 'pins', x: e.x, y: e.y });
  });
};

export const LEAP_FLIGHT = 48, LEAP_TRACK = 26;
export const PARRY_LANDS = 26;
/** Jump on somebody; a shockwave rolls out. */
export const leap = (radius: number, k: number, o: Opts & { rings?: number; height?: number } = {}): Move =>
  make('slam', {
    windup: 26, active: 52, recover: 60, min: 140, cooldown: 280, turn: 0.1, weight: 3,
    tell: { kind: 'leap', radius },
    start: (_w, e, target, area) => { [e.tx, e.ty] = nearestInside(area, target?.x ?? e.x, target?.y ?? e.y, e.radius); },
  }, o, (w, e, t, target, area) => {
    const fly = LEAP_FLIGHT;
    if (t < LEAP_TRACK && target) {
      [e.tx, e.ty] = nearestInside(area, e.tx + clamp(target.x - e.tx, -6, 6), e.ty + clamp(target.y - e.ty, -6, 6), e.radius);
    }
    if (t < fly) {
      e.x += (e.tx - e.x) / (fly - t);
      e.y += (e.ty - e.y) / (fly - t);
      const q = (t + 1) / fly;
      e.z = 4 * (o.height ?? 240) * q * (1 - q);
    } else if (t === fly) {
      e.z = 0;
      emit(w, { e: 'slam', x: e.x, y: e.y });
      strikeCircle(w, e, radius, { k, knock: 620 });
      for (let i = 0; i < (o.rings ?? 1); i++) ring(w, e, i * 34, 0.7);
    }
  });

export const ring = (w: World, e: Enemy, delay: number, k: number, speed = 430, max = 800) =>
  addHazard(w, { kind: 'ring', x: e.x, y: e.y, r: e.radius, speed, max, damage: k * e.mem.damage, delay, life: 600 });

export const RAM_EDGE = 8;
/** Barrel at the target. Hitting the wall stuns it: a free opening. */
export const charge = (speed: number, k: number, o: Opts & { stun?: number; trail?: boolean } = {}): Move =>
  make('charge', { windup: 44, active: 95, recover: 40, min: 200, max: 1600, cooldown: 400, turn: 0.08, weight: 3, tell: { kind: 'charge', step: speed * DT } }, o, (w, e, t, _target, area) => {
    if (t === 0) emit(w, { e: 'whoosh', x: e.x, y: e.y });
    e.x += e.dx * speed * DT;
    e.y += e.dy * speed * DT;
    strikeCircle(w, e, e.radius + RAM_EDGE, { k, knock: 680 });
    if (o.trail && t % 9 === 0) addHazard(w, { kind: 'pool', x: e.x, y: e.y, r: 46, damage: 0.35 * e.mem.damage, life: 200, delay: 14 });
    const [x, y] = nearestInside(area, e.x, e.y, e.radius);
    if (Math.abs(x - e.x) + Math.abs(y - e.y) > 1) {
      emit(w, { e: 'bonk', x: e.x, y: e.y });
      e.stun = o.stun ?? 105;
      setEnemy(e, 'stagger');
    }
  });

/** Marked circles that go off after a beat, around the target and nearby. */
export const barrage = (count: number, radius: number, k: number, o: Opts & { gap?: number; delay?: number; scatter?: number } = {}): Move => {
  const { gap = 10, delay = 56, scatter = 190 } = o;
  return make('cast', { windup: 32, active: 2 + (count - 1) * gap, recover: 40, cooldown: 260 }, o, (w, e, t) => {
    if (t % gap || t / gap >= count) return;
    const alive = w.players.filter(isStanding);
    const p = alive[Math.floor(random(w) * alive.length)];
    if (!p) return;
    const s = t === 0 ? 0 : scatter;
    addHazard(w, { kind: 'blast', x: p.x + between(w, -s, s), y: p.y + between(w, -s, s), r: radius, damage: k * e.mem.damage, delay });
  });
};

/** Beams from the body; `spin` in radians per tick. */
export const beams = (count: number, width: number, spin: number, k: number, o: Opts & { warn?: number; life?: number; len?: number } = {}): Move => {
  const { warn = 52, life = 110, len = 1500 } = o;
  return make('cast', { windup: 30, active: warn + life, tell: { kind: 'beam', warn }, recover: 60, cooldown: 460, weight: 3, turn: 0.05 }, o, (w, e, t, target) => {
    if (t !== 0) return;
    const side = random(w) < 0.5 ? -1 : 1;
    // Start a little off the target so a still player is swept, not skewered.
    const a = target ? Math.atan2(target.y - e.y, target.x - e.x) - side * Math.min(0.5, Math.abs(spin) * 40) : facing(e);
    for (let i = 0; i < count; i++) {
      addHazard(w, { kind: 'beam', x: e.x, y: e.y, r: width, a: a + (i / count) * TAU, len, speed: spin * side, damage: k * e.mem.damage, delay: warn, life, from: e.id });
    }
  });
};

export const summon = (k: EnemyKind, n: number, o: Opts = {}): Move =>
  make('cast', { windup: 40, active: 4, recover: 50, cooldown: 900, weight: 3, only: (w) => w.enemies.length < 14 }, o, (w, e, t) => {
    if (t !== 0) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + random(w);
      spawnHook(w, k, e.x + Math.cos(a) * (e.radius + 70), e.y + Math.sin(a) * (e.radius + 70), e.room);
    }
    emit(w, { e: 'ping', x: e.x, y: e.y });
  });
/** Set by world.ts, which owns enemy creation. */
export let spawnHook: (w: World, k: EnemyKind, x: number, y: number, room: number) => void = () => {};
export const onSpawn = (f: typeof spawnHook) => void (spawnHook = f);

/** Vanish and reappear behind somebody. */
export const blink = (gap: number, o: Opts = {}): Move =>
  make('dive', { windup: 22, active: 26, recover: 4, min: 220, cooldown: 320 }, o, (w, e, t, target, area) => {
    e.z = t < 24 ? -40 : 0;
    if (t === 0) emit(w, { e: 'warp', x: e.x, y: e.y });
    if (t !== 22 || !target) return;
    [e.x, e.y] = nearestInside(area, target.x - target.dx * gap, target.y - target.dy * gap, e.radius);
    [e.dx, e.dy] = normalize(target.x - e.x, target.y - e.y);
    emit(w, { e: 'warp', x: e.x, y: e.y });
  });

export const BURROW_TRACK = 92, BURROW_DELAY = 34;
/** Go under, follow the footsteps, come up under them. */
export const burrow = (radius: number, k: number, o: Opts = {}): Move =>
  make('dive', { windup: 30, active: 130, tell: { kind: 'burrow', radius }, recover: 58, cooldown: 330, weight: 4 }, o, (w, e, t, target, area) => {
    if (t < BURROW_TRACK) {
      e.z = -40;
      if (target) {
        const [nx, ny] = normalize(target.x - e.x, target.y - e.y);
        const v = Math.min(360, dist(e.x, e.y, target.x, target.y) * 6);
        [e.x, e.y] = nearestInside(area, e.x + nx * v * DT, e.y + ny * v * DT, e.radius);
      }
      if (t % 16 === 0) emit(w, { e: 'poof', x: e.x, y: e.y });
    } else if (t === BURROW_TRACK) {
      addHazard(w, { kind: 'blast', x: e.x, y: e.y, r: radius, damage: k * e.mem.damage, delay: BURROW_DELAY });
    } else if (t === 127) {
      e.z = 0;
      emit(w, { e: 'slam', x: e.x, y: e.y });
      ring(w, e, 0, 0.5);
    }
  });

export const enemyHalf = (e: Enemy) => ENEMIES[e.kind].half ?? 0;
