import { ENTRANCES, entranceAfter, pendingEntrance } from '../story/entrances.ts';
import { VOYAGE_END } from '../story/acts.ts';
import { BLUE_SIGNAL, RED_SIGNAL, isPassage, newPassage, stepPassage } from './passage.ts';
import { asksToSpeak, gathered, yieldedVane } from './parley.ts';
import { beside, districtSummary, reliefCells, TRANSFER_TICKS, wards } from './relief.ts';
import { quote, type Finish } from './plans.ts';
import { addHazard, alarm, between, damageEnemy, deed, emit, free, radio, random, resolvePlayer, scale, setEnemy, stepHazard, stepPending, stepShot, stepSupport, isTargetable } from './combat.ts';
import { BARRAGE, ROCK, SHIP, SIEGE, ENEMIES, PLAYER, STEALTH, STORM, isBoss, onGround } from './data.ts';
import { DIFFICULTIES } from './difficulty.ts';
import { stepBoss, snareBoss } from './enemies/bosses.ts';
import { stepGrunt } from './enemies/grunts.ts';
import { onSpawn, PARRY_LANDS } from './enemies/moves.ts';
import {
  BAG_SIZE, MAX_PART, MAX_PLUS, MAX_STAT, WORN, baseOf, derive, fits, levelCost, partCost, rollItem, salvageValue, upgradeCost,
  starterBag, type Item, type WornSlot,
} from './items.ts';
import { dist, segmentDistance } from './math.ts';
import { createPlayer, isStanding, setState, stepPlayer } from './player.ts';
import { CLEAN, FAIR, JUMP, newStitch, pull, stitchScore } from './jump.ts';
import { ORDER_TICKS, award, extract, newSortie, stepRescue, winningOrder, type Order, type Mission } from './rescue.ts';
import { FIRST, GROUND_EXIT_RADIUS, STAGES, berth, lightAt, needsJump, shuttleETA, unlocked, type StageId } from './stages.ts';
import { sceneOf, type SceneId } from '../story/scenes.ts';
import { talkOf, type LookId, type TalkId } from '../story/talks.ts';
import type { CastId } from '../story/cast.ts';
import { LOCKED, errandOf, isUnlocked, talkFor, type ErrandId } from './errands.ts';
import { Btn, MAX_PLAYERS, TICK_RATE, type BossKind, type Campaign, type Craft, type Enemy, type EnemyKind, type Player, type PlayerInput, type Profile, type ShipPart, type Stat, type World } from './types.ts';
import { confine, envOf, inside, recoveryDirection, type Env } from './zone.ts';

/** Plain data only, which is all that ever comes in here. */
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export const LAMP_RANGE = 120;
const WIPE_TICKS = 250;
/** Give every client time to load and watch the full score before retiring a missing vote. */
const sceneLimit = (id: SceneId) => Math.ceil(TICK_RATE * Math.max(100, (sceneOf(id).duration ?? 0) + 20));

export const newCampaign = (): Campaign => ({
  records: {},
  done: [], found: [], seen: [], ship: { hull: 0, guns: 0, missiles: 0, engine: 0, cannon: 0 }, difficulty: 1, told: {}, errands: {}, loop: 0,
});

// ---------------------------------------------------------------- setting the stage

export function spawnEnemy(w: World, kind: EnemyKind, x: number, y: number, room: number, elite = false): Enemy {
  const def = ENEMIES[kind];
  const s = scale(w);
  const hp = Math.round(def.hp * (def.boss || kind === 'turret' ? s.bossHp : s.hp) * (elite ? 2.2 : 1));
  const poise = Math.round(def.poise * s.poise * (elite ? 1.5 : 1));
  const e: Enemy = {
    id: w.nextId++, kind, x, y, z: 0, dx: STAGES[w.stage].mode === 'space' ? -1 : 0, dy: STAGES[w.stage].mode === 'space' ? 0 : 1, vx: 0, vy: 0,
    hp, maxHp: hp, poise, maxPoise: poise, poiseDelay: 0, state: 'sleep', t: 0, stun: 0, move: '', phase: 1, target: 0, bound: 0,
    radius: Math.round(def.radius * (elite ? 1.2 : 1)), elite, room, parent: 0, ox: 0, oy: 0, homeX: x, homeY: y, tx: 0, ty: 0, pause: 30,
    mem: { swings: {}, struck: [], cooldowns: {}, threat: {}, damage: def.damage * s.damage * (elite ? 1.25 : 1) },
  };
  w.enemies.push(e);
  return e;
}
onSpawn((w, k, x, y, room) => {
  const e = spawnEnemy(w, k, x, y, room);
  setEnemy(e, 'stalk');
  emit(w, { e: 'warp', x, y });
});

function spawnGroup(w: World, list: (typeof STAGES)[StageId]['roam'], room: number, quiet = false): void {
  for (const g of list) {
    const boss = isBoss(g.k);
    const n = (g.n ?? 1) + (!boss && random(w) < scale(w).extra ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const gap = ENEMIES[g.k].radius * 1.5 * Math.sqrt(i);
      // Fighters arrive as a flight: a V, leader first. Everything else arrives as a crowd.
      const wingman = Math.ceil(i / 2);
      const [ox, oy] = g.k === 'fighter' ? [wingman * 62, wingman * (i % 2 ? 74 : -74)] : [Math.cos(a) * gap, Math.sin(a) * gap];
      const e = spawnEnemy(w, g.k, g.x + ox, g.y + oy, room, !!g.elite);
      if (STAGES[w.stage].rule === 'stealth') e.pause = 0;
      if (room < 0 || quiet) continue;
      if (boss) {
        setEnemy(e, 'wake');
        if (!STAGES[w.stage].rooms[room]!.siege && g.k !== 'warden') emit(w, { e: 'boss', kind: g.k as BossKind });
        if (g.k === 'carrion' && !STAGES[w.stage].rooms[room]!.siege) {
          for (const [ox, oy] of [[-150, -52], [-40, -66], [70, -60], [-90, 56]] as const) Object.assign(spawnEnemy(w, 'turret', e.x + ox, e.y + oy, room), { parent: e.id, ox, oy });
        }
      } else {
        setEnemy(e, 'stalk');
        emit(w, { e: 'warp', x: e.x, y: e.y });
      }
    }
  }
}

function craftFor(w: World, p: Player): Craft {
  const st = STAGES[w.stage];
  if (st.mode === 'space') return p.id === w.helm ? 'ship' : 'wing';
  // A little slack at the edge, so nobody flickers in and out of the saddle.
  return st.ride && (!st.ride.where || st.ride.where.some((s) => inside(s, p.x, p.y, p.craft === st.ride!.craft ? -30 : 30))) ? st.ride.craft : 'foot';
}

/** Recalculate a player's numbers after gear, stats or craft change. */
export function refit(w: World, p: Player, heal = false): void {
  p.d = derive(p.hero, p.stats, w.bags.get(p.id)!, p.craft, w.campaign);
  p.d.cannon = !STAGES[w.stage].vessel;
  p.hp = heal ? p.d.maxHp : Math.min(p.hp, p.d.maxHp);
  p.stamina = heal ? p.d.maxStamina : Math.min(p.stamina, p.d.maxStamina);
  if (heal) p.flasks = p.d.flasks;
  else p.flasks = Math.min(p.flasks, p.d.flasks);
}

