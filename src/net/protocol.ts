import { pendingEntrance } from '../story/entrances.ts';
import { PLAN_IDS, FINISHES } from '../sim/plans.ts';
import { JUMP } from '../sim/jump.ts';
import { ORDER_IDS, SIGNALS, type Mission, type RecordBook } from '../sim/rescue.ts';
import { SCENES, type SceneId } from '../story/scenes.ts';
import { TALK_IDS } from '../story/talks.ts';
import { DIFFICULTIES } from '../sim/difficulty.ts';
import { ERRAND_IDS, errandOf } from '../sim/errands.ts';
import {
  AFFIX_IDS, BAG_SIZE, BASE_IDS, HERO_IDS, MAX_LEVEL, MAX_PART, MAX_PLUS, MAX_STAT, RARITY, SHIP_PARTS, STAT_IDS, WORN, fits, starterBag,
  type Bag, type Item, type WornSlot,
} from '../sim/items.ts';
import { clamp } from '../sim/math.ts';
import { FIRST, STAGE_IDS, type StageId } from '../sim/stages.ts';
import {
  ALL_BUTTONS, type Campaign, type Enemy, type GameEvent, type HeroId, type Pickup, type Player, type PlayerInput, type Profile, type Projectile, type Hazard,
  type ShipPart, type StageState, type Stats, type World,
} from '../sim/types.ts';
import type { Action } from '../sim/world.ts';

/** Bump whenever message shapes or sim behaviour change: mismatched clients are turned away. */
export const PROTOCOL = 20;
export const ROOM_LENGTH = 6;
export function isRoomCode(code: string): boolean {
  return code.length === ROOM_LENGTH && /^[A-Z]+$/.test(code);
}

export type EnemyView = Omit<Enemy, 'mem'>;

export interface Snapshot extends StageState {
  sortie: World['sortie'];
  tick: number;
  players: Player[];
  enemies: EnemyView[];
  shots: Projectile[];
  hazards: Hazard[];
  pickups: Pickup[];
  campaign: Campaign;
  rocks: number[];
  chests: number;
  lamp: number;
  wave: number;
  alarm: boolean;
  siege: number;
  recovery: number;
  helm: number;
  scene: World['scene'];
  complete: boolean;
  wipe: number;
  /** Events since the previous snapshot. */
  events: GameEvent[];
}

export type ClientMsg =
  /** `token` claims a place kept in `room`; `players` join afresh if it is not kept any more. */
  | { t: 'hello'; v: number; room: string; token: string; players: Profile[]; campaign?: Campaign }
  /** Leaving on purpose. A socket that just closes is a dropped connection. */
  | { t: 'bye' }
  | { t: 'add'; profile: Profile }
  | { t: 'drop'; pid: number }
  | { t: 'in'; pid: number; i: PlayerInput }
  | { t: 'act'; pid: number; act: Action }
  | { t: 'ping'; c: number; rtt: number };

export type ServerMsg =
  /** `token` gets these players back after a drop. Secret: only their own connection hears it. */
  | { t: 'welcome'; room: string; pids: number[]; token: string; host: boolean }
  /** This place is being played from another connection now. */
  | { t: 'replaced' }
  | { t: 'added'; pid: number }
  | { t: 'snap'; s: Snapshot }
  /** Bags change rarely, so they travel on their own and only to their owner. */
  | { t: 'bag'; pid: number; bag: Bag }
  | { t: 'no'; pid: number; msg: string }
  | { t: 'pong'; c: number }
  | { t: 'error'; msg: string };

// Everything below treats its argument as hostile: it came over a socket.

const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : lo > 0 ? lo : 0);
const int = (v: unknown, lo: number, hi: number) => Math.floor(num(v, lo, hi));
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const pick = <T extends string>(all: readonly T[], v: unknown): T | undefined => all.find((k) => k === v);
const picks = <T extends string>(all: readonly T[], v: unknown): T[] => all.filter((k) => list(v, 64).includes(k));
/** A few known names, each with a small whole number. */
const counts = <T extends string>(all: readonly T[], v: unknown, max: (k: T) => number): Partial<Record<T, number>> => {
  const o = obj(v);
  return Object.fromEntries(all.filter((k) => Object.hasOwn(o, k)).map((k) => [k, int(o[k], 0, max(k))])) as Partial<Record<T, number>>;
};
const SCENE_IDS = Object.keys(SCENES) as SceneId[];
const PARTS = Object.keys(SHIP_PARTS) as ShipPart[];

