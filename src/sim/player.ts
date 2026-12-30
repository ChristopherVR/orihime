import { BODY, GUNS, PLAYER, SHIP, SKIFF, STRIDER, WING, swingOf, weaponOf } from './data.ts';
import type { Derived } from './items.ts';
import { clamp, normalize } from './math.ts';
import { Btn, DT, type Craft, type Player, type PlayerInput, type PlayerState, type Profile } from './types.ts';
import { confine, DUEL_SPACE, inside, recoveryDirection, type Env } from './zone.ts';

/** Actions that can be buffered, in priority order. */
const ACTIONS = [Btn.Dodge, Btn.Parry, Btn.Special, Btn.Heavy, Btn.Attack, Btn.Heal];
const ALL = ACTIONS.reduce((a: number, b) => a | b, 0);

export function createPlayer(id: number, slot: number, profile: Profile, d: Derived, craft: Craft): Player {
  return {
    id, slot, name: profile.name, hero: profile.hero, craft, stats: { ...profile.stats }, scrap: profile.scrap, cores: profile.cores, d,
    x: 0, y: 0, vx: 0, vy: 0, dx: 1, dy: 0, kx: 0, ky: 0,
    state: 'free', t: 0, combo: 0, swing: 0,
    hp: d.maxHp, stamina: d.maxStamina, staminaDelay: 0, flasks: d.flasks, meter: 0, heat: 0, jam: false, cool: 0, cool2: 0, jumpCool: 0,
    iframes: 0, moving: false, fire: 0, queued: 0, queuedT: 0, prevButtons: 0, lastSeq: 0, room: -1, bleed: 0, revive: 0, grace: 0, pending: null,
  };
}

export function setState(p: Player, state: PlayerState): void {
  p.state = state;
  if (state==='dodge') p.evaded=false;
  p.t = 0;
}

export const rollOf = (p: Player) => ({ ship: SHIP.burn, wing: WING.roll, strider: STRIDER.leap, skiff: SKIFF.dash, foot: PLAYER.dodge })[p.craft];
export const parryOf = (p: Player) => (p.craft === 'ship' ? SHIP.screen : PLAYER.parry);

/** Timings used by input prediction and by the weapon displays. */
export const primaryDelay = (p: Player) => {
  switch (p.craft) {
    case 'ship': return SHIP.battery.cool;
    case 'wing': return WING.guns.cool;
    case 'strider': return STRIDER.guns.cool;
    case 'skiff': return SKIFF.guns.cool;
    case 'foot': return GUNS[p.d.gunKind].cool;
  }
};
export const secondaryDelay = (p: Player) => {
  switch (p.craft) {
    case 'ship': return SHIP.missiles.cool;
    case 'wing': return WING.torpedo.cool;
    case 'strider': return STRIDER.rockets.cool;
    case 'skiff': return SKIFF.charge.cool;
    case 'foot': return 0;
  }
};
export const specialCost = (p: Player) => p.craft === 'ship' && p.d.cannon ? 100 : PLAYER.special.meter;
export const followThrough = (s: ReturnType<typeof swingOf>) => s.windup + s.active + Math.ceil(s.recover * .45);

export const isInvulnerable = (p: Player) =>
  p.iframes > 0 || (p.state === 'dodge' && p.t <= rollOf(p).iframes + (p.d.perks.includes('phase') ? 6 : 0)) || p.state === 'down' || p.state === 'dead';
export const isParrying = (p: Player) => p.state === 'parry' && p.t >= parryOf(p).from && p.t <= parryOf(p).to;
export const isStanding = (p: Player) => p.state !== 'down' && p.state !== 'dead';

function spend(p: Player, amount: number): void {
  p.stamina -= amount;
  p.staminaDelay = p.stamina <= 0 ? PLAYER.exhaustDelay : PLAYER.staminaDelay;
  if (p.stamina < 0) p.stamina = 0;
}

