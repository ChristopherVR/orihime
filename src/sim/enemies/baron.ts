import {
  damagePoise, emit, firePin, isTargetable, random, setEnemy, strikeArc, strikeCircle,
} from '../combat.ts';
import { BARON } from '../data.ts';
import { TAU, angleDiff, clamp, dist, normalize } from '../math.ts';
import { isStanding } from '../player.ts';
import { DT, type Enemy, type Player, type World } from '../types.ts';
import type { Zone } from '../zone.ts';

/**
 * Baron Pincushion. Every attack is windup -> active -> recover:
 *  - windup is the telegraph (the client draws `tell`),
 *  - active is where it hurts,
 *  - recover is the players' turn.
 * To add an attack, add an entry here and an animation in client/art/baron.ts.
 */
export interface Move {
  windup: number;
  active: number;
  recover: number;
  /** Distance to the target at which the move is considered. */
  min: number;
  max: number;
  weight: number;
  phase: number;
  cooldown: number;
  /** Turning speed during windup, radians per tick. It always locks in for the last few ticks. */
  turn: number;
  /** Shape the client inks on the floor during windup. */
  tell?: { range: number; half: number; pink?: boolean };
  start?: (w: World, e: Enemy, target: Player | undefined) => void;
  /** Runs every active tick, t starting at 0. */
  tick: (w: World, e: Enemy, t: number, target: Player | undefined, zone: Zone) => void;
  /** Phase 2 follow-up, chained instead of recovering. */
  chain?: string;
}

const facing = (e: Enemy) => Math.atan2(e.dy, e.dx);
const ring = (w: World, e: Enemy, delay: number) =>
  w.rings.push({ id: w.nextId++, x: e.x, y: e.y, r: 90, speed: 430, max: 760, damage: 18, delay, struck: [] });

