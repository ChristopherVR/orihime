import { DIFFICULTIES } from './difficulty.ts';
import type { Campaign, Craft, HeroId, ShipPart, Stats } from './types.ts';

export type Slot = 'weapon' | 'sidearm' | 'suit' | 'module';
export type WeaponKind = 'sabre' | 'maul' | 'pike' | 'claws';
export type GunKind = 'pistol' | 'repeater' | 'scatter' | 'lancer';
/** Effects that change play rather than numbers. */
export type Perk = 'longline' | 'dawnlight' | 'ricochet' | 'coldgun' | 'laststand' | 'phase' | 'magnet' | 'medic' | 'riposte';

/** Everything gear, stats and ship upgrades can add. Multipliers are fractions: 0.1 = +10%. */
export interface Bonus {
  hp?: number;
  stamina?: number;
  speed?: number;
  melee?: number;
  gun?: number;
  poise?: number;
  /** Damage taken is multiplied by (1 - armor), capped at 60% off. */
  armor?: number;
  crit?: number;
  leech?: number;
  regen?: number;
  heal?: number;
  meter?: number;
  luck?: number;
  roll?: number;
}
type BonusKey = keyof Bonus;

export interface Base {
  slot: Slot;
  name: string;
  blurb: string;
  weapon?: WeaponKind;
  gun?: GunKind;
  bonus: Bonus;
  perk?: Perk;
  /** Lowest rarity it can roll at. */
  min?: number;
}

export const BASES = {
  sabre: { slot: 'weapon', name: 'Service Sabre', blurb: 'Quick three-cut string with a lunging finish.', weapon: 'sabre', bonus: {} },
  duskblade: { slot: 'weapon', name: 'Duskblade', blurb: 'Regency officer\'s sword. Turned blows answer back.', weapon: 'sabre', bonus: { crit: 0.08 }, perk: 'riposte', min: 2 },
  maul: { slot: 'weapon', name: 'Breaker Maul', blurb: 'Slow, wide, ruins anyone\'s balance.', weapon: 'maul', bonus: {} },
  anvil: { slot: 'weapon', name: 'Star Anvil', blurb: 'Cut from a dreadnought\'s keel.', weapon: 'maul', bonus: { poise: 0.25, speed: -0.04 }, min: 2 },
  pike: { slot: 'weapon', name: 'Boarding Pike', blurb: 'Reach first, questions later.', weapon: 'pike', bonus: {} },
  glasspike: { slot: 'weapon', name: 'Glass Pike', blurb: 'Kharis crystal. Bites deep, chips easily.', weapon: 'pike', bonus: { melee: 0.18, armor: -0.05 }, min: 2 },
  claws: { slot: 'weapon', name: 'Arc Claws', blurb: 'A flurry that never quite stops.', weapon: 'claws', bonus: {} },
  hungry: { slot: 'weapon', name: 'Hungry Hands', blurb: 'They take a little back with every cut.', weapon: 'claws', bonus: { leech: 0.04 }, min: 2 },

  pistol: { slot: 'sidearm', name: 'Cosmo Pistol', blurb: 'Honest and accurate.', gun: 'pistol', bonus: {} },
  repeater: { slot: 'sidearm', name: 'Repeater', blurb: 'Pours it on. Runs hot.', gun: 'repeater', bonus: {} },
  scatter: { slot: 'sidearm', name: 'Scattergun', blurb: 'For conversations at arm\'s length.', gun: 'scatter', bonus: {} },
  lancer: { slot: 'sidearm', name: 'Lance Rifle', blurb: 'One bright line through everything.', gun: 'lancer', bonus: {}, min: 1 },
  coldrepeater: { slot: 'sidearm', name: 'Frostline Repeater', blurb: 'Cools twice as fast. Hums.', gun: 'repeater', bonus: { gun: -0.05 }, perk: 'coldgun', min: 2 },
  mirrorgun: { slot: 'sidearm', name: 'Mirror Pistol', blurb: 'Shots glance off one target into another.', gun: 'pistol', bonus: {}, perk: 'ricochet', min: 2 },

  jacket: { slot: 'suit', name: 'Deck Jacket', blurb: 'Light. Leaves you room to move.', bonus: { speed: 0.05, roll: 0.1 } },
  plate: { slot: 'suit', name: 'Marine Plate', blurb: 'You will feel it on the stairs. You will feel less of everything else.', bonus: { armor: 0.16, hp: 0.1, speed: -0.05 } },
  fieldcoat: { slot: 'suit', name: 'Field Coat', blurb: 'Deep pockets, full of medicine.', bonus: { heal: 0.25, armor: 0.06 } },
  voidsuit: { slot: 'suit', name: 'Void Suit', blurb: 'Rolls leave you somewhere else for a moment longer.', bonus: { armor: 0.08 }, perk: 'phase', min: 2 },

  lens: { slot: 'module', name: 'Lens Crystal', blurb: 'Focus for the hand and the eye.', bonus: { crit: 0.06 } },
  battery: { slot: 'module', name: 'Spare Battery', blurb: 'There is always a little left.', bonus: { stamina: 0.14, regen: 0.1 } },
  plating: { slot: 'module', name: 'Heart Plate', blurb: 'Worn over the obvious place.', bonus: { hp: 0.14 } },
  capacitor: { slot: 'module', name: 'Dawn Capacitor', blurb: 'Specials come round sooner.', bonus: { meter: 0.25 } },
  spool: { slot: 'module', name: 'Weaver\'s Spool', blurb: 'The line between you stretches further and pulls harder.', bonus: { stamina: 0.06 }, perk: 'longline', min: 1 },
  lamp: { slot: 'module', name: 'Window Lamp', blurb: 'Turning a blow aside mends you a little.', bonus: {}, perk: 'dawnlight', min: 1 },
  tag: { slot: 'module', name: 'Penelope\'s Tag', blurb: 'Once per rest, refuse to fall.', bonus: { hp: 0.05 }, perk: 'laststand', min: 3 },
  kit: { slot: 'module', name: 'Surgeon\'s Kit', blurb: 'Your repairs also mend friends nearby.', bonus: { heal: 0.1 }, perk: 'medic', min: 1 },
  finder: { slot: 'module', name: 'Scrap Finder', blurb: 'PIP-9 insists it is not a toy.', bonus: { luck: 0.25 }, perk: 'magnet' },
} satisfies Record<string, Base>;
export type BaseId = keyof typeof BASES;
export const BASE_IDS = Object.keys(BASES) as BaseId[];
export const baseOf = (id: BaseId): Base => BASES[id];

