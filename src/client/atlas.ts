import { Vector3 } from 'three';
import { errandOf, ERRAND_IDS, isOpen } from '../sim/errands.ts';
import { MISSIONS, STAGES, berth, orbitOf, unlocked, type StageId } from '../sim/stages.ts';
import type { Campaign } from '../sim/types.ts';

export const SCALES = ['sol', 'near', 'galaxy', 'group'] as const;
export type Scale = (typeof SCALES)[number];
export const REGION: Record<Scale, string> = { sol: 'Sol', near: 'Local stars', galaxy: 'Milky Way', group: 'Local Group' };

export interface Place {
  name: string;
  scale: Scale;
  at: Vector3;
  r: number;
  yaw?: number;
  pitch?: number;
  /** Distance from Sol in light years. */
  range: number;
  /** Faint signal and bearing before the crew identifies an optional landing. */
  signal?: [name: string, clue: string];
}
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const polar = (r: number, a: number, y = 0) => v(Math.cos(a) * r, y, Math.sin(a) * r);
/** The home system's address in each coordinate space, also used by the zoom camera. */
export const SOL: Record<Scale, Vector3> = { sol: v(0, 0, 0), near: v(-460, 0, 150), galaxy: v(-270, 6, 400), group: v(-471, -24, 108) };
const earth = polar(205, 2.25),
  mars = polar(318, 0.72),
  jupiter = polar(470, 3.62);

/** Chart addresses are independent of story order. A new destination needs
 * an address on a scale, never an insertion into a chain of route segments.
 * An optional stop's first approach follows its actual in-level exit. */
export const PLACES: Record<StageId, Place> = {
  orihime: { name: 'Orihime', scale: 'sol', at: earth, r: 21, range: 0.00001581 },
  harbor: { name: 'Earth', scale: 'sol', at: earth, r: 21, range: 0.00001581 },
  moon: { name: 'Luna', scale: 'sol', at: earth.clone().add(v(-52, 9, -8)), r: 7.5, range: 0 },
  mars: { name: 'Mars', scale: 'sol', at: mars, r: 15, yaw: -0.51, range: 0.0000241 },
  jupiter: { name: 'Jupiter', scale: 'sol', at: jupiter, r: 54, yaw: 1.13, range: 0.0000822 },
  saturn: { name: 'Saturn', scale: 'sol', at: polar(660, 5.35), r: 43, range: 0.000151 },
  nightforge: { name: 'Pluto', scale: 'sol', at: polar(900, 2.86, 90), r: 13, range: 0.00063 },
  reef: { name: 'Reef of Ships', scale: 'near', at: v(-164, 68, -342), r: 42, yaw: 0.35, pitch: 0.2, range: 40 },
  kharis: { name: 'Kharis', scale: 'near', at: v(365, -32, 202), r: 30, range: 340 },
  choir: { name: 'The Choir', scale: 'galaxy', at: v(-532, 38, -62), r: 62, yaw: -0.3, pitch: 0.22, range: 3800 },
  vault: {
    name: 'Lit Comet',
    scale: 'galaxy',
    at: v(-330, 56, -432),
    r: 11,
    yaw: 0.5,
    pitch: 0.12,
    range: 9200,
    signal: ['Stationary comet', 'Follow the signal north from the middle of the Choir.'],
  },
  gate: { name: 'Rimward Gate', scale: 'galaxy', at: v(696, 46, -503), r: 46, yaw: 0.72, pitch: 0.1, range: 26000 },
  box: {
    name: 'Sewing Box',
    scale: 'sol',
    at: mars.clone().add(v(20, 7, 8)),
    r: 3,
    yaw: 0.75,
    pitch: 0.1,
    range: 0.0000241,
    signal: ['Faint melody', 'Listen for music beside the cracked wall in the west yard of the Red Relay.'],
  },
  penelope: {
    name: 'Penelope',
    scale: 'sol',
    at: jupiter.clone().add(v(-14, -14, 66)),
    r: 8,
    yaw: -0.12,
    pitch: 0.02,
    range: 0.0000822,
    signal: ['Distress beacon', 'Search below the wrecks on the southern edge of the storm.'],
  },
};
export const scaleOf = (id: StageId) => PLACES[id].scale;
export { berth };
/** A diversion or repeat landing must never restore days to Earth's clock. */
export function daysLeft(c: Campaign, to: StageId = berth(c)) {
  return c.done.reduce((days, id) => Math.min(days, STAGES[id].days), STAGES[to].days);
}

/** Distances use bearings and the ship's charted ranges. The maps compress
 * interstellar distances so that nearby and remote systems remain legible. */
function position(id: StageId) {
  const p = PLACES[orbitOf(id)];
  return p.at.clone().sub(SOL[p.scale]).setLength(p.range);
}
export function reach(from: StageId, to: StageId): string {
  const d = position(from).distanceTo(position(to));
  if (!d) return (from === 'moon') !== (to === 'moon') ? '1.3 light seconds' : 'Same orbit';
  return d >= 1 ? `${Math.round(d).toLocaleString('en-GB')} light years` : `${Math.max(1, Math.round(d * 525960))} light minutes`;
}

const landings = new Map<StageId, StageId>();
for (const id of MISSIONS) for (const exit of STAGES[id].exits) if (exit.to) landings.set(exit.to, id);

export type Access = 'open' | 'locked' | 'signal' | 'hidden';
export function contact(c: Campaign, id: StageId): Access {
  if (unlocked(c, id)) return 'open';
  if (!STAGES[id].hidden) return 'locked';
  const via = landings.get(id);
  if (!via || !PLACES[id].signal || !unlocked(c, via)) return 'hidden';
  return c.done.includes(via) || requests(c, id).length ? 'signal' : 'hidden';
}

export function requests(c: Campaign, id: StageId) {
  return ERRAND_IDS.filter((k) => isOpen(c, k) && errandOf(k).at === id).map(errandOf);
}

/** One plotted course at a time. Before a side entrance is found the helm
 * takes the party to the survey area, preserving the actual discovery. */
export function destination(c: Campaign, id: StageId): StageId | null {
  const status = contact(c, id);
  if (status === 'open') return id;
  if (status === 'signal') return landings.get(id) ?? null;
  return null;
}
export const satellites = (id: StageId) => MISSIONS.filter((k) => landings.get(k) === id);
export const primary = (id: StageId) => landings.get(id);
