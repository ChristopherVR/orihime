import * as THREE from 'three';
import type { EnemyKind } from '../../sim/types.ts';
import { Kit, Plume, Skin, dice, glowSprite, part, shade, type V3 } from './toon.ts';

const { PI, sin, cos } = Math;

/** Anything that flies. `pose` is called every frame. */
export interface Craft3 {
  root: THREE.Group;
  skin: Skin;
  pose: (t: number, s: CraftState) => void;
}
export interface CraftState {
  /** 0..1 engines. */
  thrust: number;
  /** 0..1 how angry: charging a gun, winding up a move. */
  power: number;
  /** Direction the guns point, relative to the hull, radians. */
  aim: number;
  /** Broken: dead or stunned. */
  limp: boolean;
}

const IVORY = '#f0e9dc';
const NAVY = '#27366e';
const GOLD = '#e8b04a';
const STEEL = '#aab2cc';
const WATER = '#8fe6ff';

const row = (k: Kit, n: number, from: V3, to: V3, color: string, size: V3 = [2.6, 1.7, 0.9], glow = 1.7) => {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    k.box(size[0], size[1], size[2], color, { at: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t], glow, r: 0, mirror: true });
  }
};

/** Three-barrel turret, turning on its own joint. */
function turret(skin: Skin, key: string, s: number, body: string, barrel: string, glow: string): { root: THREE.Group; aim: (a: number) => void } {
  const root = new THREE.Group();
  const top = part(skin, `turret:${key}`, (k) => {
    k.tube(9, 8, 4, shade(body, -0.35), { at: [0, 1, 0] });
    k.slab([[-9, 0], [-8, 6.5], [2, 7.5], [9, 3.5], [9.5, 0]], 15, body, { at: [0, 2.5, 0], bevel: 1.6, gloss: 0.4 });
    for (const z of [-4.4, 0, 4.4]) {
      k.tube(1.5, 1.15, 23, barrel, { at: [19, 6.4, z], rot: [0, 0, -PI / 2], n: 10, gloss: 0.6 });
      k.tube(1.9, 1.9, 3, shade(barrel, -0.3), { at: [30, 6.4, z], rot: [0, 0, -PI / 2], n: 10 });
      k.ball(0.95, 0.95, 0.95, glow, { at: [31.6, 6.4, z], glow: 1.5, n: 8 });
    }
  });
  top.scale.setScalar(s);
  root.add(top);
  return { root, aim: (a) => void (top.rotation.y = -a) };
}

/**
 * ISV Orihime. Ivory above a gold waterline, midnight blue below; a clipper bow with the Dawn Cannon in it,
 * a pagoda of a bridge, and the great loom ring round her stern that stitches space together.
 */
