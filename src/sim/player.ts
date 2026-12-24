import { HEROES, PLAYER, maxHp, maxStamina, swingOf } from './data.ts';
import { normalize } from './math.ts';
import { Btn, DT, type Player, type PlayerInput, type PlayerState, type Profile } from './types.ts';
import { confine, type Zone } from './zone.ts';

export interface PlayerEnv {
  zone: Zone;
  /** The fog gate is shut: anyone in the arena stays there. */
  sealed: boolean;
}

/** Actions that can be buffered, in priority order. */
const ACTIONS = [Btn.Dodge, Btn.Parry, Btn.Special, Btn.Heavy, Btn.Attack, Btn.Heal];

export function createPlayer(id: number, slot: number, profile: Profile, x: number, y: number): Player {
  return {
    id, slot, name: profile.name, hero: profile.hero, stats: { ...profile.stats }, buttons: profile.buttons,
    x, y, dx: 0, dy: 1, kx: 0, ky: 0,
    state: 'free', t: 0, combo: 0, swing: 0,
    hp: maxHp(profile), stamina: maxStamina(profile), staminaDelay: 0,
    flasks: PLAYER.heal.flasks, meter: 0, iframes: 0, moving: false,
    queued: 0, queuedT: 0, prevButtons: 0, lastSeq: 0, inArena: false,
    bleed: 0, revive: 0, grace: 0, pending: null,
  };
}

export function setState(p: Player, state: PlayerState): void {
  p.state = state;
  p.t = 0;
}

export const isInvulnerable = (p: Player) =>
  p.iframes > 0 || (p.state === 'dodge' && p.t <= PLAYER.dodge.iframes) || p.state === 'down' || p.state === 'dead';

export const isParrying = (p: Player) =>
  p.state === 'parry' && p.t >= PLAYER.parry.from && p.t <= PLAYER.parry.to;

export const isStanding = (p: Player) => p.state !== 'down' && p.state !== 'dead';

function spend(p: Player, amount: number): void {
  p.stamina -= amount;
  p.staminaDelay = p.stamina <= 0 ? PLAYER.exhaustDelay : PLAYER.staminaDelay;
  if (p.stamina < 0) p.stamina = 0;
}

/** Try to start the buffered action. Souls rule: any stamina at all is enough to act. */
function startQueued(p: Player, input: PlayerInput, allowed: number): boolean {
  const q = p.queued & allowed;
  if (!q) return false;
  const [mx, my] = normalize(input.mx, input.my);
  const [ax, ay] = normalize(input.ax, input.ay);
  const chain = p.state === 'attack' ? p.combo + 1 : 0;

  if (q === Btn.Heal) {
    if (p.flasks <= 0 || p.hp >= maxHp(p)) return false;
    setState(p, 'heal');
  } else if (q === Btn.Special) {
    if (p.meter < PLAYER.special.meter) return false;
    p.meter -= PLAYER.special.meter;
    setState(p, 'special');
  } else {
    if (p.stamina <= 0) return false;
    if (q === Btn.Dodge) {
      if (mx || my) {
        p.dx = mx;
        p.dy = my;
      }
      spend(p, PLAYER.dodge.stamina);
      setState(p, 'dodge');
    } else if (q === Btn.Parry) {
      spend(p, PLAYER.parry.stamina);
      setState(p, 'parry');
    } else {
      p.combo = q === Btn.Heavy ? 0 : chain % HEROES[p.hero].light.length;
      p.swing++;
      setState(p, q === Btn.Heavy ? 'heavy' : 'attack');
      spend(p, swingOf(p).stamina);
    }
  }
  if (p.state !== 'dodge' && (ax || ay)) {
    p.dx = ax;
    p.dy = ay;
  }
  p.queued = 0;
  p.queuedT = 0;
  return true;
}

/**
 * Advance one player by one input. Touches nothing but `p`, so the client can run the
 * very same function to predict its own players. Anything that affects others belongs in world.ts.
 */