export const RARITY = ['Standard', 'Fine', 'Rare', 'Relic', 'Weaver-made'] as const;
export const MAX_LEVEL = 30;
export const MAX_PLUS = 5;
export const BAG_SIZE = 24;

/** Random bonuses, with the range each can roll. */
export const AFFIXES: Record<BonusKey, { name: string; lo: number; hi: number }> = {
  hp: { name: 'health', lo: 0.04, hi: 0.12 },
  stamina: { name: 'stamina', lo: 0.04, hi: 0.12 },
  speed: { name: 'speed', lo: 0.02, hi: 0.05 },
  melee: { name: 'melee damage', lo: 0.04, hi: 0.13 },
  gun: { name: 'gun damage', lo: 0.05, hi: 0.15 },
  poise: { name: 'balance damage', lo: 0.05, hi: 0.18 },
  armor: { name: 'damage resisted', lo: 0.02, hi: 0.06 },
  crit: { name: 'critical chance', lo: 0.02, hi: 0.07 },
  leech: { name: 'damage returned as health', lo: 0.01, hi: 0.025 },
  regen: { name: 'stamina recovery', lo: 0.05, hi: 0.15 },
  heal: { name: 'repair strength', lo: 0.06, hi: 0.2 },
  meter: { name: 'special charge', lo: 0.05, hi: 0.18 },
  luck: { name: 'salvage luck', lo: 0.05, hi: 0.18 },
  roll: { name: 'cheaper rolls', lo: 0.04, hi: 0.12 },
};
export const AFFIX_IDS = Object.keys(AFFIXES) as BonusKey[];

export interface Item {
  uid: number;
  base: BaseId;
  rarity: number;
  level: number;
  plus: number;
  /** [bonus, how good the roll was 0..1] */
  affixes: [BonusKey, number][];
}

export interface Bag {
  items: Item[];
  /** uid per slot; 0 = empty. */
  worn: { weapon: number; sidearm: number; suit: number; module1: number; module2: number };
  nextUid: number;
}
export type WornSlot = keyof Bag['worn'];
export const WORN: WornSlot[] = ['weapon', 'sidearm', 'suit', 'module1', 'module2'];
export const fits = (item: Item, slot: WornSlot) => baseOf(item.base).slot === slot.replace(/\d$/, '');

const HERO_KIT: Record<HeroId, BaseId[]> = {
  kaito: ['sabre', 'pistol', 'jacket'],
  mira: ['maul', 'scatter', 'plate'],
  juno: ['claws', 'repeater', 'jacket'],
  reyes: ['pike', 'pistol', 'fieldcoat'],
};

export function starterBag(hero: HeroId): Bag {
  const items = HERO_KIT[hero].map((base, i): Item => ({ uid: i + 1, base, rarity: 0, level: 1, plus: 0, affixes: [] }));
  return { items, worn: { weapon: 1, sidearm: 2, suit: 3, module1: 0, module2: 0 }, nextUid: 4 };
}

