import * as THREE from 'three';
import type { HeadLook } from './heads.ts';
import { Form, type Ring } from './sculpt.ts';
import { shade, type Kit, type Put, type V3 } from './toon.ts';

const { PI, sin, cos, abs } = Math;
const DEG = PI / 180;
const TURN = PI * 2;

export type Outfit = 'uniform' | 'plate' | 'coat' | 'void' | 'regency' | 'hollow';
const [GOLD, STEEL, LEATHER, GLOVE] = ['#f0c050', '#b4bedc', '#4a3038', '#f6f2ea'];

/** Everything about a costume that the parts below share. */
export interface Dress {
  look: HeadLook;
  outfit: Outfit;
  soft: boolean;
  robot: boolean;
  suit: string;
  legs: string;
  boot: string;
  glove: string;
  /** Hands closed round something, or hanging loose. */
  grip: boolean;
}
export function dress(look: HeadLook, outfit: Outfit, soft: boolean, grip: boolean): Dress {
  const robot = look.style === 'robot';
  const chitin = outfit === 'regency';
  return {
    look, outfit, soft, robot, grip,
    suit: { uniform: look.coat, coat: look.coat, plate: '#37406a', void: '#26305a', regency: shade(look.coat, -0.3), hollow: '#7f8898' }[outfit],
    legs: robot ? '#5a5a70' : chitin ? shade(look.coat, -0.45) : outfit === 'hollow' ? '#626a7c' : outfit === 'void' ? '#1f284e' : '#2b3358',
    boot: chitin ? shade(look.coat, -0.1) : outfit === 'hollow' ? '#4a5060' : outfit === 'plate' ? STEEL : outfit === 'void' ? '#35427a' : robot ? look.trim : shade(look.coat, -0.04),
    glove: chitin || outfit === 'hollow' ? '#2c2236' : robot ? '#5a5a70' : outfit === 'plate' || outfit === 'void' ? '#2a2f4e' : GLOVE,
  };
}

/** Cloth and leather darken toward the bottom, like a painted cel. */
const fall = (from: number, to: number, k = 0.22): Put['paint'] => {
  const dark = new THREE.Color('#3a2a6a');
  return (c, p) => void c.lerp(dark, k * Math.min(1, Math.max(0, (from - p.y) / (from - to))));
};
const ring = (f: Form, y: number, h: number, out = 0.8, thick = 1.4) => f.shell((u, v) => [y + v * h, u * TURN], { out, thick, nu: 18, nv: 1 });

// ---------------------------------------------------------------- trunk

const chest = (soft: boolean): Form => new Form(soft
  ? [[-3, 7, 7, 9], [3, 6.2, 5.8, 7.4], [10, 7.2, 6.4, 8.4], [18, 9.4, 7.2, 10], [23, 9.6, 7.4, 10.8], [29, 7.8, 7.2, 11], [33, 5.8, 6.4, 9.6], [36, 3.8, 4.8, 5.4], [40, 3.2, 3.6, 3.6], [44, 3.4, 3.4, 3.4]]
  : [[-3, 7.4, 7, 9.2], [3, 7, 6.6, 8.6], [11, 8.4, 7.4, 10], [20, 10.2, 8.4, 12.2, 2.2], [27, 9.8, 8.6, 13, 2.3], [32, 7.2, 7.6, 11.6, 2.1], [35.6, 4.6, 5.8, 6.8], [40, 3.8, 4.2, 4.2], [44, 4, 4, 4]]);

