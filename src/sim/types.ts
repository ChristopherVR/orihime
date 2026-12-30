import type { EntranceId } from '../story/entrances.ts';
import type { Passage } from './passage.ts';
import type { Stitch } from './jump.ts';
import type { RecordBook, Sortie, Order } from './rescue.ts';
import type { RadioId } from '../story/radio.ts';
import type { SceneId } from '../story/scenes.ts';
import type { Bag, Derived } from './items.ts';
import type { StageId } from './stages.ts';
import type { ErrandId } from './errands.ts';
import type { TalkId } from '../story/talks.ts';

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
export const MAX_PLAYERS = 4;

/** Button bits in PlayerInput.buttons. */
export const Btn = {
  Attack: 1, Heavy: 2, Dodge: 4, Parry: 8, Heal: 16, Interact: 32, Thread: 64, Special: 128, Shoot: 256,
} as const;
export const ALL_BUTTONS = 511;

/** One tick of intent from one player. */
export interface PlayerInput {
  seq: number;
  mx: number;
  my: number;
  /** Aim direction. (0,0) means "face where I walk". */
  ax: number;
  ay: number;
  buttons: number;
}

export type HeroId = 'kaito' | 'mira' | 'juno' | 'reyes';
export type Stat = 'vigor' | 'grit' | 'edge' | 'aim';
export type Stats = Record<Stat, number>;
/** What a player is in charge of. Ground missions differ: some are fought in a Strider frame, some on a sand skiff. */
export type Craft = 'foot' | 'ship' | 'wing' | 'strider' | 'skiff';

/** What a player carries between sessions. Sent by the client, so always sanitised. */
export interface Profile {
  name: string;
  hero: HeroId;
  stats: Stats;
  scrap: number;
  cores: number;
  bag: Bag;
}

export type ShipPart = 'hull' | 'guns' | 'missiles' | 'engine' | 'cannon';
/** Shared progress. Belongs to the room; everyone aboard saves a copy. */
export interface Campaign {
  records: RecordBook;
  /** The crew's standing order, replaced at the next debrief. */
  order?: Order;
  /** Most recently completed stop, including a revisit. The completion log
   * keeps its original order for the journal. */
  berth?: StageId;
  done: StageId[];
  /** Secret stages whose entrance has been found. */
  found: StageId[];
  seen: SceneId[];
  /** Cleared the previous finale but have not yet finished its act opening. */
  pendingAct?: EntranceId;
  /** Kaito put the list on the wire at the ice docks. */
  tug?: boolean;
  /** Best shipment brought across Jupiter. One battery per intact crossing. */
  convoy?: number;
  /** Most districts heated on a visit to the forge. */
  districts?: number;
  ship: Record<ShipPart, number>;
  difficulty: number;
  /** Conversations had aboard, and which answer was given. */
  told: Partial<Record<TalkId, number>>;
  /** Errands taken on, and how far along each is. */
  errands: Partial<Record<ErrandId, number>>;
  /** Times the full voyage has been finished. */
  loop: number;
}

export type PlayerState =
  | 'free' | 'attack' | 'heavy' | 'dodge' | 'parry' | 'heal' | 'special' | 'thread' | 'hurt' | 'held' | 'down' | 'dead' | 'charge' | 'beam';

export interface Hit {
  damage: number;
  /** Where the blow came from, for knockback. */
  x: number;
  y: number;
  knock: number;
  parryable: boolean;
  /** Attacking enemy, if it was a melee blow. */
  enemy: number;
}

