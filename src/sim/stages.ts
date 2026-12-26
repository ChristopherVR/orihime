import type { CastId } from '../story/cast.ts';
import type { RadioId } from '../story/radio.ts';
import type { MusicId, SceneId } from '../story/scenes.ts';
import type { LookId } from '../story/talks.ts';
import type { Craft, EnemyKind } from './types.ts';
import type { Shape } from './zone.ts';

export type StageId =
  | 'orihime' | 'saturn' | 'mars' | 'harbor' | 'moon' | 'jupiter' | 'nightforge' | 'reef' | 'kharis' | 'choir' | 'gate' | 'box' | 'penelope' | 'vault';
export type Theme = 'ship' | 'ice' | 'mars' | 'forge' | 'glass' | 'box' | 'derelict' | 'luna' | 'storm' | 'nebula' | 'rim' | 'comet' | 'reef' | 'rings';
/** The score, and what only the jukebox in the Airlock Club plays: tracks made with Strudel. */
export type TrackId = MusicId | 'club1' | 'club2' | 'club3' | 'skirmish' | 'swarm' | 'pursuit';

export interface Spawn {
  k: EnemyKind;
  x: number;
  y: number;
  n?: number;
  elite?: boolean;
}
export interface Room {
  area: Shape;
  waves: Spawn[][];
  /** 'after': starts by itself once the previous encounter is cleared. */
  trigger?: 'enter' | 'after';
  radio?: RadioId;
  music?: TrackId;
  /** First wave has not noticed you. Finish it unseen and nobody calls for the rest. */
  quiet?: boolean;
  /** Clearing it is what the mission is for. */
  goal?: boolean;
  /** Played as it begins. */
  scene?: SceneId;
  /** Played once it is over. */
  after?: SceneId;
  /** Not a fight that can be won: last this many seconds. The boss in it cannot be hurt. */
  siege?: number;
  /** Said as each wave comes in. In a siege the second is said at half time. */
  calls?: (RadioId | null)[];
}
export interface Light {
  x: number;
  y: number;
  /** Half the sweep in each direction. */
  dx: number;
  dy: number;
  r: number;
  /** Seconds per sweep, there and back. */
  secs: number;
}
export const lightAt = (l: Light, tick: number): [number, number] => {
  const a = (tick / 60 / l.secs) * Math.PI * 2 + l.x;
  return [l.x + Math.cos(a) * l.dx, l.y + Math.sin(a * (l.dx && l.dy ? 2 : 1)) * l.dy];
};
export interface StageDef {
  mode: 'ground' | 'space' | 'hub';
  title: string;
  place: string;
  theme: Theme;
  level: number;
  music: TrackId;
  fight: TrackId;
  /** Union of shapes. `after`: appears when that encounter is cleared. `secret`: when that secret is opened. */
  floor: { shape: Shape; after?: number; secret?: number }[];
  props: { kind: string; x: number; y: number; r: number }[];
  start: { x: number; y: number };
  lamps: { x: number; y: number }[];
  rooms: Room[];
  roam: Spawn[];
  chests: { x: number; y: number; tier: number }[];
  /** Hidden things. On foot you strike the spot; in space you fly to it. */
  secrets: { x: number; y: number; radio?: RadioId }[];
  exits: { x: number; y: number; to?: StageId; secret?: number }[];
  spots?: { x: number; y: number; kind: 'helm' | 'bench' | 'crew' | 'dj' | 'trials' | 'look'; who?: CastId; radio?: RadioId; look?: LookId }[];
  areas?: { shape: Shape; name: string; music?: TrackId }[];
  /** What this mission is fought in, if not on your own two feet. `where`: only there. */
  ride?: { craft: Craft; where?: Shape[]; off?: RadioId };
  /** stealth: patrols, sight and alarms. dark: lamps are the only thing that hurts the hollow crew. */
  rule?: 'stealth' | 'dark';
  lights?: Light[];
  /** How it plays, for the chart. */
  style: string;
  /** The old cruiser, before there was an Orihime. She has no Dawn Cannon: a full salvo instead. */
  vessel?: 'magpie';
  /** Once this encounter is over and until the mission is, something very large is shooting down the channel. */
  barrage?: { after: number; x: number; music?: TrackId };
  /** Ships in the line at each stage of losing it: one number per wave, then what is left. */
  fleet?: number[];
  /** Close enough to reach on engines alone. Everywhere else takes a jump. */
  near?: boolean;
  /** Days left on Earth's clock when it begins. */
  days: number;
  /** Missions that must be finished first. */
  needs: StageId[];
  /** Only listed once found. */
  hidden?: boolean;
  /** Where it sits on the galaxy chart, 0..1. */
  chart: [number, number];
  /** Shown once before the intro, when a voyage begins here. */
  opening?: SceneId;
  intro?: SceneId;
  outro?: SceneId;
  hello?: RadioId;
  bye?: RadioId;
}

const R = (x0: number, y0: number, x1: number, y1: number): Shape => ({ kind: 'rect', x0, y0, x1, y1 });
const C = (x: number, y: number, r: number): Shape => ({ kind: 'circle', x, y, r });
const s = (k: EnemyKind, x: number, y: number, n = 1, elite = false): Spawn => ({ k, x, y, n, elite });
const p = (kind: string, x: number, y: number, r: number) => ({ kind, x, y, r });
/** Something long, as a line of circles: the first carries the picture. */
const row = (kind: string, x: number, y: number, n: number, dx: number, dy: number, r: number) => Array.from({ length: n }, (_, i) => p(i ? 'solid' : kind, x + dx * i, y + dy * i, r));
/** A parked fighter, nose to the west. */
const craft = (kind: string, x: number, y: number) => [p(kind, x, y, 46), p('solid', x - 72, y, 30), p('solid', x + 48, y, 52), p('solid', x + 50, y - 74, 32), p('solid', x + 50, y + 74, 32), p('solid', x - 14, y - 34, 32), p('solid', x - 14, y + 34, 32), p('solid', x + 114, y + 26, 22)];

