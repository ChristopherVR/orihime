import type { GunKind, WeaponKind } from './items.ts';
import type { BossKind, Craft, EnemyKind, Player, ShotKind } from './types.ts';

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
const sw = (windup: number, active: number, recover: number, damage: number, poise: number, stamina: number, range: number, half: number, lunge: number): Swing =>
  ({ windup, active, recover, damage, poise, stamina, range, half, lunge });

export const WEAPONS: Record<WeaponKind, { light: Swing[]; heavy: Swing }> = {
  sabre: {
    light: [sw(6, 4, 13, 15, 8, 12, 100, 0.7, 150), sw(6, 4, 13, 15, 8, 12, 100, 0.7, 150), sw(11, 5, 20, 26, 16, 16, 128, 0.45, 300)],
    heavy: sw(24, 5, 24, 42, 30, 30, 140, 0.4, 340),
  },
  maul: {
    light: [sw(13, 5, 18, 24, 17, 18, 105, 0.95, 110), sw(15, 5, 24, 30, 22, 22, 105, 0.95, 130)],
    heavy: sw(38, 6, 32, 66, 55, 38, 125, 0.8, 160),
  },
  pike: {
    light: [sw(9, 4, 14, 17, 9, 13, 158, 0.2, 90), sw(8, 4, 14, 17, 9, 13, 158, 0.2, 90), sw(12, 6, 20, 24, 15, 17, 130, 1.5, 40)],
    heavy: sw(28, 7, 26, 46, 34, 32, 205, 0.18, 420),
  },
  claws: {
    light: [sw(4, 3, 8, 9, 4, 8, 84, 0.8, 170), sw(4, 3, 8, 9, 4, 8, 84, 0.8, 170), sw(4, 3, 8, 10, 5, 8, 84, 0.8, 170), sw(7, 5, 15, 18, 11, 12, 100, 1.1, 260)],
    heavy: sw(16, 9, 20, 34, 22, 28, 105, 1.4, 520),
  },
};

export interface Gun {
  shot: ShotKind;
  damage: number;
  poise: number;
  cool: number;
  heat: number;
  speed: number;
  life: number;
  count: number;
  spread: number;
  pierce?: boolean;
}
export const GUNS: Record<GunKind, Gun> = {
  pistol: { shot: 'slug', damage: 7.5, poise: 2.5, cool: 15, heat: 13, speed: 1050, life: 46, count: 1, spread: 0.015 },
  repeater: { shot: 'slug', damage: 3.6, poise: 1.1, cool: 6, heat: 7.5, speed: 1000, life: 40, count: 1, spread: 0.09 },
  scatter: { shot: 'slug', damage: 5, poise: 4, cool: 36, heat: 34, speed: 950, life: 16, count: 6, spread: 0.3 },
  lancer: { shot: 'lance', damage: 21, poise: 10, cool: 46, heat: 42, speed: 1700, life: 40, count: 1, spread: 0, pierce: true },
};

export const PLAYER = {
  radius: 22,
  dodge: { ticks: 27, iframes: 15, speed: 640, stamina: 22 },
  parry: { ticks: 24, from: 1, to: 11, stamina: 10, meter: 25, poise: 38 },
  heal: { ticks: 52, at: 32, amount: 55 },
  special: { ticks: 36, at: 15, meter: 50 },
  hurt: { ticks: 20, iframes: 46 },
  held: { ticks: 150 },
  thread: { drain: 9, range: 640, slow: 0.6, poise: 0.42, damage: 7 },
  revive: { range: 85, ticks: 70 },
  bleed: 22 * 60,
  staminaRegen: 42,
  staminaDelay: 26,
  exhaustDelay: 58,
  queue: 11,
  /** Guns cool this much per second, and slower once jammed. */
  cooling: 30,
} as const;

/** A voyage-wide firing decision. The first phrase lets everyone release a held
 * trigger, including a remote wing arriving a few snapshots behind the helm. */
export const CHOIR = { call: .14, listen: 7 * 60, grace: 75 } as const;

