import { cleanBindings, cleanCampaign, cleanProfile } from '../net/protocol.ts';
import { HEROES, type Bag } from '../sim/items.ts';
import type { Campaign, HeroId, Player, Profile } from '../sim/types.ts';
import type { Device } from './input.ts';

/** Saves live in this browser. They are cleaned on the way in, exactly like anything from a socket. */
const key = (k: string) => `orihime:${k}`;
/** Stands in where the browser refuses storage, so a voyage at least lasts until the page closes. */
const memory = new Map<string, string>();
function get(k: string): unknown {
  try {
    return JSON.parse(memory.get(k) ?? localStorage.getItem(key(k)) ?? 'null');
  } catch {
    return null;
  }
}
function put(k: string, v: unknown): void {
  const text = JSON.stringify(v);
  try {
    localStorage.setItem(key(k), text);
    memory.delete(k);
  } catch {
    memory.set(k, text);
  }
}

export const loadText = (k: string) => String(get(k) ?? '');
export const saveText = (k: string, v: string) => put(k, v);

/** Key bindings belong to this browser, not to a voyage. */
export const loadControls = () => cleanBindings(get('controls'));
export const saveControls = (b: Record<string, readonly string[]>) => put('controls', b);

/** One character per hero and couch seat. */
export function loadProfile(seat: number, hero: HeroId, name: string): Profile {
  const raw = get(`crew:${seat}:${hero}`) as object | null;
  return { ...cleanProfile({ ...raw, hero }), name: cleanProfile({ name: name.trim() || HEROES[hero].name }).name };
}
export function saveProfile(seat: number, p: Player, bag: Bag): void {
  put(`crew:${seat}:${p.hero}`, { stats: p.stats, scrap: p.scrap, cores: p.cores, bag });
}

export const loadCampaign = (): Campaign | null => {
  const raw = get('voyage');
  return raw ? cleanCampaign(raw) : null;
};
export const saveCampaign = (c: Campaign) => put('voyage', c);
/** What a guest keeps: the host's progress added to their own, never taking any away. */
export function mergeCampaign(mine: Campaign | null, theirs: Campaign): Campaign {
  if (!mine || theirs.loop > mine.loop) return theirs;
  if (theirs.loop < mine.loop) return mine;
  const both = <T>(a: T[], b: T[]) => [...new Set([...a, ...b])];
  const ship = { ...mine.ship };
  for (const k of Object.keys(ship) as (keyof typeof ship)[]) ship[k] = Math.max(ship[k], theirs.ship[k]);
  const errands = { ...mine.errands };
  for (const k of Object.keys(theirs.errands) as (keyof typeof errands)[]) errands[k] = Math.max(errands[k] ?? 0, theirs.errands[k]!);
  return { ...mine, told: { ...theirs.told, ...mine.told }, errands, done: both(mine.done, theirs.done), found: both(mine.found, theirs.found), seen: both(mine.seen, theirs.seen), ship };
}

/** This tab's place in an online game, so that a reload can claim it back. Other tabs have their own. */
export interface Place {
  room: string;
  token: string;
  host: boolean;
  devices: Device[];
}
export const keepPlace = (p: Place) => sessionStorage.setItem(key('place'), JSON.stringify(p));
export const forgetPlace = () => sessionStorage.removeItem(key('place'));
export function loadPlace(room: string): Place | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(key('place')) ?? 'null') as Place | null;
    return p?.token && p.room === room.trim().toUpperCase() ? p : null;
  } catch {
    return null;
  }
}
export const forgetVoyage = () => put('voyage', null);