/** Try to start the buffered action. Souls rule: any stamina at all is enough to act. */
function startQueued(p: Player, input: PlayerInput, allowed: number): boolean {
  // A held light attack is considered only at the next legal swing. Never
  // store a synthetic tap. Releasing, tending a crewmate or an explicit
  // button press must be able to interrupt the chain right up to that tick.
  let q = p.queued & allowed;
  if (!p.queued && p.craft === 'foot' && (input.buttons & allowed & Btn.Attack)
      && !(input.buttons & (Btn.Thread | Btn.Interact | Btn.Heavy))) {
    const lights = weaponOf(p).light;
    const next = p.state === 'attack' ? (p.combo + 1) % lights.length : 0;
    // Reserve a sliver of stamina for manual evasion. A deliberate press
    // can still spend the last point, including on a finisher.
    if (p.stamina > lights[next]!.stamina) q = Btn.Attack;
  }
  if (!q) return false;
  const [mx, my] = normalize(input.mx, input.my);
  const [ax, ay] = normalize(input.ax, input.ay);
  const chain = p.state === 'attack' ? p.combo + 1 : 0;
  const foot = p.craft === 'foot';

  if (q === Btn.Heal) {
    if (p.flasks <= 0 || p.hp >= p.d.maxHp) return false;
    setState(p, 'heal');
  } else if (q === Btn.Special) {
    const cannon = p.craft === 'ship' && p.d.cannon;
    const need = specialCost(p);
    if (p.meter < need) return false;
    p.meter -= need;
    setState(p, cannon ? 'charge' : 'special');
  } else if (!foot && (q === Btn.Attack || q === Btn.Heavy)) {
    return false; // Craft fire from held buttons, not buffered swings.
  } else {
    if (p.stamina <= 0) return false;
    if (q === Btn.Dodge) {
      if (p.craft === 'strider') p.jumpCool = STRIDER.leap.cooldown;
      if (mx || my) [p.dx, p.dy] = [mx, my];
      spend(p, rollOf(p).stamina * p.d.roll);
      p.swing++;
      setState(p, 'dodge');
    } else if (q === Btn.Parry) {
      spend(p, parryOf(p).stamina);
      setState(p, 'parry');
    } else {
      p.combo = q === Btn.Heavy ? 0 : chain % weaponOf(p).light.length;
      p.swing++;
      setState(p, q === Btn.Heavy ? 'heavy' : 'attack');
      spend(p, swingOf(p).stamina);
    }
  }
  if (p.state !== 'dodge' && (ax || ay)) [p.dx, p.dy] = [ax, ay];
  p.queued = 0;
  p.queuedT = 0;
  return true;
}

function readButtons(p: Player, input: PlayerInput): void {
  const pressed = input.buttons & ~p.prevButtons;
  p.prevButtons = input.buttons;
  p.lastSeq = input.seq;
  // Discard early taps here so an unavailable leap cannot fire later or mask a deflect.
  const action = ACTIONS.find((b) => pressed & b && !(b === Btn.Dodge && p.craft === 'strider' && p.jumpCool > 0));
  if (action) [p.queued, p.queuedT] = [action, PLAYER.queue];
  else if (p.queuedT > 0 && --p.queuedT === 0) p.queued = 0;
}

/**
 * Advance one player by one input. Touches nothing but `p`, so the client can run the
 * very same function to predict its own players. Anything that affects others belongs in world.ts.
 */
export function stepPlayer(p: Player, input: PlayerInput, env: Env): void {
  if (p.jumpCool > 0) p.jumpCool--;
  readButtons(p, input);
  p.t++;
  p.fire = 0;
  if (p.iframes > 0) p.iframes--;
  if (p.cool > 0) p.cool--;
  if (p.cool2 > 0) p.cool2--;
  if (p.staminaDelay > 0) p.staminaDelay--;
  else if (p.state !== 'thread') p.stamina = Math.min(p.d.maxStamina, p.stamina + PLAYER.staminaRegen * p.d.regen * DT);
  if (p.state === 'dead') return;
  if (p.craft === 'foot') stepFoot(p, input, env);
  else stepCraft(p, input, env);
}

/** Tangent to a yielding opponent. A held movement key will still take
 * the player to the bridge, even in a head-on approach. */
function passBy(p:Player,at:{x:number;y:number},vx:number,vy:number):[number,number]{
  const x=p.x-at.x,y=p.y-at.y;
  const d=Math.hypot(x,y),speed=Math.hypot(vx,vy);
  const gap=DUEL_SPACE;
  if(d>175)return [vx,vy];
  // Let the stroke finish in place. Recover the spacing over a short
  // backwards step, without rotating the remaining lunge round her.
  if(d<gap && (speed<.01 || p.state==='attack' || p.state==='heavy')){
    const [nx,ny]=recoveryDirection(p,at);
    const ax=gap*nx-x,ay=gap*ny-y;
    const gain=Math.min(12,212/Math.max(.01,Math.hypot(ax,ay)));
    return [ax*gain,ay*gain];
  }
  if(speed<.01 || d<.01 || x*vx+y*vy>=0)return [vx,vy];
  const lateral=(y*vx-x*vy)/speed;
  if(Math.abs(lateral)>=gap)return [vx,vy];
  // Ties go to opposite sides for two local players.
  const sign=Math.abs(lateral)<.01?(p.slot%2?-1:1):Math.sign(lateral);
  const arc=sign*(Math.asin(Math.min(1,gap/d))-Math.asin(Math.min(1,Math.abs(lateral)/d)));
  const c=Math.cos(arc),s=Math.sin(arc);
  return [vx*c-vy*s,vy*c+vx*s];
}

