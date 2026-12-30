import type { Support } from './support.ts';
import { dist } from './math.ts';
import { isStanding } from './player.ts';
import { STAGES, type StageId } from './stages.ts';
import { TICK_RATE, type Player, type World } from './types.ts';

export type Mission = Exclude<StageId, 'orihime'>;
export interface Signal {
  name: string;
  room: number;
  x: number;
  y: number;
  /** Seconds after the encounter opens. Locking a film also stops oxygen use. */
  delay: number;
  seconds: number;
}
const call = (name: string, room: number, x: number, y: number, delay = 2, seconds = 32): Signal =>
  ({ name, room, x, y, delay, seconds });

/** Each pair is placed inside an encounter, off its direct approach. No beacon
 * is behind the wall that opens when the player finishes its encounter. */
export const SIGNALS: Record<Mission, readonly [Signal, Signal]> = {
  saturn: [call('Kestrel 04', 0, -510, 375, 6, 40), call('Finch 12', 1, 2500, -450, 8, 32)],
  mars: [call('Survey 02', 0, -303, 562, 1), call('Survey 05', 1, 1440, 600)],
  harbor: [call('Ice tug 03', 0, -316, 557), call('Tram crew', 1, -500, -2410)],
  moon: [call('Sparrow 01', 0, 100, -482), call('Sparrow 03', 1, 2700, 266)],
  jupiter: [call('Vesper 08', 0, 644, 574), call('Vesper 11', 1, 2150, -328)],
  nightforge: [call('East detail', 1, 1250, 980, 1, 45), call('West detail', 2, -1510, 780, 1, 45)],
  reef: [call('Salvor 21', 0, 1172, -850), call('Salvor 17', 1, 2880, -1180)],
  kharis: [call('Sand pilot', 0, 190, 253), call('Dune scout', 1, 1710, 812)],
  choir: [call('Cantor 07', 0, 681, -424), call('Cantor 09', 1, 2320, 430)],
  gate: [call('Dawn 01', 0, 604, 502), call('Dawn 02', 1, 2840, -558)],
  box: [call('Needle 01', 0, -426, -484, 0), call('Needle 02', 0, 436, -840, 7)],
  penelope: [call('Port watch', 0, -210, 390, 0), call('Aft watch', 1, 264, -650, 0)],
  vault: [call('Prospector', 0, 372, 318), call('Comet tail', 1, 1504, -623)],
};