export function torso(k: Kit, d: Dress): void {
  const { look: l, outfit, soft, suit } = d;
  const { trim } = l;
  if (d.robot) return barrel(k, l);
  const f = chest(soft);
  const neck = outfit === 'regency' || outfit === 'hollow' ? '#2c2236' : shade(l.skin, -0.24);
  k.add(new Form(f.rings.slice(-4)).solid(16), neck);
  const trunk = new Form([...f.rings.slice(0, -2), [36.6, 1.4, 2.4, 2] as Ring]);
  const collar = new Form([[33, 6.2, 7, 8], [36.5, 5.4, 6, 6.4], [42.5, 6.6, 6.8, 7]]);
  const cord = (path: (t: number) => [number, number], color = GOLD, r = 0.5, out = 1.4) => k.add(f.seam(path, r, out, 18), color, { gloss: 0.8 });

  if (outfit === 'uniform') {
    k.add(trunk.solid(20), suit, { paint: fall(30, -2) });
    // Crossed front, buttoned to one side, in the wearer's own colour.
    const [mid, half] = [(v: number) => (-9 + v * 3) * DEG, (v: number) => (17 + 31 * v ** 1.3) * DEG];
    const y = (v: number) => -1 + v * 36.4;
    k.add(f.shell((u, v) => [y(v), mid(v) + (u * 2 - 1) * half(v)], { out: 1, thick: 1.6, nu: 10, nv: 9 }), trim, { paint: fall(32, 0) });
    for (const s of [-1, 1]) cord((t) => [y(t), mid(t) + s * half(t)]);
    for (const v of [0.22, 0.42, 0.62, 0.82]) for (const s of [-1, 1]) {
      const p = f.at(y(v), mid(v) + s * half(v) * 0.68, 1.4);
      k.ball(1.05, 1.05, 1.05, GOLD, { at: p.toArray() as V3, gloss: 1, n: 8 });
    }
    // Yoke across the shoulders, to a point down the back.
    k.add(f.shell((u, v) => { const a = (62 + u * 236) * DEG; const low = 30 - 13 * (1 - abs(u * 2 - 1)) ** 1.4; return [low + (35 - low) * v, a]; }, { out: 1, thick: 1.6, nu: 20, nv: 4 }), trim, { paint: fall(34, 14) });
    cord((t) => [30 - 13 * (1 - abs(t * 2 - 1)) ** 1.4, (62 + t * 236) * DEG]);
    badge(k, f, 24.5, 47);
  }
  if (outfit === 'coat') {
    // Long coat, open over a dark vest.
    k.add(trunk.solid(20), shade(trim, -0.84), { gloss: 0.1 });
    for (const v of [4, 10, 16, 22]) k.ball(0.9, 0.9, 0.9, GOLD, { at: f.at(v, 0, 0.5).toArray() as V3, gloss: 1, n: 8 });
    const open = (t: number) => (17 + 16 * sin(t * PI * 0.62)) * DEG;
    k.add(f.shell((u, v) => { const a = open(v); return [-2.6 + v * 37, a + u * (TURN - a * 2)]; }, { out: 1.6, thick: 2.2, nu: 24, nv: 9 }), suit, { paint: fall(32, -4) });
    for (const s of [-1, 1]) {
      k.add(f.shell((u, v) => { const t = 0.3 + v * 0.7; return [-2.6 + t * 37, s * (open(t) - 0.05 + u * (4 + 30 * sin(Math.min(1, v * 1.25) * PI * 0.55)) * DEG)]; }, { out: 2.5, thick: 1.4, nu: 8, nv: 12 }), trim, { paint: fall(33, 6) });
      cord((t) => [-2.6 + t * 11.6, s * (open(t * 0.31) + 0.03)], GOLD, 0.45, 2);
    }
    k.add(f.shell((u, v) => { const a = (80 + u * 200) * DEG; const low = 27 - 6 * (1 - abs(u * 2 - 1)); return [low + (35 - low) * v, a]; }, { out: 2.5, thick: 1.5, nu: 22, nv: 5 }), trim, { paint: fall(34, 18) });
    badge(k, f, 20, 52, 2.4);
  }
  if (outfit === 'uniform' || outfit === 'coat') {
    const tall = outfit === 'coat' || l.extra === 'collar' ? 9 : 7;
    const cut = (v: number) => (24 + v * 20) * DEG;
    k.add(collar.shell((u, v) => { const a = cut(v) + u * (TURN - cut(v) * 2); return [33.4 + v * (tall - 1.6 * cos(a)), a]; }, { out: 0.8, thick: 1.5, nu: 22, nv: 3 }), trim);
    k.add(collar.seam((t) => { const a = cut(1) + t * (TURN - cut(1) * 2); return [33.4 + tall - 1.6 * cos(a), a]; }, 0.5, 0.4, 28), GOLD, { gloss: 0.8 });
  }
  if (l.extra === 'collar') {
    // Court collar: a stiff fan behind the head.
    const fan = new Form([[31, 8, 9, 10], [40, 10, 12, 13.5], [54, 13, 19, 21]]);
    const top = (a: number) => 41 - cos(a) * 11;
    k.add(fan.shell((u, v) => { const a = (74 + u * 212) * DEG; return [31 + v * (top(a) - 31), a]; }, { out: 0, thick: 1.4, nu: 30, nv: 8 }), suit, { paint: (c, p) => void c.lerp(new THREE.Color(trim), Math.max(0, (p.y - 38) / 16)) });
    k.add(fan.seam((t) => { const a = (74 + t * 212) * DEG; return [top(a), a]; }, 0.7, -0.6, 30), GOLD, { gloss: 0.8 });
  }
  if (outfit === 'plate') {
    k.add(trunk.solid(20), suit);
    const o: Put = { gloss: 0.62, paint: fall(30, 6, 0.3) };
    // Breastplate, two belly plates and a backplate, each lapping the one below.
    for (const [y, w] of [[1, 58], [6.6, 64]] as const) k.add(f.shell((u, v) => [y + v * 7 - abs(u - 0.5) * 3, (u - 0.5) * 2 * w * DEG], { out: 1.6 + y * 0.09, thick: 2, nv: 3 }), STEEL, o);
    k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; const low = 13 + abs(a) ** 1.6 * 5; return [low + (33.4 - low - abs(a) * 2) * v, a * 76 * DEG]; }, { out: 3, thick: 3, nu: 14, nv: 7 }), STEEL, o);
    for (const s of [-1, 1]) k.add(f.shell((u, v) => { const y = 15.5 + v * 16; return [y + u * 2, s * (7 + u * 9 + v * 20) * DEG]; }, { out: 3.7, thick: 1, nu: 3, nv: 8 }), trim, { gloss: 0.4 });
    k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; const low = 8 + abs(a) * 8; return [low + (33.6 - low) * v, PI + a * 78 * DEG]; }, { out: 2.4, thick: 2.4, nu: 16, nv: 8 }), STEEL, o);
    k.box(6, 13, 12, shade(STEEL, -0.35), { at: [-12.6, 23, 0], r: 2, gloss: 0.5 });
    for (const z of [-3, 3]) k.box(1, 7, 2, trim, { at: [-15.7, 23, z], glow: 1.3, r: 0.3 });
    const core = f.at(23, 0, 3.4);
    k.torus(2.9, 0.8, GOLD, { at: core.toArray() as V3, rot: [0, PI / 2, 0], gloss: 1, n: 18 });
    k.ball(1.2, 2.2, 2.2, '#ffe2a0', { at: core.toArray() as V3, glow: 1.5, n: 12 });
    k.add(ring(collar, 33.4, 5.4, 1.6, 1.8), trim, { gloss: 0.4 });
    k.add(ring(collar, 38.2, 1.2, 2, 2.2), STEEL, { gloss: 0.8 });
  }
  if (outfit === 'void') {
    k.add(trunk.solid(20), suit, { gloss: 0.3 });
    // Pressure suit: lighter panels, with light running along the seams between them.
    k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; return [9 + abs(a) * 7 + v * (24 - abs(a) * 9), a * 50 * DEG]; }, { out: 1, thick: 1.6, nv: 8 }), '#46569a', { gloss: 0.35 });
    k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; return [6 + abs(a) * 6 + v * (27 - abs(a) * 7), PI + a * 62 * DEG]; }, { out: 1, thick: 1.6, nv: 8 }), '#46569a', { gloss: 0.35 });
    for (const s of [-1, 1]) {
      k.add(f.seam((t) => [-1 + t * 33, s * (34 + 24 * sin(t * PI * 0.9)) * DEG], 0.62, 1, 20), trim, { glow: 1.6 });
      k.add(f.seam((t) => [2 + t * 24, PI + s * (70 - 20 * t) * DEG], 0.5, 1, 14), trim, { glow: 1.4 });
    }
    k.slab([[0, -4], [3.4, 0], [0, 4], [-3.4, 0]], 1.6, '#a8f0ff', { at: f.at(24, 0, 1.6).toArray() as V3, rot: [0, PI / 2, 0], glow: 1.6 });
    k.add(ring(collar, 33.4, 4.4, 1.6, 2), '#5a6cb8', { gloss: 0.6 });
    k.add(ring(collar, 37.4, 1.4, 2, 2.2), trim, { gloss: 0.6 });
    k.box(6, 17, 14, '#3a4880', { at: [-10.6, 22, 0], r: 2.4, gloss: 0.5 });
    for (const s of [-1, 1]) k.tube(2.3, 1.6, 9, '#8a9ad8', { at: [-13, 18, 4.4 * s], gloss: 0.6, n: 12 });
  }
  if (outfit === 'regency') {
    k.add(trunk.solid(20), suit);
    // Lapped wing-case plates under a gilded keel.
    [0, 6, 12, 18].forEach((y, i) => k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; return [y + abs(a) * 4 + v * (i === 3 ? 15 - abs(a) * 4 : 8), a * (62 + i * 6) * DEG]; }, { out: 1.4 + i * 0.8, thick: 2.2, nu: 12, nv: 4 }), shade(l.coat, i % 2 ? 0.04 : 0.14), { gloss: 0.45, paint: fall(34, 0) }));
    for (const s of [-1, 1]) k.add(f.shell((u, v) => [2 + (1 - u) * 2 + v * 32, PI + s * (0.03 + u * 1.25)], { out: 3, thick: 2.8, nu: 7, nv: 6 }), shade(l.coat, 0.08), { gloss: 0.5, paint: fall(34, 0) });
    k.add(f.shell((u, v) => [1 + v * 31, (u - 0.5) * (0.1 + v * 0.5)], { out: 5, thick: 3, nu: 4, nv: 10 }), l.trim, { gloss: 0.8 });
    k.add(ring(collar, 33, 5, 1.8, 2.4), l.trim, { gloss: 0.6 });
  }
  if (outfit === 'hollow') {
    k.add(trunk.solid(20), suit, { paint: fall(34, 0, 0.35) });
    for (const y of [5, 11, 17, 23]) for (const s of [-1, 1]) k.add(f.seam((t) => [y + t * 4, s * (0.25 + t * 1.5)], 1, 0.4, 10), '#a4adbc', { gloss: 0.3 });
    k.torus(8.4, 2.8, '#aab2c0', { at: [0, 36, 0], rot: [PI / 2, 0, 0], n: 22, gloss: 0.4 });
    k.box(9, 23, 19, '#5a6274', { at: [-11, 21, 0], r: 3 });
    for (const z of [-5, 5]) k.tube(3, 3, 20, '#747e92', { at: [-15, 21, z], gloss: 0.4 });
    for (const [y, a] of [[22, 0.3], [16, -0.4], [27, -0.2]] as const) k.add(f.seam((t) => [y + t * 5 - 2, a + sin(t * 9) * 0.1], 0.6, 0.6, 8), trim, { glow: 2 });
  }
  gear(k, f, l, outfit === 'plate' ? 2 : outfit === 'coat' ? 0.8 : 0);
}

