export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
export const MAX_PLAYERS = 4;

/** Button bits in PlayerInput.buttons. */
export const Btn = {
  Attack: 1,
  Heavy: 2,
  Dodge: 4,
  Parry: 8,
  Heal: 16,
  Interact: 32,
  Thread: 64,
  Special: 128,
  Vigor: 256,
  Grit: 512,
  Edge: 1024,
} as const;
export const ALL_BUTTONS = 2047;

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

export type HeroId = 'bobbin' | 'thimble';
export type Stat = 'vigor' | 'grit' | 'edge';
export type Stats = Record<Stat, number>;

/** What a player carries between sessions. Sent by the client, so always sanitised. */
export interface Profile {
  name: string;
  hero: HeroId;
  stats: Stats;
  buttons: number;
}

export type PlayerState =
  | 'free' | 'attack' | 'heavy' | 'dodge' | 'parry' | 'heal' | 'special' | 'thread' | 'hurt' | 'down' | 'dead';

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
  stats: Stats;
  /** Currency. Dropped when the party is wiped. */
  buttons: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Knockback velocity. */
  kx: number;
  ky: number;
  state: PlayerState;
  /** Ticks spent in the current state. */
  t: number;
  combo: number;
  /** Increments per swing so one swing hits each enemy once. */
  swing: number;
  hp: number;
  stamina: number;
  staminaDelay: number;
  flasks: number;
  meter: number;
  iframes: number;
  /** Walking right now (drives the run cycle). */
  moving: boolean;
  /** Buffered action and how long it stays valid. */
  queued: number;
  queuedT: number;
  prevButtons: number;
  lastSeq: number;
  inArena: boolean;
  bleed: number;
  revive: number;
  /** Latency allowance: ticks in which a dodge still cancels a blow that already landed. */
  grace: number;
  pending: (Hit & { t: number }) | null;
}

export type EnemyKind = 'lint' | 'baron';
export type EnemyState =
  | 'sleep' | 'wake' | 'stalk' | 'windup' | 'active' | 'recover' | 'stagger' | 'roar' | 'dead';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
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
  /** Ticks left being held by a taut thread. */
  bound: number;
  radius: number;
  homeX: number;
  homeY: number;
  /** Move scratch space: landing spot, charge direction. */
  tx: number;
  ty: number;
  pause: number;
  /** Server only: never sent. */
  mem: { swings: Record<number, number>; struck: number[]; cooldowns: Record<string, number>; threat: Record<number, number> };
}

export interface Projectile {
  id: number;
  kind: 'pin' | 'needle';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  /** Pink: can be parried. */
  pink: boolean;
  /** 0 = enemy, otherwise the player who threw it. */
  owner: number;
  life: number;
  hit: number[];
}

/** Expanding shockwave on the floor. */
export interface Ring {
  id: number;
  x: number;
  y: number;
  r: number;
  speed: number;
  max: number;
  damage: number;
  delay: number;
  struck: number[];
}

/** A dead player's dropped buttons. */
export interface Grave {
  id: number;
  player: number;
  x: number;
  y: number;
  amount: number;
}

export type Fight = 'none' | 'active' | 'won';

export type GameEvent =
  | { e: 'swing'; x: number; y: number; a: number; range: number; half: number; big: boolean; who: number }
  | { e: 'hit'; x: number; y: number; n: number; big: boolean; id: number }
  | { e: 'ouch'; x: number; y: number; n: number; who: number }
  | { e: 'parry'; x: number; y: number; who: number }
  | { e: 'evade'; x: number; y: number; who: number }
  | { e: 'dodge' | 'heal' | 'special' | 'down' | 'revived' | 'levelup'; x: number; y: number; who: number }
  | { e: 'poof' | 'slam' | 'bonk' | 'roar' | 'pins' | 'snare' | 'pickup' | 'break' | 'whoosh'; x: number; y: number }
  | { e: 'rest' | 'wipe' | 'fight' | 'victory' };

export interface World {
  tick: number;
  rng: number;
  nextId: number;
  players: Player[];
  enemies: Enemy[];
  projectiles: Projectile[];
  rings: Ring[];
  graves: Grave[];
  fight: Fight;
  /** Boss kills in this room. Each one makes the next fight harder. */
  loop: number;
  /** Counts up once everyone is down. */
  wipe: number;
  /** Events since the last drain. */
  events: GameEvent[];
}