export const BARON_MOVES: Record<string, Move> = {
  // Wide sweep of the darning needle.
  swipe: {
    windup: 36, active: 7, recover: 44, min: 0, max: 250, weight: 5, phase: 1, cooldown: 50, turn: 0.05,
    tell: { range: 235, half: 1.15 },
    tick: (w, e) => strikeArc(w, e, 235, 1.15, { damage: 20, knock: 420 }),
    chain: 'backhand',
  },
  // Same sweep, held a beat longer to catch panic rolls. Pink, so it can be parried.
  backhand: {
    windup: 52, active: 7, recover: 60, min: 0, max: 0, weight: 0, phase: 2, cooldown: 0, turn: 0.07,
    tell: { range: 250, half: 1.3, pink: true },
    tick: (w, e) => strikeArc(w, e, 250, 1.3, { damage: 28, knock: 460, parryable: true }),
  },
  // Long, narrow, fast. The parry check.
  thrust: {
    windup: 44, active: 9, recover: 56, min: 120, max: 430, weight: 4, phase: 1, cooldown: 140, turn: 0.075,
    tell: { range: 400, half: 0.16, pink: true },
    tick: (w, e, t) => {
      if (t < 6) {
        e.x += e.dx * 9;
        e.y += e.dy * 9;
      }
      strikeArc(w, e, 340, 0.18, { damage: 30, knock: 520, parryable: true });
    },
  },
  fan: {
    windup: 34, active: 18, recover: 46, min: 200, max: 900, weight: 4, phase: 1, cooldown: 170, turn: 0.09,
    tick: (w, e, t) => {
      if (t !== 0 && !(t === 16 && e.phase === 2)) return;
      const n = t === 0 ? 5 : 6;
      const pink = Math.floor(random(w) * n);
      for (let i = 0; i < n; i++) firePin(w, e, facing(e) + (i - (n - 1) / 2) * 0.23, 400, i === pink);
      emit(w, { e: 'pins', x: e.x, y: e.y });
    },
  },
  // Leaps onto a target, then a shockwave rolls out. Roll through it.
  slam: {
    windup: 26, active: 52, recover: 62, min: 160, max: 800, weight: 3, phase: 1, cooldown: 300, turn: 0.1,
    start: (_w, e, target) => {
      e.tx = target?.x ?? e.x;
      e.ty = target?.y ?? e.y;
    },
    tick: (w, e, t, target) => {
      const fly = 48;
      if (t < 26 && target) {
        e.tx += clamp(target.x - e.tx, -6, 6);
        e.ty += clamp(target.y - e.ty, -6, 6);
      }
      if (t < fly) {
        const left = fly - t;
        e.x += (e.tx - e.x) / left;
        e.y += (e.ty - e.y) / left;
        const k = (t + 1) / fly;
        e.z = 4 * 260 * k * (1 - k);
      } else if (t === fly) {
        e.z = 0;
        emit(w, { e: 'slam', x: e.x, y: e.y });
        strikeCircle(w, e, 165, { damage: 34, knock: 620 });
        ring(w, e, 0);
        if (e.phase === 2) ring(w, e, 34);
      }
    },
  },
  // Tucks in and rolls. If it reaches the hoop it bonks itself silly: a free opening.
  roll: {
    windup: 46, active: 100, recover: 40, min: 220, max: 1200, weight: 3, phase: 1, cooldown: 420, turn: 0.08,
    tell: { range: 900, half: 0.1 },
    tick: (w, e, t, _target, zone) => {
      if (t === 0) emit(w, { e: 'whoosh', x: e.x, y: e.y });
      const speed = e.phase === 2 ? 760 : 660;
      e.x += e.dx * speed * DT;
      e.y += e.dy * speed * DT;
      strikeCircle(w, e, e.radius + 6, { damage: 26, knock: 680 });
      const { x, y, r } = zone.arena;
      if (dist(e.x, e.y, x, y) >= r - e.radius - 2) {
        emit(w, { e: 'bonk', x: e.x, y: e.y });
        e.stun = 110;
        setEnemy(e, 'stagger');
      }
    },
  },
  // Phase 2 only: loses its temper and most of its pins.
  burst: {
    windup: 58, active: 76, recover: 80, min: 0, max: 900, weight: 3, phase: 2, cooldown: 540, turn: 0,
    tick: (w, e, t) => {
      if (t % 25 !== 0) return;
      const n = 15;
      const offset = (t / 25) * (TAU / n / 2);
      for (let i = 0; i < n; i++) firePin(w, e, offset + (i / n) * TAU, 290, i % 5 === (t / 25) % 5);
      emit(w, { e: 'pins', x: e.x, y: e.y });
    },
  },
};

/** Mostly whoever is hurting it, sometimes anyone: nobody gets to relax. */
function pickTarget(w: World, e: Enemy): Player | undefined {
  const inside = w.players.filter((p) => isStanding(p) && p.inArena);
  if (!inside.length) return undefined;
  if (random(w) < 0.35) return inside[Math.floor(random(w) * inside.length)];
  return inside.reduce((a, b) => ((e.mem.threat[b.id] ?? 0) > (e.mem.threat[a.id] ?? 0) ? b : a));
}

function pickMove(w: World, e: Enemy, d: number): string {
  const options = Object.entries(BARON_MOVES).filter(
    ([id, m]) => m.weight > 0 && m.phase <= e.phase && d >= m.min && d <= m.max && !((e.mem.cooldowns[id] ?? 0) > w.tick),
  );
  let roll = random(w) * options.reduce((s, [, m]) => s + m.weight, 0);
  for (const [id, m] of options) if ((roll -= m.weight) <= 0) return id;
  return '';
}

function turn(e: Enemy, tx: number, ty: number, max: number): void {
  const a = facing(e);
  const next = a + clamp(angleDiff(a, Math.atan2(ty - e.y, tx - e.x)), -max, max);
  e.dx = Math.cos(next);
  e.dy = Math.sin(next);
}

function begin(w: World, e: Enemy, id: string, target: Player | undefined): void {
  e.mem.struck = [];
  setEnemy(e, 'windup', id);
  BARON_MOVES[id]!.start?.(w, e, target);
}