function move(p: Player, env: Env, vx: number, vy: number, r: number): void {
  p.kx *= 0.86;
  p.ky *= 0.86;
  const locked = env.active >= 0 && p.room === env.active ? env.stage.rooms[env.active]!.area : null;
  vx+=p.kx;
  vy+=p.ky;
  if(env.kneeling)[vx,vy]=passBy(p,env.kneeling,vx,vy);
  [p.x, p.y] = confine(env, p.x + vx * DT, p.y + vy * DT, r, locked);
  if (locked) return;
  // Crossing into an encounter is one-way while it is on.
  p.room = env.stage.rooms.findIndex((m) => inside(m.area, p.x, p.y, 48));
}

function stepFoot(p: Player, input: PlayerInput, env: Env): void {
  const [mx, my] = normalize(input.mx, input.my);
  const throttle = Math.min(1, Math.hypot(input.mx, input.my));
  const [ax, ay] = normalize(input.ax, input.ay);
  let vx = 0;
  let vy = 0;
  let walk = 0;

  p.heat = Math.max(0, p.heat - PLAYER.cooling * (p.d.perks.includes('coldgun') ? 2 : 1) * (p.jam ? 0.8 : 1) * DT);
  if (p.jam && p.heat <= 0) p.jam = false;

  switch (p.state) {
    case 'free':
      if (startQueued(p, input, ALL)) break;
      if (input.buttons & Btn.Thread && p.stamina > 0) {
        setState(p, 'thread');
        break;
      }
      walk = input.buttons & Btn.Interact ? 0.25 : 1;
      if (ax || ay) [p.dx, p.dy] = [ax, ay];
      else if (mx || my) [p.dx, p.dy] = [mx, my];
      if (input.buttons & Btn.Shoot) {
        walk *= 0.62;
        const g = GUNS[p.d.gunKind];
        if (p.cool === 0 && !p.jam) {
          p.fire = 1;
          p.cool = g.cool;
          p.heat += g.heat;
          if (p.heat >= 100) [p.heat, p.jam] = [100, true];
        }
      }
      break;
    case 'attack':
    case 'heavy': {
      const s = swingOf(p);
      const end = s.windup + s.active;
      if (p.t >= s.windup - 3 && p.t < end) [vx, vy] = [p.dx * s.lunge, p.dy * s.lunge];
      if (p.t >= end + s.recover) setState(p, 'free');
      else if (p.t >= followThrough(s)) startQueued(p, input, ALL & ~Btn.Heal);
      break;
    }
    case 'dodge': {
      const v = PLAYER.dodge.speed * (0.25 + 0.75 * (1 - p.t / PLAYER.dodge.ticks));
      [vx, vy] = [p.dx * v, p.dy * v];
      if (p.t >= PLAYER.dodge.ticks) setState(p, 'free');
      break;
    }
    case 'parry':
      if (p.t >= PLAYER.parry.ticks) setState(p, 'free');
      break;
    case 'heal':
      walk = 0.35;
      heal(p, PLAYER.heal.amount * p.d.heal);
      break;
    case 'special':
      if (p.t >= PLAYER.special.ticks) setState(p, 'free');
      break;
    case 'thread':
      walk = PLAYER.thread.slow;
      pull(p, input);
      if (mx || my) [p.dx, p.dy] = [mx, my];
      break;
    case 'hurt':
      if (p.t >= PLAYER.hurt.ticks) setState(p, 'free');
      break;
    case 'held':
      if (p.t >= PLAYER.held.ticks) setState(p, 'free');
      break;
    case 'down':
      walk = 0.16;
      break;
  }
  if (walk) [vx, vy] = [mx * throttle * p.d.speed * walk, my * throttle * p.d.speed * walk];
  p.moving = walk > 0 && throttle > 0.1;
  move(p, env, vx, vy, PLAYER.radius);
}

