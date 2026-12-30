import { clamp, dist, segmentDistance } from './math.ts';
import { BODY, ENEMIES, PLAYER, SHIP } from './data.ts';
import { STAGES, type StageDef } from './stages.ts';
import type { Enemy, Player, StageState } from './types.ts';

export type Shape =
  | { kind: 'rect'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'circle'; x: number; y: number; r: number };

export interface Env {
  stage: StageDef;
  floor: Shape[];
  /** Present only while the defeated duellist remains on the court. */
  kneeling?: Pick<Enemy,'x'|'y'>;
  /** Solid scenery still standing. `i` is its place in the mission's list. */
  solid: { x: number; y: number; r: number; i: number }[];
  /** The encounter in progress, if any: whoever is inside its area stays there. */
  active: number;
}

const cache = new Map<string, Env>();
type FloorState = StageState & { enemies?: readonly Pick<Enemy,'kind'|'state'|'x'|'y'>[] };
/** The floor and moving obstacles are the same for a World or Snapshot. */
export function envOf(s: FloorState): Env {
  const key = `${s.stage}:${s.done}:${s.open}:${s.active}:${s.broken}`;
  let env = cache.get(key);
  if (!env) {
    const stage = STAGES[s.stage];
    const cleared = (i: number) => !!(s.done & (1 << i));
    const floor = stage.floor.filter(({ after, secret }) =>
      (after === undefined || (Array.isArray(after) ? after.every(cleared) : cleared(after))) &&
      (secret === undefined || s.open & (1 << secret)));
    const solid = stage.props.map(({ x, y, r }, i) => ({ x, y, r, i })).filter((p) => p.r && !(s.broken & (1 << p.i)));
    env = { stage, floor: floor.map((f) => f.shape), solid, active: s.active };
    if (cache.size > 200) cache.clear();
    cache.set(key, env);
  }
  // A position belongs to this world or snapshot, never the shared
  // floor cache. It must not block shots, loot or the exit trigger.
  if(s.stage==='nightforge' && s.active<0) {
    const kneeling=s.enemies?.find(e=>e.kind==='tessaly' && e.state==='dead');
    if(kneeling)return {...env,kneeling};
  }
  return env;
}

/** Space for the two guards, the planted point and a step back after
 * a lunge. At the rim meet the wall tangentially instead of pushing a
 * player against the collision boundary. All distances are on the floor. */
export const DUEL_SPACE=98;
export function recoveryDirection(p:Player,v:Pick<Enemy,'x'|'y'>):[number,number] {
  const x=p.x-v.x,y=p.y-v.y,d=Math.hypot(x,y);
  const [nx,ny]=d>.01?[x/d,y/d]:p.dx||p.dy?[-p.dx,-p.dy]:[1,0];
  const court=STAGES.nightforge.rooms.find(r=>r.goal)!.area;
  if(court.kind!=='circle'||d>=DUEL_SPACE)return [nx,ny];
  const cx=v.x-court.x,cy=v.y-court.y,offset=Math.hypot(cx,cy);
  const limit=court.r-PLAYER.radius;
  if(offset+DUEL_SPACE<=limit)return [nx,ny];
  const rx=cx/offset,ry=cy/offset;
  // Intersection of the court boundary with a circle round Vane.
  const cap=clamp((limit**2-offset**2-DUEL_SPACE**2)/(2*offset*DUEL_SPACE),-1,1);
  if(nx*rx+ny*ry<=cap)return [nx,ny];
  const side=Math.sign(rx*ny-ry*nx)||(p.slot%2?-1:1);
  const slide=side*Math.sqrt(1-cap*cap);
  return [cap*rx-slide*ry,cap*ry+slide*rx];
}

export function nearestInside(s: Shape, x: number, y: number, r: number): [number, number] {
  if (s.kind === 'rect') return [clamp(x, s.x0 + r, s.x1 - r), clamp(y, s.y0 + r, s.y1 - r)];
  const d = dist(x, y, s.x, s.y);
  const max = s.r - r;
  return d <= max ? [x, y] : [s.x + ((x - s.x) / d) * max, s.y + ((y - s.y) / d) * max];
}
export const inside = (s: Shape, x: number, y: number, margin: number) => {
  const [a, b] = nearestInside(s, x, y, margin);
  return Math.abs(a - x) + Math.abs(b - y) < 0.01;
};

/** Closest legal spot for a body of radius r. `area` confines it to one encounter. */
export function confine(env: Env, x: number, y: number, r: number, area: Shape | null): [number, number] {
  for (const p of env.solid) {
    const d = dist(x, y, p.x, p.y);
    const min = p.r + r;
    if (d < min) {
      const k = d > 0.01 ? min / d : 0;
      x = k ? p.x + (x - p.x) * k : p.x + min;
      y = k ? p.y + (y - p.y) * k : p.y;
    }
  }
  if (area) return nearestInside(area, x, y, r);
  let best: [number, number] = [x, y];
  let bestD = Infinity;
  for (const s of env.floor) {
    const q = nearestInside(s, x, y, r);
    const d = dist(x, y, q[0], q[1]);
    if (d < bestD) [bestD, best] = [d, q];
  }
  return best;
}

/** Distance from a point to the surface of a body; negative inside. Long hulls are capsules. */
export function bodyDistance(e: Enemy, x: number, y: number): number {
  const half = ENEMIES[e.kind].half ?? 0;
  return (half ? segmentDistance(x, y, e.x - half, e.y, e.x + half, e.y) : dist(x, y, e.x, e.y)) - e.radius;
}
export function playerDistance(p: Player, x: number, y: number): number {
  if (p.craft === 'ship') return segmentDistance(x, y, p.x - SHIP.half, p.y, p.x + SHIP.half, p.y) - SHIP.radius;
  return dist(x, y, p.x, p.y) - BODY[p.craft];
}