export const STAGES: Record<StageId, StageDef> = {
  // ------------------------------------------------------------------ the ship
  orihime: {
    mode: 'hub', title: 'ISV Orihime', place: 'Between stars', style: 'Home', days: 412, theme: 'ship', level: 1, music: 'home', fight: 'home', needs: [], chart: [0, 0],
    // Bow to the north. One passage runs the length of her, bridge to loom, and every room opens off it or off the gallery.
    floor: [
      { shape: R(-440, -1250, 440, -540) }, { shape: R(-100, -610, 100, 70) }, { shape: R(-950, 0, 950, 420) },
      { shape: R(-1730, -50, -1080, 480) }, { shape: R(-1150, 120, -880, 310) }, { shape: R(1080, -60, 1780, 490) }, { shape: R(880, 120, 1150, 310) },
      { shape: R(-100, 350, 100, 1560) }, { shape: R(-1240, 640, -260, 1260) }, { shape: R(-330, 860, -30, 1060) }, { shape: R(260, 640, 920, 1250) }, { shape: R(30, 860, 330, 1060) },
      { shape: C(0, 1860, 380) }, { shape: R(-1160, 1500, -500, 2130) }, { shape: R(-570, 1765, -300, 1955) }, { shape: R(500, 1560, 1040, 2080) }, { shape: R(300, 1765, 570, 1955) },
    ],
    // Drawn by three/quarters.ts. 'solid' is the rest of something long, or of something a spot stands at.
    props: [
      // The bridge
      p('solid', 0, -1090, 46), p('captain', 0, -800, 40), p('holotable', -262, -770, 76), p('duty', -385, -1130, 44), p('duty', -385, -960, 44), p('duty', 385, -1130, 44), p('duty', 385, -960, 44), p('duty', 385, -790, 44), p('plotter', 270, -640, 40),
      // The long gallery
      p('tree', -900, 58, 34), p('tree', -330, 58, 34), p('tree', 175, 58, 34), p('tree', 905, 58, 34),
      ...row('settle', -770, 105, 3, 38, 0, 26), ...row('settle', -470, 330, 3, 38, 0, 26), ...row('settle', 540, 330, 3, 38, 0, 26), ...[-690, 330, 790].flatMap((x) => [p('planter', x, 388, 26), p('solid', x - 28, 388, 20), p('solid', x + 28, 388, 20)]),
      // Sick bay
      ...row('cot', -1630, 10, 2, 0, 90, 46), ...row('cot', -1460, 10, 2, 0, 90, 46), ...row('cot', -1290, 10, 2, 0, 90, 46), p('solid', -1705, 10, 30), p('solid', -1545, 10, 44), p('solid', -1375, 10, 44), p('solid', -1208, 10, 44), p('tank', -1132, 12, 40), ...row('doctor', -1640, 290, 2, 0, 74, 40), p('solid', -1698, 345, 28), p('trolley', -1330, 390, 26),
      // The mess
      ...row('table8', 1390, 190, 5, 62, 0, 46), ...row('table8', 1390, 380, 5, 62, 0, 46), ...row('galley', 1490, -40, 4, 56, 0, 32), p('oranges', 1735, 60, 32), p('solid', 1742, -28, 36), p('urn', 1125, 445, 28),
      // The flight deck
      ...craft('wingA', -780, 800), ...craft('wingB', -780, 1100), ...craft('wingC', -470, 755), p('ammo', -330, 1200, 34), p('ammo', -560, 1215, 30), p('drum', -300, 686, 30), p('drum', -356, 672, 30), p('toolcart', -664, 690, 24), p('solid', -552, 798, 20),
      // The Airlock Club
      p('solid', 590, 745, 40), p('solid', 530, 745, 34), p('solid', 650, 745, 34), p('stack', 420, 700, 36), p('stack', 760, 700, 36), p('jukebox', 312, 700, 34), ...row('counter', 806, 820, 6, 0, 50, 30),
      ...row('solid', 912, 820, 6, 0, 50, 30), ...row('solid', 500, 676, 4, 60, 0, 32), p('solid', 268, 846, 14), p('solid', 268, 1074, 14), p('stool', 748, 850, 14), p('stool', 748, 930, 14), p('stool', 748, 1010, 14), p('cafe', 340, 1165, 32), p('cafe', 500, 1190, 32),
      // The workshop
      p('reactor', -1056, 1604, 96), p('solid', -700, 1590, 34), p('solid', -752, 1590, 32), p('solid', -648, 1590, 32), p('motor', -890, 1880, 42), p('sheeted', -1030, 2030, 66), p('drum', -545, 1560, 28), p('ammo', -560, 2070, 34), p('hoist', -860, 1548, 26), p('solid', -803, 1534, 30),
      // The loom room
      p('loomring', 0, 1860, 164), p('duty2', -222, 1652, 34), p('duty2', 222, 1652, 34),
      // The training deck
      p('solid', 770, 1650, 38), p('dummy', 975, 1700, 24), p('dummy', 985, 1840, 24), p('arms', 580, 1590, 30), p('arms', 632, 1590, 30), p('mats', 555, 2040, 34), p('solid', 527, 2052, 22), ...row('solid', 1028, 1950, 3, 0, 38, 20),
    ],
    start: { x: 0, y: 230 }, lamps: [{ x: -210, y: 230 }], rooms: [], roam: [], chests: [], secrets: [], exits: [],
    spots: [
      { x: 0, y: -1090, kind: 'helm' }, { x: 135, y: -800, kind: 'crew', who: 'maro' }, { x: -262, y: -874, kind: 'crew', who: 'kaito' },
      { x: -610, y: 90, kind: 'look', look: 'window' }, { x: 300, y: 322, kind: 'crew', who: 'pip' }, { x: 640, y: 90, kind: 'look', look: 'wall' },
      { x: -1530, y: 325, kind: 'crew', who: 'reyes' }, { x: 1240, y: 60, kind: 'look', look: 'board' },
      { x: -590, y: 970, kind: 'look', look: 'wings' }, { x: -400, y: 1130, kind: 'crew', who: 'juno' }, { x: 590, y: 745, kind: 'dj' },
      { x: -700, y: 1590, kind: 'bench' }, { x: -810, y: 1880, kind: 'crew', who: 'mira' }, { x: 205, y: 2015, kind: 'crew', who: 'ilma' }, { x: 770, y: 1650, kind: 'trials' },
    ],
    areas: [
      { shape: R(-440, -1250, 440, -540), name: 'The Bridge' }, { shape: R(-950, 0, 950, 420), name: 'The Long Gallery' }, { shape: R(-1730, -50, -1080, 480), name: 'Sick Bay' }, { shape: R(1080, -60, 1780, 490), name: 'The Mess' },
      { shape: R(-1240, 640, -260, 1260), name: 'The Flight Deck' }, { shape: R(260, 640, 920, 1250), name: 'The Airlock Club', music: 'club1' },
      { shape: R(-1160, 1500, -500, 2130), name: 'Engine Workshop' }, { shape: C(0, 1860, 380), name: 'The Loom Room' }, { shape: R(500, 1560, 1040, 2080), name: 'Training Deck' },
    ],
    hello: 'hubFirst',
  },

  // ------------------------------------------------------------------ Act 1
  // Lost before it starts. Hold, survive, then run back the way you came with something enormous firing after you.
  saturn: {
    mode: 'space', vessel: 'magpie', title: 'The Last Line', place: 'Saturn, the outer rings', style: 'Fleet battle: hold the line, then run', days: 436, theme: 'rings', level: 1, music: 'saturn', fight: 'saturn_fight', needs: [], chart: [0.4, 0.4],
    floor: [
      { shape: R(-1600, -1050, 4300, 1050) },
      { shape: R(-3700, -620, -1300, 620), after: 1 }, { shape: R(-4300, -1500, -3300, 620), after: 1 }, { shape: R(-6100, -1500, -4000, -500), after: 1 }, { shape: R(-6300, -1500, -5500, 900), after: 1 }, { shape: R(-8600, -900, -6100, 900), after: 1 },
    ],
    props: [
      p('rock', 300, -640, 110), p('wreck', 1200, 620, 0), p('rock', 2300, 690, 130), p('wreck', 2900, -620, 0),
      p('rock', -2300, -300, 100), p('rock', -2700, 330, 120), p('rock', -3300, -60, 90), p('wreck', -3800, 100, 0), p('rock', -3900, -760, 110), p('rock', -4700, -1230, 90), p('rock', -5000, -700, 80), p('wreck', -5600, -1000, 0),
      p('rock', -5800, 380, 120), p('rock', -6900, -520, 130), p('wreck', -7500, 480, 0), p('rock', -8100, -300, 90),
    ],
    start: { x: -1200, y: 0 }, lamps: [{ x: -1250, y: 0 }, { x: 1450, y: -820 }],
    rooms: [
      { area: R(-700, -1050, 1700, 1050), waves: [[s('fighter', 1200, -200, 4)], [s('fighter', 1300, 300, 3), s('bomber', 1300, -300, 2)], [s('destroyer', 1500, 0), s('fighter', 1300, -420, 3)]], calls: [null, 'saturnWave', 'saturnThin'] },
      { area: R(1700, -1050, 4300, 1050), waves: [[s('carrion', 3900, 0), s('fighter', 3300, -500, 3)]], radio: 'saturnSiege', calls: [null, 'saturnFall'], music: 'menace_siege', siege: 50, scene: 'carrionCome', after: 'rearguard' },
      { area: R(-4300, -1500, -3300, 620), waves: [[s('mine', -3800, -300, 5), s('fighter', -3800, -1200, 4)]], radio: 'saturnAim' },
      { area: R(-8600, -900, -6300, 900), waves: [[s('destroyer', -8000, -350), s('fighter', -7800, 300, 3)], [s('destroyer', -8100, 350, 1, true), s('bomber', -8000, -400, 2)]], radio: 'saturnLast', goal: true },
    ],
    roam: [s('mine', -2600, 0, 3), s('mine', -5100, -950, 3)], chests: [{ x: 1200, y: 660, tier: 0 }, { x: -5900, y: 700, tier: 1 }], secrets: [], exits: [{ x: -8350, y: 0 }],
    opening: 'saturn', outro: 'alone', hello: 'saturnStart', bye: 'saturnOut', barrage: { after: 1, x: 5200, music: 'lament_run' }, fleet: [31, 27, 21, 14, 2, 1],
  },
  mars: {
    mode: 'ground', title: 'The Red Relay', place: 'Mars, Valles Marineris', style: 'Strider frames: cannons, rockets, stomps', days: 424, theme: 'mars', level: 2, music: 'mars', fight: 'mars_fight', needs: ['saturn'], chart: [0.25, 0.77],
    floor: [
      { shape: R(-450, 1300, 450, 1850) }, { shape: R(-110, 950, 110, 1360) }, { shape: C(0, 520, 560) },
      { shape: R(420, 380, 1050, 640), after: 0 }, { shape: R(950, -150, 1650, 900), after: 0 }, { shape: R(-1050, 380, -420, 640), after: 0 }, { shape: R(-1650, -150, -950, 900), after: 0 },
      { shape: R(-2080, 180, -1600, 560), secret: 0 },
      { shape: R(-110, -500, 110, 40), after: 1 }, { shape: R(-620, -1000, 620, -440), after: 1 }, { shape: R(-110, -1400, 110, -940), after: 1 }, { shape: C(0, -1880, 540), after: 1 },
      { shape: R(-260, -2750, 260, -2320), after: 2 },
    ],
    props: [p('dish', 0, 520, 80), p('crate', -330, 1500, 44), p('tank', 1500, 0, 66), p('container', 1150, 700, 74), p('tank', -1480, 720, 66), p('container', -1180, 40, 74), p('crate', 420, -860, 44), p('dish', -430, -760, 70)],
    start: { x: 0, y: 1720 }, lamps: [{ x: 230, y: 1700 }, { x: 0, y: -720 }],
    rooms: [
      { area: C(0, 520, 560), waves: [[s('trooper', -280, 250, 4), s('trooper', 280, 250, 4), s('hound', 0, 150, 3)], [s('shield', 0, 180, 3), s('drone', 0, 120, 4), s('lancer', 200, 250, 2)]], radio: 'marsShield' },
      { area: R(950, -150, 1650, 900), waves: [[s('lancer', 1300, 100, 3), s('mortar', 1550, 380, 2), s('crawler', 1150, 100, 5)], [s('shield', 1300, 100, 2), s('trooper', 1360, -40, 4), s('drone', 1100, 0, 4)], [s('lancer', 1300, 60, 2, true), s('hound', 1200, 0, 5)]] },
      { area: C(0, -1880, 540), waves: [[s('warden', -170, -2050), s('warden', 170, -2050)]], radio: 'marsWardens', music: 'boss', goal: true },
    ],
    roam: [s('crawler', -1300, 500, 3), s('lancer', -1450, 200), s('mortar', -1120, 780), s('trooper', -200, -560, 2), s('hound', 350, -620, 2)],
    chests: [{ x: 1580, y: 830, tier: 1 }, { x: -1580, y: -80, tier: 1 }, { x: -1900, y: 260, tier: 2 }],
    secrets: [{ x: -1645, y: 370, radio: 'marsBox' }],
    exits: [{ x: 0, y: -2640 }, { x: -1900, y: 460, to: 'box', secret: 0 }], intro: 'prologue', outro: 'message', hello: 'marsStart', bye: 'marsDone',
    ride: { craft: 'strider' },
  },
  harbor: {
    mode: 'ground', near: true, title: 'Frozen Harbor', place: 'Earth, under the ice', style: 'On foot: blade and gun', days: 412, theme: 'ice', level: 2, music: 'harbor', fight: 'harbor_fight', needs: ['mars'], chart: [0.08, 0.8],
    floor: [
      { shape: R(-500, 1100, 500, 1700) }, { shape: R(-120, 700, 120, 1150) }, { shape: R(-620, -50, 620, 800) },
      { shape: R(-120, -500, 120, 0), after: 0 }, { shape: R(-750, -1000, 750, -420), after: 0 }, { shape: R(690, -860, 1120, -540), secret: 0 },
      { shape: R(-750, -2300, -350, -950), after: 0 }, { shape: R(-750, -2950, 750, -2200), after: 0 },
      { shape: R(-130, -3400, 130, -2900), after: 1 }, { shape: C(0, -3950, 620), after: 1 },
      { shape: R(-120, -4900, 120, -4500), after: 2 }, { shape: R(-400, -5250, 400, -4850), after: 2 },
    ],
    props: [
      p('crate', -380, 1240, 44), p('crane', 380, 1200, 58), p('container', -430, 200, 74), p('container', 420, 480, 74), p('crate', 180, 180, 44), p('crane', -560, -860, 58), p('crate', 300, -760, 44), p('container', -120, -640, 74),
      p('container', -640, -1500, 74), p('crate', -420, -1850, 44), p('crane', 600, -2820, 58), p('container', -200, -2620, 74), p('crate', 260, -2420, 44), p('container', 520, -2420, 74),
    ],
    start: { x: 0, y: 1560 }, lamps: [{ x: -200, y: 1420 }, { x: -600, y: -640 }, { x: -560, y: -2110 }],
    rooms: [
      { area: R(-620, -50, 620, 800), waves: [[s('hound', 0, 200, 3)], [s('trooper', -300, 60, 2), s('trooper', 300, 60), s('hound', 0, 100)]], radio: 'harborGun' },
      { area: R(-750, -2950, 750, -2200), waves: [[s('trooper', 300, -2700, 3), s('mortar', 620, -2600)], [s('shield', 200, -2700, 2), s('hound', 420, -2640, 3)], [s('lancer', 400, -2650, 2), s('trooper', -300, -2850, 2)]], radio: 'harborTram' },
      { area: C(0, -3950, 620), waves: [[s('walker', 0, -4150)]], radio: 'harborWalker', music: 'boss', goal: true },
    ],
    roam: [s('hound', 60, 900), s('trooper', -300, -880), s('trooper', 420, -520), s('crawler', 560, -900, 2), s('crawler', -550, -1600, 3), s('lancer', -550, -1950)],
    chests: [{ x: 440, y: 1620, tier: 0 }, { x: 980, y: -700, tier: 2 }, { x: 680, y: -2280, tier: 1 }], secrets: [{ x: 745, y: -700 }],
    exits: [{ x: 0, y: -5080 }], intro: 'homecoming', outro: 'launch', hello: 'harborStart', bye: 'harborDone',
  },
  moon: {
    mode: 'space', near: true, title: 'First Light', place: 'Lunar orbit', style: 'Fleet battle: main guns and the Dawn Cannon', days: 411, theme: 'luna', level: 3, music: 'moon', fight: 'moon_fight', needs: ['harbor'], chart: [0.15, 0.6],
    floor: [{ shape: R(-1600, -1000, 5400, 1000) }],
    props: [p('rock', -300, -560, 90), p('rock', 700, 520, 130), p('rock', 1900, -650, 110), p('rock', 2900, 600, 90), p('wreck', 3300, -640, 0)],
    start: { x: -1200, y: 0 }, lamps: [{ x: -1250, y: 0 }],
    rooms: [
      { area: R(-700, -1000, 1500, 1000), waves: [[s('fighter', 1100, -200, 5)], [s('fighter', 1300, 300, 4), s('bomber', 1300, -300, 2)]], radio: 'moonWave' },
      { area: R(1500, -1000, 3400, 1000), waves: [[s('destroyer', 3000, -250), s('fighter', 2900, 300, 4)], [s('destroyer', 3100, 350), s('destroyer', 3000, -400), s('bomber', 3100, 0, 2)]] },
      { area: R(3400, -1000, 5400, 1000), waves: [[s('picket', 4900, 0), s('fighter', 4700, -400, 3)]], radio: 'moonCannon', goal: true },
    ],
    roam: [], chests: [{ x: 3300, y: -600, tier: 1 }], secrets: [], exits: [{ x: 5150, y: 0 }], outro: 'dawn', hello: 'moonStart', bye: 'bossDown',
  },
  jupiter: {
    mode: 'space', title: 'Storm Anchor', place: 'Jupiter, upper cloud deck', style: 'Fleet battle: break the dreadnought\'s turrets', days: 396, theme: 'storm', level: 4, music: 'jupiter', fight: 'jupiter_fight', needs: ['moon'], chart: [0.34, 0.56],
    floor: [{ shape: R(-1600, -1100, 6200, 1100) }, { shape: R(1500, 1000, 3100, 2300) }],
    props: [p('rock', 300, -620, 120), p('wreck', 1300, 700, 0), p('wreck', 2400, 1900, 0), p('rock', 2600, -500, 140), p('rock', 1800, 1450, 100)],
    start: { x: -1250, y: 0 }, lamps: [{ x: -1300, y: 0 }],
    rooms: [
      { area: R(-600, -1100, 1700, 1100), waves: [[s('bomber', 1300, -500, 3), s('fighter', 1300, 400, 4)], [s('carrier', 1450, 0), s('mine', 900, 0, 5)]] },
      { area: R(1700, -1100, 3700, 1000), waves: [[s('platform', 2500, -700), s('platform', 2900, 650), s('destroyer', 3200, 0)], [s('destroyer', 3300, -450), s('destroyer', 3300, 450), s('fighter', 3000, 0, 5)]], radio: 'jupiterSignal' },
      { area: R(3700, -1100, 6200, 1100), waves: [[s('carrion', 5500, 0)]], music: 'menace_rematch', goal: true, scene: 'carrionIn' },
    ],
    roam: [s('mine', 2100, 1500, 3), s('mine', 2700, 1700, 3)], chests: [{ x: 1300, y: 740, tier: 1 }, { x: 2900, y: 2150, tier: 2 }],
    secrets: [{ x: 2400, y: 1880 }], exits: [{ x: 5900, y: 0 }, { x: 2400, y: 1980, to: 'penelope', secret: 0 }], outro: 'carrionOut', hello: 'jupiterStart', bye: 'bossDown',
  },
  nightforge: {
    mode: 'ground', title: 'The Nightforge', place: 'Pluto, far side', style: 'Infiltration: stay unseen, strike from behind', days: 383, theme: 'forge', level: 6, music: 'forge', fight: 'forge_fight', needs: ['jupiter'], chart: [0.44, 0.74],
    floor: [
      { shape: R(-400, 1500, 400, 2050) }, { shape: R(-110, 1150, 110, 1560) }, { shape: R(-700, 450, 700, 1200) },
      { shape: R(640, 700, 1100, 920), after: 0 }, { shape: R(1040, 350, 1750, 1300), after: 0 }, { shape: R(-1100, 700, -640, 920), after: 0 }, { shape: R(-1750, 350, -1040, 1300), after: 0 },
      { shape: R(1280, 1240, 1520, 1700), secret: 0 },
      { shape: R(-120, 0, 120, 500), after: 2 }, { shape: R(-600, -520, 600, 60), after: 2 }, { shape: R(-120, -950, 120, -460), after: 2 }, { shape: C(0, -1500, 620), after: 2 },
      { shape: R(-120, -2450, 120, -2050), after: 3 }, { shape: R(-300, -2700, 300, -2400), after: 3 },
    ],
    props: [p('pillar', -400, 650, 48), p('pillar', 400, 650, 48), p('loom', 0, 820, 90), p('reactor', 1400, 780, 86), p('pillar', -1400, 500, 48), p('pillar', -1400, 1120, 48), p('loom', -300, -230, 80), p('loom', 300, -230, 80)],
    start: { x: 0, y: 1920 }, lamps: [{ x: 220, y: 1900 }, { x: 0, y: -60 }],
    rooms: [
      { area: R(-700, 450, 700, 1200), waves: [[s('trooper', -500, 620), s('trooper', -180, 560), s('shield', 180, 640), s('trooper', 520, 620), s('lancer', 0, 980)], [s('lancer', -300, 520, 2), s('lancer', 300, 520), s('drone', 0, 500, 3)]], radio: 'forgeStart', quiet: true },
      { area: R(1040, 350, 1750, 1300), waves: [[s('trooper', 1200, 480), s('trooper', 1620, 520), s('lancer', 1640, 1140), s('hound', 1200, 1180), s('shield', 1400, 620)], [s('shield', 1300, 500, 2), s('trooper', 1600, 500, 2), s('drone', 1400, 450, 2)]], quiet: true },
      { area: R(-1750, 350, -1040, 1300), waves: [[s('trooper', -1250, 480), s('lancer', -1650, 500), s('trooper', -1620, 1160), s('hound', -1180, 1140), s('trooper', -1400, 800)], [s('crawler', -1400, 700, 4), s('lancer', -1250, 520, 1, true), s('trooper', -1650, 480, 2)]], quiet: true },
      { area: C(0, -1500, 620), waves: [[s('tessaly', 0, -1720)]], radio: 'forgeVane', music: 'duel', goal: true },
    ],
    roam: [s('trooper', -430, -380), s('lancer', 0, -420), s('trooper', 430, -380), s('trooper', -120, -120)],
    chests: [{ x: 1680, y: 820, tier: 1 }, { x: -1680, y: 1230, tier: 1 }, { x: 1400, y: 1640, tier: 3 }], secrets: [{ x: 1400, y: 1295 }],
    exits: [{ x: 0, y: -2580 }], intro: 'forgeIn', outro: 'forgeOut', hello: 'forgeQuiet', bye: 'bossDown', rule: 'stealth',
    lights: [{ x: 0, y: 700, dx: 520, dy: 0, r: 92, secs: 13 }, { x: 1400, y: 780, dx: 270, dy: 400, r: 84, secs: 17 }, { x: -1400, y: 800, dx: 0, dy: 380, r: 92, secs: 11 }, { x: 0, y: -240, dx: 480, dy: 0, r: 84, secs: 10 }],
  },
  reef: {
    mode: 'space', title: 'The Reef of Ships', place: 'Forty light years short', style: 'Hunted: a cloaked killer among the wrecks', days: 371, theme: 'reef', level: 7, music: 'reef', fight: 'reef_fight', needs: ['nightforge'], chart: [0.52, 0.52],
    // A crooked channel between dead hulls, not an open field.
    floor: [{ shape: R(-1500, -600, 900, 600) }, { shape: R(500, -1500, 1500, 500) }, { shape: R(1100, -1600, 3300, -500) }, { shape: R(2700, -1500, 3500, 900) }, { shape: R(3100, -1000, 6100, 1000) }],
    props: [p('wreck', -500, -330, 0), p('wreck', 300, 380, 0), p('rock', 760, -240, 90), p('wreck', 1000, -1100, 0), p('rock', 1700, -760, 130), p('wreck', 2200, -1300, 0), p('rock', 2500, -900, 100), p('wreck', 3000, -300, 0), p('rock', 3100, 500, 110), p('rock', 4200, -520, 130), p('rock', 5000, 520, 140), p('wreck', 4600, 0, 0), p('wreck', 5700, -600, 0)],
    start: { x: -1200, y: 0 }, lamps: [{ x: -1250, y: 0 }, { x: 3250, y: 200 }],
    rooms: [
      { area: R(500, -1500, 1500, 500), waves: [[s('mine', 900, -700, 6), s('fighter', 1200, -1200, 4)], [s('bomber', 1100, -1200, 3), s('mine', 1100, -300, 4)]], radio: 'reefMines' },
      { area: R(1500, -1600, 3300, -500), waves: [[s('platform', 2100, -700), s('platform', 2900, -1300), s('fighter', 2900, -900, 5)], [s('destroyer', 3000, -1000), s('mine', 2300, -1000, 5), s('bomber', 2900, -700, 2)]] },
      { area: R(3500, -1000, 6100, 1000), waves: [[s('mirage', 5300, 0)]], radio: 'reefHunter', goal: true },
    ],
    roam: [s('mine', 0, 150, 2), s('mine', 3000, 0, 3)], chests: [{ x: 300, y: 330, tier: 1 }, { x: 2200, y: -1250, tier: 2 }, { x: 5750, y: 820, tier: 1 }], secrets: [],
    exits: [{ x: 5900, y: 0 }], intro: 'reefIn', outro: 'reefOut', hello: 'reefStart', bye: 'bossDown',
  },
  kharis: {
    mode: 'ground', title: 'The Glass Desert', place: 'Kharis, 340 light years out', style: 'Sand skiffs, then a duel on foot', days: 352, theme: 'glass', level: 8, music: 'glass', fight: 'glass_fight', needs: ['reef'], chart: [0.62, 0.68],
    floor: [
      { shape: C(0, 1700, 460) }, { shape: R(-150, 1000, 150, 1400) }, { shape: C(0, 640, 620) },
      { shape: R(500, 520, 1000, 780), after: 0 }, { shape: C(1450, 640, 580), after: 0 },
      { shape: R(1300, -200, 1600, 160), after: 1 }, { shape: C(1300, -560, 480), after: 1 }, { shape: C(1950, -620, 280), secret: 0 },
      { shape: R(500, -700, 950, -430), after: 1 }, { shape: C(0, -700, 680), after: 1 }, { shape: R(-130, -1650, 130, -1330), after: 2 }, { shape: C(0, -1850, 300), after: 2 },
    ],
    props: [p('crystal', -260, 1560, 50), p('crystal', 300, 1850, 60), p('crystal', -380, 500, 66), p('crystal', 350, 820, 58), p('crystal', 1700, 380, 60), p('bones', 1300, 980, 70), p('crystal', 1100, -720, 60), p('bones', 1500, -420, 60)],
    start: { x: 0, y: 1800 }, lamps: [{ x: -200, y: 1780 }, { x: 1420, y: -640 }],
    rooms: [
      { area: C(0, 640, 620), waves: [[s('crab', -200, 350, 3), s('crab', 250, 350, 2)], [s('crab', 0, 300, 3), s('crawler', 0, 900, 5)], [s('crab', -300, 700, 1, true), s('drone', 200, 300, 4), s('crawler', 0, 300, 4)]], radio: 'glassStart' },
      { area: C(1450, 640, 580), waves: [[s('burrower', 1450, 500)]], radio: 'glassWorm' },
      { area: C(0, -700, 680), waves: [[s('sovereign', 0, -900)]], radio: 'glassQueen', music: 'boss', goal: true },
    ],
    roam: [s('crab', 1200, -400, 2), s('drone', 1450, -700, 2), s('lancer', 1000, -560, 2)],
    chests: [{ x: -330, y: 1880, tier: 1 }, { x: 1900, y: 800, tier: 1 }, { x: 2000, y: -620, tier: 3 }], secrets: [{ x: 1745, y: -590 }],
    exits: [{ x: 0, y: -1880 }], intro: 'glassIn', outro: 'glassOut', hello: 'glassSkiff', bye: 'bossDown',
    ride: { craft: 'skiff', off: 'glassFoot', where: [C(0, 1700, 460), R(-150, 1000, 150, 1400), C(0, 640, 620), R(500, 520, 1000, 780), C(1450, 640, 580), R(1300, -200, 1600, 160), C(1300, -560, 480), C(1950, -620, 280)] },
  },
  choir: {
    mode: 'space', title: 'The Choir', place: 'Nebula NGC 6188', style: 'Deep space: a living labyrinth', days: 330, theme: 'nebula', level: 10, music: 'choir', fight: 'choir_fight', needs: ['kharis'], chart: [0.71, 0.44],
    floor: [{ shape: R(-1600, -1100, 6000, 1100) }, { shape: R(1700, -2300, 3300, -1000) }],
    props: [p('rock', 200, 600, 120), p('rock', 1500, -500, 150), p('rock', 3000, 620, 130), p('wreck', 600, -700, 0), p('rock', 2100, -1500, 90)],
    start: { x: -1250, y: 0 }, lamps: [{ x: -1300, y: 0 }],
    rooms: [
      { area: R(-500, -1100, 1700, 1100), waves: [[s('spore', 1100, 0, 8)], [s('spore', 1300, -400, 5), s('spore', 1300, 400, 5), s('destroyer', 1500, 0)]], radio: 'choirStart' },
      { area: R(1700, -1000, 3500, 1100), waves: [[s('mine', 2500, 0, 6), s('spore', 3100, 0, 6)], [s('carrier', 3200, 300), s('spore', 3100, -500, 6), s('platform', 2700, -600)]] },
      { area: R(3500, -1100, 6000, 1100), waves: [[s('leviathan', 5200, 0)]], music: 'choir_heart', goal: true, scene: 'choirIn' },
    ],
    roam: [s('spore', 2500, -1600, 4)], chests: [{ x: 600, y: -660, tier: 1 }, { x: 3100, y: -2150, tier: 2 }],
    secrets: [{ x: 2500, y: -2050, radio: 'choirVault' }], exits: [{ x: 5700, y: 0 }, { x: 2500, y: -2120, to: 'vault', secret: 0 }], outro: 'choirOut',
  },
  gate: {
    mode: 'space', title: 'The Rimward Gate', place: 'Edge of the Milky Way', style: 'Fleet battle: flagship against flagship', days: 309, theme: 'rim', level: 12, music: 'gate', fight: 'gate_fight', needs: ['choir'], chart: [0.87, 0.26],
    floor: [{ shape: R(-1600, -1150, 7000, 1150) }],
    props: [p('wreck', 500, -650, 0), p('rock', 1200, 650, 110), p('wreck', 2700, 700, 0), p('rock', 3500, -860, 110)],
    start: { x: -1250, y: 0 }, lamps: [{ x: -1300, y: 0 }, { x: 4050, y: 0 }],
    rooms: [
      { area: R(-500, -1150, 1900, 1150), waves: [[s('fighter', 1500, 0, 7), s('destroyer', 1700, -300)], [s('destroyer', 1700, 400), s('destroyer', 1700, -400), s('bomber', 1700, 0, 4)]], radio: 'gateStart' },
      { area: R(1900, -1150, 3900, 1150), waves: [[s('carrier', 3600, -500), s('carrier', 3600, 500), s('mine', 2800, 0, 6)], [s('destroyer', 3500, 0, 1, true), s('platform', 2900, -700), s('platform', 2900, 700), s('fighter', 3400, 0, 6)]] },
      { area: R(4200, -1150, 7000, 1150), waves: [[s('noctuary', 6300, 0)]], radio: 'gateCorvane', music: 'gate_duel', goal: true },
    ],
    roam: [], chests: [{ x: 500, y: -610, tier: 2 }, { x: 2700, y: 740, tier: 2 }], secrets: [], exits: [{ x: 6700, y: 0 }], intro: 'gateIn', outro: 'gateOut',
  },

  // ------------------------------------------------------------------ secrets
  box: {
    mode: 'ground', title: 'The Sewing Box', place: 'Three inches tall', style: 'On foot, three inches tall', days: 424, theme: 'box', level: 5, music: 'toybox', fight: 'toybox_fight', needs: [], hidden: true, chart: [0.25, 0.92],
    floor: [{ shape: R(-640, 760, 640, 1560) }, { shape: R(-130, -40, 130, 900) }, { shape: C(0, -640, 720) }],
    props: [p('spool', -430, 930, 58), p('button', 420, 980, 62), p('spool', 470, 1400, 58), p('button', -480, 1420, 62)],
    start: { x: 0, y: 1420 }, lamps: [{ x: 0, y: 1330 }],
    rooms: [{ area: C(0, -640, 720), waves: [[s('baron', 0, -820)]], goal: true }],
    roam: [s('lint', -240, 960), s('lint', 260, 860), s('lint', 0, 520, 2), s('lint', 50, 300, 2)],
    chests: [{ x: -560, y: 840, tier: 2 }, { x: 560, y: 1490, tier: 2 }], secrets: [], exits: [{ x: 0, y: -1220 }], intro: 'secretBox', hello: 'boxStart', bye: 'bossDown',
  },
  penelope: {
    mode: 'ground', title: 'The Penelope', place: 'Adrift in the Great Red Spot', style: 'Lights out: your lamp is your weapon', days: 394, theme: 'derelict', level: 6, music: 'penelope', fight: 'penelope_fight', needs: [], hidden: true, chart: [0.34, 0.36],
    floor: [
      { shape: R(-350, 1100, 350, 1600) }, { shape: R(-90, 700, 90, 1150) }, { shape: R(-650, 200, 650, 750) }, { shape: R(560, 380, 1100, 560) }, { shape: R(1000, 100, 1500, 850) },
      { shape: R(-90, -300, 90, 250), after: 0 }, { shape: R(-560, -1250, 560, -250), after: 0 }, { shape: R(-250, -1750, 250, -1200), after: 1 },
    ],
    props: [p('pipe', -400, 480, 50), p('pipe', 420, 320, 50), p('bed', 1380, 220, 44), p('bed', 1380, 420, 44), p('crate', -420, -420, 44), p('crate', 440, -1080, 44)],
    start: { x: 0, y: 1500 }, lamps: [{ x: 200, y: 1480 }],
    rooms: [
      { area: R(-650, 200, 650, 750), waves: [[s('wraith', -300, 320, 2), s('wraith', 300, 320, 2)], [s('wraith', 0, 300, 3), s('drone', 0, 260, 2)]] },
      { area: R(-560, -1250, 560, -250), waves: [[s('loader', 0, -950), s('wraith', -350, -900, 2)]], goal: true },
    ],
    roam: [s('wraith', 1200, 300, 2), s('wraith', 1200, 700, 2)], chests: [{ x: 1420, y: 780, tier: 2 }, { x: 0, y: -1660, tier: 3 }], secrets: [],
    exits: [{ x: 0, y: -1500 }], intro: 'secretPenelope', outro: 'penelopeLog', hello: 'penelopeStart', rule: 'dark',
  },
  vault: {
    mode: 'space', title: 'The Lit Comet', place: 'Inside a hollow comet', style: 'Deep space: salvage run', days: 326, theme: 'comet', level: 11, music: 'wonder', fight: 'wonder_fight', needs: [], hidden: true, chart: [0.8, 0.62],
    floor: [{ shape: R(-1500, -900, 900, 900) }, { shape: C(1700, 0, 1250) }],
    props: [p('crystal', -400, 500, 90), p('crystal', 300, -520, 110), p('crystal', 1700, 900, 100)],
    start: { x: -1200, y: 0 }, lamps: [{ x: -1250, y: 0 }],
    rooms: [
      { area: R(-600, -900, 900, 900), waves: [[s('spore', 500, 0, 7), s('platform', 700, -500), s('platform', 700, 500)]] },
      { area: C(1700, 0, 1250), waves: [[s('lantern', 2200, 0)]], goal: true },
    ],
    roam: [], chests: [{ x: 700, y: 760, tier: 2 }, { x: 1700, y: -1080, tier: 3 }, { x: 2600, y: 600, tier: 3 }], secrets: [], exits: [{ x: 2650, y: 0 }], intro: 'secretVault', hello: 'vaultStart',
  },
};
export const STAGE_IDS = Object.keys(STAGES) as StageId[];
export const MISSIONS = STAGE_IDS.filter((id) => STAGES[id].mode !== 'hub');
export const ACT_END: StageId = 'gate';

export const unlocked = (c: { done: StageId[]; found: StageId[] }, id: StageId) => {
  const st = STAGES[id];
  return st.mode === 'hub' ? c.done.includes('harbor') : st.hidden ? c.found.includes(id) : st.needs.every((n) => c.done.includes(n));
};

/** The missions before there is a ship to walk around in, in order. Each leads straight to the next. */
export const FIRST: StageId[] = ['saturn', 'mars', 'harbor'];
/** Ships still in the line. */
export const fleetLeft = (v: { stage: StageId; done: number; active: number; wave: number; siege: number }): number | null => {
  const st = STAGES[v.stage];
  const f = st.fleet;
  if (!f) return null;
  if (v.done & 2) return f[5]!;
  if (v.active !== 1) return v.done & 1 ? f[3]! : f[v.active === 0 ? v.wave : 0]!;
  const k = v.siege / (st.rooms[1]!.siege! * 60);
  return Math.round(f[4]! + (f[3]! - f[4]!) * k);
};
