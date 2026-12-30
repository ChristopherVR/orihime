import { cleanBindings, cleanCampaign, cleanProfile, isRoomCode } from '../net/protocol.ts';
import { HEROES, HERO_IDS, type Bag } from '../sim/items.ts';
import { ENTRANCES, pendingEntrance } from '../story/entrances.ts';
import { mergeRecords } from '../sim/rescue.ts';
import { MAX_PLAYERS, type Campaign, type HeroId, type Player, type Profile } from '../sim/types.ts';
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

export const loadDisplay = () => get('display');
export const saveDisplay = (value: object) => put('display', value);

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

/** Local seat only. Keep the callsign with this log, without copying
 * profiles, gear or online identities into the campaign. */
export interface OfficerChoice { hero: HeroId; name: string }

export function readOfficer(raw?: unknown): OfficerChoice {
  const value = raw as Partial<OfficerChoice> | null;
  const hero = value?.hero ?? loadText('hero');
  const name = value?.name ?? loadText('name');
  return {
    hero: HERO_IDS.find(h => h === hero) ?? 'kaito',
    name: typeof name === 'string' ? name.slice(0, 14) : '',
  };
}

export interface Voyage {
  id: number;
  saved: number;
  campaign: Campaign;
  officer: OfficerChoice;
}

function readCampaign(raw: unknown): Campaign {
  const c = cleanCampaign(raw);
  // Voyages completed before the closing reel have no separate entry for it.
  if (c.done.includes('gate') && c.seen.includes('crossing') && !c.seen.includes('afterglow')) c.seen.push('afterglow');
  return c;
}

const validId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
const date = (v: unknown) => validId(v) && v <= 8.64e15 ? v : 0;

/** Keep the current campaign at the top level for existing saves. The
 * archive belongs only to this browser, never the multiplayer protocol. */
export function voyages(): Voyage[] {
  const raw = get('voyage') as Record<string,unknown> | null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const current = validId(raw.slot) ? raw.slot : 1;
  const list = [{ id: current, saved: date(raw.saved), campaign: readCampaign(raw), officer: readOfficer(raw.officer) }];
  const ids = new Set([current]);
  if (Array.isArray(raw.earlier)) for (const v of raw.earlier) {
    if (!v || !validId(v.id) || ids.has(v.id) || !Array.isArray(v.campaign?.done)) continue;
    ids.add(v.id);
    list.push({ id:v.id, saved:date(v.saved), campaign:readCampaign(v.campaign), officer:readOfficer(v.officer) });
  }
  return list;
}

export function loadCampaign(id?: number): Campaign | null {
  const list = voyages();
  return (id === undefined ? list[0] : list.find(v=>v.id===id))?.campaign ?? null;
}

/** A single storage write moves the old log and puts the new one on top.
 * A first save remains readable by every previous edition of the game. */
function writeVoyages([current,...earlier]: Voyage[]): void {
  if (current) put('voyage',{...current.campaign,slot:current.id,saved:current.saved,officer:current.officer,earlier});
}

export function startVoyage(campaign: Campaign, officer = readOfficer()): void {
  const list = voyages();
  const id = list.reduce((n,v)=>Math.max(n,v.id),0)+1;
  writeVoyages([{id, saved:Date.now(), campaign, officer}, ...list]);
}

export function selectVoyage(id: number, choice?: {officer: OfficerChoice; difficulty: number}): boolean {
  const list = voyages();
  const next = list.find(v=>v.id===id);
  if (!next) return false;
  // Use the most recent progress even if another tab saved during setup.
  if (choice) {
    next.officer = choice.officer;
    next.campaign.difficulty = choice.difficulty;
  }
  if (choice || next !== list[0]) writeVoyages([next,...list.filter(v=>v!==next)]);
  return true;
}

/** A page already playing one log can finish saving it even if another
 * tab switches to a different one. Crew profiles stay shared by seat. */
export function saveCampaign(campaign: Campaign, id?: number, officer?: OfficerChoice): void {
  const list = voyages();
  const entry = id===undefined ? list[0] : list.find(v=>v.id===id);
  if (!entry) {
    if (!list.length) writeVoyages([{id:id??1, saved:Date.now(), campaign, officer:officer ?? readOfficer()}]);
    return;
  }
  entry.campaign=campaign;
  if (officer) entry.officer=officer;
  entry.saved=Date.now();
  writeVoyages(list);
}
/** What a guest keeps: the host's progress added to their own, never taking any away. */
export function mergeCampaign(mine: Campaign | null, theirs: Campaign): Campaign {
  if (!mine) return theirs;
  const records = mergeRecords(mine.records, theirs.records);
  // A host starting another run must never reset a guest's personal voyage.
  if (theirs.loop !== mine.loop) return { ...mine, records };
  const both = <T>(a: T[], b: T[]) => [...new Set([...a, ...b])];
  const ship = { ...mine.ship };
  for (const k of Object.keys(ship) as (keyof typeof ship)[]) ship[k] = Math.max(ship[k], theirs.ship[k]);
  const errands = { ...mine.errands };
  for (const k of Object.keys(theirs.errands) as (keyof typeof errands)[]) errands[k] = Math.max(errands[k] ?? 0, theirs.errands[k]!);
  const merged: Campaign = { ...mine, records, ship, errands, told: { ...theirs.told, ...mine.told },
    done: both(mine.done, theirs.done), found: both(mine.found, theirs.found), seen: both(mine.seen, theirs.seen) };
  // The host can finish a film between saves. Keep a guest's own pending
  // departure if they are just helping a crew earlier in the voyage.
  const pending = pendingEntrance(merged, theirs.pendingAct) ?? pendingEntrance(merged, mine.pendingAct);
  if (pending && [mine, theirs].every(c => c.pendingAct === pending || !c.done.includes(ENTRANCES[pending].from))) {
    merged.pendingAct = pending;
  } else delete merged.pendingAct;
  return merged;
}

/** This tab's place in an online game, so that a reload can claim it back. Other tabs have their own. */
export interface Place {
  room: string;
  token: string;
  devices: Device[];
}
export function keepPlace(p: Place): void {
  try { sessionStorage.setItem(key('place'), JSON.stringify(p)); }
  catch { /* The active connection still keeps its token in memory. */ }
}
export function forgetPlace(): void {
  try { sessionStorage.removeItem(key('place')); }
  catch { /* Storage may be disabled. */ }
}
export function loadPlace(room: string): Place | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(key('place')) ?? 'null') as Place | null;
    if (!p || !isRoomCode(room) || p.room !== room || typeof p.token !== 'string' || !/^[\w-]{1,64}$/.test(p.token)) return null;
    if (!Array.isArray(p.devices) || !p.devices.length || p.devices.length > MAX_PLAYERS ||
        !p.devices.every(d => typeof d === 'string' && /^(keys2?|touch|pad[0-3])$/.test(d))) return null;
    return {room, token:p.token, devices:p.devices};
  } catch {
    return null;
  }
}