/** Roll a drop. `luck` 1 is normal. */
export function rollItem(rand: () => number, uid: number, level: number, luck: number, floor = 0, only?: Slot): Item {
  const x = rand() / Math.max(0.2, luck);
  const rarity = Math.max(floor, x < 0.012 ? 4 : x < 0.06 ? 3 : x < 0.2 ? 2 : x < 0.5 ? 1 : 0);
  const pool = BASE_IDS.filter((id) => (baseOf(id).min ?? 0) <= rarity && (!only || baseOf(id).slot === only));
  const base = pool[Math.floor(rand() * pool.length)]!;
  const keys = [...AFFIX_IDS];
  const affixes: Item['affixes'] = [];
  for (let i = 0; i < rarity; i++) affixes.push([keys.splice(Math.floor(rand() * keys.length), 1)[0]!, Math.round(rand() * 100) / 100]);
  return { uid, base, rarity, level: Math.max(1, Math.min(MAX_LEVEL, level)), plus: 0, affixes };
}

export const affixValue = ([key, roll]: Item['affixes'][number], item: Item) =>
  (AFFIXES[key].lo + (AFFIXES[key].hi - AFFIXES[key].lo) * roll) * (1 + item.plus * 0.08);

/** Main-stat growth of an item: weapons hit harder, suits protect more. */
export const itemPower = (i: Item) => (i.level - 1) * 0.055 + i.plus * 0.09 + i.rarity * 0.05;
export const salvageValue = (i: Item) => Math.round((8 + i.level * 4) * (1 + i.rarity * 0.9) * (1 + i.plus * 0.5));
export const upgradeCost = (i: Item) => ({ scrap: Math.round((40 + i.level * 14) * (1 + i.plus * 0.8)), cores: i.plus >= 2 ? i.plus - 1 : 0 });

export interface Derived {
  maxHp: number;
  maxStamina: number;
  speed: number;
  melee: number;
  gun: number;
  poise: number;
  armor: number;
  crit: number;
  leech: number;
  regen: number;
  heal: number;
  meter: number;
  luck: number;
  /** Stamina cost multiplier for rolling. */
  roll: number;
  flasks: number;
  weapon: WeaponKind;
  gunKind: GunKind;
  /** Equipped designs. Several blades share a moveset. */
  weaponBase: BaseId;
  gunBase: BaseId;
  suit: BaseId;
  glow: number;
  gunGlow: number;
  perks: Perk[];
  /** Does the ship they fly have a Dawn Cannon? The world says. */
  cannon: boolean;
}

export interface HeroDef {
  name: string;
  title: string;
  blurb: string;
  passive: string;
  special: string;
  hp: number;
  stamina: number;
  speed: number;
  bonus: Bonus;
}
export const HEROES: Record<HeroId, HeroDef> = {
  kaito: { name: 'Kaito', title: 'Tactical officer', blurb: 'All-rounder. Sabre and pistol.', passive: 'Steady hand: more critical hits.', special: 'Piercing lance shot', hp: 115, stamina: 105, speed: 280, bonus: { crit: 0.06 } },
  mira: { name: 'Mira', title: 'Chief engineer', blurb: 'Heavy hitter. Maul and scattergun.', passive: 'Grounded: more armor and balance damage.', special: 'Hull-breaker shockwave', hp: 140, stamina: 95, speed: 255, bonus: { armor: 0.06, poise: 0.12 } },
  juno: { name: 'Juno', title: 'Flight leader', blurb: 'Fast and fragile. Arc claws and repeater.', passive: 'Light feet: cheaper rolls, quicker recovery.', special: 'Missile swarm', hp: 100, stamina: 120, speed: 305, bonus: { roll: 0.15, regen: 0.12 } },
  reyes: { name: 'Reyes', title: 'Ship\'s surgeon', blurb: 'Keeps the others alive. Boarding pike.', passive: 'Triage: stronger repairs.', special: 'Healing field', hp: 120, stamina: 100, speed: 270, bonus: { heal: 0.3 } },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];

export const MAX_STAT = 20;
export const STAT_IDS = ['vigor', 'grit', 'edge', 'aim'] as const;
export const levelOf = (s: Stats) => 1 + s.vigor + s.grit + s.edge + s.aim;
export const levelCost = (s: Stats) => Math.round(45 + 22 * (levelOf(s) - 1) + (levelOf(s) - 1) ** 2 * 0.9);

export const SHIP_PARTS: Record<ShipPart, { name: string; blurb: string }> = {
  hull: { name: 'Hull plating', blurb: '+18% hull per level' },
  guns: { name: 'Main battery', blurb: '+14% shell damage per level' },
  missiles: { name: 'Missile tubes', blurb: '+2 missiles, quicker reload' },
  engine: { name: 'Drive', blurb: '+7% speed, cheaper burns' },
  cannon: { name: 'Dawn Cannon', blurb: 'Hits harder and charges sooner' },
};
export const MAX_PART = 5;
export const partCost = (level: number) => ({ scrap: 120 + level * 130, cores: 1 + Math.floor(level / 2) });