export function orihime(): Craft3 {
  const skin = new Skin();
  const root = new THREE.Group();
  root.add(part(skin, 'orihime', (k) => {
    // Upper hull, waterline, lower hull
    k.loft([[-108, 11, -4, 9], [-96, 17, -4, 12], [-60, 21, -4, 14, 2], [0, 22, -4, 13, 2.2], [48, 19, -4, 14, 2.2], [84, 13, -4, 17, 1.8], [106, 7, -4, 20, 1.5]], IVORY, { gloss: 0.3 });
    k.loft([[-109, 12, -6, -2], [-60, 22.3, -6, -2, 2], [0, 23.4, -6, -2, 2.2], [48, 20.4, -6, -2, 2.2], [84, 14.2, -6, -2], [105, 8, -6, -2]], GOLD, { gloss: 0.7 });
    k.loft([[-106, 9, -14, -5], [-90, 14, -22, -5], [-50, 18, -28, -5], [10, 18, -27, -5], [58, 13, -22, -5], [92, 8, -14, -5], [103, 5, -9, -5]], NAVY, { gloss: 0.35 });
    // Bulbous foot and the cannon's mouth
    k.ball(17, 6.5, 6.5, shade(NAVY, 0.1), { at: [78, -22, 0], gloss: 0.4 });
    k.tube(9.5, 11, 12, GOLD, { at: [105, 6, 0], rot: [0, 0, -PI / 2], gloss: 0.8 });
    k.tube(8, 8, 1, '#1a1030', { at: [111.4, 6, 0], rot: [0, 0, -PI / 2], bare: true });
    k.torus(6, 0.9, WATER, { at: [111.6, 6, 0], rot: [0, PI / 2, 0], glow: 1.5 });
    // Deck planks of armour
    k.box(118, 2.4, 20, shade(IVORY, -0.16), { at: [2, 14.4, 0], r: 0.8 });
    k.slab([[-34, 0], [-28, 7], [22, 7], [34, 0]], 23, IVORY, { at: [-20, 14, 0], bevel: 1.6 });
    // Bridge tower: stacked decks, stepped like a pagoda
    k.slab([[-17, 0], [-14, 13], [12, 13], [18, 0]], 17, IVORY, { at: [-14, 20, 0], bevel: 1.8, gloss: 0.3 });
    k.slab([[-13, 0], [-10, 11], [8, 11], [13, 0]], 13.5, shade(IVORY, 0.25), { at: [-13, 32, 0], bevel: 1.5, gloss: 0.3 });
    k.box(27, 2.2, 21, NAVY, { at: [-12, 32.6, 0], r: 0.9 });
    k.box(20, 2, 24, NAVY, { at: [-11, 43, 0], r: 0.9 });
    k.slab([[-8, 0], [-7, 8], [5, 8], [9, 0]], 10, IVORY, { at: [-12, 44, 0], bevel: 1.2 });
    k.box(3, 2.7, 12, '#ffd98a', { at: [-3.6, 48.5, 0], glow: 1.7, r: 0 });
    k.box(3, 2.4, 14.5, '#ffd98a', { at: [0.2, 38.5, 0], glow: 1.6, r: 0 });
    k.box(2, 2, 14, '#ffd98a', { at: [3.6, 27, 0], glow: 1.5, r: 0 });
    k.tube(1.5, 0.7, 26, STEEL, { at: [-14, 64, 0], n: 8 });
    k.box(1.4, 1.4, 17, STEEL, { at: [-14, 62, 0] });
    k.box(1.4, 1.4, 10, STEEL, { at: [-14, 69, 0] });
    k.ball(1.7, 1.7, 1.7, '#ff6a5a', { at: [-14, 78, 0], glow: 2.4, n: 8 });
    k.box(12, 1.6, 2, '#d8475a', { at: [-19, 57, 0] });
    // Funnel, raked aft and full of missiles
    k.loft([[-9, 5, 0, 17, 1.4], [9, 6.5, 0, 17, 1.4]], IVORY, { at: [-46, 19, 0], rot: [0, 0, 0.16] });
    k.box(19, 3.4, 13, '#c23b45', { at: [-48, 34, 0], rot: [0, 0, 0.16] });
    for (const x of [-52, -46, -40]) k.tube(1.6, 1.6, 2, '#1a1030', { at: [x - 2, 37.4 + (x + 46) * 0.16, 0], bare: true, n: 8 });
    // Secondary guns along the side, flank fins, bilge keel
    for (const x of [-30, -16, 24]) k.ball(3.6, 3.2, 3.2, STEEL, { at: [x, 14, 20], mirror: true, n: 10 }).tube(0.9, 0.7, 11, STEEL, { at: [x + 6, 15, 22], rot: [0, 0, -PI / 2], mirror: true, n: 6 });
    k.slab([[-104, 0], [-124, 22], [-108, 24], [-78, 2]], 2.6, NAVY, { at: [0, 4, 12], rot: [0.55, 0, 0], mirror: true });
    k.slab([[-100, 0], [-122, -20], [-104, -22], [-66, -2]], 2.6, NAVY, { at: [0, -12, 11], rot: [-0.7, 0, 0], mirror: true });
    k.slab([[-34, 0], [-60, 15], [-46, 17], [6, 1]], 2.2, IVORY, { at: [0, -2, 21], rot: [PI / 2 + 0.12, 0, 0], mirror: true });
    // Engine bells
    k.tube(11, 9, 12, shade(STEEL, -0.35), { at: [-112, 2, 0], rot: [0, 0, PI / 2], gloss: 0.5 });
    k.tube(5.5, 4.5, 9, shade(STEEL, -0.35), { at: [-107, -13, 8], rot: [0, 0, PI / 2], mirror: true });
    k.tube(8, 8, 1, WATER, { at: [-118.4, 2, 0], rot: [0, 0, PI / 2], glow: 2 });
    // Lights and her red bow stripe
    row(k, 15, [-88, 3.5, 20.8], [40, 3.5, 21.4], '#ffe2a0');
    row(k, 9, [-70, -12, 16.8], [36, -12, 17.4], WATER, [2.2, 1.4, 1.4]);
    k.loft([[62, 17.6, 3, 8.6, 2], [69, 16.4, 3, 9, 2]], '#c23b45');
  }));
  const guns = ([[38, 16, 1.06], [66, 15.5, 1], [-84, 15, 1]] as const).map(([x, y, s]) => {
    const g = turret(skin, 'orihime', s, IVORY, STEEL, WATER);
    g.root.position.set(x, y, 0);
    root.add(g.root);
    return g;
  });
  const loom = new THREE.Group();
  loom.position.set(-70, 2, 0);
  loom.add(part(skin, 'loom', (k) => {
    k.torus(47, 3.6, GOLD, { rot: [0, PI / 2, 0], gloss: 0.8, n: 56 });
    k.torus(42.6, 1, WATER, { rot: [0, PI / 2, 0], glow: 1.9, n: 56 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      k.box(9.5, 5.5, 3.4, IVORY, { at: [0, cos(a) * 47, sin(a) * 47], rot: [a, 0, 0] });
    }
  }));
  root.add(loom);
  root.add(part(skin, 'loomArms', (k) => {
    for (const a of [0.8, -0.8, PI + 0.8, PI - 0.8]) k.limb([-70, cos(a) * 12, sin(a) * 12], [-70, 2 + cos(a) * 45, sin(a) * 45], 2.6, 1.8, STEEL);
  }));
  const main = new Plume(70, 27, '#4ab4ff');
  main.root.position.set(-117, 2, 0);
  const small = [8, -8].map((z) => {
    const p = new Plume(36, 13, '#4ab4ff');
    p.root.position.set(-111, -13, z);
    return p;
  });
  const charge = glowSprite('#ffe08a', 1, 2);
  charge.position.set(116, 6, 0);
  root.add(main.root, ...small.map((p) => p.root), charge);
  return {
    root, skin,
    pose: (t, s) => {
      main.set(0.35 + s.thrust * 0.8, t);
      small.forEach((p) => p.set(0.3 + s.thrust * 0.8, t));
      loom.rotation.x = t * (0.25 + s.power * 6);
      charge.scale.setScalar(s.power * (95 + sin(t * 40) * 12) + 0.001);
      guns.forEach((g) => g.aim(s.aim));
      root.position.y = sin(t * 1.1) * 2.5;
    },
  };
}

/** Crew fighter in the pilot's colour. */
export function wing(color: string): Craft3 {
  const skin = new Skin();
  const root = new THREE.Group();
  root.add(part(skin, `wing:${color}`, (k) => {
    k.loft([[-24, 4.5, -4, 4], [-8, 7, -5, 6], [12, 5, -4, 5], [38, 0.8, -1.6, 0.4]], IVORY, { gloss: 0.4, n: 14 });
    k.ball(11, 5.5, 4.2, '#5fb8e8', { at: [6, 4.5, 0], gloss: 1 });
    k.slab([[-22, 4], [10, 5], [-10, 36], [-24, 38]], 1.8, color, { rot: [PI / 2, 0, 0], at: [0, 0, 0], mirror: true });
    k.slab([[-25, 0], [-34, 17], [-24, 17], [-10, 2]], 1.6, color, { at: [0, 3, 5], rot: [0.35, 0, 0], mirror: true });
    k.tube(1.1, 0.8, 25, STEEL, { at: [2, -2, 21], rot: [0, 0, -PI / 2], mirror: true, n: 8 });
    k.tube(4.4, 3.6, 8, shade(STEEL, -0.4), { at: [-26, 0, 4.5], rot: [0, 0, PI / 2], mirror: true, n: 12 });
    k.box(14, 0.8, 3, IVORY, { at: [-12, 1.2, 24], mirror: true });
  }));
  const jets = [4.5, -4.5].map((z) => {
    const p = new Plume(34, 10, '#4ab4ff');
    p.root.position.set(-30, 0, z);
    root.add(p.root);
    return p;
  });
  return { root, skin, pose: (t, s) => jets.forEach((j) => j.set(0.35 + s.thrust * 0.9, t)) };
}

// ---------------------------------------------------------------- the Regency: carapaces, brass prows, amber eyes

const SHELL = '#5f8a5a';
const BELLY = '#453d6c';
const BRASS = '#e0a53c';
const AMBER = '#ffb43a';
const VIOLET = '#ff6ad0';

/** Shared warship. `h` half-length, `t` half-thickness. */
function warship(key: string, h: number, t: number, o: { shell?: string; belly?: string; brass?: string; eye?: string; guns: V3[]; tower?: number; fins?: number; jet?: string; extra?: (k: Kit) => void }): Craft3 {
  const skin = new Skin();
  const root = new THREE.Group();
  const [shell, belly, brass, eye] = [o.shell ?? SHELL, o.belly ?? BELLY, o.brass ?? BRASS, o.eye ?? AMBER];
  root.add(part(skin, key, (k) => {
    k.loft([[-h, t * 0.5, -t * 0.55, t * 0.2], [-h * 0.6, t * 0.86, -t * 0.95, t * 0.2], [h * 0.1, t * 0.86, -t * 0.9, t * 0.2], [h * 0.7, t * 0.5, -t * 0.5, t * 0.15], [h, t * 0.2, -t * 0.2, t * 0.1]], belly);
    // Overlapping carapace plates, each a little proud of the next
    const n = 5;
    for (let i = 0; i < n; i++) {
      const f = (x: number) => Math.sqrt(Math.max(0.04, 1 - ((x + 0.12) / 1.05) ** 2));
      const [a, b] = [-0.96 + (i / n) * 1.72, -0.96 + ((i + 1.16) / n) * 1.72];
      k.loft([[h * a, t * f(a) * 0.98, -t * 0.12, t * f(a) * 0.98, 1.15], [h * (a + b) / 2, t * f((a + b) / 2) * 1.05, -t * 0.12, t * f((a + b) / 2), 1.15], [h * b, t * f(b) * 1.09, -t * 0.12, t * f(b) * 1.03, 1.15]], i % 2 ? shell : shade(shell, 0.08), { gloss: 0.35 });
    }
    // Brass beak
    k.loft([[h * 0.62, t * 0.76, -t * 0.42, t * 0.62, 1.2], [h * 0.86, t * 0.46, -t * 0.34, t * 0.36, 1.2], [h * 1.2, t * 0.04, -t * 0.16, -t * 0.08, 1]], brass, { gloss: 0.8 });
    k.ball(t * 0.17, t * 0.2, t * 0.1, eye, { at: [h * 0.8, t * 0.22, t * 0.44], glow: 2.2, mirror: true, n: 12 });
    // Conning tower
    const w = o.tower ?? 0.5;
    k.slab([[-h * 0.2, 0], [-h * 0.17, t * w], [h * 0.02, t * w * 1.1], [h * 0.12, 0]], t * 0.62, shade(shell, -0.12), { at: [-h * 0.24, t * 0.84, 0], bevel: t * 0.07 });
    k.box(h * 0.03 + 2, t * 0.14, t * 0.5, eye, { at: [-h * 0.2, t * (0.88 + w * 0.7), 0], glow: 2, r: 0 });
    k.tube(t * 0.04, t * 0.02, t * 0.9, brass, { at: [-h * 0.36, t * (1.1 + w), 0], n: 6 });
    // Fins sweep back like a beetle's wing-cases left ajar
    const fin = o.fins ?? 1;
    k.slab([[-h * 0.5, 0], [-h * 1.12, t * 0.95 * fin], [-h * 0.8, t * 1.02 * fin], [-h * 0.02, 0]], t * 0.09 + 1, belly, { at: [0, 0, t * 0.7], rot: [1.15, 0, 0], mirror: true });
    k.slab([[-h * 0.6, 0], [-h * 1.08, -t * 0.8 * fin], [-h * 0.82, -t * 0.84 * fin], [-h * 0.2, 0]], t * 0.09 + 1, shade(belly, -0.15), { at: [0, -t * 0.4, t * 0.4], rot: [-0.5, 0, 0], mirror: true });
    row(k, Math.round(h / 8), [-h * 0.74, -t * 0.28, t * 0.8], [h * 0.42, -t * 0.28, t * 0.74], eye, [2.4, 1.6, t * 0.12], 1.5);
    k.tube(t * 0.32, t * 0.26, h * 0.12, shade(brass, -0.5), { at: [-h, t * 0.06, t * 0.3], rot: [0, 0, PI / 2], mirror: true });
    o.extra?.(k);
  }));
  const guns = o.guns.map((g) => {
    const m = turret(skin, `${key}`, Math.max(0.62, t / 46), brass, shade(brass, -0.3), eye);
    m.root.position.set(...(g as [number, number, number]));
    root.add(m.root);
    return m;
  });
  const jets = [t * 0.3, -t * 0.3].map((z) => {
    const p = new Plume(h * 0.42, t * 0.52, o.jet ?? VIOLET);
    p.root.position.set(-h * 1.05, t * 0.06, z);
    root.add(p.root);
    return p;
  });
  const heat = glowSprite('#ff4a3a', 1, 1.6);
  heat.position.set(h * 1.1, -t * 0.05, 0);
  root.add(heat);
  return {
    root, skin,
    pose: (time, s) => {
      jets.forEach((j) => j.set(s.limp ? 0.05 : 0.4 + s.thrust * 0.6, time));
      guns.forEach((g) => g.aim(s.aim));
      heat.scale.setScalar(s.power * t * (3 + sin(time * 34) * 0.4) + 0.001);
      root.rotation.z = s.limp ? sin(time * 2.2) * 0.07 - 0.08 : 0;
      root.position.y = sin(time * 0.9 + h) * 3;
    },
  };
}

function simple(key: string, build: (k: Kit) => void, pose: (root: THREE.Group, t: number, s: CraftState) => void, jet?: [V3, number, number]): Craft3 {
  const skin = new Skin();
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.add(part(skin, key, build));
  root.add(body);
  const p = jet && new Plume(jet[1], jet[2], VIOLET);
  if (p) {
    p.root.position.set(...(jet[0] as [number, number, number]));
    body.add(p.root);
  }
  return { root, skin, pose: (t, s) => (p?.set(s.limp ? 0 : 0.5 + s.thrust * 0.5, t), pose(body, t, s)) };
}

export const VESSELS: Partial<Record<EnemyKind, () => Craft3>> = {
  fighter: () => simple('fighter', (k) => {
    k.loft([[-20, 6, -4, 5], [0, 8, -5, 7], [18, 4, -3, 4], [32, 0.8, -1, 0.6]], SHELL, { gloss: 0.4, n: 12 });
    k.ball(5, 4, 4.5, AMBER, { at: [12, 3.4, 0], glow: 1.9, n: 12 });
    k.slab([[-14, 5], [6, 6], [22, 30], [-4, 24], [-26, 34]], 2, BELLY, { rot: [PI / 2 - 0.3, 0, 0], mirror: true });
    k.lock([[4, 0, 22], [18, -1, 27], [34, -2, 24]], 2.2, BRASS, { mirror: true });
  }, () => {}, [[-20, 0, 0], 30, 12]),
  bomber: () => simple('bomber', (k) => {
    k.loft([[-36, 10, -8, 8], [-10, 17, -10, 13], [16, 15, -9, 11], [38, 5, -4, 4]], SHELL, { gloss: 0.35, n: 16 });
    k.loft([[-26, 6, -4, 4, 1.2], [22, 6, -4, 4, 1.2], [36, 1, -1, 1]], '#c04a4a', { at: [4, -9, 15], mirror: true, gloss: 0.6, n: 12 });
    k.slab([[-10, 0], [-8, 9], [6, 9], [14, 0]], 12, BELLY, { at: [-8, 11, 0] });
    k.box(3, 3, 13, AMBER, { at: [4, 16, 0], glow: 2, r: 0 });
    k.slab([[-34, 6], [-10, 14], [-30, 34], [-42, 32]], 2, BELLY, { rot: [PI / 2, 0, 0], mirror: true });
  }, () => {}, [[-36, 0, 0], 28, 17]),
  destroyer: () => warship('destroyer', 100, 27, { guns: [[14, 24, 0], [44, 19, 0]] }),
  carrier: () => warship('carrier', 126, 36, {
    guns: [], tower: 0.42, extra: (k) => {
      k.box(120, 13, 78, '#1c1730', { at: [0, -10, 0] });
      k.box(116, 2, 80, BRASS, { at: [0, -2, 0], r: 0.8 });
      for (let i = 0; i < 5; i++) k.box(12, 1, 80.5, AMBER, { at: [-46 + i * 23, -13, 0], glow: 1.4, r: 0 });
    },
  }),
  mine: () => simple('mine', (k) => {
    k.ball(15, 15, 15, BELLY, { gloss: 0.5 });
    k.torus(15.4, 1.4, AMBER, { rot: [PI / 2, 0, 0], glow: 1.8 });
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7]] as const) k.limb([x * 13, y * 13, z * 13], [x * 24, y * 24, z * 24], 2.4, 1.4, BRASS);
  }, (b, t, s) => { b.rotation.set(t * 0.7, t * 0.9, 0); b.scale.setScalar(1 + s.power * (0.12 + sin(t * 40) * 0.1)); }),
  platform: () => simple('platform', (k) => {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5; k.limb([0, 0, 0], [cos(a) * 44, -6, sin(a) * 44], 7, 5, BELLY); k.ball(9, 9, 9, SHELL, { at: [cos(a) * 46, -6, sin(a) * 46], gloss: 0.4 }); k.ball(4, 4, 4, VIOLET, { at: [cos(a) * 46, -15, sin(a) * 46], glow: 2, n: 10 }); }
    k.lathe([[0, -14], [26, -8], [30, 0], [20, 12], [0, 16]], SHELL, { gloss: 0.4 });
    k.torus(28, 3, BRASS, { rot: [PI / 2, 0, 0], gloss: 0.8 });
    k.box(36, 7, 6, BRASS, { at: [24, 14, 6], mirror: true, gloss: 0.6 });
    k.ball(6, 5, 6, AMBER, { at: [8, 16, 0], glow: 2.2, n: 12 });
  }, (b, _t, s) => { b.rotation.y = -s.aim; }),
  turret: () => simple('battery', (k) => {
    k.lathe([[26, -10], [24, 4], [18, 8], [0, 9]], BELLY);
    k.slab([[-17, 0], [-14, 15], [6, 16], [20, 6], [20, 0]], 30, BRASS, { at: [0, 8, 0], bevel: 3, gloss: 0.6 });
    for (const z of [-7, 7]) k.tube(3.4, 2.8, 42, shade(BRASS, -0.35), { at: [36, 16, z], rot: [0, 0, -PI / 2], gloss: 0.6 }).tube(4, 4, 5, SHELL, { at: [56, 16, z], rot: [0, 0, -PI / 2] });
    k.ball(4, 4, 4, AMBER, { at: [8, 24, 0], glow: 2.4, n: 12 });
  }, (b, _t, s) => { b.rotation.y = -s.aim; }),
  spore: () => simple('spore', (k) => {
    k.lathe([[0, 20], [11, 18], [19, 9], [20, 0], [13, -3], [0, 0]].reverse() as [number, number][], '#a07aff', { gloss: 0.8 });
    for (const [x, z] of [[9, 8], [-8, 9], [2, -11], [-3, 14]] as const) k.ball(2.6, 2.6, 2.6, '#ffd0ff', { at: [x, 13, z], glow: 1.9, n: 8 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; k.lock([[cos(a) * 9, -2, sin(a) * 9], [cos(a) * 13 - 9, -14, sin(a) * 13], [cos(a) * 9 - 24, -22, sin(a) * 9]], 2.6, '#ff9ae0'); }
  }, (b, t) => { b.position.y = sin(t * 3) * 6; b.scale.set(1 + sin(t * 6) * 0.08, 1 - sin(t * 6) * 0.1, 1 + sin(t * 6) * 0.08); }),
  picket: () => warship('picket', 146, 37, { guns: [[4, 34, 0], [40, 29, 0], [74, 22, 0]], tower: 0.75 }),
  // A hunter: long, low, no tower, and a grin full of torpedo tubes.
  mirage: () => warship('mirage', 142, 34, {
    shell: '#2f6a72', belly: '#143440', brass: '#a8f0d0', eye: '#8affd0', jet: '#6affe0', guns: [], tower: 0.22, fins: 1.7, extra: (k) => {
      for (let i = 0; i < 4; i++) k.tube(6, 6, 18, '#0a1c24', { at: [104 - i * 9, -8 - i * 2, 14 + i * 4], rot: [0, 0, -PI / 2], mirror: true }).ball(3.4, 3.4, 3.4, '#ff8a5a', { at: [114 - i * 9, -8 - i * 2, 14 + i * 4], glow: 2, mirror: true, n: 8 });
      k.lock([[-20, 30, 0], [-70, 66, 0], [-150, 78, 0]], 9, '#2f6a72', { flat: 0.3 });
      k.ball(9, 7, 9, '#8affd0', { at: [70, 22, 0], glow: 2.2, n: 14 });
    },
  }),
  carrion: () => warship('carrion', 236, 66, {
    guns: [], tower: 0.7, fins: 0.9, extra: (k) => {
      // A dreadnought that eats: ribs, a row of teeth under the beak, and one great eye
      for (let i = 0; i < 7; i++) k.lock([[-150 + i * 42, -10, 56], [-140 + i * 42, -44, 52], [-120 + i * 42, -70, 22]], 7, '#2f2850', { mirror: true });
      for (let i = 0; i < 6; i++) k.tube(5.5 - i * 0.5, 0, 22, '#f0e6cc', { at: [150 + i * 20, -34 + i * 3, 30 - i * 4], rot: [PI, 0, 0], mirror: true, n: 6 });
      k.ball(22, 22, 13, '#241838', { at: [66, 16, 60], mirror: true });
      k.ball(12, 12, 9, '#ffc93a', { at: [68, 17, 67], glow: 2.4, mirror: true });
      k.slab([[-30, 0], [-22, 26], [20, 24], [32, 0]], 34, shade(SHELL, -0.1), { at: [40, 58, 0], bevel: 5 });
    },
  }),
  noctuary: () => warship('noctuary', 210, 52, {
    shell: '#3c4f88', belly: '#23264e', brass: '#d8e0f4', eye: '#ff4a58', jet: '#4affc8', guns: [[20, 48, 0], [62, 41, 0], [100, 32, 0]], tower: 0.95, fins: 2, extra: (k) => {
      k.loft([[-60, 53.5, -5, 3, 1.2], [40, 53.5, -5, 3, 1.2], [140, 34, -5, 3, 1.2]], '#d8e0f4', { gloss: 0.8 });
      k.slab([[-60, 0], [-150, 84], [-118, 84], [10, 0]], 5, '#2c3668', { at: [-40, 40, 0] });
      k.lock([[150, 0, 0], [220, -2, 0], [306, 0, 0]], 13, '#ffffff', { gloss: 1 });
    },
  }),
  leviathan: () => {
    const skin = new Skin();
    const root = new THREE.Group();
    const [hide, frill, light] = ['#6a55d8', '#4632a8', '#ff8af0'];
    root.add(part(skin, 'leviathan', (k) => {
      k.loft([[-96, 26, -20, 18, 1.2], [-40, 62, -34, 36, 1.2], [30, 74, -36, 40, 1.2], [84, 54, -30, 30, 1.2], [112, 30, -18, 16, 1.2]], hide, { gloss: 0.7, n: 28 });
      k.loft([[-80, 24, -26, -4, 1.1], [20, 56, -42, -4, 1.1], [100, 34, -26, -4, 1.1]], '#d8b8ff', { n: 24 });
      k.ball(15, 18, 13, '#fffaf0', { at: [82, 20, 48], mirror: true, gloss: 1 });
      k.ball(8, 12, 7, '#20124a', { at: [91, 21, 53], mirror: true, gloss: 1 });
      const r = dice(5);
      for (let i = 0; i < 26; i++) { const [x, z] = [-70 + r() * 130, (r() - 0.5) * 90]; k.ball(4 + r() * 4, 3, 4 + r() * 4, r() < 0.5 ? light : '#8fe6ff', { at: [x, 38 - Math.abs(z) * 0.42 - Math.abs(x - 10) * 0.08, z], glow: 1.8, n: 8 }); }
      for (let i = 0; i < 5; i++) k.box(3, 3, 44 - i * 6, light, { at: [112 - i, 8 - i * 7, 0], glow: 1.5, r: 0 });
    }));
    const wings = [1, -1].map((z) => {
      const g = new THREE.Group();
      g.position.set(10, 6, z * 58);
      g.add(part(skin, `levwing${z}`, (k) => {
        const turn = (z * PI) / 2;
        k.slab([[70, 0], [44, 52], [2, 122], [-22, 70], [-56, 108], [-52, 46], [-92, 58], [-60, 0]], 5, frill, { rot: [turn, 0, 0], bevel: 2 });
        for (const [x, l] of [[36, 48], [0, 100], [-44, 86]] as const) k.lock([[x * 0.6, 4, 0], [x * 0.8, 5, z * l * 0.5], [x, 4, z * l]], 5, hide);
      }));
      root.add(g);
      return g;
    });
    const tails = Array.from({ length: 7 }, (_, i) => {
      const joints: THREE.Group[] = [];
      let at: THREE.Object3D = root;
      for (let j = 0; j < 6; j++) {
        const g = new THREE.Group();
        g.position.set(j ? -27 : -92, j ? 0 : -4 + (i % 2) * 14, j ? 0 : (i - 3) * 8);
        g.add(part(skin, `levtail${i % 2}${j}`, (k) => k.limb([0, 0, 0], [-27, 0, 0], 7.4 - j, 6.4 - j, i % 2 ? light : hide, { gloss: 0.6 })));
        at.add(g);
        joints.push(g);
        at = g;
      }
      return joints;
    });
    return {
      root, skin,
      pose: (t, s) => {
        const beat = sin(t * (s.power ? 5 : 2));
        wings.forEach((g, i) => (g.rotation.x = (i ? -1 : 1) * (beat * 0.36 - 0.1 - s.power * 0.4)));
        tails.forEach((js, i) => js.forEach((g, j) => g.rotation.set(0, sin(t * 2.4 - j * 0.6 + i) * 0.17 + (j ? 0 : (i - 3) * 0.06), cos(t * 1.9 - j * 0.5 + i * 2) * 0.13)));
        root.position.y = sin(t * 1.2) * 10;
        root.rotation.z = s.limp ? -0.25 : beat * 0.04;
      },
    };
  },
  lantern: () => {
    const skin = new Skin();
    const root = new THREE.Group();
    const cage = part(skin, 'lanterncage', (k) => {
      for (const a of [0, PI / 3, (PI * 2) / 3]) k.torus(62, 5, '#5a5488', { rot: [0, a, 0], gloss: 0.6, n: 48 });
      k.torus(66, 6, '#e8c060', { rot: [PI / 2, 0, 0], gloss: 0.9, n: 48 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; k.lock([[cos(a) * 66, 0, sin(a) * 66], [cos(a + 0.12) * 92, 0, sin(a + 0.12) * 92], [cos(a + 0.3) * 116, 0, sin(a + 0.3) * 116]], 9, '#e8c060', { gloss: 0.8, flat: 0.5 }); }
    });
    const heart = part(skin, 'lanternheart', (k) => {
      k.ball(36, 36, 36, '#ffdf90', { glow: 1.5 });
      k.ball(15, 15, 6, '#ffffff', { at: [33, 0, 0], rot: [0, PI / 2, 0], glow: 3 });
      k.torus(20, 3, '#8a5a2a', { at: [32, 0, 0], rot: [0, PI / 2, 0] });
    });
    const halo = glowSprite('#ffcf6a', 330, 0.9);
    root.add(cage, heart, halo);
    return { root, skin, pose: (t, s) => { cage.rotation.y = t * (0.5 + s.power * 5); cage.rotation.x = sin(t * 0.7) * 0.2; heart.rotation.y = -s.aim; halo.scale.setScalar(300 + sin(t * 3) * 30 + s.power * 160); } };
  },
};

export function rock(seed: number, r: number, crystal = false): THREE.Group {
  return part(new Skin(), `rock:${seed}:${r}:${crystal}`, (k) => {
    const d = dice(seed + 3);
    const g = new THREE.IcosahedronGeometry(r, 4);
    const p = g.getAttribute('position');
    const bumps = Array.from({ length: 11 }, () => new THREE.Vector3(d() - 0.5, d() - 0.5, d() - 0.5).normalize());
    const q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i).normalize();
      let f = 1;
      bumps.forEach((b, j) => (f += (j % 3 ? 0.42 : -0.5) * Math.max(0, q.dot(b) * 2.6 - 1.5) ** 0.8));
      p.setXYZ(i, q.x * r * f, q.y * r * f * 0.8, q.z * r * f);
    }
    g.computeVertexNormals();
    k.add(g, crystal ? '#4a6a9a' : '#6f6480');
    if (crystal) for (let i = 0; i < 9; i++) { const [a, l] = [d() * PI * 2, r * (0.6 + d() * 0.8)]; k.tube(r * 0.15, 0, l, d() < 0.5 ? '#9ff0ff' : '#ffb0f0', { at: [cos(a) * r * 0.6, r * 0.6, sin(a) * r * 0.6], rot: [sin(a) * 0.8, 0, -cos(a) * 0.8], n: 6, gloss: 1 }); }
  });
}
export function wreck(seed: number): THREE.Group {
  const g = new THREE.Group();
  const s = new Skin();
  const a = part(s, 'wreckA', (k) => {
    k.loft([[-110, 14, -14, 12], [-40, 24, -20, 18, 2], [30, 24, -20, 18, 2]], '#7d8098');
    k.slab([[-20, 0], [-14, 20], [10, 18], [18, 0]], 16, '#8f92aa', { at: [-30, 16, 0] });
    for (let i = 0; i < 6; i++) k.limb([28, -10 + i * 5, -18 + i * 7], [46 + (i % 3) * 9, -12 + i * 5, -18 + i * 7], 1.8, 1, '#4a4a62');
    k.ball(4, 4, 4, '#ff6a4a', { at: [32, 0, 8], glow: 2 });
  });
  const b = part(s, 'wreckB', (k) => k.loft([[0, 22, -18, 16, 2], [50, 14, -12, 12], [90, 4, -4, 5]], '#7d8098'));
  a.rotation.set(0.3, seed, 0.12);
  b.position.set(cos(-seed) * 78, -14, sin(-seed) * 78);
  b.rotation.set(-0.4, seed + 0.4, -0.2);
  g.add(a, b);
  return g;
}
