import { damageEnemy, emit, hitPlayer, isTargetable, resolveSwing, setEnemy, stepPending, stepProjectile } from './combat.ts';
import { BARON, LINT, MAX_STAT, PLAYER, STATS, levelCost, maxHp, maxStamina } from './data.ts';
import { snareBaron, stepBaron } from './enemies/baron.ts';
import { stepLint } from './enemies/lint.ts';
import { dist, segmentDistance } from './math.ts';
import { createPlayer, isInvulnerable, isStanding, setState, stepPlayer, type PlayerEnv } from './player.ts';
import { Btn, DT, MAX_PLAYERS, type Enemy, type EnemyKind, type Player, type PlayerInput, type Profile, type World } from './types.ts';
import { SEWING_ROOM } from './zone.ts';

export const ZONE = SEWING_ROOM;
export const LAMP_RANGE = 120;
const WIPE_TICKS = 260;

export const envOf = (fight: World['fight']): PlayerEnv => ({ zone: ZONE, sealed: fight === 'active' });
export const nearLamp = (p: { x: number; y: number }) => dist(p.x, p.y, ZONE.lamp.x, ZONE.lamp.y) < LAMP_RANGE;

function createEnemy(w: World, kind: EnemyKind, x: number, y: number): Enemy {
  const def = kind === 'baron' ? BARON : LINT;
  return {
    id: w.nextId++, kind, x, y, z: 0, dx: 0, dy: 1,
    hp: def.hp, maxHp: def.hp, poise: def.poise, maxPoise: def.poise, poiseDelay: 0,
    state: 'sleep', t: 0, stun: 0, move: '', phase: 1, target: 0, bound: 0, radius: def.radius,
    homeX: x, homeY: y, tx: 0, ty: 0, pause: 30,
    mem: { swings: {}, struck: [], cooldowns: {}, threat: {} },
  };
}

function populate(w: World): void {
  w.enemies = ZONE.lint.map((s) => createEnemy(w, 'lint', s.x, s.y));
  if (w.fight !== 'won') w.enemies.push(createEnemy(w, 'baron', ZONE.arena.x, ZONE.arena.y - 180));
  w.projectiles = [];
  w.rings = [];
}

export function createWorld(seed: number): World {
  const w: World = {
    tick: 0, rng: seed | 0, nextId: 1, players: [], enemies: [], projectiles: [], rings: [], graves: [],
    fight: 'none', loop: 0, wipe: 0, events: [],
  };
  populate(w);
  return w;
}

export function addPlayer(w: World, profile: Profile): Player | null {
  if (w.players.length >= MAX_PLAYERS) return null;
  let slot = 0;
  while (w.players.some((p) => p.slot === slot)) slot++;
  const s = ZONE.spawns[slot]!;
  const p = createPlayer(w.nextId++, slot, profile, s.x, s.y);
  w.players.push(p);
  return p;
}

export function removePlayer(w: World, id: number): void {
  w.players = w.players.filter((p) => p.id !== id);
  w.graves = w.graves.filter((g) => g.player !== id);
}

function restore(p: Player): void {
  setState(p, 'free');
  p.hp = maxHp(p);
  p.stamina = maxStamina(p);
  p.flasks = PLAYER.heal.flasks;
  p.pending = null;
  p.kx = p.ky = 0;
  p.iframes = 30;
}

/** Sit at the lamp: everyone is mended, and so is everything that wants to unravel them. */
function rest(w: World): void {
  if (w.fight === 'won') w.fight = 'none';
  for (const p of w.players) {
    const fallen = !isStanding(p);
    restore(p);
    if (fallen) sendHome(p);
  }
  populate(w);
  emit(w, { e: 'rest' });
}

function sendHome(p: Player): void {
  const s = ZONE.spawns[p.slot]!;
  p.x = s.x;
  p.y = s.y;
  p.inArena = false;
}

function stepLamp(w: World, p: Player, before: number, input: PlayerInput): void {
  if (w.fight === 'active' || p.state !== 'free' || !nearLamp(p)) return;
  const pressed = input.buttons & ~before;
  if (pressed & Btn.Interact) rest(w);
  const bits = { vigor: Btn.Vigor, grit: Btn.Grit, edge: Btn.Edge };
  for (const stat of STATS) {
    const cost = levelCost(p.stats);
    if (!(pressed & bits[stat]) || p.buttons < cost || p.stats[stat] >= MAX_STAT) continue;
    p.buttons -= cost;
    p.stats[stat]++;
    p.hp = maxHp(p);
    p.stamina = maxStamina(p);
    emit(w, { e: 'levelup', x: p.x, y: p.y, who: p.id });
  }
}

/** Co-op signature: two players holding Thread pull a taut line that trips whatever it crosses. */
export function* tautThreads(players: Player[]): Generator<[Player, Player]> {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i]!;
      const b = players[j]!;
      if (a.state === 'thread' && b.state === 'thread' && dist(a.x, a.y, b.x, b.y) <= PLAYER.thread.range) yield [a, b];
    }
  }
}

function stepThreads(w: World): void {
  for (const e of w.enemies) if (e.bound > 0) e.bound--;
  for (const [a, b] of tautThreads(w.players)) {
    for (const e of w.enemies) {
      if (!isTargetable(e) || segmentDistance(e.x, e.y, a.x, a.y, b.x, b.y) > e.radius + 6) continue;
      if (e.kind === 'baron') {
        snareBaron(w, e, PLAYER.thread.poise);
      } else {
        // Small fry just get garrotted.
        e.bound = 8;
        if (w.tick % 12 === 0) damageEnemy(w, e, 6, 8, a);
      }
    }
  }
}