function place(w: World, p: Player): void {
  const stage = STAGES[w.stage];
  const lamp = w.lamp >= 0 ? stage.lamps[w.lamp] : undefined;
  const spot = lamp ?? stage.start;
  const space = stage.mode === 'space';
  const k = [0, 1, -1, 2][p.slot % 4]!;
  const wide = p.craft === 'foot' ? 1 : 1.5;
  const [x, y] = space ? [spot.x + (p.craft === 'ship' ? 0 : 90), spot.y + (p.craft === 'ship' ? 0 : k * 110)] : [(lamp?.rallyX ?? spot.x) + k * 62 * wide, spot.y + 62];
  [p.x, p.y] = confine(envOf(w), x, y, 24, null);
  Object.assign(p, { vx: 0, vy: 0, kx: 0, ky: 0, room: -1, heat: 0, jam: false, cool: 0, cool2: 0, jumpCool: 0, revive: 0, pending: null, iframes: 40, dx: space ? 1 : 0, dy: space ? 0 : -1 });
  setState(p, 'free');
}

function takeHelm(w: World): void {
  if (!w.players.some((p) => p.id === w.helm)) w.helm = [...w.players].sort((a, b) => a.slot - b.slot)[0]?.id ?? 0;
}

/** A patrol arrives with its terrain. Opening a second route must not revive
 * patrols the players have already defeated on the first one. */
function patrols(w: World, before?: Env): void {
  const env = envOf(w);
  const groups = env.stage.roam.filter(({ x, y }) => {
    const here = (area: Env) => area.floor.some((f) => inside(f, x, y, 0));
    return here(env) && !(before && here(before));
  });
  spawnGroup(w, groups, -1);
}

function clearRoom(w: World, room: number): void {
  const before = envOf(w);
  w.done |= 1 << room;
  w.active = -1;
  patrols(w, before);
}

function populate(w: World): void {
  // A beacon visit resets patrols, but never removes the speaker.
  const vane = yieldedVane(w);
  w.enemies = vane ? [vane] : [];
  w.shots = [];
  w.hazards = [];
  w.sortie.support = {};
  w.pickups = w.pickups.filter((k) => k.kind === 'grave');
  w.broken = 0;
  w.rocks = STAGES[w.stage].props.map((p) => (p.kind === 'rock' ? Math.round(p.r * ROCK.hp) : 0));
  patrols(w);
  const site = STAGES[w.stage].recovery;
  if (site && w.recovery >= 0 && !w.complete) spawnGroup(w, site.reinforcements, -1);
}

/** Put somebody at the start (or last beacon) in whatever they should be driving there. */
function settle(w: World, p: Player): void {
  p.craft = 'foot';
  if (STAGES[w.stage].mode === 'space') p.craft = craftFor(w, p);
  place(w, p);
  p.craft = craftFor(w, p);
  refit(w, p, true);
  place(w, p);
}

export function loadStage(w: World, id: StageId): void {
  w.sortie = newSortie();
  Object.assign(w, { stage: id, alarm: false, siege: 0, recovery: -1, done: 0, open: 0, active: -1, wave: 0, chests: 0, lamp: -1, complete: false, wipe: 0, said: [], introduced: 0, pickups: [] });
  takeHelm(w);
  populate(w);
  for (const p of [...w.players, ...w.away]) {
    settle(w, p);
    if (p.craft !== 'ship') p.meter = Math.min(p.meter, 50);
  }
  // A clean stitch leaves power to spare; a sound one, half as much.
  if (w.sewn >= FAIR) for (const p of w.players) p.meter = Math.max(p.meter, (p.craft === 'ship' ? 100 : 50) * (w.sewn >= CLEAN ? 1 : 0.5));
  w.sewn = 0;
  const hello = STAGES[id].hello;
  if (hello) radio(w, hello);
}

/** How things will stand when `next` begins, so its scenery can be built behind the film that leads there. */
export function foresee(now: Pick<World, 'tick' | 'campaign' | 'players' | 'helm'>, next: StageId): World {
  const w = createWorld(1, now.campaign);
  w.players = clone(now.players);
  w.nextId = Math.max(0, ...w.players.map((p) => p.id)) + 1;
  Object.assign(w, { tick: now.tick, helm: now.helm, enemies: [], shots: [], hazards: [], scene: null });
  // Nobody outside the server knows what everyone is carrying, only what it comes to
  for (const p of w.players) w.bags.set(p.id, starterBag(p.hero));
  loadStage(w, next);
  w.players.forEach((p, i) => (p.d = clone(now.players[i]!.d)));
  w.events = [];
  return w;
}

/** Queue cinematics, then move to `next` (or carry on here if null). */
export function playScenes(w: World, scenes: (SceneId | undefined)[], next: StageId | null): void {
  const queue = scenes.filter((s) => !!s);
  const id = queue[0];
  if (id) w.scene = { id, t: 0, ready: [], queue: queue.slice(1), next,
    ...(id === 'jump' ? { stitch: newStitch() } : {}),
    ...(isPassage(id) ? { passage: newPassage(id) } : {}),
  };
  else if (next) loadStage(w, next);
}

function stepScene(w: World): void {
  const s = w.scene!;
  s.t++;
  const everyone = w.players.every((p) => s.ready.includes(p.id));
  if (s.passage) {
    // The party can explicitly hand over to the crew from the pause menu.
    // There is no movie timeout. Handing over awards no unearned batteries.
    if (s.passage.complete < 88 && !everyone) return;
    if (s.id === 'blueRun') {
      w.campaign.convoy = Math.max(w.campaign.convoy ?? 0, s.passage.saves);
    }
  } else if (!everyone && s.t < (s.stitch ? JUMP.end : s.id === 'rollCall' ? ORDER_TICKS : sceneLimit(s.id))) return;
  if (s.id === 'rollCall') w.campaign.order = winningOrder(w);
  if (s.id === w.campaign.pendingAct) delete w.campaign.pendingAct;
  if (s.stitch) w.sewn = stitchScore(s.stitch);
  if (!w.campaign.seen.includes(s.id)) w.campaign.seen.push(s.id);
  w.scene = null;
  if (s.queue.length) playScenes(w, s.queue, s.next);
  else if (s.next) loadStage(w, s.next);
  else {
    const order = sceneOf(s.id).resume;
    if (order) radio(w, order);
  }
}

/** Where a finished mission leads: to the next one until there is a ship, and back aboard after that. */
const onward = (c: Campaign): StageId => (unlocked(c, 'orihime') ? 'orihime' : FIRST.find((id) => !c.done.includes(id))!);