function cleanItem(raw: unknown, uid: number): Item | null {
  const i = obj(raw);
  const base = pick(BASE_IDS, i.base);
  if (!base) return null;
  const rarity = int(i.rarity, 0, RARITY.length - 1);
  const affixes: Item['affixes'] = [];
  for (const a of list(i.affixes, rarity)) {
    const [key, roll] = list(a, 2);
    const k = pick(AFFIX_IDS, key);
    if (k && !affixes.some((o) => o[0] === k)) affixes.push([k, num(roll, 0, 1)]);
  }
  return { uid, base, rarity, level: int(i.level, 1, MAX_LEVEL), plus: int(i.plus, 0, MAX_PLUS), affixes };
}

export function cleanBag(raw: unknown, hero: HeroId): Bag {
  const b = obj(raw);
  const worn = obj(b.worn);
  const bag: Bag = { items: [], worn: { weapon: 0, sidearm: 0, suit: 0, module1: 0, module2: 0 }, nextUid: 1 };
  // Renumber as we go: item ids from a save cannot be trusted to be unique.
  for (const r of list(b.items, BAG_SIZE)) {
    const item = cleanItem(r, bag.nextUid);
    if (!item) continue;
    bag.items.push(item);
    bag.nextUid++;
    const was = obj(r).uid;
    const slot = WORN.find((s) => worn[s] === was && !bag.worn[s] && fits(item, s));
    if (slot) bag.worn[slot] = item.uid;
  }
  return bag.worn.weapon && bag.worn.sidearm ? bag : starterBag(hero);
}