export const SHIP = {
  /** Half-length and half-height of the hull. */
  half: 105, radius: 34,
  accel: 420, drag: 0.982,
  /** `at`: where the turrets stand along the hull, as drawn; `meet`: how far off their fire crosses. */
  battery: { cool: 38, damage: 26, speed: 980, life: 80, at: { orihime: [76, 46, -55], magpie: [55, 27, -61] }, meet: 720 },
  missiles: { cool: 190, count: 4, damage: 22, speed: 420, life: 170 },
  burn: { ticks: 30, iframes: 18, speed: 620, stamina: 34 },
  screen: { ticks: 34, from: 1, to: 22, stamina: 26, radius: 175 },
  /** The deck guns look after themselves: small stuff that comes close gets shot at, unless every light is feeding the cannon. */
  flak: { cool: 13, range: 360, damage: 3, torpedo: 0.14, biggest: 30 },
  /** What the old cruiser has in place of a Dawn Cannon: every tube at once. */
  salvo: { count: 12, damage: 20, speed: 470, life: 170 },
  /** Ticks to charge the Dawn Cannon, then to fire it. */
  charge: 150, beam: 50, beamDamage: 34, beamWidth: 46, beamLen: 2600,
} as const;

/** Asteroids: what they can take for their size, and what they do to anything beside them when they go. */
export const ROCK = { hp: 1.5, scrap: 9, burst: 70, damage: 24 } as const;

export const WING = {
  radius: 17, accel: 2100, drag: 0.94,
  guns: { cool: 7, damage: 5.2, speed: 1250, life: 44 },
  torpedo: { cool: 150, damage: 46, speed: 560, life: 150 },
  roll: { ticks: 24, iframes: 16, speed: 760, stamina: 24 },
  relaunch: 7 * 60,
} as const;

/** Powered armor. Slow, heavy, and it lands on things. */
export const STRIDER = {
  radius: 34, accel: 3400, drag: 0.82,
  guns: { cool: 8, damage: 8, speed: 1000, life: 46 },
  rockets: { cool: 200, count: 5, damage: 24, speed: 480, life: 120 },
  leap: { ticks: 34, iframes: 24, speed: 560, stamina: 30, cooldown: 3 * 60 },
  stomp: { radius: 165, damage: 42, poise: 40 },
} as const;
/** Sand skiff. Never quite stops; the bow is a weapon. */
export const SKIFF = {
  radius: 25, accel: 1500, drag: 0.975,
  guns: { cool: 9, damage: 7, speed: 1300, life: 44 },
  charge: { cool: 130, damage: 50, radius: 200 },
  dash: { ticks: 30, iframes: 16, speed: 900, stamina: 22 },
  ram: { damage: 40, poise: 26 },
} as const;
export const BODY: Record<Craft, number> = { foot: PLAYER.radius, ship: 70, wing: WING.radius, strider: STRIDER.radius, skiff: SKIFF.radius };
export const onGround = (c: Craft) => c !== 'ship' && c !== 'wing';
/** Stealth missions: how long being looked at takes to become being seen, and what a knife in the back is worth. */
export const STEALTH = { notice: 42, cone: 0.6, close: 110, tiptoe: 46, knife: 6, shout: 620 } as const;
/** Where it is dark, the hollow crew can only be hurt while somebody's lamp is on them. */
/** Fire from something enormous and out of sight, straight down the way out. */
export const BARRAGE = { every: 200, delay: 85, life: 24, width: 58, back: 2300, len: 4600, damage: 21 } as const;
/** Jupiter. An idle cruiser has time to turn and burn clear of the strike. */
export const STORM = { every: 420, delay: 132, life: 24, radius: 158, damage: 24, enemyDamage: 103 } as const;
/** A fight that can only be outlasted: fresh fighters this often, this many at a time. */
export const SIEGE = { every: 13 * 60, fighters: 3 } as const;
export const LAMP = { reach: 470, half: 0.5, close: 85 } as const;

export const weaponOf = (p: Player) => WEAPONS[p.d.weapon];
export const swingOf = (p: Player): Swing => {
  const w = weaponOf(p);
  return p.state === 'heavy' ? w.heavy : w.light[p.combo % w.light.length]!;
};