/** The crew's mark: a weaver's shuttle on its thread. */
function badge(k: Kit, f: Form, y: number, deg: number, out = 1): void {
  const at = f.at(y, -deg * DEG, out);
  const rot: V3 = [0, PI / 2 + deg * DEG * 0.8, 0];
  k.slab([[-2.7, 0], [0, -1.2], [2.7, 0], [0, 1.2]], 0.9, GOLD, { at: at.toArray() as V3, rot, gloss: 1, bevel: 0.2 });
  k.slab([[-0.4, -2.8], [0.4, -2.8], [0.4, 2.8], [-0.4, 2.8]], 0.7, GOLD, { at: at.toArray() as V3, rot, bevel: 0 });
}

/** Things worn over any costume, so a hero is known by shape alone. */
function gear(k: Kit, f: Form, l: HeadLook, over: number): void {
  if (l.gear === 'harness') {
    for (const s of [-1, 1]) {
      k.add(f.shell((u, v) => [2 + v * 31, s * (20 + 30 * v + (u - 0.5) * (12 - v * 2)) * DEG], { out: 3.6 + over, thick: 1.3, nu: 3, nv: 12 }), LEATHER);
      k.add(f.shell((u, v) => [4 + v * 29, PI + s * (14 + 34 * v + (u - 0.5) * 12) * DEG], { out: 3.2, thick: 1.3, nu: 3, nv: 12 }), LEATHER);
    }
    k.add(f.shell((u, v) => [16 + v * 3, (u - 0.5) * 1.6], { out: 4, thick: 1.4, nu: 10, nv: 1 }), LEATHER);
    k.box(1.4, 4.4, 5, GOLD, { at: f.at(17.5, 0, 4).toArray() as V3, gloss: 1, r: 0.6 });
    // Sheepskin flight collar
    for (let i = 0; i < 13; i++) {
      const a = (38 + (i / 12) * 284) * DEG;
      k.ball(3.5, 3.2, 3.5, i % 2 ? '#f2e4c8' : '#e6d4b2', { at: [cos(a) * 8.6 - 1, 35.4 - cos(a) * 1.6, sin(a) * 9.4], n: 10, light: (n) => void n.setY(n.y + 0.5) });
    }
  }
  if (l.gear === 'satchel') {
    strap(k, f, LEATHER, 1, over);
    k.box(7, 11, 5, '#6a4432', { at: [-2, -1, 13.6], r: 1.6 });
    k.box(7.6, 5, 5.6, '#7e5440', { at: [-2, 2.6, 13.6], r: 1.4 });
    k.box(1.4, 4.4, 0.8, '#f6f2ea', { at: [-2, 1.8, 16.8], r: 0.1 });
    k.box(4.4, 1.4, 0.8, '#f6f2ea', { at: [-2, 1.8, 16.8], r: 0.1 });
  }
  if (l.gear === 'tools') {
    strap(k, f, LEATHER, -1, over);
    for (const [y, h, c] of [[14, 5, '#8fdcff'], [19, 5.4, '#d8475a'], [24, 5, '#8fe08a']] as const) {
      const a = (-16 + (y - 14) * 3.4) * DEG;
      k.tube(1.25, 1.25, h, c, { at: f.at(y, a, 3.8 + over).toArray() as V3, rot: [-0.5, 0, 0], gloss: 0.6, n: 10 });
    }
  }
  if (l.gear === 'sash') strap(k, f, shade(l.trim, -0.42), -1, over, 4.4);
}
/** A band from one shoulder to the other hip, front and back. */
function strap(k: Kit, f: Form, color: string, side: number, over: number, w = 3): void {
  k.add(f.shell((u, v) => { const a = v * TURN; return [17 + 15 * cos(a + side * 1.15) * 0.98 + (u - 0.5) * w, -a]; }, { out: 3.4 + over, thick: 1.2, nu: 1, nv: 30 }), color, { gloss: 0.15 });
}