export function cleanProfile(raw: unknown): Profile {
  const p = obj(raw);
  const s = obj(p.stats);
  const hero = pick(HERO_IDS, p.hero) ?? 'kaito';
  const name = typeof p.name === 'string' ? p.name.replace(/[^\p{L}\p{N} _'.-]/gu, '').trim().slice(0, 14) : '';
  return {
    name: name || 'Ensign',
    hero,
    stats: Object.fromEntries(STAT_IDS.map((k) => [k, int(s[k], 0, MAX_STAT)])) as Stats,
    scrap: int(p.scrap, 0, 9_999_999),
    cores: int(p.cores, 0, 9_999),
    bag: cleanBag(p.bag, hero),
  };
}

export function cleanCampaign(raw: unknown): Campaign {
  const c = obj(raw);
  const ship = obj(c.ship);
  const done = picks(STAGE_IDS, c.done);
  const pendingAct = pendingEntrance({done}, c.pendingAct);
  const records: RecordBook = {};
  const book = obj(c.records);
  for (const id of Object.keys(SIGNALS) as Mission[]) {
    const r = obj(book[id]);
    if (!int(r.clears, 0, 9999)) continue;
    records[id] = {
      stars: int(r.stars, 1, 3), signals: int(r.signals, 0, 3),
      ticks: int(r.ticks, 1, 1e9), clears: int(r.clears, 1, 9999),
    };
  }
  const order = pick(ORDER_IDS, c.order);
  return {
    records, ...(order && { order }),
    // Voyages saved before Saturn and Mars came first: whoever has the ship has been there.
    done: done.includes('harbor') ? [...new Set([...FIRST, ...done])] : done,
    ...(done.includes(c.berth as StageId) && c.berth !== 'orihime' ? { berth: c.berth as StageId } : {}),
    found: picks(STAGE_IDS, c.found),
    seen: picks(SCENE_IDS, c.seen),
    ...(pendingAct && { pendingAct }),
    ...(c.tug === true && { tug: true }),
    ...(c.convoy !== undefined && { convoy: int(c.convoy, 0, 3) }),
    ...(c.districts !== undefined && { districts: int(c.districts, 0, 4) }),
    ship: Object.fromEntries(PARTS.map((k) => [k, int(ship[k], 0, MAX_PART)])) as Campaign['ship'],
    difficulty: c.difficulty === undefined ? 1 : int(c.difficulty, 0, DIFFICULTIES.length - 1),
    told: counts(TALK_IDS, c.told, () => 3),
    errands: counts(ERRAND_IDS, c.errands, (id) => errandOf(id).n),
    loop: int(c.loop, 0, 99),
  };
}

/** Saved keys: names to short lists of codes. Which codes are allowed where is up to `client/bindings.ts`. */
export function cleanBindings(raw: unknown): Record<string, string[]> {
  return Object.fromEntries(Object.entries(obj(raw)).slice(0, 128).map(([k, v]) => [k, list(v, 4).filter((c) => typeof c === 'string' && c.length <= 24) as string[]]));
}

export function cleanAction(raw: unknown): Action | null {
  const a = obj(raw);
  const uid = int(a.uid, 0, 1e9);
  const slot = pick<WornSlot>(WORN, a.slot);
  const stat = pick(STAT_IDS, a.stat);
  const part = pick(PARTS, a.part);
  const to = pick<StageId>(STAGE_IDS, a.to);
  const scene = pick(SCENE_IDS, a.scene);
  const talk = pick(TALK_IDS, a.id);
  switch (a.a) {
    case 'equip': return slot ? { a: 'equip', uid, slot } : null;
    case 'unequip': return slot ? { a: 'unequip', slot } : null;
    case 'salvage': return { a: 'salvage', uid };
    case 'upgrade': return { a: 'upgrade', uid };
    case 'build': {
      const mission=pick(PLAN_IDS,a.mission),finish=pick(FINISHES,a.finish);
      return mission && finish ? {a:'build',mission,finish}:null;
    }
    case 'level': return stat ? { a: 'level', stat } : null;
    case 'part': return part ? { a: 'part', part } : null;
    case 'travel': return to ? { a: 'travel', to } : null;
    case 'difficulty': return { a: 'difficulty', n: int(a.n, 0, DIFFICULTIES.length - 1) };
    case 'talk': return talk ? { a: 'talk', id: talk, pick: int(a.pick, 0, 3) } : null;
    case 'ready': {
      const order = scene === 'rollCall' && pick(ORDER_IDS, a.order);
      return scene ? { a: 'ready', scene, ...(order && { order }) } : null;
    }
    case 'pull': return Number.isInteger(a.t) && (a.t as number) >= 0 && (a.t as number) <= JUMP.end ? { a: 'pull', t: a.t as number } : null;
    case 'helm': case 'home': case 'again': return { a: a.a };
    default: return null;
  }
}

export function cleanInput(raw: unknown): PlayerInput {
  const i = obj(raw);
  return {
    seq: Math.floor(num(i.seq, 0, Number.MAX_SAFE_INTEGER)),
    mx: num(i.mx, -1, 1),
    my: num(i.my, -1, 1),
    ax: num(i.ax, -1, 1),
    ay: num(i.ay, -1, 1),
    buttons: num(i.buttons, 0, ALL_BUTTONS) & ALL_BUTTONS,
  };
}

export function parseClientMsg(raw: string): ClientMsg | null {
  let m: Record<string, unknown>;
  try {
    m = obj(JSON.parse(raw));
  } catch {
    return null;
  }
  switch (m.t) {
    case 'hello': {
      if (m.room !== undefined && typeof m.room !== 'string') return null;
      const room = m.room?.toUpperCase() ?? '';
      if (room && !isRoomCode(room)) return null;
      return {
        t: 'hello',
        v: num(m.v, 0, 1e6),
        room,
        token: typeof m.token === 'string' && /^[\w-]{1,64}$/.test(m.token) ? m.token : '',
        players: list(m.players, 4).map(cleanProfile),
        ...(!room && { campaign: cleanCampaign(m.campaign) }),
      };
    }
    case 'bye':
      return { t: 'bye' };
    case 'add':
      return { t: 'add', profile: cleanProfile(m.profile) };
    case 'drop':
      return { t: 'drop', pid: num(m.pid, 0, 1e9) };
    case 'in':
      return { t: 'in', pid: num(m.pid, 0, 1e9), i: cleanInput(m.i) };
    case 'act': {
      const act = cleanAction(m.act);
      return act && { t: 'act', pid: num(m.pid, 0, 1e9), act };
    }
    case 'ping':
      return { t: 'ping', c: num(m.c, 0, Number.MAX_SAFE_INTEGER), rtt: num(m.rtt, 0, 5000) };
    default:
      return null;
  }
}
