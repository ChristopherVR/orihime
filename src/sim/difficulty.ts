import type { Campaign } from './types.ts';

export interface Difficulty {
  name: string;
  blurb: string;
  /** Enemy health, damage and poise multipliers. */
  hp: number;
  damage: number;
  poise: number;
  /** Shortens enemy rests and warnings. */
  tempo: number;
  /** Loot quality and quantity. */
  luck: number;
  flasks: number;
  /** Extra bodies per wave, as a chance per spawn. */
  extra: number;
  /** Fraction of the regular health a downed friend gets back. */
  revive: number;
}

export const DIFFICULTIES: Difficulty[] = [
  { name: 'Cadet', blurb: 'For the story. Forgiving hits, plenty of repairs.', hp: 0.7, damage: 0.55, poise: 0.8, tempo: 0.88, luck: 0.9, flasks: 2, extra: 0, revive: 0.7 },
  { name: 'Officer', blurb: 'The intended voyage. Learn the patterns or drift.', hp: 1, damage: 1, poise: 1, tempo: 1, luck: 1, flasks: 0, extra: 0, revive: 0.45 },
  { name: 'Captain', blurb: 'Faster, meaner, more of them. Better salvage.', hp: 1.25, damage: 1.35, poise: 1.15, tempo: 1.12, luck: 1.35, flasks: 0, extra: 0.3, revive: 0.35 },
  { name: 'Legend', blurb: 'Nobody has come back to describe it.', hp: 1.5, damage: 1.8, poise: 1.3, tempo: 1.22, luck: 1.8, flasks: -1, extra: 0.6, revive: 0.25 },
];

export interface Scale {
  hp: number;
  bossHp: number;
  damage: number;
  poise: number;
  tempo: number;
  luck: number;
  extra: number;
}

/** Everything that makes enemies tougher, in one place: tier, stage level, party size, repeat voyages. */
export function scaleOf(c: Campaign, level: number, party: number): Scale {
  const d = DIFFICULTIES[c.difficulty] ?? DIFFICULTIES[1]!;
  const crew = Math.max(0, party - 1);
  const depth = 1 + (level - 1) * 0.13 + c.loop * 0.9;
  return {
    hp: d.hp * depth * (1 + crew * 0.3),
    bossHp: d.hp * depth * (1 + crew * 1.3),
    damage: d.damage * (1 + (level - 1) * 0.055 + c.loop * 0.4),
    poise: d.poise * (1 + crew * 0.95),
    tempo: d.tempo * (1 + crew * 0.12 + c.loop * 0.04),
    luck: d.luck * (1 + c.loop * 0.35),
    extra: Math.min(1, d.extra + crew * 0.28),
  };
}