function barrel(k: Kit, l: HeadLook): void {
  const f = new Form([[-3, 8, 8, 9], [2, 12, 12, 13], [14, 13.6, 13, 15, 2.2], [26, 12, 11.6, 13.4], [34, 7, 7, 8], [38, 5, 5, 5]]);
  k.add(f.solid(28), l.coat, { gloss: 0.6, paint: fall(30, 0) });
  k.add(f.shell((u, v) => { const [a, b] = [(u - 0.5) * 2, (v - 0.5) * 2]; return [14 + b * 10 * Math.sqrt(1 - a * a * 0.6), a * 42 * DEG]; }, { out: 0.9, thick: 1.6 }), '#f4ead6', { gloss: 0.3 });
  k.torus(4, 0.9, l.trim, { at: f.at(17, 0, 1).toArray() as V3, rot: [0, PI / 2, 0], gloss: 0.8, n: 20 });
  k.ball(1, 3, 3, '#8ff8e0', { at: f.at(17, 0, 0.6).toArray() as V3, glow: 1.2, n: 14 });
  for (const z of [-3, 0, 3]) k.box(1, 1.4, 1.8, z ? l.trim : '#d8475a', { at: f.at(8, z * 0.08, 1.2).toArray() as V3, r: 0.3 });
  k.add(ring(f, 27, 2.6), l.trim, { gloss: 0.6 });
  k.tube(5, 5, 8, '#4a4a60', { at: [0, 38, 0], n: 16 });
}

