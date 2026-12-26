import { BODY, ENEMIES, GUNS, LAMP, PLAYER, ROCK, SHIP, SKIFF, STEALTH, STRIDER, WING, isBoss, onGround, swingOf } from './data.ts';
import { scaleOf, type Scale } from './difficulty.ts';
import { angleDiff, clamp, dist, inArc, normalize, segmentDistance } from './math.ts';
import { isInvulnerable, isParrying, isStanding, setState } from './player.ts';
import { ERRAND_IDS, errandOf, isOpen, type Deed } from './errands.ts';
import { STAGES } from './stages.ts';
import type { Enemy, GameEvent, Hazard, Hit, Player, Projectile, ShotKind, World } from './types.ts';
import { bodyDistance, envOf, playerDistance } from './zone.ts';

export const emit = (w: World, e: GameEvent) => void w.events.push(e);

/** mulberry32. All randomness goes through here so a world replays from its seed. */
export function random(w: World): number {
  w.rng = (w.rng + 0x6d2b79f5) | 0;
  let t = w.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (w: World, a: number, b: number) => a + random(w) * (b - a);
export const scale = (w: World): Scale => scaleOf(w.campaign, STAGES[w.stage].level, w.players.length);

export const setEnemy = (e: Enemy, state: Enemy['state'], move = e.move) => {
  e.state = state;
  e.move = move;
  e.t = 0;
};
export const isTargetable = (e: Enemy) => e.state !== 'dead' && e.state !== 'wake' && e.state !== 'roar' && e.z < 40 && e.z > -20;
export const facing = (e: Enemy) => Math.atan2(e.dy, e.dx);

/** Something happened that an errand may be counting. */
export function deed(w: World, kind: Deed): void {
  for (const id of ERRAND_IDS) {
    const q = errandOf(id);
    if (q.deed !== kind || (q.at && q.at !== w.stage) || !isOpen(w.campaign, id)) continue;
    const n = (w.campaign.errands[id] ?? 0) + 1;
    w.campaign.errands[id] = n;
    emit(w, { e: 'errand', id, n });
  }
}

// ---------------------------------------------------------------- rocks

/** Asteroids chip, crack and finally come apart, whoever is shooting. */
export function damageRock(w: World, i: number, damage: number, x: number, y: number): void {
  const left = w.rocks[i];
  if (!left) return;
  const p = STAGES[w.stage].props[i]!;
  w.rocks[i] = Math.max(0, Math.round(left - damage));
  if (w.rocks[i]) return emit(w, { e: 'chip', x, y, i, n: Math.round(damage) });
  w.broken |= 1 << i;
  emit(w, { e: 'shatter', x: p.x, y: p.y, r: p.r, i });
  for (const o of w.players) o.scrap += ROCK.scrap + STAGES[w.stage].level * 3;
  deed(w, 'rocks');
  // The pieces go everywhere: a good way to deal with a flight of fighters hiding behind one.
  for (const e of w.enemies) if (isTargetable(e) && !ENEMIES[e.kind].half && !e.parent && dist(e.x, e.y, p.x, p.y) < p.r + ROCK.burst + e.radius) damageEnemy(w, e, ROCK.damage, 20, null, p);
}
/** Everything solid a straight line passes within `r` of. */
const along = (w: World, x: number, y: number, tx: number, ty: number, r: number) => envOf(w).solid.filter((p) => segmentDistance(p.x, p.y, x, y, tx, ty) < p.r * 0.85 + r);

// ---------------------------------------------------------------- players hurt enemies

/** Blows that land on armor do next to nothing. */
function guarded(w: World, e: Enemy, fromX: number, fromY: number): boolean {
  if (e.kind === 'shield' && (e.state === 'stalk' || e.state === 'windup' || e.state === 'sleep') && e.bound === 0) {
    return Math.abs(angleDiff(facing(e), Math.atan2(fromY - e.y, fromX - e.x))) < 1.1;
  }
  return e.kind === 'carrion' && w.enemies.some((o) => o.parent === e.id && o.state !== 'dead');
}

/** Is anybody's lamp on it? */
export const isLit = (players: Player[], e: { x: number; y: number }) => players.some((p) => {
  if (!isStanding(p)) return false;
  const d = dist(p.x, p.y, e.x, e.y);
  return d < LAMP.close || (d < LAMP.reach && Math.abs(angleDiff(Math.atan2(p.dy, p.dx), Math.atan2(e.y - p.y, e.x - p.x))) < LAMP.half);
});

/** Wake everybody who was not looking. */
export function alarm(w: World, x: number, y: number, range: number): void {
  let any = false;
  for (const e of w.enemies) {
    if (e.state !== 'sleep' || (dist(e.x, e.y, x, y) > range && !(w.active >= 0 && e.room === w.active))) continue;
    setEnemy(e, 'stalk');
    e.pause = 0;
    any = true;
  }
  if (!any) return;
  if (w.active >= 0) w.alarm = true;
  if (w.stage === 'nightforge') radio(w, 'forgeAlarm');
  emit(w, { e: 'alarm', x, y });
}

export function damageEnemy(w: World, e: Enemy, damage: number, poise: number, by: Player | null, from: { x: number; y: number }): void {
  if (w.siege && isBoss(e.kind)) {
    // Nothing anybody has will mark her.
    if (by) by.meter = Math.min(100, by.meter + damage * 0.02);
    return emit(w, { e: 'block', x: (e.x + from.x) / 2, y: (e.y + from.y) / 2 });
  }
  const rule = STAGES[w.stage].rule;
  const knife = rule === 'stealth' && e.state === 'sleep';
  const block = !knife && (guarded(w, e, from.x, from.y) || (rule === 'dark' && e.kind === 'wraith' && !isLit(w.players, e)));
  if (e.state === 'sleep' && !knife) setEnemy(e, 'stalk');
  const boss = !!ENEMIES[e.kind].boss;
  const crit = knife || (e.state === 'stagger' && boss) || (!!by && random(w) < by.d.crit);
  const dealt = Math.max(1, Math.round(damage * (knife ? STEALTH.knife : crit ? 1.5 : 1) * (block ? 0.12 : 1)));
  e.hp = Math.max(0, e.hp - dealt);
  if (by) {
    e.mem.threat[by.id] = (e.mem.threat[by.id] ?? 0) + dealt;
    by.meter = Math.min(100, by.meter + dealt * (by.craft === 'ship' ? 0.055 : 0.09) * by.d.meter);
    // Fighters feed the ship's cannon too: everyone's shooting brings it closer.
    const ship = by.craft === 'wing' ? w.players.find((p) => p.craft === 'ship') : undefined;
    if (ship) ship.meter = Math.min(100, ship.meter + dealt * 0.04 * ship.d.meter);
    if (by.d.leech && by.hp > 0) by.hp = Math.min(by.d.maxHp, by.hp + dealt * by.d.leech);
  }
  emit(w, block ? { e: 'block', x: (e.x + from.x) / 2, y: (e.y + from.y) / 2 } : { e: 'hit', x: from.x + (e.x - from.x) * 0.7, y: from.y + (e.y - from.y) * 0.7, n: dealt, big: crit || dealt >= 40, id: e.id });
  if (knife && e.hp > 0) alarm(w, e.x, e.y, STEALTH.shout);
  if (e.hp > 0) damagePoise(w, e, poise * (by?.d.poise ?? 1) * (block ? 0.5 : 1));
}

export function damagePoise(w: World, e: Enemy, poise: number): void {
  if (e.state === 'stagger' || e.state === 'roar' || e.state === 'wake' || e.state === 'plead') return;
  e.poise -= poise;
  e.poiseDelay = 150;
  if (e.poise > 0) return;
  const tier = ENEMIES[e.kind].boss;
  e.poise = e.maxPoise;
  e.stun = tier === 'boss' ? 185 : tier ? 150 : 44;
  e.z = 0;
  setEnemy(e, 'stagger');
  if (tier) emit(w, { e: 'break', x: e.x, y: e.y });
}

const shot = (w: World, s: Omit<Projectile, 'id' | 'hit' | 'homing' | 'pierce' | 'pink'> & Partial<Projectile>) =>
  void w.shots.push({ homing: 0, pierce: false, pink: false, hit: [], id: w.nextId++, ...s });

/** Turn what stepPlayer asked for into things that affect the world. Called right after each step. */
export function resolvePlayer(w: World, p: Player): void {
  const a = Math.atan2(p.dy, p.dx);
  if (p.fire) fire(w, p, a);
  if (p.craft === 'skiff' && p.state === 'dodge') {
    // The bow does the talking.
    for (const e of w.enemies) {
      if (!isTargetable(e) || e.mem.swings[p.id] === p.swing || dist(e.x, e.y, p.x, p.y) > e.radius + SKIFF.radius + 14) continue;
      e.mem.swings[p.id] = p.swing;
      damageEnemy(w, e, SKIFF.ram.damage * p.d.gun, SKIFF.ram.poise, p, p);
      if (!ENEMIES[e.kind].heavy) [e.vx, e.vy] = [p.dx * 900, p.dy * 900];
    }
  }
  if (p.craft === 'ship' && p.state === 'dodge') {
    // Ten thousand tons at full burn does not go round things.
    for (const o of envOf(w).solid) if (w.rocks[o.i] && dist(o.x, o.y, p.x, p.y) < o.r + BODY.ship + 12) damageRock(w, o.i, 999, o.x, o.y);
  }
  if (p.craft === 'strider' && p.state === 'dodge' && p.t === STRIDER.leap.ticks - 1) {
    emit(w, { e: 'slam', x: p.x, y: p.y });
    for (const e of w.enemies) if (isTargetable(e) && dist(e.x, e.y, p.x, p.y) < STRIDER.stomp.radius + e.radius) damageEnemy(w, e, STRIDER.stomp.damage * p.d.gun, STRIDER.stomp.poise, p, p);
  }
  if (p.t === 0 && p.state === 'dodge') emit(w, { e: 'dodge', x: p.x, y: p.y, who: p.id });
  if (p.t === 0 && p.state === 'charge') emit(w, { e: 'charge', x: p.x, y: p.y, who: p.id });
  if (p.state === 'heal' && p.t === PLAYER.heal.at) {
    emit(w, { e: 'heal', x: p.x, y: p.y, who: p.id });
    if (p.d.perks.includes('medic')) {
      for (const o of w.players) if (o !== p && isStanding(o) && dist(o.x, o.y, p.x, p.y) < 220) o.hp = Math.min(o.d.maxHp, o.hp + 28 * p.d.heal);
    }
  }
  if (p.state === 'special' && p.t === PLAYER.special.at) special(w, p, a);
  if (p.state === 'beam' && p.t === 0) {
    const boost = p.d.gun * (1 + w.campaign.ship.cannon * 0.25);
    addHazard(w, { kind: 'beam', x: p.x, y: p.y, a, r: SHIP.beamWidth, len: SHIP.beamLen, damage: SHIP.beamDamage * boost, delay: 0, life: SHIP.beam, owner: p.id, from: p.id });
    emit(w, { e: 'cannon', x: p.x, y: p.y, who: p.id });
  }
  if (p.state !== 'attack' && p.state !== 'heavy') return;
  const s = swingOf(p);
  if (p.t < s.windup || p.t >= s.windup + s.active) return;
  if (p.t === s.windup) {
    emit(w, { e: 'swing', x: p.x, y: p.y, a, range: s.range, half: s.half, big: p.state === 'heavy', who: p.id });
    // Cutting a held friend loose counts as a swing well spent.
    for (const o of w.players) if (o.state === 'held' && dist(o.x, o.y, p.x, p.y) < s.range + 40) free(w, o);
  }
  for (const e of w.enemies) {
    if (!isTargetable(e) || e.mem.swings[p.id] === p.swing) continue;
    if (!inArc(p.x, p.y, a, s.range, s.half, e.x, e.y, e.radius)) continue;
    e.mem.swings[p.id] = p.swing;
    damageEnemy(w, e, s.damage * p.d.melee, s.poise, p, p);
    if (!ENEMIES[e.kind].heavy) {
      e.x += p.dx * 14;
      e.y += p.dy * 14;
    }
  }
}

export function free(w: World, p: Player): void {
  setState(p, 'free');
  p.iframes = 40;
  emit(w, { e: 'freed', x: p.x, y: p.y, who: p.id });
}

function fire(w: World, p: Player, a: number): void {
  const send = (kind: ShotKind, ang: number, speed: number, life: number, damage: number, poise: number, r: number, more: Partial<Projectile> = {}, ox = 0, oy = 0) =>
    shot(w, { kind, x: p.x + ox, y: p.y + oy, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r, damage, poise, owner: p.id, life, ...more });
  let kind: ShotKind = 'slug';
  if (p.craft === 'foot') {
    const g = GUNS[p.d.gunKind];
    kind = g.shot;
    for (let i = 0; i < g.count; i++) {
      const off = g.count > 1 ? ((i / (g.count - 1)) * 2 - 1) * g.spread : (random(w) - 0.5) * 2 * g.spread;
      send(g.shot, a + off, g.speed, g.life, g.damage * p.d.gun, g.poise, 9, { pierce: !!g.pierce }, p.dx * 30, p.dy * 30);
    }
    // Gunfire carries.
    if (STAGES[w.stage].rule === 'stealth') alarm(w, p.x, p.y, STEALTH.shout);
    if (p.jam) emit(w, { e: 'jam', x: p.x, y: p.y, who: p.id });
  } else if (p.craft === 'strider') {
    const { guns, rockets } = STRIDER;
    kind = p.fire === 2 ? 'missile' : 'slug';
    if (p.fire === 2) for (let i = 0; i < rockets.count; i++) send('missile', a + (i - (rockets.count - 1) / 2) * 0.24, rockets.speed, rockets.life, rockets.damage * p.d.gun, 12, 13, { homing: 0.05 }, p.dx * 20, p.dy * 20);
    else for (const s of [-26, 26]) send('slug', a + (random(w) - 0.5) * 0.05, guns.speed, guns.life, guns.damage * p.d.gun, 2, 10, {}, -p.dy * s + p.dx * 34, p.dx * s + p.dy * 34);
  } else if (p.craft === 'skiff') {
    if (p.fire === 2) return addHazard(w, { kind: 'ring', x: p.x - p.dx * 30, y: p.y - p.dy * 30, r: 20, speed: 560, max: SKIFF.charge.radius, damage: SKIFF.charge.damage * p.d.gun, owner: p.id, delay: 26, life: 600 });
    for (const s of [-12, 12]) send('slug', a, SKIFF.guns.speed, SKIFF.guns.life, SKIFF.guns.damage * p.d.gun, 1.8, 9, {}, -p.dy * s + p.dx * 34, p.dx * s + p.dy * 34);
  } else if (p.craft === 'wing') {
    kind = p.fire === 2 ? 'missile' : 'slug';
    if (p.fire === 2) send('missile', a, WING.torpedo.speed, WING.torpedo.life, WING.torpedo.damage * p.d.gun, 26, 14, { homing: 0.055 });
    else for (const s of [-8, 8]) send('slug', a, WING.guns.speed, WING.guns.life, WING.guns.damage * p.d.gun, 1.4, 9, {}, -p.dy * s + p.dx * 20, p.dx * s + p.dy * 20);
  } else if (p.fire === 1) {
    kind = 'shell';
    // Three turrets along the spine converge on the aim point.
    for (const at of SHIP.battery.at[STAGES[w.stage].vessel ?? 'orihime']) {
      // The hull lies along the way she is going, or the way she is looking if she is not going anywhere.
      const ox = (Math.abs(p.vx) > 50 ? p.vx < 0 : p.dx < 0) ? -at : at;
      send('shell', Math.atan2(p.dy * SHIP.battery.meet, p.dx * SHIP.battery.meet - ox), SHIP.battery.speed, SHIP.battery.life, SHIP.battery.damage * p.d.gun, 9, 13, {}, ox);
    }
  } else {
    kind = 'missile';
    const n = SHIP.missiles.count + w.campaign.ship.missiles * 2;
    for (let i = 0; i < n; i++) {
      send('missile', a + (i - (n - 1) / 2) * 0.32, SHIP.missiles.speed, SHIP.missiles.life, SHIP.missiles.damage * p.d.gun, 8, 12, { homing: 0.07 }, 0, i % 2 ? 24 : -24);
    }
    p.cool2 = Math.round(SHIP.missiles.cool * (1 - w.campaign.ship.missiles * 0.07));
  }
  emit(w, { e: 'shoot', x: p.x, y: p.y, a, kind, who: p.id });
}

function special(w: World, p: Player, a: number): void {
  const power = Math.max(p.d.melee, p.d.gun);
  if (p.craft === 'ship') {
    const { count, damage, speed, life } = SHIP.salvo;
    emit(w, { e: 'special', x: p.x, y: p.y, who: p.id });
    for (let i = 0; i < count; i++) {
      const b = a + (i - (count - 1) / 2) * 0.17;
      shot(w, { kind: 'missile', x: p.x + (i - count / 2) * 14, y: p.y + (i % 2 ? 24 : -24), vx: Math.cos(b) * speed, vy: Math.sin(b) * speed, r: 13, damage: damage * p.d.gun, poise: 9, owner: p.id, life, homing: 0.08 });
    }
    return;
  }
  emit(w, { e: 'special', x: p.x, y: p.y, who: p.id });
  switch (p.hero) {
    case 'kaito':
      return shot(w, { kind: 'lance', x: p.x + p.dx * 40, y: p.y + p.dy * 40, vx: p.dx * 1100, vy: p.dy * 1100, r: 24, damage: 68 * power, poise: 30, owner: p.id, life: 80, pierce: true });
    case 'mira':
      addHazard(w, { kind: 'ring', x: p.x, y: p.y, r: 30, speed: 620, max: 300, damage: 52 * power, owner: p.id, life: 600 });
      return;
    case 'juno':
      for (let i = 0; i < 6; i++) {
        const b = a + (i - 2.5) * 0.4;
        shot(w, { kind: 'missile', x: p.x, y: p.y, vx: Math.cos(b) * 460, vy: Math.sin(b) * 460, r: 13, damage: 15 * power, poise: 7, owner: p.id, life: 130, homing: 0.09 });
      }
      return;
    case 'reyes':
      addHazard(w, { kind: 'pool', x: p.x, y: p.y, r: 170, damage: 9 * p.d.heal, owner: p.id, life: 360 });
  }
}

// ---------------------------------------------------------------- enemies hurt players

function reward(w: World, p: Player, enemyId: number): void {
  p.meter = Math.min(100, p.meter + PLAYER.parry.meter * p.d.meter);
  p.staminaDelay = 0;
  p.stamina = Math.min(p.d.maxStamina, p.stamina + 12);
  p.iframes = Math.max(p.iframes, 14);
  if (p.d.perks.includes('dawnlight')) p.hp = Math.min(p.d.maxHp, p.hp + 12);
  emit(w, { e: 'parry', x: p.x, y: p.y, who: p.id });
  deed(w, 'parries');
  const e = w.enemies.find((o) => o.id === enemyId);
  if (!e) return;
  damagePoise(w, e, PLAYER.parry.poise);
  if (p.d.perks.includes('riposte')) damageEnemy(w, e, 38 * p.d.melee, 0, p, p);
}

function land(w: World, p: Player, hit: Hit): void {
  p.pending = null;
  const taken = Math.max(1, Math.round(hit.damage * (1 - p.d.armor) * (p.state === 'charge' ? 1.25 : 1)));
  p.hp = Math.max(0, p.hp - taken);
  emit(w, { e: 'ouch', x: p.x, y: p.y, n: taken, who: p.id });
  if (p.hp <= 0 && p.d.perks.includes('laststand') && p.revive !== -1) {
    // `revive` doubles as "already refused to fall since the last rest".
    p.hp = Math.round(p.d.maxHp * 0.3);
    p.revive = -1;
    p.iframes = 90;
    return;
  }
  const [nx, ny] = normalize(p.x - hit.x, p.y - hit.y);
  if (p.craft !== 'ship' && p.craft !== 'strider') [p.kx, p.ky] = [nx * hit.knock, ny * hit.knock];
  if (p.hp > 0) {
    // Big ships shrug; people and fighters get knocked about.
    if (p.craft === 'foot') setState(p, 'hurt');
    p.iframes = { foot: PLAYER.hurt.iframes, wing: 26, skiff: 30, strider: 20, ship: 9 }[p.craft];
    if (p.craft === 'ship' && p.hp < p.d.maxHp * 0.3) radio(w, 'shipHurt');
    return;
  }
  // With nobody left standing there is no one to patch you up, so skip the crawl.
  const crawl = onGround(p.craft) && w.players.some((o) => o !== p && isStanding(o));
  setState(p, crawl ? 'down' : 'dead');
  p.bleed = p.craft === 'wing' ? WING.relaunch : PLAYER.bleed;
  p.revive = 0;
  if (crawl) radio(w, 'downed');
  if (p.craft !== 'foot') emit(w, { e: 'boom', x: p.x, y: p.y, r: p.craft === 'ship' ? 220 : 70 });
  emit(w, { e: 'down', x: p.x, y: p.y, who: p.id });
}

/** Returns true if the blow connected in any way (so projectiles know to vanish). */
export function hitPlayer(w: World, p: Player, hit: Hit): boolean {
  if (isParrying(p) && (hit.parryable || p.craft === 'ship')) {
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
  if (isParrying(p) && (h.parryable || p.craft === 'ship')) {
    p.pending = null;
    reward(w, p, h.enemy);
  } else if (isInvulnerable(p)) {
    p.pending = null;
    emit(w, { e: 'evade', x: p.x, y: p.y, who: p.id });
  } else if (--h.t <= 0) {
    land(w, p, h);
  }
}

export interface Strike {
  /** Multiplier on the enemy's own damage. */
  k: number;
  knock: number;
  pink?: boolean;
  hold?: boolean;
}

/** Hit every player in a pie slice, at most once per `e.mem.struck` reset. */
export function strikeArc(w: World, e: Enemy, range: number, half: number, s: Strike): void {
  const a = facing(e);
  for (const p of w.players) {
    if (e.mem.struck.includes(p.id) || !isStanding(p)) continue;
    if (!inArc(e.x, e.y, a, range, half, p.x, p.y, p.craft === 'ship' ? 60 : PLAYER.radius)) continue;
    const was = p.state;
    if (!hitPlayer(w, p, { damage: s.k * e.mem.damage, knock: s.knock, x: e.x, y: e.y, parryable: !!s.pink, enemy: e.id })) continue;
    e.mem.struck.push(p.id);
    if (s.hold && was !== 'parry' && isStanding(p) && !p.pending) {
      setState(p, 'held');
      p.kx = p.ky = 0;
      // Alone, you wriggle out quickly; with friends about, they should come and cut you loose.
      if (!w.players.some((o) => o !== p && isStanding(o))) p.t = PLAYER.held.ticks - 55;
      emit(w, { e: 'held', x: p.x, y: p.y, who: p.id });
    }
  }
}
export const strikeCircle = (w: World, e: Enemy, r: number, s: Strike) => strikeArc(w, e, r, Math.PI, s);

export function shoot(w: World, e: Enemy, angle: number, speed: number, o: Partial<Projectile> & { k?: number; ox?: number; oy?: number } = {}): void {
  const { k = 0.7, ox, oy, ...more } = o;
  const edge = ENEMIES[e.kind].half ? 0 : e.radius;
  shot(w, {
    kind: more.pink ? 'orb' : 'bolt', x: e.x + (ox ?? Math.cos(angle) * edge), y: e.y + (oy ?? Math.sin(angle) * edge),
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: more.pink ? 14 : 10, damage: k * e.mem.damage, poise: 0, owner: 0, life: 260, ...more,
  });
}

export function addHazard(w: World, h: Pick<Hazard, 'kind' | 'x' | 'y' | 'r' | 'damage'> & Partial<Hazard>): void {
  w.hazards.push({ id: w.nextId++, a: 0, len: 0, speed: 0, max: 0, delay: 0, warn: h.delay ?? 0, life: 1, owner: 0, from: 0, struck: [], ...h });
}

export function stepShot(w: World, b: Projectile): boolean {
  if (b.homing) {
    let best: { x: number; y: number } | null = null;
    let bestD = 900;
    const marks = b.owner ? w.enemies.filter(isTargetable) : w.players.filter(isStanding);
    for (const m of marks) {
      const d = dist(b.x, b.y, m.x, m.y);
      if (d < bestD && !b.hit.includes(m.id)) [best, bestD] = [m, d];
    }
    if (best) {
      const v = Math.hypot(b.vx, b.vy);
      const a = Math.atan2(b.vy, b.vx);
      const n = a + clamp(angleDiff(a, Math.atan2(best.y - b.y, best.x - b.x)), -b.homing, b.homing);
      [b.vx, b.vy] = [Math.cos(n) * v, Math.sin(n) * v];
    }
  }
  const [ox, oy] = [b.x, b.y];
  b.x += b.vx / 60;
  b.y += b.vy / 60;
  if (--b.life <= 0) return false;
  const wall = along(w, ox, oy, b.x, b.y, 0)[0];
  if (wall) {
    // Mark the near face, not wherever inside it the shot got to this tick.
    const [nx, ny] = normalize(ox - wall.x, oy - wall.y);
    const [x, y] = [wall.x + nx * wall.r * 0.85, wall.y + ny * wall.r * 0.85];
    if (w.rocks[wall.i]) damageRock(w, wall.i, b.damage * (b.owner ? 1 : 0.6), x, y);
    else emit(w, { e: 'block', x, y });
    return false;
  }

  if (b.owner) {
    const by = w.players.find((p) => p.id === b.owner) ?? null;
    for (const e of w.enemies) {
      if (b.hit.includes(e.id) || !isTargetable(e)) continue;
      // Fast shots are swept so they cannot jump over anything small.
      const near = ENEMIES[e.kind].half ? bodyDistance(e, b.x, b.y) : segmentDistance(e.x, e.y, ox, oy, b.x, b.y) - e.radius;
      if (near > b.r) continue;
      b.hit.push(e.id);
      damageEnemy(w, e, b.damage, b.poise, by, { x: ox, y: oy });
      if (b.pierce) continue;
      if (by?.d.perks.includes('ricochet') && b.hit.length === 1) {
        const next = w.enemies.filter((o) => o !== e && isTargetable(o) && dist(o.x, o.y, e.x, e.y) < 360)[0];
        if (next) {
          const v = Math.hypot(b.vx, b.vy);
          const [nx, ny] = normalize(next.x - b.x, next.y - b.y);
          [b.vx, b.vy, b.damage] = [nx * v, ny * v, b.damage * 0.7];
          return true;
        }
      }
      return false;
    }
    // Player fire can swat torpedoes.
    const torp = w.shots.find((t) => !t.owner && t.kind === 'torpedo' && dist(t.x, t.y, b.x, b.y) < t.r + b.r + 6);
    if (torp) {
      torp.life = 0;
      emit(w, { e: 'boom', x: torp.x, y: torp.y, r: 40 });
      return b.pierce;
    }
    return true;
  }
  for (const p of w.players) {
    if (!isStanding(p)) continue;
    if (p.craft === 'ship' && isParrying(p) && dist(b.x, b.y, p.x, p.y) < SHIP.screen.radius) {
      // The screen throws everything back where it came from.
      Object.assign(b, { owner: p.id, vx: -b.vx * 1.2, vy: -b.vy * 1.2, life: 120, homing: 0.03, damage: b.damage * 1.2, poise: 5, hit: [] });
      p.meter = Math.min(100, p.meter + 2.5 * p.d.meter);
      emit(w, { e: 'block', x: b.x, y: b.y });
      return true;
    }
    if (playerDistance(p, b.x, b.y) > b.r) continue;
    if (hitPlayer(w, p, { damage: b.damage, knock: 170, x: b.x - b.vx, y: b.y - b.vy, parryable: b.pink, enemy: 0 })) return false;
  }
  return true;
}

export function stepHazard(w: World, h: Hazard): boolean {
  if (h.from) {
    const src = h.owner ? w.players.find((p) => p.id === h.from) : w.enemies.find((e) => e.id === h.from && e.state !== 'dead' && e.state !== 'stagger');
    if (!src) return false;
    [h.x, h.y] = [src.x, src.y];
    if (h.owner) h.a = Math.atan2(src.dy, src.dx);
  }
  if (h.delay > 0) {
    h.delay--;
    if (h.kind === 'beam') h.a += h.speed * 0.25;
    if (h.delay === 0 && h.kind === 'blast') {
      emit(w, { e: 'boom', x: h.x, y: h.y, r: h.r });
      for (const p of along(w, h.x, h.y, h.x, h.y, h.r * 0.7)) damageRock(w, p.i, h.damage * 2, p.x, p.y);
    }
    return true;
  }
  if (h.owner) return friendlyHazard(w, h);
  const strike = (p: Player, x = h.x, y = h.y) => {
    if (hitPlayer(w, p, { damage: h.damage, knock: 260, x, y, parryable: false, enemy: 0 })) h.struck.push(p.id);
  };
  const able = w.players.filter((p) => isStanding(p) && !h.struck.includes(p.id));
  switch (h.kind) {
    case 'blast':
      for (const p of able) if (playerDistance(p, h.x, h.y) < h.r - (p.craft === 'foot' ? 14 : 0)) strike(p);
      return false;
    case 'ring':
      h.r += h.speed / 60;
      for (const p of able) if (!isInvulnerable(p) && Math.abs(dist(p.x, p.y, h.x, h.y) - h.r) < 20) strike(p);
      return h.r < h.max;
    case 'beam': {
      h.a += h.speed;
      const [ex, ey] = [h.x + Math.cos(h.a) * h.len, h.y + Math.sin(h.a) * h.len];
      for (const p of able) {
        const body = p.craft === 'ship' ? 40 : p.craft === 'wing' ? 12 : 16;
        if (segmentDistance(p.x, p.y, h.x, h.y, ex, ey) < h.r + body) strike(p, p.x - Math.cos(h.a) * 9, p.y - Math.sin(h.a) * 9);
      }
      if (h.life % 5 === 0) burn(w, h, ex, ey, h.damage * 1.5);
      // A spinning beam can come round again.
      if (h.life % 50 === 0) h.struck = [];
      return --h.life > 0;
    }
    case 'pool':
      if (h.life % 30 === 0) for (const p of able) if (dist(p.x, p.y, h.x, h.y) < h.r) hitPlayer(w, p, { damage: h.damage, knock: 0, x: h.x, y: h.y, parryable: false, enemy: 0 });
      return --h.life > 0;
  }
}

/** What a beam does to the rocks in its way: it does not stop for them. */
function burn(w: World, h: Hazard, ex: number, ey: number, damage: number): void {
  for (const p of along(w, h.x, h.y, ex, ey, h.r)) damageRock(w, p.i, damage, p.x - Math.cos(h.a) * p.r, p.y - Math.sin(h.a) * p.r);
}

function friendlyHazard(w: World, h: Hazard): boolean {
  const by = w.players.find((p) => p.id === h.owner) ?? null;
  if (h.kind === 'pool') {
    if (h.life % 20 === 0) for (const p of w.players) if (isStanding(p) && dist(p.x, p.y, h.x, h.y) < h.r) p.hp = Math.min(p.d.maxHp, p.hp + h.damage / 3);
    return --h.life > 0;
  }
  if (h.kind === 'ring') {
    h.r += h.speed / 60;
    for (const e of w.enemies) {
      if (h.struck.includes(e.id) || !isTargetable(e) || Math.abs(bodyDistance(e, h.x, h.y) + e.radius - h.r) > e.radius + 14) continue;
      h.struck.push(e.id);
      damageEnemy(w, e, h.damage, 46, by, h);
    }
    w.shots = w.shots.filter((b) => b.owner || Math.abs(dist(b.x, b.y, h.x, h.y) - h.r) > 24);
    return h.r < h.max;
  }
  const [ex, ey] = [h.x + Math.cos(h.a) * h.len, h.y + Math.sin(h.a) * h.len];
  for (const b of w.shots) if (!b.owner && segmentDistance(b.x, b.y, h.x, h.y, ex, ey) < h.r + b.r) b.life = 0;
  if (h.life % 5 === 0) {
    burn(w, h, ex, ey, h.damage);
    for (const e of w.enemies) {
      const half = ENEMIES[e.kind].half ?? 0;
      const near = Math.min(...[-half, 0, half].map((o) => segmentDistance(e.x + o, e.y, h.x, h.y, ex, ey)));
      if (isTargetable(e) && near < h.r + e.radius) damageEnemy(w, e, h.damage, 12, by, { x: e.x - Math.cos(h.a) * 30, y: e.y - Math.sin(h.a) * 30 });
    }
  }
  return --h.life > 0;
}

/** Play a voiced line once per mission. */
export function radio(w: World, id: World['said'][number]): void {
  if (w.said.includes(id)) return;
  w.said.push(id);
  emit(w, { e: 'radio', id });
}