export interface Player {
  id: number;
  slot: number;
  name: string;
  hero: HeroId;
  craft: Craft;
  stats: Stats;
  scrap: number;
  cores: number;
  /** Numbers worked out from hero, stats, gear and ship upgrades. */
  d: Derived;
  x: number;
  y: number;
  /** Momentum; only craft in space keep it. */
  vx: number;
  vy: number;
  dx: number;
  dy: number;
  kx: number;
  ky: number;
  state: PlayerState;
  t: number;
  combo: number;
  /** While rolling, the first avoided impact earns credit for this dodge. */
  evaded?: boolean;
  /** Increments per swing so one swing hits each enemy once. */
  swing: number;
  hp: number;
  stamina: number;
  staminaDelay: number;
  flasks: number;
  meter: number;
  /** Sidearm heat, 0..100. Locks the gun when it tops out. */
  heat: number;
  jam: boolean;
  /** Ticks until the primary and secondary weapons can fire again. */
  cool: number;
  cool2: number;
  /** Strider jump jet recharge, in simulation ticks from takeoff. */
  jumpCool: number;
  iframes: number;
  moving: boolean;
  /** Shot requested by this step: 1 sidearm/main battery, 2 missiles. The world turns it into projectiles. */
  fire: 0 | 1 | 2;
  queued: number;
  queuedT: number;
  prevButtons: number;
  lastSeq: number;
  /** Encounter room this player is standing in, or -1. */
  room: number;
  bleed: number;
  revive: number;
  /** Latency allowance: ticks in which a dodge still cancels a blow that already landed. */
  grace: number;
  pending: (Hit & { t: number }) | null;
}

export type EnemyKind =
  // on foot
  | 'trooper' | 'lancer' | 'drone' | 'hound' | 'shield' | 'mortar' | 'crawler' | 'crab' | 'wraith' | 'lint'
  // in space
  | 'fighter' | 'bomber' | 'destroyer' | 'carrier' | 'mine' | 'platform' | 'spore' | 'turret'
  // mini-bosses and bosses
  | BossKind;
export type BossKind =
  | 'walker' | 'warden' | 'burrower' | 'loader' | 'tessaly' | 'sovereign' | 'baron'
  | 'picket' | 'mirage' | 'carrion' | 'leviathan' | 'noctuary' | 'lantern';

export type EnemyState =
  | 'sleep' | 'wake' | 'stalk' | 'windup' | 'active' | 'recover' | 'stagger' | 'roar' | 'plead' | 'dead';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  poise: number;
  maxPoise: number;
  poiseDelay: number;
  state: EnemyState;
  t: number;
  /** How long this stagger lasts. */
  stun: number;
  move: string;
  phase: number;
  target: number;
  /** Ticks left being held by a taut line. */
  bound: number;
  radius: number;
  elite: boolean;
  /** Encounter it belongs to, or -1 for a wanderer. */
  room: number;
  /** Ship section: rides on this enemy at (ox, oy). */
  parent: number;
  ox: number;
  oy: number;
  homeX: number;
  homeY: number;
  /** Move scratch space: landing spot, charge direction. */
  tx: number;
  ty: number;
  pause: number;
  /** Server only: never sent. */
  mem: { swings: Record<number, number>; struck: number[]; cooldowns: Record<string, number>; threat: Record<number, number>; damage: number };
}

export type ShotKind = 'bolt' | 'orb' | 'shell' | 'missile' | 'torpedo' | 'slug' | 'lance' | 'pin' | 'shard';
export interface Projectile {
  id: number;
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  poise: number;
  /** Magenta: can be parried. */
  pink: boolean;
  /** 0 = enemy, otherwise the player who fired it. */
  owner: number;
  life: number;
  /** Radians per tick it can steer toward a target. */
  homing: number;
  pierce: boolean;
  hit: number[];
}

/** Telegraphed area attacks. `delay` counts down first and is the warning. */
export interface Hazard {
  id: number;
  kind: 'ring' | 'blast' | 'beam' | 'pool' | 'lightning';
  x: number;
  y: number;
  /** Radius, or half-width for a beam. */
  r: number;
  a: number;
  len: number;
  /** ring: growth per second; beam: radians per tick. */
  speed: number;
  max: number;
  damage: number;
  delay: number;
  /** Original delay, so the client can draw progress. */
  warn: number;
  life: number;
  owner: number;
  /** Beams follow this enemy or player if set. */
  from: number;
  struck: number[];
}

/** Things lying about: dropped scrap piles, loot, healing. */
export interface Pickup {
  id: number;
  kind: 'grave' | 'heal';
  /** Only this player may take it; 0 = anyone. */
  player: number;
  x: number;
  y: number;
  amount: number;
}

export type Technique = 'dawn' | 'strike' | 'stomp' | 'ram' | 'torpedo';