// ---------------------------------------------------------------- hips, arms, legs

export function hips(k: Kit, d: Dress): void {
  const { look: l, outfit, soft } = d;
  if (d.robot) return void k.ball(9, 6, 9.6, '#5a5a70', { at: [0, 2, 0] });
  const w = soft ? 1.02 : 1;
  const f = new Form([[-9, 3, 4, 5], [-5, 7, 7.6, 9.6 * w], [0, 7.8, 8.4, 10.4 * w], [5, 7.3, 7.2, 9.2 * w], [8, 7.2, 6.8, 8.8]]);
  k.add(f.solid(14), d.legs);
  const chitin = outfit === 'regency';
  if (outfit === 'uniform') {
    // Short skirt of the tunic, open at the front.
    const skirt = new Form([[-9, 10.6, 11.4, 13.4], [-2, 9, 9.4, 11.4], [5, 7.6, 7.6, 9.4]]);
    k.add(skirt.shell((u, v) => { const a = (12 + 14 * (1 - v)) * DEG; const b = a + u * (TURN - a * 2); return [-7.4 - cos(b) * 1.2 + v * (12.4 + cos(b) * 1.2), b]; }, { out: 0.8, thick: 1.4, nu: 24, nv: 3 }), d.suit, { paint: fall(4, -9, 0.3) });
    k.add(skirt.seam((t) => { const b = 26 * DEG + t * (TURN - 52 * DEG); return [-7.4 - cos(b) * 1.2, b]; }, 0.55, 0.9, 30), l.trim);
  }
  if (outfit === 'plate') for (const s of [-1, 1]) k.add(f.shell((u, v) => [-8 + abs(u - 0.5) * 4 + v * (12 - abs(u - 0.5) * 4), s * (24 + u * 78) * DEG], { out: 3.4, thick: 2, nu: 8, nv: 4 }), STEEL, { gloss: 0.6 });
  const belt = chitin ? l.trim : outfit === 'void' ? '#46569a' : outfit === 'hollow' ? '#4a5060' : LEATHER;
  k.add(ring(f, 3, 3.8, 1.8, 2.4), belt, { gloss: 0.25 });
  if (outfit === 'hollow') return;
  k.slab([[-3.6, 0], [-2, -2.6], [2, -2.6], [3.6, 0], [2, 2.6], [-2, 2.6]], 1.8, GOLD, { at: [9.4, 5, 0], rot: [0, PI / 2, 0], gloss: 1, bevel: 0.5 });
  if (chitin) return;
  // Holster at one side, pouches at the other.
  k.slab([[-2.6, 3], [3, 3], [2.4, -6], [-1, -8], [-2.4, -5]], 3.4, LEATHER, { at: [-1, -2, -12.4], rot: [0.12, 0, 0], gloss: 0.2 });
  k.box(5.4, 2.4, 4, shade(LEATHER, 0.14), { at: [-0.8, 1.2, -12.4], r: 0.8 });
  if (l.gear !== 'satchel') for (const a of [58, 88]) k.box(4.4, 5, 3, a > 60 ? shade(LEATHER, 0.1) : LEATHER, { at: f.at(3, a * DEG, 3).toArray() as V3, rot: [0, PI / 2 - a * DEG, 0], r: 0.9 });
  if (l.gear === 'tools') {
    k.limb([-7, 4, 10], [-8, -10, 11.4], 1, 1, '#c8cee4', { gloss: 0.8 });
    k.torus(2.4, 1, '#c8cee4', { at: [-8.2, -12, 11.6], arc: 4.8, rot: [0, 0, 2.3], gloss: 0.8, n: 14 });
  }
}