export function createWorld(seed: number, campaign: Campaign): World {
  const w: World = {
    sortie: newSortie(),
    tick: 0, rng: seed | 0, nextId: 1, campaign: clone(campaign), stage: 'harbor', done: 0, open: 0, broken: 0, active: -1, rocks: [],
    players: [], away: [], enemies: [], shots: [], hazards: [], pickups: [], chests: 0, lamp: -1, wave: 0, alarm: false, siege: 0, recovery: -1, helm: 0,
    scene: null, complete: false, wipe: 0, sewn: 0, said: [], introduced: 0, bags: new Map(), dirty: new Set(), events: [],
  };
  const on = onward(w.campaign);
  if (on === 'orihime') {
    loadStage(w, on);
    const intro = pendingEntrance(campaign, campaign.pendingAct);
    if (intro) {
      // An autosave can catch the previous act's final shot before the
      // report. Let the crew finish that film without paying them twice.
      const closing = STAGES[ENTRANCES[intro].from].outro;
      playScenes(w, [closing && !campaign.seen.includes(closing) ? closing : undefined, intro], on);
    }
  } else playScenes(w, [STAGES[on].opening, STAGES[on].intro], on);
  return w;
}

export function addPlayer(w: World, profile: Profile): Player | null {
  const crew = [...w.players, ...w.away];
  if (crew.length >= MAX_PLAYERS) return null;
  let slot = 0;
  while (crew.some((p) => p.slot === slot)) slot++;
  const id = w.nextId++;
  w.bags.set(id, clone(profile.bag));
  w.dirty.add(id);
  const p = createPlayer(id, slot, profile, derive(profile.hero, profile.stats, profile.bag, 'foot', w.campaign), 'foot');
  w.players.push(p);
  takeHelm(w);
  settle(w, p);
  // No checkpoint is required for the duel. A late local or network
  // player joins on the court, outside speaking distance, with a clear
  // path to Vane even when she has yielded at the far rim.
  const v=yieldedVane(w);
  if(v&&!w.scene){
    const room=STAGES.nightforge.rooms.find(r=>r.goal)!.area;
    if(room.kind==='circle'){
      const x=room.x-v.x,y=room.y-v.y;
      const bearing=Math.hypot(x,y)<room.r-294?0:Math.atan2(x,y);
      const a=bearing+[0,-.36,.36,.72][slot]!;
      [p.x,p.y]=confine(envOf(w),v.x+248*Math.sin(a),v.y+248*Math.cos(a),24,room);
      p.dx=-Math.sin(a);
      p.dy=-Math.cos(a);
    }
  }
  return p;
}

export function removePlayer(w: World, id: number): void {
  w.players = w.players.filter((p) => p.id !== id);
  w.away = w.away.filter((p) => p.id !== id);
  w.pickups = w.pickups.filter((g) => g.player !== id);
  w.bags.delete(id);
  delete w.sortie.earned[id];
  delete w.sortie.support[id];
  if (w.sortie.result) delete w.sortie.result.votes[id];
  relieve(w, id);
}

/** Their connection dropped: nothing hunts them, waits for them or counts them until they are back. */
export function parkPlayer(w: World, id: number): void {
  const p = w.players.find((o) => o.id === id);
  if (!p) return;
  w.players = w.players.filter((o) => o !== p);
  w.away.push(p);
  delete w.sortie.support[id];
  relieve(w, id);
  if (w.players.length) emit(w, { e: 'note', text: `${p.name} lost connection. Their place is being held.`, who: 0 });
}

/** Back with the same gear, health and scrap, where they left off or wherever the party has gone since. */
export function returnPlayer(w: World, id: number): void {
  const p = w.away.find((o) => o.id === id);
  if (!p) return;
  w.away = w.away.filter((o) => o !== p);
  // Oldest first, as if they had never left.
  w.players = [...w.players, p].sort((a, b) => a.id - b.id);
  takeHelm(w);
  // Somebody else may have the wheel now, and the ship may have been refitted.
  const k = p.hp / p.d.maxHp;
  p.craft = craftFor(w, p);
  refit(w, p);
  if (isStanding(p)) {
    p.hp = Math.max(1, Math.round(p.d.maxHp * k));
    setState(p, 'free');
  }
  Object.assign(p, { pending: null, vx: 0, vy: 0, kx: 0, ky: 0, iframes: 80, prevButtons: 0, lastSeq: 0 });
  w.dirty.add(id);
  emit(w, { e: 'note', text: `${p.name} is back`, who: 0 });
}

/** Hand the wheel on if `id` had it. */
function relieve(w: World, id: number): void {
  if (id !== w.helm) return;
  takeHelm(w);
  // Somebody has to fly the ship.
  const p = w.players.find((o) => o.id === w.helm);
  if (p && STAGES[w.stage].mode === 'space') {
    p.craft = 'ship';
    refit(w, p, true);
    setState(p, 'free');
  }
}

// ---------------------------------------------------------------- loot

function give(w: World, p: Player, item: Item): void {
  const bag = w.bags.get(p.id)!;
  if (bag.items.length >= BAG_SIZE) {
    award(w, p, salvageValue(item));
    emit(w, { e: 'note', text: 'Bag full: salvaged for scrap', who: p.id });
    return;
  }
  bag.items.push({ ...item, uid: bag.nextUid++ });
  award(w, p, 0, 0, 1);
  w.dirty.add(p.id);
  emit(w, { e: 'loot', x: p.x, y: p.y, who: p.id, name: baseOf(item.base).name, rarity: item.rarity });
}

/** Everyone rolls their own loot: co-op never means competing for it. */
function lootAll(w: World, chance: number, floor: number): void {
  const level = STAGES[w.stage].level + w.campaign.loop * 8;
  for (const p of w.players) {
    const luck = p.d.luck * scale(w).luck;
    if (random(w) < chance * luck) give(w, p, rollItem(() => random(w), 0, level + Math.floor(random(w) * 2), luck, floor));
  }
}

// ---------------------------------------------------------------- requests from the menus

export type Action =
  | { a: 'equip'; uid: number; slot: WornSlot }
  | { a: 'unequip'; slot: WornSlot }
  | { a: 'salvage'; uid: number }
  | { a: 'upgrade'; uid: number }
  | { a: 'build'; mission: Mission; finish: Finish }
  | { a: 'level'; stat: Stat }
  | { a: 'part'; part: ShipPart }
  | { a: 'travel'; to: StageId }
  | { a: 'difficulty'; n: number }
  | { a: 'helm' }
  | { a: 'home' }
  | { a: 'again' }
  /** The end of a conversation: `pick` is the answer given. */
  | { a: 'talk'; id: TalkId; pick: number }
  | { a: 'ready'; scene: SceneId; order?: Order }
  | { a: 'pull'; t: number };