function heal(p: Player, amount: number): void {
  if (p.t === PLAYER.heal.at) {
    p.flasks--;
    p.hp = Math.min(p.d.maxHp, p.hp + Math.round(amount));
  }
  if (p.t >= PLAYER.heal.ticks) setState(p, 'free');
}

function pull(p: Player, input: PlayerInput): void {
  p.stamina = Math.max(0, p.stamina - PLAYER.thread.drain * DT);
  p.staminaDelay = PLAYER.staminaDelay;
  if (!(input.buttons & Btn.Thread) || p.stamina <= 0) setState(p, 'free');
  startQueued(p, input, ALL);
}

/** Ships, fighters, striders and skiffs: thrust, drift, and guns that fire while held. */
function stepCraft(p: Player, input: PlayerInput, env: Env): void {
  const ship = p.craft === 'ship';
  const c = ship ? SHIP : p.craft === 'strider' ? STRIDER : p.craft === 'skiff' ? SKIFF : WING;
  const [mx, my] = normalize(input.mx, input.my);
  const throttle = Math.min(1, Math.hypot(input.mx, input.my));
  const [ax, ay] = normalize(input.ax, input.ay);
  let thrust = 1;
  let guns = false;

  switch (p.state) {
    case 'free':
      if (startQueued(p, input, ALL)) break;
      if (input.buttons & Btn.Thread && p.stamina > 0) {
        setState(p, 'thread');
        break;
      }
      guns = true;
      break;
    case 'dodge': {
      const b = rollOf(p);
      p.vx = p.dx * b.speed * (1 - (p.t / b.ticks) * 0.55);
      p.vy = p.dy * b.speed * (1 - (p.t / b.ticks) * 0.55);
      thrust = 0;
      if (p.t >= b.ticks) setState(p, 'free');
      break;
    }
    case 'parry':
      thrust = 0.6;
      if (p.t >= parryOf(p).ticks) setState(p, 'free');
      break;
    case 'heal':
      thrust = 0.5;
      heal(p, p.d.maxHp * 0.34 * p.d.heal);
      break;
    case 'special':
      if (p.t >= PLAYER.special.ticks) setState(p, 'free');
      break;
    case 'thread':
      thrust = 0.75;
      pull(p, input);
      break;
    case 'charge':
      thrust = 0.22;
      if (p.t >= SHIP.charge) setState(p, 'beam');
      break;
    case 'beam':
      thrust = 0;
      if (p.t >= SHIP.beam) setState(p, 'free');
      break;
    case 'hurt':
      thrust = 0.5;
      if (p.t >= PLAYER.hurt.ticks) setState(p, 'free');
      break;
    case 'down':
      thrust = 0.1;
      break;
    case 'held':
      thrust = 0;
      if (p.t >= PLAYER.held.ticks) setState(p, 'free');
      break;
  }
  if (p.state !== 'dodge' && p.state !== 'beam') {
    if (ax || ay) {
      // The bow gun swings round slowly while it charges, so lining it up matters.
      const k = p.state === 'charge' ? 0.06 : 1;
      [p.dx, p.dy] = normalize(p.dx + (ax - p.dx) * k, p.dy + (ay - p.dy) * k);
      if (!p.dx && !p.dy) [p.dx, p.dy] = [ax, ay];
    } else if ((mx || my) && p.state !== 'charge') [p.dx, p.dy] = [mx, my];
  }
  if (guns) {
    if (input.buttons & (Btn.Attack | Btn.Shoot) && p.cool === 0) {
      p.fire = 1;
      p.cool = primaryDelay(p);
    } else if (input.buttons & Btn.Heavy && p.cool2 === 0) {
      p.fire = 2;
      p.cool2 = secondaryDelay(p);
    }
  }
  if (thrust) {
    p.vx += mx * throttle * c.accel * thrust * DT;
    p.vy += my * throttle * c.accel * thrust * DT;
  }
  p.vx *= c.drag;
  p.vy *= c.drag;
  if (p.state !== 'dodge') {
    const v = Math.hypot(p.vx, p.vy);
    const top = p.d.speed;
    if (v > top) {
      const k = Math.max(top, v * 0.95) / v;
      p.vx *= k;
      p.vy *= k;
    }
  }
  p.moving = throttle > 0.1;
  // Doorways were cut for people: a Strider ducks a little.
  move(p, env, p.vx, p.vy, p.craft === 'strider' ? 27 : BODY[p.craft]);
  p.heat = clamp(p.heat - 20 * DT, 0, 100);
}