const upper = (soft: boolean) => {
  const s = soft ? 0.86 : 1;
  return new Form(([[-21, 3.5, 3.5, 3.3], [-13, 4.4, 4.1, 4], [-5, 5, 4.9, 4.8], [0, 5.3, 5.2, 5], [3.4, 4.2, 4.2, 4], [5.4, 1.6, 1.6, 1.6]] as const).map(([y, a, b, c]) => [y, a * s, b * s, c * s] as const));
};
/** `z` is which side of the body the arm is on. */
export function upperArm(k: Kit, z: number, d: Dress): void {
  const { look: l, outfit, soft } = d;
  if (d.robot) return void k.limb([0, 0, 0], [0, -20, 0], 2.8, 2.6, d.legs).ball(6.4, 6.4, 6, l.trim, { at: [0, 0, z], gloss: 0.6 });
  const f = upper(soft);
  k.add(f.solid(14), d.suit, { paint: fall(0, -20) });
  if (outfit === 'uniform' || outfit === 'coat') {
    const cap = (a: number) => -5.4 + 3 * cos(a - (z * PI) / 2);
    k.add(f.shell((u, v) => { const a = u * TURN; return [-6.4 - cap(a) * 0.55 + v * (11.7 + cap(a) * 0.55), a]; }, { out: 1, thick: 1.6, nu: 16, nv: 4 }), l.trim);
    k.add(f.seam((t) => { const a = t * TURN; return [-3 - cap(a) * 0.55 - 3.4, a]; }, 0.5, 1.2, 20), GOLD, { gloss: 0.8 });
    k.add(ring(f, -15, 1.8, 0.7, 1.2), l.trim);
    if (l.gear === 'tools') for (const y of [-19.4, -17.6]) k.add(ring(f, y, 1.8, 1.5, 2), shade(l.coat, -0.08));
  }
  if (outfit === 'plate') {
    // Three lames that open like a fan as the arm lifts.
    const p = new Form([[-9, 8, 8, 7.4], [-2, 9.2, 9, 8.6], [4, 7.6, 7.4, 7.4], [8, 2, 2, 2]]);
    k.add(p.shell((u, v) => [-1.6 + v * 9.4, u * TURN], { out: 0, thick: 2, nu: 18, nv: 5 }), STEEL, { at: [0, 0, z * 2], gloss: 0.7 });
    k.add(p.shell((u, v) => [-6.4 + v * 5, u * TURN], { out: -0.8, thick: 1.6, nu: 22, nv: 3 }), STEEL, { at: [0, 0, z * 1.4], gloss: 0.5 });
    k.add(p.seam((t) => [-1.4, t * TURN], 0.9, 0.2, 24), l.trim, { at: [0, 0, z * 2], gloss: 0.5 });
  }
  if (outfit === 'void') {
    k.add(f.shell((u, v) => [-4 + v * 9, u * TURN], { out: 1.2, thick: 1.6, nu: 16, nv: 4 }), '#5a6cb8', { gloss: 0.6 });
    k.add(f.seam((t) => [-4 - t * 15, (z * PI) / 2], 0.5, 0.6, 10), l.trim, { glow: 1.5 });
  }
  if (outfit === 'regency') {
    for (const [y, r, c] of [[-4, 0, l.trim], [0, 1.6, shade(l.coat, 0.12)]] as const) k.slab([[-10 + r, -3], [-7, 6], [1, 9.4], [8, 6], [11 - r, -2], [0, -7]], 8, c, { at: [0, y + 1, z * (4 + r)], rot: [z * 0.35, 0, 0], bevel: 3, gloss: 0.6 });
  }
  if (outfit === 'hollow') k.add(ring(f, -6, 3, 1.4, 2), '#aab2c0', { gloss: 0.4 });
}