/** Returns why not, or null if it was done. The client never decides any of this. */
export function act(w: World, pid: number, m: Action): string | null {
  const p = w.players.find((o) => o.id === pid);
  const bag = w.bags.get(pid);
  if (!p || !bag) return 'No such player.';
  if (m.a === 'ready') {
    if (w.scene?.id === m.scene && !w.scene.ready.includes(pid)) {
      if (m.scene === 'rollCall' && w.sortie.result) w.sortie.result.votes[pid] = m.order ?? 'reserve';
      w.scene.ready.push(pid);
    }
    return null;
  }
  if (m.a === 'pull') {
    pull(w, pid, m.t);
    return null;
  }
  if (w.scene) return 'Not during a scene.';
  if ((m.a === 'equip' || m.a === 'unequip' || m.a === 'salvage') && !isUnlocked(w.campaign, 'gear')) return LOCKED.gear;
  const hub = STAGES[w.stage].mode === 'hub';
  const calm = w.active < 0;
  const heroes = w.players.map((o) => o.hero);
  const item = 'uid' in m ? bag.items.find((i) => i.uid === m.uid) : undefined;
  const worn = (uid: number) => WORN.some((s) => bag.worn[s] === uid);
  const pay = (c: { scrap: number; cores: number }) => {
    if (p.scrap < c.scrap || p.cores < c.cores) return false;
    p.scrap -= c.scrap;
    p.cores -= c.cores;
    return true;
  };
  switch (m.a) {
    case 'equip':
      if (!item || !fits(item, m.slot)) return 'That does not go there.';
      if (!calm) return 'Not in the middle of a fight.';
      for (const s of WORN) if (bag.worn[s] === item.uid) bag.worn[s] = 0;
      bag.worn[m.slot] = item.uid;
      break;
    case 'unequip':
      if (!calm) return 'Not in the middle of a fight.';
      if (m.slot === 'weapon' || m.slot === 'sidearm') return 'You would rather keep hold of that.';
      bag.worn[m.slot] = 0;
      break;
    case 'salvage':
      if (!item || worn(item.uid)) return 'Take it off first.';
      bag.items = bag.items.filter((i) => i !== item);
      p.scrap += salvageValue(item);
      break;
    case 'build': {
      if (!hub || !atStation(w,p,'workshop')) return 'Visit the Engine Workshop to build equipment.';
      if (!isUnlocked(w.campaign,'workshop',heroes)) return 'Ask Mira to show you the bench first.';
      const plan=quote(w.campaign,m.mission,m.finish);
      if (!plan.rank) return 'Rescue a crew on that route first.';
      if (!plan.unlocked) return 'Both crews are needed to tune this design.';
      if (bag.items.length>=BAG_SIZE) return 'Free a slot in your bag first.';
      if (!pay(plan.cost)) return 'Not enough scrap or cores.';
      give(w,p,plan.item);
      break;
    }
    case 'upgrade':
      if (!hub) return 'Mira needs her workshop for that.';
      if (!isUnlocked(w.campaign, 'workshop', heroes)) return 'Ask Mira to show you the bench first.';
      if (!atStation(w, p, 'workshop')) return 'Use the bench in the Engine Workshop.';
      if (!item || item.plus >= MAX_PLUS) return 'It cannot be improved further.';
      if (!pay(upgradeCost(item))) return 'Not enough scrap or cores.';
      item.plus++;
      break;
    case 'level': {
      if (!isUnlocked(w.campaign, 'training')) return LOCKED.training;
      if (!calm) return 'Not in the middle of a fight.';
      if (!atStation(w, p, 'training')) return hub ? 'Visit the Training Deck.' : 'Rest at a beacon first.';
      if (p.stats[m.stat] >= MAX_STAT) return 'Already at its peak.';
      if (!pay({ scrap: levelCost(p.stats), cores: 0 })) return 'Not enough scrap.';
      p.stats[m.stat]++;
      emit(w, { e: 'levelup', x: p.x, y: p.y, who: p.id });
      break;
    }
    case 'part': {
      const have = w.campaign.ship[m.part];
      if (!hub) return 'Only aboard ship.';
      if (!isUnlocked(w.campaign, 'workshop', heroes)) return 'Ask Mira to show you the bench first.';
      if (!atStation(w, p, 'workshop')) return 'Use the bench in the Engine Workshop.';
      if (have >= MAX_PART) return 'Already as good as it gets.';
      if (!pay(partCost(have))) return 'Not enough scrap or cores.';
      w.campaign.ship[m.part]++;
      for (const o of w.players) refit(w, o, true);
      emit(w, { e: 'levelup', x: p.x, y: p.y, who: p.id });
      return null;
    }
    case 'travel': {
      if (!hub) return 'Return to the ship first.';
      if (!isUnlocked(w.campaign, 'chart')) return 'The captain wants a word first.';
      if (STAGES[m.to].mode === 'hub' || !unlocked(w.campaign, m.to)) return 'No course to there yet.';
      const { seen } = w.campaign;
      const course: (SceneId | undefined)[] = !needsJump(berth(w.campaign), m.to) ? [] : [seen.includes('firstJump') ? undefined : 'firstJump', 'jump'];
      // Older voyages can already be at Pluto without having met Vane.
      if (m.to === 'nightforge' && !seen.includes('inTow')) {
        if (!seen.includes('passengerList')) course.push(...RED_SIGNAL);
        course.push(...BLUE_SIGNAL);
      }
      playScenes(w, [...course, STAGES[m.to].intro], m.to);
      return null;
    }
    case 'difficulty':
      if (!hub && w.campaign.done.length) return 'Change this aboard ship.';
      if (!DIFFICULTIES[m.n]) return 'No such difficulty.';
      w.campaign.difficulty = m.n;
      for (const o of w.players) refit(w, o, true);
      if (!hub) populate(w);
      return null;
    case 'helm':
      if (!hub) return 'Only aboard ship.';
      w.helm = pid;
      emit(w, { e: 'note', text: `${p.name} takes the helm`, who: 0 });
      return null;
    case 'home':
      if (!calm) return 'Not in the middle of a fight.';
      if (!unlocked(w.campaign, 'orihime')) return 'There is no ship to go back to yet.';
      if (!hub) loadStage(w, 'orihime');
      return null;
    case 'talk': {
      const at = crewSpots(w).find((s) => s.kind !== 'helm' && dist(s.x, s.y, p.x, p.y) < TALK_RANGE + 60 && talkFor(w.campaign, s) === m.id);
      // Somebody else may have had the same conversation a moment sooner.
      if (!at) return null;
      finishTalk(w, m.id, m.pick);
      return null;
    }
    case 'again':
      if (!hub || !w.campaign.done.includes(VOYAGE_END)) return 'Finish the voyage first.';
      w.campaign.loop++;
      w.campaign.done = [...FIRST];
      w.campaign.berth = 'harbor';
      emit(w, { e: 'note', text: 'The voyage begins again. It remembers you.', who: 0 });
      return null;
  }
  w.dirty.add(pid);
  refit(w, p, hub);
  return null;
}

/** How close you stand to talk to somebody. */
export const TALK_RANGE = 115;

/** Physical stations have the same reach on the authoritative simulation
 * and on the local HUD. A field beacon offers training away from the ship. */
export function atStation(w: {stage: StageId; active: number}, p: {x:number; y:number}, station: 'workshop' | 'training' | 'jukebox'):boolean {
  if (w.active >= 0) return false;
  if (w.stage !== 'orihime') return station === 'training' && nearLamp(w, p);
  const kind = station === 'workshop' ? 'bench' : station;
  return STAGES[w.stage].spots!.some(o=>o.kind===kind && dist(p.x,p.y,o.x,o.y)<TALK_RANGE);
}
/** Who and what there is to talk to aboard. Nobody meets themselves. */
export const crewSpots = (w: { stage: StageId; players: Pick<Player, 'hero'>[] }): { x: number; y: number; kind: string; who?: CastId; look?: LookId }[] =>
  (STAGES[w.stage].spots ?? []).filter((s) => (s.who || s.look) && !w.players.some((p) => p.hero === s.who));