export interface EnemyDef {
  name: string;
  hp: number;
  poise: number;
  radius: number;
  /** Half-length for long hulls: they are hit as a capsule. */
  half?: number;
  speed: number;
  sight: number;
  damage: number;
  scrap: number;
  boss?: 'mini' | 'boss';
  /** Bodies float over pits and are not shoved around. */
  heavy?: boolean;
  title?: string;
}
const foe = (name: string, hp: number, poise: number, radius: number, speed: number, sight: number, damage: number, scrap: number, more: Partial<EnemyDef> = {}): EnemyDef =>
  ({ name, hp, poise, radius, speed, sight, damage, scrap, ...more });

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  trooper: foe('Regency Rifle', 46, 18, 22, 130, 620, 12, 9),
  lancer: foe('Regency Lancer', 72, 34, 24, 165, 520, 20, 14),
  drone: foe('Watcher Drone', 30, 10, 20, 190, 600, 11, 8),
  hound: foe('Steel Hound', 42, 20, 26, 185, 480, 14, 9),
  shield: foe('Shield Bearer', 95, 46, 27, 95, 480, 18, 16),
  mortar: foe('Mortar Nest', 70, 60, 30, 0, 820, 22, 14, { heavy: true }),
  crawler: foe('Fuse Crawler', 22, 8, 18, 215, 460, 30, 7),
  crab: foe('Glass Crab', 80, 40, 30, 110, 430, 18, 13),
  wraith: foe('Hollow Crew', 58, 26, 23, 105, 500, 19, 12),
  lint: foe('Lint Bunny', 42, 20, 26, 175, 430, 14, 12),

  fighter: foe('Regency Fighter', 26, 6, 20, 330, 1400, 9, 8),
  bomber: foe('Torpedo Boat', 60, 20, 27, 170, 1500, 24, 14),
  destroyer: foe('Destroyer', 210, 70, 34, 105, 1700, 14, 34, { half: 85, heavy: true }),
  carrier: foe('Escort Carrier', 330, 90, 42, 60, 1900, 14, 55, { half: 110, heavy: true }),
  mine: foe('Drift Mine', 18, 5, 20, 60, 420, 34, 5),
  platform: foe('Gun Platform', 130, 60, 36, 0, 1300, 16, 24, { heavy: true }),
  spore: foe('Choir Spore', 30, 8, 22, 150, 1200, 14, 9),
  turret: foe('Battery', 170, 999, 30, 0, 1700, 15, 20, { heavy: true }),

  walker: foe('Bulwark Walker', 1820, 85, 58, 105, 900, 40, 70, { boss: 'mini', heavy: true, title: 'Wearing half a building' }),
  warden: foe('Armoured hostile', 2050, 90, 32, 225, 900, 46, 45, { boss: 'mini' }),
  burrower: foe('The Burrower', 4900, 115, 54, 260, 900, 74, 75, { boss: 'mini', heavy: true, title: 'It listens for footsteps' }),
  loader: foe('Dock Loader Nine', 1470, 110, 60, 85, 900, 36, 80, { boss: 'mini', heavy: true, title: 'Still on shift' }),
  tessaly: foe('Commander Tessaly Vane', 2660, 90, 28, 170, 1200, 35, 220, { boss: 'boss', title: 'Warden of the Nightforge' }),
  sovereign: foe('The Glass Sovereign', 2180, 110, 76, 90, 1200, 29, 260, { boss: 'boss', heavy: true, title: 'Mother of the pale sands' }),
  baron: foe('Baron Pincushion', 3020, 100, 78, 135, 1200, 31, 300, { boss: 'boss', heavy: true, title: 'Somebody\'s old enemy' }),
  picket: foe('Picket Cruiser Harrow', 6500, 120, 40, 95, 2200, 43, 110, { half: 125, boss: 'mini', heavy: true, title: 'First of the line' }),
  mirage: foe('Hunter Mirage', 6400, 150, 38, 130, 2600, 52, 170, { half: 120, boss: 'mini', heavy: true, title: 'You have been in its sights for an hour' }),
  carrion: foe('Dreadnought Carrion', 2510, 200, 64, 55, 3000, 24, 320, { half: 210, boss: 'boss', heavy: true, title: 'She broke the fleet at Saturn' }),
  leviathan: foe('The Choir', 6050, 180, 95, 95, 3000, 43, 320, { boss: 'boss', heavy: true, title: 'It thought there might be another' }),
  noctuary: foe('Flagship Noctuary', 5670, 210, 56, 100, 3000, 22, 480, { half: 190, boss: 'boss', heavy: true, title: 'General Corvane, Rim Fleet' }),
  lantern: foe('The Lamplighter', 4500, 130, 60, 110, 2400, 37, 200, { boss: 'mini', heavy: true, title: 'It only wants the light left on' }),
};
export const isBoss = (k: EnemyKind): k is BossKind => !!ENEMIES[k].boss;