export function stepPlayer(p: Player, input: PlayerInput, env: PlayerEnv): void {
  const pressed = input.buttons & ~p.prevButtons;
  p.prevButtons = input.buttons;
  p.lastSeq = input.seq;
  p.t++;
  if (p.iframes > 0) p.iframes--;

  const action = ACTIONS.find((b) => pressed & b);
  if (action) {
    p.queued = action;
    p.queuedT = PLAYER.queue;
  } else if (p.queuedT > 0 && --p.queuedT === 0) {
    p.queued = 0;
  }

  if (p.staminaDelay > 0) p.staminaDelay--;
  else if (p.state !== 'thread') p.stamina = Math.min(maxStamina(p), p.stamina + PLAYER.staminaRegen * DT);

  const [mx, my] = normalize(input.mx, input.my);
  const throttle = Math.min(1, Math.hypot(input.mx, input.my));
  const [ax, ay] = normalize(input.ax, input.ay);
  const base = HEROES[p.hero].speed;
  let vx = 0;
  let vy = 0;
  let walk = 0;

  const all = ACTIONS.reduce((a: number, b) => a | b, 0);
  switch (p.state) {
    case 'free':
      if (startQueued(p, input, all)) break;
      if (input.buttons & Btn.Thread && p.stamina > 0) {
        setState(p, 'thread');
        break;
      }
      walk = input.buttons & Btn.Interact ? 0.25 : 1;
      if (ax || ay) {
        p.dx = ax;
        p.dy = ay;
      } else if (mx || my) {
        p.dx = mx;
        p.dy = my;
      }
      break;
    case 'attack':
    case 'heavy': {
      const s = swingOf(p);
      const end = s.windup + s.active;
      if (p.t >= s.windup - 3 && p.t < end) {
        vx = p.dx * s.lunge;
        vy = p.dy * s.lunge;
      }
      if (p.t >= end + s.recover) setState(p, 'free');
      else if (p.t >= end + s.recover * 0.45) startQueued(p, input, all & ~Btn.Heal);
      break;
    }
    case 'dodge': {
      const k = 1 - p.t / PLAYER.dodge.ticks;
      vx = p.dx * PLAYER.dodge.speed * (0.25 + 0.75 * k);
      vy = p.dy * PLAYER.dodge.speed * (0.25 + 0.75 * k);
      if (p.t >= PLAYER.dodge.ticks) setState(p, 'free');
      break;
    }
    case 'parry':
      if (p.t >= PLAYER.parry.ticks) setState(p, 'free');
      break;
    case 'heal':
      walk = 0.35;
      if (p.t === PLAYER.heal.at) {
        p.flasks--;
        p.hp = Math.min(maxHp(p), p.hp + PLAYER.heal.amount);
      }
      if (p.t >= PLAYER.heal.ticks) setState(p, 'free');
      break;
    case 'special':
      if (p.t >= PLAYER.special.ticks) setState(p, 'free');
      break;
    case 'thread':
      walk = PLAYER.thread.slow;
      p.stamina = Math.max(0, p.stamina - PLAYER.thread.drain * DT);
      p.staminaDelay = PLAYER.staminaDelay;
      if (mx || my) {
        p.dx = mx;
        p.dy = my;
      }
      if (!(input.buttons & Btn.Thread) || p.stamina <= 0) setState(p, 'free');
      startQueued(p, input, all);
      break;
    case 'hurt':
      if (p.t >= PLAYER.hurt.ticks) setState(p, 'free');
      break;
    case 'down':
      walk = 0.16;
      break;
    case 'dead':
      return;
  }

  if (walk) {
    vx = mx * throttle * base * walk;
    vy = my * throttle * base * walk;
  }
  p.moving = walk > 0 && throttle > 0.1;
  p.kx *= 0.86;
  p.ky *= 0.86;
  const a = env.zone.arena;
  [p.x, p.y] = confine(
    env.zone,
    p.x + (vx + p.kx) * DT,
    p.y + (vy + p.ky) * DT,
    PLAYER.radius,
    env.sealed && p.inArena,
  );
  // Crossing the gate is one-way while a fight is on.
  p.inArena = Math.hypot(p.x - a.x, p.y - a.y) < a.r - 50 || (env.sealed && p.inArena);
}
