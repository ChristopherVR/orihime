import { clamp, dist } from './math.ts';

export type Shape =
  | { kind: 'rect'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'circle'; x: number; y: number; r: number };

export interface Zone {
  /** The floor is the union of these. Neighbours must overlap by more than a body width. */
  floor: Shape[];
  /** Round obstacles. */
  props: { kind: string; x: number; y: number; r: number }[];
  arena: { x: number; y: number; r: number };
  lamp: { x: number; y: number };
  spawns: { x: number; y: number }[];
  lint: { x: number; y: number }[];
}

export const SEWING_ROOM: Zone = {
  floor: [
    { kind: 'rect', x0: -640, y0: 760, x1: 640, y1: 1560 },
    { kind: 'rect', x0: -130, y0: -40, x1: 130, y1: 900 },
    { kind: 'circle', x: 0, y: -640, r: 720 },
  ],
  props: [
    { kind: 'spool', x: -430, y: 930, r: 58 },
    { kind: 'button', x: 420, y: 980, r: 62 },
    { kind: 'spool', x: 470, y: 1400, r: 58 },
    { kind: 'button', x: -480, y: 1420, r: 62 },
  ],
  arena: { x: 0, y: -640, r: 720 },
  lamp: { x: 0, y: 1330 },
  spawns: [
    { x: -60, y: 1420 }, { x: 60, y: 1420 }, { x: -150, y: 1380 }, { x: 150, y: 1380 },
  ],
  lint: [
    { x: -240, y: 960 }, { x: 260, y: 860 }, { x: 0, y: 520 }, { x: 50, y: 300 },
  ],
};

function nearestInside(s: Shape, x: number, y: number, r: number): [number, number] {
  if (s.kind === 'rect') return [clamp(x, s.x0 + r, s.x1 - r), clamp(y, s.y0 + r, s.y1 - r)];
  const d = dist(x, y, s.x, s.y);
  const max = s.r - r;
  return d <= max ? [x, y] : [s.x + ((x - s.x) / d) * max, s.y + ((y - s.y) / d) * max];
}

/** Closest legal spot for a body of radius r. `locked` confines it to the arena. */
export function confine(zone: Zone, x: number, y: number, r: number, locked: boolean): [number, number] {
  if (locked) return nearestInside({ kind: 'circle', ...zone.arena }, x, y, r);
  for (const p of zone.props) {
    const d = dist(x, y, p.x, p.y);
    const min = p.r + r;
    if (d < min) {
      const k = d > 0.01 ? min / d : 0;
      x = k ? p.x + (x - p.x) * k : p.x + min;
      y = k ? p.y + (y - p.y) * k : p.y;
    }
  }
  let best: [number, number] = [x, y];
  let bestD = Infinity;
  for (const s of zone.floor) {
    const q = nearestInside(s, x, y, r);
    const d = dist(x, y, q[0], q[1]);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}