function finishTalk(w: World, id: TalkId, pick: number): void {
  const c = w.campaign;
  const t = talkOf(id);
  c.told[id] = Math.max(0, Math.min((t.ask?.length ?? 1) - 1, pick));
  if (t.gives && c.errands[t.gives] === undefined) {
    const q = errandOf(t.gives);
    // Whoever found the place before being asked to has already done it.
    c.errands[t.gives] = q.deed === 'done' && c.done.includes(q.at!) ? q.n : 0;
    emit(w, { e: 'errand', id: t.gives, n: c.errands[t.gives]! });
  }
  if (t.counts) deed(w, 'told');
  if (t.ends) settleErrand(w, t.ends);
}
/** Everybody aboard is paid, however few of them did the work. */
function settleErrand(w: World, id: ErrandId): void {
  const { pays, name } = errandOf(id);
  const { ship } = w.campaign;
  const fitted = pays.part && ship[pays.part] < MAX_PART;
  if (fitted) ship[pays.part!]++;
  for (const p of w.players) {
    p.scrap += pays.scrap;
    p.cores += pays.cores + (pays.part && !fitted ? 2 : 0);
    if (fitted) refit(w, p, true);
  }
  if (pays.find !== undefined) lootAll(w, 99, pays.find);
  emit(w, { e: 'note', text: `${name}: finished`, who: 0 });
}

export const nearLamp = (w: { stage: StageId }, p: { x: number; y: number }) =>
  STAGES[w.stage].lamps.some((l) => dist(p.x, p.y, l.x, l.y) < LAMP_RANGE);

// ---------------------------------------------------------------- each tick

function restore(w: World, p: Player): void {
  refit(w, p, true);
  setState(p, 'free');
  Object.assign(p, { pending: null, kx: 0, ky: 0, iframes: 30, revive: 0, heat: 0, jam: false });
}

/** Rest at a beacon: everyone is mended, and so is everything still wandering about. */
function rest(w: World, lamp: number): void {
  w.lamp = lamp;
  for (const p of [...w.players, ...w.away]) {
    const fallen = !isStanding(p);
    restore(w, p);
    if (fallen) place(w, p);
  }
  populate(w);
  emit(w, { e: 'rest' });
}

/** Creep and Use share a button. The handoff requires a deliberate
 * stationary hold. A second player cannot finish someone else's choice. */
function stepRelief(w:World,inputs:Map<number,PlayerInput[]>){
  if(w.stage!=='harbor'&&w.stage!=='nightforge')return;
  const member=w.players.find(p=>{
    if(p.state!=='free'||!(p.prevButtons&Btn.Interact)||!beside(w,p))return false;
    const m=inputs.get(p.id)?.at(-1);
    return m && Math.hypot(m.mx,m.my)<.14 && !w.players.some(other=>other.state==='down'&&dist(other.x,other.y,p.x,p.y)<100);
  });
  if(!member){
    // Preserve the bar across an empty network tick.
    const hand=w.sortie.transfer;
    if(hand&&inputs.get(hand.pid)?.length===0&&w.players.some(p=>p.id===hand.pid&&p.state==='free'&&beside(w,p)))return;
    delete w.sortie.transfer;
    return;
  }
  const station=beside(w,member)!;
  const prev=w.sortie.transfer;
  if(prev?.pid!==member.id)w.sortie.transfer={pid:member.id,ticks:0};
  if(++w.sortie.transfer!.ticks<TRANSFER_TICKS)return;
  delete w.sortie.transfer;
  emit(w,{e:'open',x:station.x,y:station.y});
  if(station.kind==='tug'){
    w.campaign.tug=true;
    radio(w,'rescueTug');
    emit(w,{e:'note',text:'Tug dispatched early  ·  1 spare cell aboard',who:0});
  }else{
    const cells=reliefCells(w.campaign);
    w.sortie.bank=-1;
    radio(w,cells===1?'warmBeds':cells===2?'warmSchool':cells===3?'warmMains':'warmQuay');
    w.campaign.districts=Math.max(w.campaign.districts??0,cells);
    emit(w,{e:'note',text:cells===1?districtSummary(cells):districtSummary(cells)+'  ·  '+wards[cells-1]+' online',who:0});
  }
}

/** Striking or interacting with the scenery. */
function stepTouch(w: World, p: Player, before: number, input: PlayerInput): void {
  const stage = STAGES[w.stage];
  const pressed = input.buttons & ~before;
  if (pressed & Btn.Interact && p.state === 'free' && w.active < 0) {
    const lamp = stage.lamps.findIndex((l) => dist(p.x, p.y, l.x, l.y) < LAMP_RANGE);
    if (lamp >= 0) return rest(w, lamp);
  }
  const swinging = (p.state === 'attack' || p.state === 'heavy') && p.t > 4;
  stage.secrets.forEach((s, i) => {
    if (w.open & (1 << i)) return;
    const d = dist(s.x, s.y, p.x, p.y);
    if (d < 420 && s.radio) radio(w, s.radio);
    const reached = p.craft === 'foot' ? swinging && d < 135 : p.craft === 'strider' ? (p.fire > 0 && d < 300) || (p.state === 'dodge' && d < 150) : d < (p.craft === 'skiff' ? 110 : 210);
    if (!reached) return;
    const old = envOf(w);
    w.open |= 1 << i;
    patrols(w, old);
    emit(w, { e: 'open', x: s.x, y: s.y });
  });
  if (!isStanding(p)) return;
  stage.chests.forEach((c, i) => {
    if (w.chests & (1 << i) || dist(c.x, c.y, p.x, p.y) > (onGround(p.craft) ? (p.craft === 'foot' ? 62 : 80) : 130)) return;
    w.chests |= 1 << i;
    emit(w, { e: 'chest', x: c.x, y: c.y });
    deed(w, 'caches');
    lootAll(w, 99, c.tier);
    for (const o of w.players) award(w, o, 25 + stage.level * 12, Number(c.tier >= 2));
  });
}

/** Co-op signature: two players holding Thread pull a taut line that trips whatever it crosses. */
export function* tautThreads(players: Player[]): Generator<[Player, Player]> {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const [a, b] = [players[i]!, players[j]!];
      const reach = PLAYER.thread.range * (a.d.perks.includes('longline') || b.d.perks.includes('longline') ? 1.4 : 1) * (onGround(a.craft) ? 1 : 1.7);
      if (a.state === 'thread' && b.state === 'thread' && dist(a.x, a.y, b.x, b.y) <= reach) yield [a, b];
    }
  }
}