export function foreArm(k: Kit, z: number, d: Dress): void {
  const { look: l, outfit, soft, glove } = d;
  const s = soft ? 0.88 : 1;
  if (d.robot) {
    k.limb([0, 0, 0], [0, -10, 0], 2.8, 2.8, d.legs).tube(5.4, 4.2, 8, l.coat, { at: [0, -11, 0], gloss: 0.6 }).tube(5.8, 5.8, 1.8, l.trim, { at: [0, -15, 0], gloss: 0.6 });
    for (const a of [0, 2.1, 4.2]) k.limb([cos(a) * 3, -16, sin(a) * 3], [cos(a) * 2.6, -22, sin(a) * 2.6], 1.7, 1.3, '#3a3048');
    return;
  }
  const f = new Form(([[-17, 2.7, 2.8, 2.5], [-11, 3.7, 3.4, 3.3], [-5, 4.3, 4, 3.9], [0, 3.8, 3.8, 3.6], [3, 2, 2, 2]] as const).map(([y, a, b, c]) => [y, a * s, b * s, c * s] as const));
  const bare = l.gear === 'tools' && (outfit === 'uniform' || outfit === 'coat');
  k.add(f.solid(14), bare ? l.skin : d.suit);
  const cuff = new Form(([[-17.4, 3.4, 3.4, 3.1], [-13, 4, 4, 3.7], [-6, 5.6, 5.6, 5.2]] as const).map(([y, a, b, c]) => [y, a * s, b * s, c * s] as const));
  const metal = outfit === 'plate' || outfit === 'regency' || outfit === 'void';
  const color = outfit === 'plate' ? STEEL : outfit === 'void' ? '#5a6cb8' : outfit === 'hollow' ? '#5a6274' : bare ? '#8a5a34' : l.trim;
  const top = (a: number) => -7.6 + cos(a - (z * PI) / 2) * 1.6;
  k.add(cuff.shell((u, v) => { const a = u * TURN; return [-17.2 + v * (17.2 + top(a)), a]; }, { out: 0.5, thick: 1.4, nu: 16, nv: 3 }), color, { gloss: metal ? 0.6 : 0.1, paint: fall(-6, -18) });
  k.add(cuff.seam((t) => [top(t * TURN), t * TURN], 0.5, 0.5, 20), outfit === 'void' ? l.trim : GOLD, outfit === 'void' ? { glow: 1.4 } : { gloss: 0.8 });
  // Hand: palm in line with the arm, thumb toward the front.
  const palm = new Form([[-23, 2.4, 2.2, 1.3], [-21, 3, 2.8, 1.8], [-18.4, 2.8, 2.6, 1.9], [-16.4, 2.3, 2.3, 2]]);
  k.add(palm.solid(14), glove);
  if (d.grip) {
    for (let i = 0; i < 4; i++) k.limb([-2.4 + i * 1.75, -21.6, z * 1.5], [-2.2 + i * 1.7, -21.8, -z * 2.2], 1.25, 1.1, glove, { n: 7 });
    k.limb([2.6, -18.6, -z * 0.6], [3, -20.6, -z * 2.6], 1.25, 1, glove, { n: 7 });
  } else {
    [[-1.9, 4.2], [-0.5, 5.2], [0.9, 5.4], [2.2, 4.6]].forEach(([x, len]) => {
      k.limb([x!, -22.2, 0], [x! * 0.95 + 0.5, -22.2 - len! * 0.55, -z * 0.3], 0.95, 0.9, glove, { n: 7 });
      k.limb([x! * 0.95 + 0.5, -22.2 - len! * 0.55, -z * 0.3], [x! * 0.8 + 0.9, -22.2 - len!, -z * 1.3], 0.9, 0.66, glove, { n: 7 });
    });
    k.limb([2.4, -18.6, -z * 0.4], [4.4, -21, -z * 1], 1.15, 0.95, glove, { n: 7 }).limb([4.4, -21, -z * 1], [4.6, -23.4, -z * 1.4], 0.95, 0.7, glove, { n: 7 });
  }
}