/** Turn everything a player is and wears into the numbers combat uses. */
export function derive(hero: HeroId, stats: Stats, bag: Bag, craft: Craft, c: Campaign): Derived {
  const h = HEROES[hero];
  const sum: Required<Bonus> = { hp: 0, stamina: 0, speed: 0, melee: 0, gun: 0, poise: 0, armor: 0, crit: 0, leech: 0, regen: 0, heal: 0, meter: 0, luck: 0, roll: 0 };
  const add = (b: Bonus) => {
    for (const k of AFFIX_IDS) sum[k] += b[k] ?? 0;
  };
  add(h.bonus);
  const worn = WORN.map((s) => bag.items.find((i) => i.uid === bag.worn[s])).filter((i) => !!i);
  const perks: Perk[] = [];
  let gunGlow = 0;
  let weaponBase:BaseId = 'sabre', gunBase:BaseId = 'pistol';
  let [weapon, gunKind, suit, glow]: [WeaponKind, GunKind, BaseId, number] = ['sabre', 'pistol', 'jacket', 0];
  for (const i of worn) {
    const b = baseOf(i.base);
    add(b.bonus);
    for (const a of i.affixes) sum[a[0]] += affixValue(a, i);
    if (b.perk) perks.push(b.perk);
    const power = itemPower(i);
    if (b.weapon) [weapon, weaponBase, glow, sum.melee] = [b.weapon, i.base, i.rarity, sum.melee + power];
    if (b.gun) [gunKind, gunBase, gunGlow, sum.gun] = [b.gun, i.base, i.rarity, sum.gun + power];
    if (b.slot === 'suit') [suit, sum.armor, sum.hp] = [i.base, sum.armor + power * 0.12, sum.hp + power * 0.25];
  }
  const flasks = Math.max(1, 3 + (DIFFICULTIES[c.difficulty]?.flasks ?? 0)) + Number(c.order === 'reserve');
  const charge = c.order === 'surge' ? 1.3 : 1;
  const common = {
    cannon: true,
    armor: Math.min(0.6, sum.armor), crit: Math.min(0.6, 0.04 + sum.crit), leech: Math.min(0.12, sum.leech), regen: 1 + sum.regen,
    heal: 1 + sum.heal, meter: (1 + sum.meter) * charge, luck: 1 + sum.luck, roll: Math.max(0.5, 1 - sum.roll), flasks, weapon, gunKind, weaponBase, gunBase, suit, glow, gunGlow, perks,
  };
  const might = 1 + sum.melee + stats.edge * 0.07;
  const eye = 1 + sum.gun + stats.aim * 0.07;
  if (craft === 'ship') {
    return {
      ...common, maxHp: Math.round(420 * (1 + c.ship.hull * 0.18) * (1 + stats.vigor * 0.015)), maxStamina: 100 + stats.grit * 2,
      speed: 250 * (1 + c.ship.engine * 0.07), melee: (1 + c.ship.guns * 0.14) * (1 + stats.edge * 0.02), gun: (1 + c.ship.guns * 0.14) * (1 + stats.aim * 0.03),
      poise: 1, armor: 0.1, leech: 0, roll: 1 - c.ship.engine * 0.06, meter: (1 + c.ship.cannon * 0.14) * charge,
    };
  }
  if (craft === 'wing') {
    return {
      ...common, maxHp: Math.round(85 * (1 + stats.vigor * 0.04 + c.ship.hull * 0.06)), maxStamina: 100 + stats.grit * 4,
      speed: 470 * (1 + sum.speed + c.ship.engine * 0.03), melee: eye, gun: eye * (1 + c.ship.guns * 0.06), poise: 1 + sum.poise,
    };
  }
  if (craft === 'strider' || craft === 'skiff') {
    const frame = craft === 'strider' ? { hp: 1.7, speed: 235, armor: 0.12 } : { hp: 1.3, speed: 520, armor: 0 };
    return {
      ...common, maxHp: Math.round((h.hp + stats.vigor * 11) * (1 + sum.hp) * frame.hp), maxStamina: Math.round((h.stamina + stats.grit * 6) * (1 + sum.stamina)),
      speed: frame.speed * (1 + sum.speed), armor: Math.min(0.6, common.armor + frame.armor), melee: might, gun: Math.max(might, eye), poise: 1 + sum.poise,
    };
  }
  return {
    ...common, maxHp: Math.round((h.hp + stats.vigor * 11) * (1 + sum.hp)), maxStamina: Math.round((h.stamina + stats.grit * 6) * (1 + sum.stamina)),
    speed: h.speed * (1 + sum.speed), melee: might, gun: eye, poise: 1 + sum.poise,
  };
}
