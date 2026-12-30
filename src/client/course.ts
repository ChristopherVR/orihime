import { yieldedVane } from '../sim/parley.ts';
import { BODY } from '../sim/data.ts';
import { isUnlocked } from '../sim/errands.ts';
import { STAGES } from '../sim/stages.ts';
import { TALK_RANGE } from '../sim/world.ts';
import { envOf, inside, type Shape } from '../sim/zone.ts';
import { castOf } from '../story/cast.ts';
import type { View } from './session.ts';

export interface Point { x: number; y: number }
export interface Bearing extends Point { what: string }
export interface Pin extends Bearing { pid: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const centre = (s: Shape): Point => s.kind === 'circle' ? { x: s.x, y: s.y } : { x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 };

/** Keep the pause map and the compass pointed at the same objective. */
export function objective(view: View): Bearing | undefined {
  const s = STAGES[view.stage];
  if (view.wipe) return;
  if (s.mode === 'hub') {
    const met = isUnlocked(view.campaign, 'chart');
    const to = s.spots?.find(p => met ? p.kind === 'helm' : p.who === 'maro');
    if (to) return { ...to, what: met ? 'Star chart' : castOf('maro').name };
    return;
  }
  if (view.complete) {
    const vane = yieldedVane(view);
    if (vane) return { x: vane.x, y: vane.y, what: 'Speak to Vane' };
    const exit = s.exits.find(x => x.secret === undefined);
    if (exit) return { ...exit, what: s.recovery ? 'Board the shuttle' : view.stage === 'harbor' ? 'Board Orihime' : view.stage === 'saturn' ? 'Escape the rings' : 'Way out' };
    return;
  }
  if (s.recovery && view.recovery >= 0) return { ...s.recovery, what: 'Recover the capsule' };
  const floor = envOf(view).floor;
  const room = s.rooms[view.active] ?? s.rooms.find((r,i) => {
    if (view.done & (1 << i)) return false;
    const { x, y } = centre(r.area);
    return s.mode === 'space' || floor.some(f => inside(f,x,y,0));
  });
  return room && { ...centre(room.area), what: room.order };
}

/** Labels sit on the diagram. Routes end at the actual console or crew
 * member instead of the geometric centre of the room. */
export function decks(view: Pick<View, 'campaign' | 'players'>): { label: string; at: Point; to: Bearing }[] {
  const ship = STAGES.orihime;
  const available = ship.spots!.filter(s => !s.who || !view.players.some(p => p.hero === s.who));
  return ship.areas!.map(({ shape, name }) => {
    const local = available.filter(p => inside(shape,p.x,p.y,0));
    const station = local.find(p => p.kind !== 'crew' && p.kind !== 'look');
    const bridge = station?.kind === 'helm';
    const spot = (bridge && !isUnlocked(view.campaign,'chart') ? local.find(p => p.who === 'maro') : station)
      ?? local.find(p => p.who) ?? local[0];
    const target = spot ?? centre(shape);
    const label = name.replace(/^The /,'').replace('Engine Workshop','Workshop').replace('Long Gallery','Gallery').replace('Training Deck','Training');
    const what = spot?.who ? castOf(spot.who).name : name;
    return { label, at: centre(shape), to: { x: target.x, y: target.y, what } };
  });
}

// The deck never changes shape. Sample its walkable cells once. A reverse
// flood per destination lets a player turn around or take a detour at will.
const STEP = 32;
const W = 119, H = 116;
const fromCell = (cell: number) => ({ x: (cell % W - 59) * STEP, y: (Math.floor(cell / W) - 42) * STEP });
const cells = Array.from({ length: W * H }, (_,i) => fromCell(i));
let passable: Uint8Array | undefined;
const deck = STAGES.orihime;
export function walkable(p: Point): boolean {
  const radius = BODY.foot + 3;
  return deck.floor.some(f => inside(f.shape, p.x, p.y, radius)) &&
    !deck.props.some(o => o.r && (o.x-p.x)**2 + (o.y-p.y)**2 < (radius+o.r)**2);
}

function openLine(from: Point, to: Point): boolean {
  const n = Math.ceil(distance(from, to) / 12);
  for (let i = 1; i < n; i++) {
    if (!walkable({ x: from.x + (to.x - from.x)*i/n, y: from.y + (to.y - from.y)*i/n })) return false;
  }
  return true;
}

export class DeckRoute {
  readonly pin: Pin;
  private readonly next = new Int16Array(cells.length).fill(-1);
  constructor(pin: Pin) {
    this.pin = pin;
    const allowed = passable ??= Uint8Array.from(cells, p => +walkable(p));
    const queue: number[] = [];
    for (let i = 0; i < cells.length; i++) {
      if (allowed[i] && distance(pin, cells[i]!) < TALK_RANGE * .72) {
        queue.push(i);
        this.next[i] = i;
      }
    }
    for (let k = 0; k < queue.length; k++) {
      const here = queue[k]!;
      for (const d of [-W, W, -1, 1]) {
        const i = here + d;
        if (allowed[i] && this.next[i] === -1) {
          queue.push(i);
          this.next[i] = here;
        }
      }
    }
  }
  /** Shorten a staircase into clear, straight legs. Re-evaluate as the player
   * walks so even a detour round the jukebox finds the correct hatch. */
  path(p: Point): Point[] {
    const result: Point[] = [p];
    if (distance(p,this.pin) < TALK_RANGE) return result;
    const start = (Math.round(p.y / STEP) + 42) * W + Math.round(p.x / STEP) + 59;
    let cell = -1, nearest = Infinity;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      const c = start + x + y*W;
      if (!(this.next[c]! >= 0)) continue;
      const d = distance(p,cells[c]!);
      if (d < nearest) { nearest = d; cell = c; }
    }
    if (cell < 0) return result;
    let last = p;
    while (this.next[cell] !== cell) {
      const next = this.next[cell]!;
      if (!openLine(last,cells[next]!)) {
        last = cells[cell]!;
        result.push(last);
      }
      cell = next;
    }
    if (distance(last,cells[cell]!) > 1) result.push(cells[cell]!);
    return result;
  }
}