/** Hip to knee, and knee to the ground. */
export const [THIGH, SHIN] = [28.5, 30.5];
export function thigh(k: Kit, z: number, d: Dress): void {
  if (d.robot) return void k.limb([0, 0, 0], [0, -THIGH, 0], 3.2, 3.2, d.legs);
  const f = new Form(d.soft
    ? [[-29, 4, 3.8, 3.8], [-20, 5, 4.7, 4.7], [-9, 6.3, 6.1, 6], [-1, 6.4, 6.8, 6], [3, 4, 4, 4]]
    : [[-29, 4.3, 4.1, 4.1], [-20, 5.4, 5, 5], [-9, 6.5, 6.1, 6.1], [-1, 6.4, 6.6, 6], [3, 4, 4, 4]]);
  k.add(f.solid(14), d.legs, { paint: fall(-2, -34, 0.18) });
  if (d.outfit === 'uniform' || d.outfit === 'coat') k.add(f.shell((u, v) => [-28 + v * 27, (z * PI) / 2 + (u - 0.5) * 0.42], { out: 0.5, thick: 0.8, nu: 2, nv: 8 }), d.look.trim, { bare: true });
  if (d.outfit === 'plate') k.add(f.shell((u, v) => [-23 + abs(u - 0.5) * 6 + v * (17 - abs(u - 0.5) * 6), z * 0.3 + (u - 0.5) * 2.2], { out: 1.3, thick: 2, nu: 10, nv: 5 }), STEEL, { gloss: 0.6 });
  if (d.outfit === 'void') k.add(f.seam((t) => [-3 - t * 24, (z * PI) / 2], 0.5, 0.5, 10), d.look.trim, { glow: 1.4 });
  if (d.outfit === 'regency') k.add(f.shell((u, v) => [-20 + abs(u - 0.5) * 8 + v * 16, z * 0.5 + (u - 0.5) * 2], { out: 1.6, thick: 2.2, nu: 10, nv: 5 }), shade(d.look.coat, 0.08), { gloss: 0.5 });
}
export function shin(k: Kit, z: number, d: Dress): void {
  const { look: l, outfit, boot } = d;
  const metal = outfit === 'plate' || outfit === 'regency' || outfit === 'void' || d.robot;
  const s = d.soft ? 0.92 : 1;
  const f = new Form(([[-28, 3.4, 3.8, 3.2], [-22, 3.5, 3.9, 3.3], [-12, 4.2, 5.4, 4.3], [-5, 4.4, 5, 4.3], [0, 4.3, 4.2, 4.1], [3, 2.4, 2.4, 2.4]] as const).map(([y, a, b, c]) => [y, a * s, b * s, c * s] as const));
  if (d.robot) k.limb([0, 0, 0], [0, -20, 0], 3.2, 3.4, d.legs);
  else k.add(f.solid(14), d.legs);
  // Tall boot with a turned cuff that rises over the shin.
  const top = (a: number) => -7.4 + cos(a) * 2.6;
  const shaft = fall(-6, -30, 0.26);
  if (d.robot) k.tube(6.6, 4.4, 12, l.coat, { at: [0, -22, 0], gloss: 0.6 });
  else {
    k.add(f.shell((u, v) => { const a = u * TURN; return [-27.6 + v * (27.6 + top(a)), a]; }, { out: 1, thick: 1.4, nu: 12, nv: 4 }), boot, { gloss: metal ? 0.6 : 0.2, paint: shaft });
    const band = outfit === 'plate' || outfit === 'void' || outfit === 'regency' ? l.trim : outfit === 'hollow' ? '#747e92' : l.trim;
    k.add(f.shell((u, v) => { const a = u * TURN; return [top(a) - 4.2 + v * 4.6, a]; }, { out: 1.9, thick: 1.6, nu: 16, nv: 1 }), band, { gloss: metal ? 0.6 : 0.2 });
    k.add(f.shell((u, v) => { const a = u * TURN; return [-25.6 + v * 1.8, a]; }, { out: 1.6, thick: 1.2, nu: 14, nv: 1 }), metal ? band : LEATHER);
  }
  const w = d.robot ? 1.35 : s;
  k.loft([[-5.6, 2.4 * w, -30, -25.5], [-4, 3.6 * w, -30, -22.6], [0, 3.9 * w, -30, -21.8], [4, 4 * w, -30, -24], [8, 4.3 * w, -30, -26], [11, 3.3 * w, -30, -27], [12.6, 1.6 * w, -30, -28.4]], boot, { gloss: metal ? 0.6 : 0.2, paint: shaft, n: 18 });
  k.loft([[-6.4, 2.6 * w, -30.5, -28.6], [-4, 4 * w, -30.5, -28.6], [2, 4 * w, -30.5, -28.9], [8, 4.8 * w, -30.5, -28.9], [11.6, 3.7 * w, -30.5, -28.8], [13.4, 1.7 * w, -30.5, -28.7]], metal || outfit === 'hollow' ? '#3a3f5c' : shade(l.trim, -0.35), { n: 18 });
  if (outfit === 'plate' || outfit === 'regency') {
    const c = outfit === 'plate' ? STEEL : l.trim;
    k.ball(4.6, 5, 4.6, c, { at: [1.4, 0, 0], n: 14, gloss: 0.7 });
    k.add(f.shell((u, v) => [-24 + v * 15 - abs(u - 0.5) * -3, (u - 0.5) * 1.7], { out: 2.2, thick: 1.6, nu: 8, nv: 5 }), c, { gloss: 0.6 });
  }
  if (outfit === 'void') k.add(f.seam((t) => [-9 - t * 15, z * (PI / 2)], 0.5, 1.4, 10), l.trim, { glow: 1.4 });
}