export function stepBaron(w: World, e: Enemy, zone: Zone): void {
  e.t++;
  if (e.poiseDelay > 0) e.poiseDelay--;
  else e.poise = Math.min(e.maxPoise, e.poise + 0.25);
  const target = w.players.find((p) => p.id === e.target && isStanding(p) && p.inArena);
  const quick = e.phase === 2 ? 0.86 : 1;
  const rest = quick / (1 + BARON.coopTempo * (w.players.length - 1));

  if (e.phase === 1 && e.hp <= e.maxHp * BARON.phase2 && e.hp > 0 && e.z === 0 && e.state !== 'stagger') {
    e.phase = 2;
    e.poise = e.maxPoise;
    setEnemy(e, 'roar');
    emit(w, { e: 'roar', x: e.x, y: e.y });
  }

  switch (e.state) {
    case 'sleep':
    case 'dead':
      return;
    case 'wake':
      if (e.t >= BARON.wake) setEnemy(e, 'stalk', '');
      break;
    case 'roar':
      if (e.t === 30) for (const p of w.players) {
        if (dist(p.x, p.y, e.x, e.y) < 260) {
          const [nx, ny] = normalize(p.x - e.x, p.y - e.y);
          p.kx = nx * 900;
          p.ky = ny * 900;
        }
      }
      if (e.t >= BARON.roar) begin(w, e, 'burst', target);
      break;
    case 'stagger':
      if (e.t >= e.stun) setEnemy(e, 'stalk', '');
      break;
    case 'stalk': {
      if (!target || e.t === 1) e.target = pickTarget(w, e)?.id ?? 0;
      const goal = w.players.find((p) => p.id === e.target);
      if (!goal) break;
      const d = dist(e.x, e.y, goal.x, goal.y);
      turn(e, goal.x, goal.y, 0.09);
      if (d > 150) {
        const v = BARON.speed * (e.phase === 2 ? 1.3 : 1) * (e.bound > 0 ? 0.3 : 1) * DT;
        e.x += e.dx * v;
        e.y += e.dy * v;
      }
      if (e.t >= e.pause) {
        const id = pickMove(w, e, d);
        if (id) begin(w, e, id, goal);
      }
      break;
    }
    case 'windup': {
      const m = BARON_MOVES[e.move]!;
      const ticks = Math.round(m.windup * quick);
      if (target && e.t < ticks - 10) turn(e, target.x, target.y, m.turn);
      if (e.t >= ticks) setEnemy(e, 'active');
      break;
    }
    case 'active': {
      const m = BARON_MOVES[e.move]!;
      m.tick(w, e, e.t - 1, target, zone);
      if (e.state !== 'active' || e.t < m.active) break;
      e.mem.cooldowns[e.move] = w.tick + m.cooldown * rest;
      if (m.chain && e.phase >= BARON_MOVES[m.chain]!.phase && random(w) < 0.65) begin(w, e, m.chain, target);
      else setEnemy(e, 'recover');
      break;
    }
    case 'recover':
      if (e.t >= BARON_MOVES[e.move]!.recover * rest) {
        setEnemy(e, 'stalk', '');
        e.pause = Math.round((14 + random(w) * 34) * rest);
      }
      break;
  }

  // Keep it inside the hoop and out of the players' laps.
  const { x, y, r } = zone.arena;
  const d = dist(e.x, e.y, x, y);
  const max = r - e.radius;
  if (d > max) {
    e.x = x + ((e.x - x) / d) * max;
    e.y = y + ((e.y - y) / d) * max;
  }
}

/** Called for each tick a taut thread crosses it. */
export function snareBaron(w: World, e: Enemy, poise: number): void {
  if (!isTargetable(e) || e.state === 'stagger') return;
  if (e.bound === 0) emit(w, { e: 'snare', x: e.x, y: e.y });
  e.bound = 8;
  damagePoise(w, e, poise);
  // A roll into the thread is the big payoff: clothesline.
  if (e.state === 'active' && e.move === 'roll') damagePoise(w, e, 999);
}