export const ORDERS = {
  reserve: { name: 'Field medicine', effect: 'Carry one extra repair charge.' },
  salvo: { name: 'First strike', effect: 'Deal 15% more damage above 70% health.' },
  surge: { name: 'Overdrive', effect: 'Charge specials and the Dawn Cannon 30% faster.' },
};
export type Order = keyof typeof ORDERS;
export const ORDER_IDS = Object.keys(ORDERS) as Order[];
export const WINCH = 84;
export const ORDER_TICKS = 60 * TICK_RATE;
export const rescueRadius = (stage: StageId) => STAGES[stage].mode === 'space' ? 200 : 118;
export const elapsed = (ticks: number) => {
  const seconds = Math.floor(ticks / TICK_RATE);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

/** Best results are kept across voyages. Signals are a union of the pods
 * reached on all attempts, stars are for a single extraction. */
export interface RecordBookEntry {
  stars: number;
  signals: number;
  ticks: number;
  clears: number;
}
export type RecordBook = Partial<Record<Mission, RecordBookEntry>>;
export function mergeRecords(a: RecordBook, b: RecordBook): RecordBook {
  const merged = { ...a };
  for (const id of Object.keys(b) as Mission[]) {
    const other = b[id]!, mine = a[id];
    if (!mine) {
      merged[id] = other;
      continue;
    }
    const faster = other.stars > mine.stars || (other.stars === mine.stars && other.ticks < mine.ticks);
    merged[id] = {
      ...(faster ? other : mine), signals: mine.signals | other.signals, clears: Math.max(mine.clears, other.clears),
    };
  }
  return merged;
}

export interface Sortie {
  /** Set at the end of the encounter, kept through the flight to the exit. */
  choirSpared?: boolean;
  /** Power left at the court on this visit, or -1 if sent underground. */
  bank?: number;
  transfer?: { pid: number; ticks: number };
  ticks: number;
  losses: number;
  signals: number;
  flybys: number;
  support: Record<number, Support>;
  earned: Record<number, { scrap: number; cores: number; finds: number }>;
  /** Positive when active. Undefined until encountered. Zero means finished. */
  calls: { left?: number; progress: number }[];
  /** Present only between extraction and the next stage. */
  result?: { stars: number; scrap: number; cores: number; record: boolean; recovered?: number; votes: Record<number, Order> };
}

export const newSortie = (): Sortie => ({
  ticks: 0, losses: 0, signals: 0, flybys: 0, support: {}, earned: {}, calls: [{ progress: 0 }, { progress: 0 }],
});

/** Gross mission income, independent of later spending, deaths and recovered graves. */
export function award(w: World, p: Player, scrap: number, cores = 0, finds = 0): void {
  const total = w.sortie.earned[p.id] ??= { scrap: 0, cores: 0, finds: 0 };
  total.scrap += scrap;
  total.cores += cores;
  total.finds += finds;
  p.scrap += scrap;
  p.cores += cores;
}

export function stepRescue(w: World): void {
  if (w.stage === 'orihime' || !w.players.length || w.scene) return;
  const run = w.sortie;
  run.ticks++;
  if (w.wipe) return;
  const radius = rescueRadius(w.stage);
  for (const [i, s] of SIGNALS[w.stage].entries()) {
    const state = run.calls[i]!;
    if (state.left === undefined) {
      if (w.active !== s.room && !(w.done & (1 << s.room))) continue;
      state.left = (s.seconds + s.delay) * TICK_RATE;
    }
    if (state.left <= 0) continue;
    if (w.active >= 0 && w.active !== s.room) {
      // A sealed arena would strand a pilot trying to reach the previous call.
      state.left = 0;
      continue;
    }
    if (--state.left >= s.seconds * TICK_RATE) continue;
    const here = w.players.filter(p => isStanding(p) && p.state !== 'held' && dist(p.x, p.y, s.x, s.y) <= radius);
    // One ship can hold station alone. A second halves the time under fire.
    const speed = Math.min(2, here.length);
    if (speed && !state.progress) w.events.push({ e: 'winch', x: s.x, y: s.y, i });
    state.progress = Math.max(0, state.progress + (speed || -2));
    if (state.progress >= WINCH) {
      run.signals |= 1 << i;
      state.left = 0;
      for (const p of w.players) if (isStanding(p)) {
        p.hp = Math.min(p.d.maxHp, p.hp + Math.round(p.d.maxHp * .12));
        p.meter = Math.min(100, p.meter + 12);
      }
      w.events.push({ e: 'rescued', x: s.x, y: s.y, i });
    } else if (!state.left) {
      w.events.push({ e: 'lostSignal', x: s.x, y: s.y, i });
    } else if (state.left === s.seconds * TICK_RATE - 1) {
      w.events.push({ e: 'mayday', x: s.x, y: s.y, i });
    }
  }
}

export function onAir(state: Sortie['calls'][number], s: Signal): boolean {
  return !!state.left && state.left < s.seconds * TICK_RATE;
}

export const rescuedCount = (bits: number) => (bits & 1) + ((bits >> 1) & 1);

/** The regular exit pays the whole crew once. Hopping to a side mission is
 * not an extraction, and reloading a report must never pay it again. */
export function extract(w: World): void {
  const run = w.sortie;
  if (run.result || w.stage === 'orihime') return;
  const { signals, ticks, losses } = run;
  const count = rescuedCount(signals);
  const stars = 1 + Number(count === 2) + Number(!losses);
  const scrap = count * (45 + STAGES[w.stage].level * 10);
  const cores = Number(count === 2);
  const book = w.campaign.records;
  const best = book[w.stage];
  const record = !best || stars > best.stars || (stars === best.stars && ticks < best.ticks);
  book[w.stage] = {
    stars: Math.max(best?.stars ?? 0, stars), signals: (best?.signals ?? 0) | signals,
    ticks: record ? ticks : best.ticks, clears: Math.min(9999, (best?.clears ?? 0) + 1),
  };
  const recovered=signals & ~(best?.signals ?? 0);
  run.result = { stars, scrap, cores, record, ...(recovered && {recovered}), votes: {} };
  for (const p of [...w.players, ...w.away]) award(w, p, scrap, cores);
}

/** The crew's most popular directive wins. Break a tie in favour of the helm,
 * then the earliest seat. Only pilots still present get a vote. */
export function winningOrder(w: World): Order {
  const votes = w.sortie.result?.votes ?? {};
  const ranked = [...w.players].sort((a, b) => Number(b.id === w.helm) - Number(a.id === w.helm) || a.slot - b.slot);
  const active = ranked.map(p => votes[p.id]).filter(v => v !== undefined);
  const count = (order: Order) => active.filter(v => v === order).length;
  return active.sort((a, b) => count(b) - count(a))[0] ?? 'reserve';
}
