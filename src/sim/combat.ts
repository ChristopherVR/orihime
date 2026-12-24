import { BARON, PLAYER, damageScale, swingOf } from './data.ts';
import { dist, inArc, normalize } from './math.ts';
import { isInvulnerable, isParrying, isStanding, setState } from './player.ts';
import type { Enemy, GameEvent, Hit, Player, Projectile, World } from './types.ts';

export const emit = (w: World, e: GameEvent) => void w.events.push(e);

/** mulberry32. All randomness goes through here so a world replays from its seed. */
export function random(w: World): number {
  w.rng = (w.rng + 0x6d2b79f5) | 0;
  let t = w.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const setEnemy = (e: Enemy, state: Enemy['state'], move = e.move) => {
  e.state = state;
  e.move = move;
  e.t = 0;
};

export const isTargetable = (e: Enemy) =>
  e.state !== 'dead' && e.state !== 'sleep' && e.state !== 'wake' && e.state !== 'roar' && e.z < 40;

// ---------------------------------------------------------------- players hurt enemies

export function damageEnemy(w: World, e: Enemy, damage: number, poise: number, by: Player | null): void {
  const crit = e.state === 'stagger' && e.kind === 'baron';
  const dealt = Math.round(damage * (crit ? 1.5 : 1));
  e.hp = Math.max(0, e.hp - dealt);
  if (by) {
    e.mem.threat[by.id] = (e.mem.threat[by.id] ?? 0) + dealt;
    by.meter = Math.min(100, by.meter + dealt * 0.09);
  }
  emit(w, { e: 'hit', x: e.x, y: e.y, n: dealt, big: crit || dealt >= 35, id: e.id });
  if (e.hp > 0) damagePoise(w, e, poise);
}

export function damagePoise(w: World, e: Enemy, poise: number): void {
  if (e.state === 'stagger' || e.state === 'roar' || e.state === 'wake') return;
  e.poise -= poise;
  e.poiseDelay = 150;
  if (e.poise > 0) return;
  e.poise = e.maxPoise;
  e.stun = e.kind === 'baron' ? BARON.stagger : 40;
  e.z = 0;
  setEnemy(e, 'stagger');
  emit(w, { e: 'break', x: e.x, y: e.y });
}

/** Resolve the swing a player is in the middle of. Called right after each stepPlayer. */
export function resolveSwing(w: World, p: Player): void {
  if (p.state === 'dodge' && p.t === 0) emit(w, { e: 'dodge', x: p.x, y: p.y, who: p.id });
  if (p.state === 'heal' && p.t === PLAYER.heal.at) emit(w, { e: 'heal', x: p.x, y: p.y, who: p.id });
  if (p.state === 'special' && p.t === PLAYER.special.at) {
    w.projectiles.push({
      id: w.nextId++, kind: 'needle', x: p.x + p.dx * 40, y: p.y + p.dy * 40,
      vx: p.dx * PLAYER.special.speed, vy: p.dy * PLAYER.special.speed,
      r: 20, damage: PLAYER.special.damage * damageScale(p), pink: false, owner: p.id, life: 90, hit: [],
    });
    emit(w, { e: 'special', x: p.x, y: p.y, who: p.id });
  }
  if (p.state !== 'attack' && p.state !== 'heavy') return;
  const s = swingOf(p);
  if (p.t < s.windup || p.t >= s.windup + s.active) return;
  const a = Math.atan2(p.dy, p.dx);
  if (p.t === s.windup) {
    emit(w, { e: 'swing', x: p.x, y: p.y, a, range: s.range, half: s.half, big: p.state === 'heavy', who: p.id });
  }
  for (const e of w.enemies) {
    if (!isTargetable(e) || e.mem.swings[p.id] === p.swing) continue;
    if (!inArc(p.x, p.y, a, s.range, s.half, e.x, e.y, e.radius)) continue;
    e.mem.swings[p.id] = p.swing;
    damageEnemy(w, e, s.damage * damageScale(p), s.poise, p);
    if (e.kind === 'lint') {
      e.x += p.dx * 14;
      e.y += p.dy * 14;
    }
  }
}

// ---------------------------------------------------------------- enemies hurt players

function reward(w: World, p: Player, enemyId: number): void {
  p.meter = Math.min(100, p.meter + PLAYER.parry.meter);
  p.staminaDelay = 0;
  p.stamina += PLAYER.parry.stamina;
  p.iframes = Math.max(p.iframes, 14);
  emit(w, { e: 'parry', x: p.x, y: p.y, who: p.id });
  const e = w.enemies.find((o) => o.id === enemyId);
  if (e) damagePoise(w, e, PLAYER.parry.poise);
}

function land(w: World, p: Player, hit: Hit): void {
  p.pending = null;
  p.hp = Math.max(0, p.hp - hit.damage);
  const [nx, ny] = normalize(p.x - hit.x, p.y - hit.y);
  p.kx = nx * hit.knock;
  p.ky = ny * hit.knock;
  emit(w, { e: 'ouch', x: p.x, y: p.y, n: hit.damage, who: p.id });
  if (p.hp > 0) {
    setState(p, 'hurt');
    p.iframes = PLAYER.hurt.iframes;
    return;
  }
  // With nobody left standing there is no one to stitch you up, so skip the crawl.
  setState(p, w.players.some((o) => o !== p && isStanding(o)) ? 'down' : 'dead');
  p.bleed = PLAYER.bleed;
  p.revive = 0;
  emit(w, { e: 'down', x: p.x, y: p.y, who: p.id });
}

/** Returns true if the blow connected in any way (so projectiles know to vanish). */
export function hitPlayer(w: World, p: Player, hit: Hit): boolean {
  if (hit.parryable && isParrying(p)) {
    reward(w, p, hit.enemy);
    return true;
  }
  if (isInvulnerable(p)) {
    if (p.state === 'dodge') emit(w, { e: 'evade', x: p.x, y: p.y, who: p.id });
    return false;
  }
  if (p.pending) return true;
  if (p.grace > 0) p.pending = { ...hit, t: p.grace };
  else land(w, p, hit);
  return true;
}

/** Laggy players get `grace` ticks for a dodge or parry already in flight to count. */
export function stepPending(w: World, p: Player): void {
  const h = p.pending;
  if (!h) return;
  if (h.parryable && isParrying(p)) {
    p.pending = null;
    reward(w, p, h.enemy);
  } else if (isInvulnerable(p)) {
    p.pending = null;
    emit(w, { e: 'evade', x: p.x, y: p.y, who: p.id });
  } else if (--h.t <= 0) {
    land(w, p, h);
  }
}

interface Strike {
  damage: number;
  knock: number;
  parryable?: boolean;
}

/** Hit every player in a pie slice, at most once per `e.mem.struck` reset. */
export function strikeArc(w: World, e: Enemy, range: number, half: number, s: Strike): void {
  const a = Math.atan2(e.dy, e.dx);
  for (const p of w.players) {
    if (e.mem.struck.includes(p.id) || !isStanding(p)) continue;
    if (!inArc(e.x, e.y, a, range, half, p.x, p.y, PLAYER.radius)) continue;
    const connected = hitPlayer(w, p, { damage: s.damage, knock: s.knock, x: e.x, y: e.y, parryable: !!s.parryable, enemy: e.id });
    if (connected) e.mem.struck.push(p.id);
  }
}

export const strikeCircle = (w: World, e: Enemy, r: number, s: Strike) => strikeArc(w, e, r, Math.PI, s);

export function firePin(w: World, e: Enemy, angle: number, speed: number, pink: boolean): void {
  w.projectiles.push({
    id: w.nextId++, kind: 'pin', x: e.x + Math.cos(angle) * e.radius, y: e.y + Math.sin(angle) * e.radius,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    r: 11, damage: 16, pink, owner: 0, life: 260, hit: [],
  });
}

export function stepProjectile(w: World, b: Projectile): boolean {
  b.x += b.vx / 60;
  b.y += b.vy / 60;
  if (--b.life <= 0) return false;
  if (b.owner) {
    for (const e of w.enemies) {
      if (b.hit.includes(e.id) || !isTargetable(e) || dist(b.x, b.y, e.x, e.y) > b.r + e.radius) continue;
      b.hit.push(e.id);
      damageEnemy(w, e, b.damage, PLAYER.special.poise, w.players.find((p) => p.id === b.owner) ?? null);
    }
    return true;
  }
  for (const p of w.players) {
    if (!isStanding(p) || dist(b.x, b.y, p.x, p.y) > b.r + PLAYER.radius) continue;
    const from = { x: b.x - b.vx, y: b.y - b.vy };
    if (hitPlayer(w, p, { damage: b.damage, knock: 190, ...from, parryable: b.pink, enemy: 0 })) return false;
  }
  return true;
}