function stepRevives(w: World): void {
  for (const p of w.players) {
    if (p.state !== 'down') continue;
    const medics = w.players.filter(
      (o) => o.state === 'free' && o.prevButtons & Btn.Interact && dist(o.x, o.y, p.x, p.y) < PLAYER.revive.range,
    ).length;
    p.revive = medics ? p.revive + medics : Math.max(0, p.revive - 0.5);
    if (!medics) p.bleed--;
    if (p.revive >= PLAYER.revive.ticks) {
      setState(p, 'free');
      p.hp = Math.round(maxHp(p) * PLAYER.revive.hp);
      p.iframes = 80;
      p.revive = 0;
      emit(w, { e: 'revived', x: p.x, y: p.y, who: p.id });
    } else if (p.bleed <= 0) {
      setState(p, 'dead');
    }
  }
}

function stepFight(w: World): void {
  const boss = w.enemies.find((e) => e.kind === 'baron');
  if (w.fight === 'none' && boss && w.players.some((p) => isStanding(p) && p.inArena)) {
    w.fight = 'active';
    boss.maxHp = Math.round(BARON.hp * (1 + BARON.coopHp * (w.players.length - 1)) * (1 + BARON.loopHp * w.loop));
    boss.hp = boss.maxHp;
    boss.poise = boss.maxPoise = Math.round(BARON.poise * (1 + BARON.coopPoise * (w.players.length - 1)));
    setEnemy(boss, 'wake');
    emit(w, { e: 'fight' });
  }
}

function reap(w: World): void {
  for (const e of w.enemies) {
    if (e.hp > 0 || e.state === 'dead') continue;
    setEnemy(e, 'dead');
    e.z = 0;
    const bounty = e.kind === 'baron' ? BARON.buttons * (1 + w.loop) : LINT.buttons;
    // Full bounty for everyone: co-op should never mean competing for loot.
    for (const p of w.players) p.buttons += bounty;
    emit(w, { e: 'poof', x: e.x, y: e.y });
    if (e.kind === 'baron') {
      w.fight = 'won';
      w.loop++;
      w.projectiles = w.projectiles.filter((b) => b.owner);
      w.rings = [];
      for (const p of w.players) {
        if (!isStanding(p)) {
          setState(p, 'free');
          p.hp = Math.round(maxHp(p) * PLAYER.revive.hp);
          p.iframes = 80;
        }
      }
      emit(w, { e: 'victory' });
    }
  }
  w.enemies = w.enemies.filter((e) => e.state !== 'dead' || e.t < (e.kind === 'baron' ? 1e9 : 1));
}

function stepWipe(w: World): void {
  if (!w.players.length || w.players.some(isStanding)) {
    w.wipe = 0;
    return;
  }
  if (w.wipe++ === 0) emit(w, { e: 'wipe' });
  if (w.wipe < WIPE_TICKS) return;
  w.wipe = 0;
  if (w.fight === 'active') w.fight = 'none';
  // Souls tax: drop everything where you fell. Fail to fetch it and the old pile is gone.
  w.graves = w.players
    .filter((p) => p.buttons > 0)
    .map((p) => ({ id: w.nextId++, player: p.id, x: p.x, y: p.y, amount: p.buttons }));
  for (const p of w.players) {
    p.buttons = 0;
    sendHome(p);
    restore(p);
  }
  populate(w);
}

/**
 * Advance the world one tick. A player may have 0..n inputs queued: the server feeds however
 * many arrived, and each one moves that player exactly one step, matching their prediction.
 */
export function stepWorld(w: World, inputs: Map<number, PlayerInput[]>): void {
  w.tick++;
  const env = envOf(w.fight);
  for (const p of w.players) {
    for (const input of inputs.get(p.id) ?? []) {
      const before = p.prevButtons;
      stepPlayer(p, input, env);
      resolveSwing(w, p);
      stepLamp(w, p, before, input);
    }
    stepPending(w, p);
  }

  stepThreads(w);
  for (const e of w.enemies) (e.kind === 'baron' ? stepBaron : stepLint)(w, e, ZONE);
  w.projectiles = w.projectiles.filter((b) => stepProjectile(w, b));

  w.rings = w.rings.filter((r) => {
    if (r.delay > 0) {
      r.delay--;
      return true;
    }
    r.r += r.speed * DT;
    for (const p of w.players) {
      if (r.struck.includes(p.id) || isInvulnerable(p)) continue;
      if (Math.abs(dist(p.x, p.y, r.x, r.y) - r.r) > 20) continue;
      if (hitPlayer(w, p, { damage: r.damage, knock: 300, x: r.x, y: r.y, parryable: false, enemy: 0 })) r.struck.push(p.id);
    }
    return r.r < r.max;
  });

  w.graves = w.graves.filter((g) => {
    const p = w.players.find((o) => o.id === g.player);
    if (!p || !isStanding(p) || dist(p.x, p.y, g.x, g.y) > 45) return true;
    p.buttons += g.amount;
    emit(w, { e: 'pickup', x: g.x, y: g.y });
    return false;
  });

  stepRevives(w);
  reap(w);
  stepFight(w);
  stepWipe(w);
}