export type GameEvent =
  | { e: 'cover'; x:number; y:number; who:number }
  | { e: 'incoming'; x:number; y:number; who:number; name:string }
  | { e: 'flyby'; x:number; y:number; who:number; r:number; rank:number }
  | { e: 'mayday' | 'winch' | 'rescued' | 'lostSignal'; x: number; y: number; i: number }
  | { e: 'swing'; x: number; y: number; a: number; range: number; half: number; big: boolean; who: number }
  | { e: 'hit'; x: number; y: number; n: number; big: boolean; id: number; technique?: Technique }
  | { e: 'ouch'; x: number; y: number; n: number; who: number }
  | { e: 'parry' | 'evade' | 'dodge' | 'heal' | 'special' | 'down' | 'revived' | 'levelup' | 'held' | 'freed' | 'charge' | 'cannon' | 'jam'; x: number; y: number; who: number }
  | { e: 'shoot'; x: number; y: number; a: number; kind: ShotKind; who: number }
  | { e: 'boom' | 'thunder'; x: number; y: number; r: number }
  | { e: 'barrage'; x: number; y: number; firing: boolean }
  /** Asteroid number `i` of the mission took a knock at (x, y), or came apart. */
  | { e: 'chip'; x: number; y: number; i: number; n: number }
  | { e: 'shatter'; x: number; y: number; r: number; i: number }
  /** Progress on an errand; `n` counts up to what it asked for. */
  | { e: 'errand'; id: ErrandId; n: number }
  /** Automatic deck guns, from the ship to what they shot at. */
  | { e: 'flak'; x: number; y: number; tx: number; ty: number }
  | { e: 'alarm' | 'mount' | 'bladeFall' | 'poof' | 'slam' | 'bonk' | 'roar' | 'pins' | 'snare' | 'pickup' | 'break' | 'whoosh' | 'open' | 'chest' | 'ping' | 'block' | 'warp' | 'echo'; x: number; y: number }
  | { e: 'loot'; x: number; y: number; who: number; name: string; rarity: number }
  | { e: 'radio'; id: RadioId }
  | { e: 'note'; text: string; who: number }
  | { e: 'boss'; kind: BossKind }
  | { e: 'tell'; parry: boolean; x: number; y: number }
  | { e: 'song'; moment: 'call' | 'reply' | 'broken'; x: number; y: number }
  | { e: 'rest' | 'wipe' | 'victory' | 'cleared' };

/** The part of the world both sides need to know what floor exists and who is locked in where. */
export interface StageState {
  stage: StageId;
  /** Bitmask of cleared encounters. */
  done: number;
  /** Bitmask of opened secrets. */
  open: number;
  /** Bitmask of scenery that has been smashed. */
  broken: number;
  /** Encounter in progress, or -1. */
  active: number;
}

export interface World extends StageState {
  /** Standalone chapter play ends at the report. Never part of a save. */
  standalone?: boolean;
  sortie: Sortie;
  tick: number;
  rng: number;
  nextId: number;
  campaign: Campaign;
  players: Player[];
  /** Players whose connection dropped. Out of the world, but their place in the party is kept. */
  away: Player[];
  enemies: Enemy[];
  shots: Projectile[];
  hazards: Hazard[];
  pickups: Pickup[];
  /** What each piece of scenery can still take, by its place in the mission's list; 0 for things nothing will break. */
  rocks: number[];
  /** Opened chests, bitmask. */
  chests: number;
  /** Beacon the party last rested at. */
  lamp: number;
  /** Wave within the active encounter. */
  wave: number;
  /** Somebody has raised the alarm in this encounter (stealth missions). */
  alarm: boolean;
  /** Ticks still to hold out in a fight that cannot be won, or 0. */
  siege: number;
  /** -1 until the site opens, then ticks holding the capsule followed by the shuttle's approach. */
  recovery: number;
  /** Player at the wheel in space. */
  helm: number;
  /** Cinematic everyone is watching. The world stands still behind it. */
  scene: { id: SceneId; t: number; ready: number[]; queue: SceneId[]; next: StageId | null; stitch?: Stitch; passage?: Passage } | null;
  /** How well the last jump was sewn, until the ship arrives and spends it. */
  sewn: number;
  /** The stage's goal is met; the exit is live. */
  complete: boolean;
  wipe: number;
  /** One-off radio lines already played this mission. */
  said: RadioId[];
  /** Encounter introductions already shown on this visit, retained across a wipe. */
  introduced: number;
  bags: Map<number, Bag>;
  /** Players whose bag changed since it was last sent. */
  dirty: Set<number>;
  events: GameEvent[];
}