function stepThreads(w: World): void {
  for (const e of w.enemies) if (e.bound > 0) e.bound--;
  for (const [a, b] of tautThreads(w.players)) {
    const k = a.d.perks.includes('longline') || b.d.perks.includes('longline') ? 1.4 : 1;
    for (const e of w.enemies) {
      const half = ENEMIES[e.kind].half ?? 0;
      const gap = Math.min(...(half ? [-half, 0, half] : [0]).map((o) => segmentDistance(e.x + o, e.y, a.x, a.y, b.x, b.y)));
      if (!isTargetable(e) || gap > e.radius + 6) continue;
      if (isBoss(e.kind)) snareBoss(w, e, PLAYER.thread.poise * k);
      else {
        e.bound = 8;
        if (w.tick % 12 === 0) damageEnemy(w, e, PLAYER.thread.damage * k * Math.max(a.d.melee, b.d.melee), 9, a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
    // The line also cuts friends loose.
    for (const o of w.players) if (o.state === 'held' && segmentDistance(o.x, o.y, a.x, a.y, b.x, b.y) < 40) free(w, o);
  }
}

function stepFallen(w: World): void {
  const back = DIFFICULTIES[w.campaign.difficulty]!.revive;
  for (const p of w.players) {
    if (p.state === 'down') {
      const medics = w.players.filter((o) => o.state === 'free' && o.prevButtons & Btn.Interact && dist(o.x, o.y, p.x, p.y) < PLAYER.revive.range);
      const speed = medics.reduce((s, o) => s + (o.hero === 'reyes' ? 1.6 : 1), 0);
      p.revive = speed ? p.revive + speed : Math.max(0, p.revive - 0.5);
      if (!speed) p.bleed--;
      if (p.revive >= PLAYER.revive.ticks) raise(w, p, back);
      else if (p.bleed <= 0) setState(p, 'dead');
    } else if (p.state === 'dead' && p.craft === 'wing') {
      // Fighters come back as long as there is a deck to launch from.
      const ship = w.players.find((o) => o.craft === 'ship' && isStanding(o));
      if (ship && --p.bleed <= 0) {
        raise(w, p, 1);
        Object.assign(p, { x: ship.x, y: ship.y + 40, room: ship.room, vx: 0, vy: 0 });
      }
    }
  }
}
function raise(w: World, p: Player, k: number): void {
  setState(p, 'free');
  p.hp = Math.max(1, Math.round(p.d.maxHp * k));
  p.iframes = 80;
  p.revive = 0;
  emit(w, { e: 'revived', x: p.x, y: p.y, who: p.id });
}

export function startWave(w: World): void {
  const room = STAGES[w.stage].rooms[w.active]!;
  spawnGroup(w, room.waves[w.wave]!, w.active, w.wave === 0 && !!room.quiet);
  const call = room.calls?.[w.wave];
  if (call) radio(w, call);
}

/** Fire down the channel, and a red line to say where. */
function stepBarrage(w: World): void {
  const b = STAGES[w.stage].barrage;
  if (!b || w.complete || !(w.done & (1 << b.after)) || w.tick % BARRAGE.every) return;
  const up = w.players.filter(isStanding);
  const p = up[Math.floor(random(w) * up.length)];
  if (!p) return;
  const ahead = p.y + p.vy * 0.8 + between(w, -40, 40);
  addHazard(w, { kind: 'beam', x: Math.min(b.x, p.x + BARRAGE.back), y: ahead, a: Math.PI, r: BARRAGE.width, len: BARRAGE.len, damage: BARRAGE.damage * scale(w).damage, delay: BARRAGE.delay, life: BARRAGE.life });
}

/** Searchlights, and climbing in or out of whatever this mission is fought in. */
function stepFlak(w: World): void {
  const { cool, range, damage, torpedo, biggest } = SHIP.flak;
  if (w.tick % cool) return;
  for (const p of w.players) {
    if (p.craft !== 'ship' || !isStanding(p) || p.state === 'charge' || p.state === 'beam') continue;
    const near = <T extends { x: number; y: number }>(all: T[]) => all.map((o) => [o, dist(o.x, o.y, p.x, p.y)] as const).filter(([, d]) => d < range).sort((a, b) => a[1] - b[1])[0]?.[0];
    const fish = near(w.shots.filter((b) => !b.owner && b.kind === 'torpedo' && b.life > 0));
    const foe = fish ? undefined : near(w.enemies.filter((e) => isTargetable(e) && e.hp > 0 && !e.parent && !ENEMIES[e.kind].half && !isBoss(e.kind) && ENEMIES[e.kind].radius <= biggest));
    const to = fish ?? foe;
    if (!to) continue;
    emit(w, { e: 'flak', x: p.x, y: p.y, tx: to.x, ty: to.y });
    if (foe) foe.hp = Math.max(0, foe.hp - damage * p.d.gun);
    else if (fish && random(w) < torpedo) {
      fish.life = 0;
      emit(w, { e: 'boom', x: fish.x, y: fish.y, r: 40 });
    }
  }
}

function stepRules(w: World): void {
  const st = STAGES[w.stage];
  // Ground at a pilot's present position. The warning stays put, so you can
  // lead the strike across a turret and leave before the discharge.
  if (st.rule === 'storm' && w.active >= 0 && w.tick % STORM.every === 0) {
    const pilots = w.players.filter(isStanding);
    const p = pilots.length && pilots[(w.tick / STORM.every) % pilots.length];
    if (p) addHazard(w, {
      kind: 'lightning', x: p.x, y: p.y, r: STORM.radius, delay: STORM.delay,
      damage: STORM.damage * scale(w).damage, life: STORM.life,
    });
  }
  for (const l of st.lights ?? []) {
    const [x, y] = lightAt(l, w.tick);
    if (w.players.some((p) => isStanding(p) && p.state !== 'dodge' && dist(p.x, p.y, x, y) < l.r)) alarm(w, x, y, STEALTH.shout);
  }
  if (!st.ride?.where) return;
  for (const p of w.players) {
    const craft = craftFor(w, p);
    if (craft === p.craft || (p.state !== 'free' && p.state !== 'hurt')) continue;
    const k = p.hp / p.d.maxHp;
    p.craft = craft;
    refit(w, p);
    p.hp = Math.max(1, Math.round(p.d.maxHp * k));
    Object.assign(p, { vx: 0, vy: 0, cool: 0, cool2: 0, jumpCool: 0 });
    if (craft === 'foot' && st.ride.off) radio(w, st.ride.off);
    emit(w, { e: 'mount', x: p.x, y: p.y });
  }
}

function stepRooms(w: World): void {
  const rooms = STAGES[w.stage].rooms;
  if (w.active < 0) {
    const i = rooms.findIndex((r, k) => !(w.done & (1 << k)) && (r.trigger === 'after' ? k > 0 && w.done & (1 << (k - 1)) : w.players.some((p) => isStanding(p) && p.room === k)));
    if (i < 0) return;
    [w.active, w.wave, w.alarm] = [i, 0, false];
    if (w.stage === 'nightforge' && rooms[i]!.goal && w.sortie.bank === undefined) {
      w.sortie.bank = reliefCells(w.campaign);
      if (w.sortie.bank) emit(w,{e:'note',text:'Cells on standby for emergency healing',who:0});
    }
    // Wanderers inside join the fight, so none are left behind to pester a healer afterwards.
    for (const e of w.enemies) if (e.room < 0 && inside(rooms[i]!.area, e.x, e.y, 0)) e.room = i;
    if (rooms[i]!.radio) radio(w, rooms[i]!.radio!);
    w.siege = (rooms[i]!.siege ?? 0) * 60;
    startWave(w);
    if (rooms[i]!.trigger === 'ambush') {
      // Keep the pursuit live across the trigger boundary. No clear bonus or projectile purge.
      for (const e of w.enemies) if (e.room === i) e.room = -1;
      clearRoom(w, i);
    }
    const scene = rooms[i]!.scene;
    if (scene && !(w.introduced & (1 << i))) {
      w.introduced |= 1 << i;
      // Only play their reunion after Jupiter. Training and the shortcut
      // into the duel still go straight to Vane's salute.
      const reunion = scene === 'firstCut' && w.campaign.seen.includes('inTow');
      playScenes(w, reunion ? ['atGate', scene] : [scene], null);
    } else if (rooms[i]!.retry) radio(w, rooms[i]!.retry!);
    return;
  }
  const room = rooms[w.active]!;
  if (w.siege) {
    const left = --w.siege;
    const gone = room.siege! * 60 - left;
    if (gone % SIEGE.every === 0 && left > SIEGE.every / 2) spawnGroup(w, [{ k: 'fighter', x: 3300, y: between(w, -600, 600), n: SIEGE.fighters }], w.active);
    if (left === room.siege! * 30 && room.calls?.[1]) radio(w, room.calls[1]);
    if (left) return;
    // She has other ships to kill. This one gets away.
    w.enemies = w.enemies.filter((e) => e.room !== w.active);
  }
  if (w.enemies.some((e) => e.room === w.active && e.state !== 'dead')) return;
  if (room.quiet && !w.alarm && w.wave === 0) {
    // Nobody ever knew you were there, so nobody called for help.
    w.wave = room.waves.length;
    for (const p of w.players) award(w, p, 40 + STAGES[w.stage].level * 16);
    lootAll(w, 0.75, 1);
    emit(w, { e: 'note', text: 'Unseen. No reinforcements.', who: 0 });
  }
  if (++w.wave < room.waves.length) return startWave(w);
  clearRoom(w, w.active);
  w.shots = w.shots.filter((b) => b.owner);
  w.hazards = w.hazards.filter((h) => h.owner);
  for (const p of [...w.players, ...w.away]) if (!isStanding(p)) raise(w, p, DIFFICULTIES[w.campaign.difficulty]!.revive);
  emit(w, { e: 'cleared' });
  if (room.goal) {
    const site = STAGES[w.stage].recovery;
    if (site) {
      w.recovery = 0;
      radio(w, site.call);
      spawnGroup(w, site.reinforcements, -1);
    } else complete(w);
  }
  if (w.stage === 'harbor' && w.done === 1 && !w.campaign.tug && w.campaign.seen.includes('passengerList')) radio(w, 'tugStandby');
  if (w.stage === 'harbor' && (w.done & 2) && !w.campaign.tug && w.campaign.seen.includes('passengerList')) radio(w, 'rescueTug');
  if (room.after) {
    const queue = typeof room.after === 'string' ? [room.after] : [...room.after];
    if (queue[0] === 'twoKnocks' && !w.campaign.seen.includes('passengerList')) queue.unshift(...RED_SIGNAL);
    playScenes(w, queue, null);
  }
}

function complete(w: World): void {
  w.complete = true;
  const bye = STAGES[w.stage].bye;
  if (bye) radio(w, bye);
}

/** One person can cover the recovery while the others screen incoming drones. */
function stepRecovery(w: World): void {
  const site = STAGES[w.stage].recovery;
  if (!site || w.recovery < 0) return;
  if (w.complete) {
    if (shuttleETA(w)) w.recovery++;
    return;
  }
  const held = w.players.some((p) => isStanding(p) && p.state !== 'held' && dist(p.x, p.y, site.x, site.y) <= site.radius);
  w.recovery = held ? w.recovery + 1 : Math.max(0, w.recovery - 2);
  if (w.recovery < site.ticks) return;
  emit(w, { e: 'chest', x: site.x, y: site.y });
  complete(w);
}

function reap(w: World): void {
  for (const e of w.enemies) {
    if (e.hp > 0 || e.state === 'dead') continue;
    const def = ENEMIES[e.kind];
    const spared = !!e.mem.cooldowns.spared;
    if (e.kind === 'leviathan') w.sortie.choirSpared = spared;
    setEnemy(e, 'dead', spared ? 'farewell' : e.move);
    e.z = 0;
    if (e.kind === 'tessaly' && w.stage==='nightforge') {
      // Face the closest survivor before the parrying blade lands. Both
      // weapons stay in this frame if the player subsequently moves.
      const near=w.players.filter(isStanding).sort((a,b)=>dist(a.x,a.y,e.x,e.y)-dist(b.x,b.y,e.x,e.y))[0];
      if(near)[e.dx,e.dy]=recoveryDirection(near,e);
    }
    if (e.kind === 'fighter') deed(w, 'fighters');
    const depth = 1 + STAGES[w.stage].level * 0.12 + w.campaign.loop;
    // Full bounty for everyone.
    for (const p of w.players) award(w, p, Math.round(def.scrap * depth * scale(w).luck * (e.elite ? 3 : 1) * p.d.luck));
    const space = STAGES[w.stage].mode === 'space';
    if (spared) emit(w, { e: 'song', moment: 'reply', x: e.x, y: e.y });
    else if (e.kind!=='tessaly') emit(w, space ? { e: 'boom', x: e.x, y: e.y, r: e.radius * (def.half ? 3 : 2) } : { e: 'poof', x: e.x, y: e.y });
    if (def.boss) {
      for (const p of w.players) award(w, p, 0, (def.boss === 'boss' ? 2 : 1) + (spared ? 2 : 0));
      lootAll(w, 99, def.boss === 'boss' ? (spared ? 3 : 2) : 1);
      if (def.boss === 'boss') lootAll(w, 0.6, 1);
      for (const o of w.enemies) if (o.room === e.room && !ENEMIES[o.kind].boss) o.hp = 0;
      // The other warden takes it personally.
      for (const o of w.enemies) if (o !== e && ENEMIES[o.kind].boss && o.phase === 1 && o.state !== 'dead') o.hp = Math.min(o.hp, o.maxHp * 0.5);
      // At the crater the other attacker is still fighting.
      if (!spared && !w.enemies.some(o => o.room === e.room && o.state !== 'dead' && isBoss(o.kind))) emit(w, { e: 'victory' });
    } else {
      lootAll(w, e.elite ? 0.8 : 0.045, e.elite ? 1 : 0);
      if (random(w) < 0.1) w.pickups.push({ id: w.nextId++, kind: 'heal', player: 0, x: e.x, y: e.y, amount: 0.22 });
    }
  }
  w.enemies = w.enemies.filter((e) => e.state !== 'dead' || e.kind === 'tessaly' || e.t < (e.move === 'farewell' ? 360 : ENEMIES[e.kind].boss ? 240 : 1));
  for (const e of w.enemies) if (e.state === 'dead') {
    // Vane stays on the court while the party finishes exploring.
    if (e.kind==='tessaly') {
      if(e.t===PARRY_LANDS) emit(w,{e:'bladeFall',x:e.x,y:e.y});
      if(e.t>=TICK_RATE) continue;
    }
    e.t++;
  }
}

function stepPickups(w: World): void {
  w.pickups = w.pickups.filter((g) => {
    const p = w.players.find((o) => {
      if ((g.player && o.id !== g.player) || !isStanding(o)) return false;
      const reach = (onGround(o.craft) ? (o.craft === 'foot' ? 46 : 64) : 100) * (o.d.perks.includes('magnet') ? 3 : 1);
      return dist(o.x, o.y, g.x, g.y) < reach && (g.kind === 'grave' || o.hp < o.d.maxHp);
    });
    if (!p) return true;
    if (g.kind === 'grave') p.scrap += g.amount;
    else p.hp = Math.min(p.d.maxHp, p.hp + Math.round(p.d.maxHp * g.amount));
    emit(w, { e: 'pickup', x: g.x, y: g.y });
    return false;
  });
}

function stepWipe(w: World): void {
  const space = STAGES[w.stage].mode === 'space';
  const alive = w.players.some((p) => isStanding(p) && (!space || p.craft === 'ship'));
  if (!w.players.length || alive) {
    w.wipe = 0;
    return;
  }
  if (w.wipe++ === 0) emit(w, { e: 'wipe' });
  if (w.wipe < WIPE_TICKS) return;
  w.sortie.losses++;
  for (const call of w.sortie.calls) call.progress = 0;
  w.wipe = 0;
  w.siege = 0;
  if (w.recovery >= 0 && !w.complete) w.recovery = 0;
  w.active = -1;
  w.wave = 0;
  // Souls tax: drop your scrap where you fell. Fall again before fetching it and the old pile is gone.
  const graves = w.players.filter((p) => p.scrap > 0).map((p) => ({ id: w.nextId++, kind: 'grave' as const, player: p.id, x: p.x, y: p.y, amount: p.scrap }));
  // Whoever is away did not fall: they keep their scrap and any pile already waiting for them.
  w.pickups = [...graves, ...w.pickups.filter((g) => w.away.some((p) => p.id === g.player))];
  for (const p of w.players) {
    p.scrap = 0;
    restore(w, p);
    settle(w, p);
  }
  for (const p of w.away) settle(w, p);
  populate(w);
}

/** Everyone standing on the way out leaves together. */
function stepExits(w: World, env: Env, speak: boolean): void {
  const stage = env.stage;
  if (w.active >= 0) return;
  const up = w.players.filter(isStanding);
  if (!up.length) return;
  for (const x of stage.exits) {
    if (x.secret !== undefined ? !(w.open & (1 << x.secret)) : !w.complete || shuttleETA(w) > 0) continue;
    const vane = x.secret === undefined && yieldedVane(w);
    if (vane) {
      if (!speak || !gathered(up,vane)) continue;
    } else if (!up.every((p) => dist(p.x, p.y, x.x, x.y) < (onGround(p.craft) ? GROUND_EXIT_RADIUS : 260))) continue;
    const c = w.campaign;
    if (x.to) {
      if (!c.found.includes(x.to)) c.found.push(x.to);
      return playScenes(w, [STAGES[x.to].intro], x.to);
    }
    const first = !c.done.includes(w.stage);
    if (first) c.done.push(w.stage);
    c.berth = w.stage;
    extract(w);
    deed(w, 'done');
    const last = w.stage === VOYAGE_END;
    const next = onward(c);
    const ending = w.stage === 'choir' && w.sortie.choirSpared === false ? 'choirLost' : stage.outro;
    const intro = first && !w.standalone ? pendingEntrance(c, entranceAfter(w.stage)) : undefined;
    if (intro) c.pendingAct = intro;
    // Leave the last line of the outgoing act intact. Vote on the order,
    // then raise the curtain on the next act before returning control.
    return playScenes(w, [
      ending, last ? 'crossing' : undefined, last && first ? 'afterglow' : undefined,
      'rollCall', intro, next === 'orihime' ? undefined : STAGES[next].intro,
    ], next);
  }
}

/**
 * Advance the world one tick. A player may have 0..n inputs queued: the server feeds however
 * many arrived, and each one moves that player exactly one step, matching their prediction.
 */
export function stepWorld(w: World, inputs: Map<number, PlayerInput[]>): void {
  w.tick++;
  if (w.scene) {
    if (w.scene.passage) stepPassage(w.scene.passage, w.players, inputs, w.campaign.difficulty);
    for (const p of w.players) {
      const last = inputs.get(p.id)?.at(-1);
      if (last) [p.lastSeq, p.prevButtons] = [last.seq, last.buttons];
    }
    return stepScene(w);
  }
  const env = envOf(w);
  const vane = yieldedVane(w);
  const speak = !!vane && asksToSpeak(w.players,inputs,vane);
  stepCombat(w, inputs, env);
  if (w.stage === 'nightforge' && w.active >= 0 && w.sortie.bank && w.sortie.bank > 0) {
    // One shared reserve. Heal the first crew member in danger without
    // resurrecting a fallen player or refilling the bank on a retry.
    const patient = w.players.find(p=>isStanding(p) && p.hp < p.d.maxHp*.41);
    if (patient) {
      patient.hp += Math.ceil(patient.d.maxHp*.27);
      w.sortie.bank--;
      emit(w,{e:'heal',x:patient.x,y:patient.y,who:patient.id});
      emit(w,{e:'note',text:`Emergency cell used  ·  ${w.sortie.bank} left`,who:0});
    }
  }
  stepRelief(w, inputs);
  stepRecovery(w);
  stepRooms(w);
  stepWipe(w);
  stepRescue(w);
  stepExits(w, env, speak);
}

/** Both the voyage and the simulator resolve exactly the same combat tick.
 * Their clocks, reinforcement schedules and win conditions differ. */
export function stepCombat(w: World, inputs: Map<number, PlayerInput[]>, env = envOf(w)): void {
  stepSupport(w);
  for (const p of w.players) {
    for (const input of inputs.get(p.id) ?? []) {
      const before = p.prevButtons;
      stepPlayer(p, input, env);
      resolvePlayer(w, p);
      stepTouch(w, p, before, input);
    }
    stepPending(w, p);
  }
  stepRules(w);
  stepBarrage(w);
  stepThreads(w);
  if (env.stage.mode === 'space') stepFlak(w);
  for (const e of [...w.enemies]) if (e.state !== 'dead') (isBoss(e.kind) ? stepBoss : stepGrunt)(w, e, env);
  if (w.shots.length) w.shots = w.shots.filter((b) => b.life > 0 && stepShot(w, b, env.solid));
  w.hazards = w.hazards.filter((h) => stepHazard(w, h));
  stepPickups(w);
  stepFallen(w);
  reap(w);
}
