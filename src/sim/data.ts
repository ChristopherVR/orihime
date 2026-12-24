import type { HeroId, Player, Stat, Stats } from './types.ts';

/** All durations are ticks (60 per second), all distances are world units. */
export interface Swing {
  windup: number;
  active: number;
  recover: number;
  damage: number;
  poise: number;
  stamina: number;
  range: number;
  /** Half-angle of the arc in radians. */
  half: number;
  lunge: number;
}

export interface HeroDef {
  name: string;
  blurb: string;
  hp: number;
  stamina: number;
  speed: number;
  light: Swing[];
  heavy: Swing;
}

export const HEROES: Record<HeroId, HeroDef> = {
  bobbin: {
    name: 'Bobbin',
    blurb: 'Quick darning needle. Three-hit string, light on stamina.',
    hp: 115,
    stamina: 105,
    speed: 285,
    light: [
      { windup: 6, active: 4, recover: 13, damage: 15, poise: 8, stamina: 12, range: 100, half: 0.7, lunge: 150 },
      { windup: 6, active: 4, recover: 13, damage: 15, poise: 8, stamina: 12, range: 100, half: 0.7, lunge: 150 },
      { windup: 11, active: 5, recover: 20, damage: 26, poise: 16, stamina: 16, range: 128, half: 0.45, lunge: 300 },
    ],
    heavy: { windup: 24, active: 5, recover: 24, damage: 40, poise: 30, stamina: 30, range: 140, half: 0.4, lunge: 340 },
  },
  thimble: {
    name: 'Thimble',
    blurb: 'Button mallet. Slow, sturdy, breaks poise in a hurry.',
    hp: 125,
    stamina: 90,
    speed: 255,
    light: [
      { windup: 13, active: 5, recover: 18, damage: 22, poise: 16, stamina: 18, range: 105, half: 0.95, lunge: 110 },
      { windup: 15, active: 5, recover: 24, damage: 28, poise: 21, stamina: 22, range: 105, half: 0.95, lunge: 130 },
    ],
    heavy: { windup: 38, active: 6, recover: 32, damage: 66, poise: 55, stamina: 38, range: 125, half: 0.8, lunge: 160 },
  },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];

export const PLAYER = {
  radius: 22,
  dodge: { ticks: 27, iframes: 15, speed: 640, stamina: 22 },
  parry: { ticks: 24, from: 1, to: 11, stamina: 10, meter: 25, poise: 38 },
  heal: { ticks: 52, at: 32, amount: 50, flasks: 3 },
  special: { ticks: 36, at: 15, meter: 50, damage: 62, poise: 24, speed: 900 },
  hurt: { ticks: 20, iframes: 46 },
  thread: { drain: 9, range: 640, slow: 0.6, poise: 0.42, damage: 0.3 },
  revive: { range: 85, ticks: 70, hp: 0.4 },
  bleed: 22 * 60,
  staminaRegen: 42,
  staminaDelay: 26,
  exhaustDelay: 58,
  queue: 11,
} as const;

export const swingOf = (p: Player): Swing => {
  const hero = HEROES[p.hero];
  return p.state === 'heavy' ? hero.heavy : hero.light[p.combo % hero.light.length]!;
};

export const maxHp = (p: { hero: HeroId; stats: Stats }) => HEROES[p.hero].hp + p.stats.vigor * 12;
export const maxStamina = (p: { hero: HeroId; stats: Stats }) => HEROES[p.hero].stamina + p.stats.grit * 8;
export const damageScale = (p: { stats: Stats }) => 1 + p.stats.edge * 0.08;

export const MAX_STAT = 20;
export const STATS: Stat[] = ['vigor', 'grit', 'edge'];
export const levelCost = (s: Stats) => 40 + 25 * (s.vigor + s.grit + s.edge);

export const LINT = {
  hp: 42, poise: 20, radius: 26, speed: 175, sight: 430, damage: 14, buttons: 12,
  windup: 30, leap: 20, leapSpeed: 520, recover: 42, range: 170,
} as const;

export const BARON = {
  hp: 1150, poise: 100, radius: 78, speed: 135, buttons: 260,
  wake: 110, roar: 100, stagger: 190,
  /** Extra health per player beyond the first. */
  coopHp: 1.05,
  /** Extra poise per extra player, so a crowd cannot stun-lock it. */
  coopPoise: 0.75,
  /** Shorter rests and cooldowns per extra player, since each one is a smaller target. */
  coopTempo: 0.2,
  phase2: 0.5,
  loopHp: 0.25,
} as const;
