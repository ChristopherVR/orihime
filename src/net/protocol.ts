import { HERO_IDS, MAX_STAT, STATS } from '../sim/data.ts';
import { ALL_BUTTONS, type Enemy, type Fight, type GameEvent, type Grave, type Player, type PlayerInput, type Profile, type Projectile, type Ring, type Stats } from '../sim/types.ts';
import { clamp } from '../sim/math.ts';

/** Bump whenever message shapes or sim behaviour change: mismatched clients are turned away. */
export const PROTOCOL = 1;

export type EnemyView = Omit<Enemy, 'mem'>;

export interface Snapshot {
  tick: number;
  players: Player[];
  enemies: EnemyView[];
  projectiles: Projectile[];
  rings: Ring[];
  graves: Grave[];
  fight: Fight;
  loop: number;
  wipe: number;
  /** Events since the previous snapshot. */
  events: GameEvent[];
}

export type ClientMsg =
  | { t: 'hello'; v: number; room: string; players: Profile[] }
  | { t: 'add'; profile: Profile }
  | { t: 'drop'; pid: number }
  | { t: 'in'; pid: number; i: PlayerInput }
  | { t: 'ping'; c: number; rtt: number };

export type ServerMsg =
  | { t: 'welcome'; room: string; pids: number[] }
  | { t: 'added'; pid: number }
  | { t: 'snap'; s: Snapshot }
  | { t: 'pong'; c: number }
  | { t: 'error'; msg: string };

// Everything below treats its argument as hostile: it came over a socket.

const num = (v: unknown, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : 0;
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : {};

export function cleanProfile(raw: unknown): Profile {
  const p = obj(raw);
  const s = obj(p.stats);
  const stats = Object.fromEntries(STATS.map((k) => [k, Math.floor(num(s[k], 0, MAX_STAT))])) as Stats;
  const name = typeof p.name === 'string' ? p.name.replace(/[^\p{L}\p{N} _'.-]/gu, '').trim().slice(0, 14) : '';
  return {
    name: name || 'Loose End',
    hero: HERO_IDS.find((h) => h === p.hero) ?? 'bobbin',
    stats,
    buttons: Math.floor(num(p.buttons, 0, 999_999)),
  };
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
    case 'hello':
      return {
        t: 'hello',
        v: num(m.v, 0, 1e6),
        room: typeof m.room === 'string' ? m.room.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8) : '',
        players: Array.isArray(m.players) ? m.players.slice(0, 4).map(cleanProfile) : [],
      };
    case 'add':
      return { t: 'add', profile: cleanProfile(m.profile) };
    case 'drop':
      return { t: 'drop', pid: num(m.pid, 0, 1e9) };
    case 'in':
      return { t: 'in', pid: num(m.pid, 0, 1e9), i: cleanInput(m.i) };
    case 'ping':
      return { t: 'ping', c: num(m.c, 0, Number.MAX_SAFE_INTEGER), rtt: num(m.rtt, 0, 5000) };
    default:
      return null;
  }
}
