import * as THREE from 'three';
import type { GunKind, WeaponKind } from '../../sim/items.ts';
import type { CastId, Look } from '../../story/cast.ts';
import { castOf } from '../../story/cast.ts';
import { Kit, Skin, glowSprite, part, shade } from './toon.ts';

const { PI, sin, cos, abs, max, min } = Math;

export type Outfit = 'uniform' | 'plate' | 'coat' | 'void' | 'regency' | 'hollow';
export type Arm = WeaponKind | 'rifle' | 'lance' | 'shield' | 'twin' | 'none';
export type Anim =
  | 'idle' | 'run' | 'wind' | 'cut' | 'back' | 'finish' | 'heavyWind' | 'heavy' | 'dodge' | 'parry' | 'heal' | 'special' | 'thread' | 'hurt' | 'held' | 'down' | 'aim' | 'dead' | 'talk' | 'cheer' | 'command' | 'sit';
export interface FigureLook {
  look: Pick<Look, 'skin' | 'hair' | 'style' | 'coat' | 'trim' | 'extra' | 'eyes'>;
  outfit: Outfit;
  arm: Arm;
  gun?: GunKind | 'none';
  /** Weapon rarity 0..4 colours the blade. */
  glow?: number;
  size?: number;
  cape?: string;
  /** Long scarf in the player's colour. */
  scarf?: string;
  soft?: boolean;
}
export const BLADES = ['#8fdcff', '#7dffae', '#6aa4ff', '#ffb03a', '#e58aff'];

// ---------------------------------------------------------------- faces, painted on a curved decal

const faces = new Map<string, THREE.Texture>();
export type Mood = 'open' | 'shut' | 'angry' | 'talk';
function faceTexture(l: FigureLook['look'], soft: boolean, mood: Mood): THREE.Texture {
  const key = `${l.skin}${l.eyes}${l.hair}${l.extra}${soft}${mood}`;
  const had = faces.get(key);
  if (had) return had;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.lineCap = c.lineJoin = 'round';
  const ink = shade(l.hair, -0.72);
  for (const s of [-1, 1]) {
    c.save();
    c.translate(256 + s * 98, 262);
    c.scale(s, 1);
    const h = mood === 'angry' ? 0.8 : 1;
    if (mood === 'shut') {
      c.lineWidth = 15;
      c.strokeStyle = ink;
      c.beginPath();
      c.moveTo(-46, -4);
      c.quadraticCurveTo(4, 34, 52, -8);
      c.stroke();
    } else {
      // White, iris, pupil, two lights: tall eyes with a heavy upper lid.
      c.beginPath();
      c.moveTo(-46, 8);
      c.bezierCurveTo(-40, -70 * h, 34, -84 * h, 52, -22);
      c.bezierCurveTo(56, 40, 30, 66, -4, 64);
      c.bezierCurveTo(-34, 62, -46, 40, -46, 8);
      c.fillStyle = '#ffffff';
      c.fill();
      c.save();
      c.clip();
      const g = c.createLinearGradient(0, -62, 0, 62);
      g.addColorStop(0, shade(l.eyes, -0.7));
      g.addColorStop(0.5, l.eyes);
      g.addColorStop(1, shade(l.eyes, 0.6));
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(2, 2, 35, 56, 0, 0, PI * 2);
      c.fill();
      c.fillStyle = shade(l.eyes, -0.85);
      c.beginPath();
      c.ellipse(2, 0, 15, 26, 0, 0, PI * 2);
      c.fill();
      c.fillStyle = 'rgba(20,10,50,.35)';
      c.fillRect(-60, -90, 130, 48);
      c.fillStyle = '#fff';
      c.beginPath();
      c.ellipse(-12 * s, -24, 13, 17, 0, 0, PI * 2);
      c.ellipse(15 * s, 30, 7, 9, 0, 0, PI * 2);
      c.fill();
      c.restore();
      c.strokeStyle = ink;
      c.lineWidth = 17;
      c.beginPath();
      c.moveTo(-48, 0);
      c.bezierCurveTo(-38, -72 * h, 34, -84 * h, 58, -20);
      c.stroke();
      if (soft) {
        c.lineWidth = 11;
        c.beginPath();
        c.moveTo(50, -34);
        c.lineTo(74, -52);
        c.moveTo(56, -18);
        c.lineTo(78, -26);
        c.stroke();
      }
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(-14, 68);
      c.lineTo(28, 62);
      c.stroke();
    }
    c.strokeStyle = shade(l.hair, -0.4);
    c.lineWidth = soft ? 10 : 15;
    c.beginPath();
    c.moveTo(-50, mood === 'angry' ? -76 : -100);
    c.quadraticCurveTo(4, -124, 58, mood === 'angry' ? -122 : -98);
    c.stroke();
    c.restore();
  }
  c.strokeStyle = shade(l.skin, -0.5);
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(258, 322);
  c.lineTo(266, 336);
  c.stroke();
  if (mood === 'talk') {
    c.fillStyle = '#8a2438';
    c.beginPath();
    c.ellipse(256, 398, 26, 22, 0, 0, PI * 2);
    c.fill();
    c.stroke();
  } else {
    c.strokeStyle = shade(l.skin, -0.62);
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(232, 396);
    c.quadraticCurveTo(256, mood === 'angry' ? 388 : 406, 282, 394);
    c.stroke();
  }
  if (soft) {
    c.fillStyle = 'rgba(255,110,110,.22)';
    for (const x of [120, 392]) { c.beginPath(); c.ellipse(x, 346, 34, 17, 0, 0, PI * 2); c.fill(); }
  }
  if (l.extra === 'scar') { c.strokeStyle = '#c05a50'; c.lineWidth = 9; c.beginPath(); c.moveTo(392, 150); c.lineTo(372, 350); c.stroke(); }
  if (l.extra === 'patch') { c.fillStyle = '#221a2c'; c.strokeStyle = '#221a2c'; c.lineWidth = 14; c.beginPath(); c.ellipse(354, 262, 64, 70, 0, 0, PI * 2); c.fill(); c.beginPath(); c.moveTo(0, 130); c.lineTo(512, 226); c.stroke(); }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  faces.set(key, t);
  return t;
}
const FACE = new THREE.SphereGeometry(1, 20, 16, PI * 0.72, PI * 0.56, PI * 0.26, PI * 0.5);

// ---------------------------------------------------------------- heads

function head(k: Kit, l: FigureLook['look'], soft: boolean): void {
  const hair = (pts: [number, number, number][], r: number, tint = 0) => k.lock(pts, r, tint ? shade(l.hair, tint) : l.hair, { gloss: 0.5, flat: 0.62 });
  if (l.style === 'robot') {
    k.ball(17, 14.5, 17, '#e0503c', { gloss: 0.8 });
    k.box(8, 13, 24, '#141c2c', { at: [12.5, 0.5, 0], r: 4, gloss: 1 });
    for (const z of [-6, 6]) k.ball(1.4, 4, 3, '#8ff8e0', { at: [16.6, 1, z], glow: 2 });
    k.tube(3, 3, 3.5, '#ffc84a', { at: [0, 0, 17], rot: [PI / 2, 0, 0], mirror: true });
    k.limb([0, 13, 0], [-3, 25, 0], 0.9, 0.7, '#5a5a70');
    k.ball(2.8, 2.8, 2.8, '#ffc84a', { at: [-3, 27, 0], glow: 1.4 });
    return;
  }
  if (l.style === 'helm') {
    // Regency soldiers never show a face: a beetle's brow over one burning slit.
    k.ball(16, 17, 15, shade(l.coat, -0.1), { gloss: 0.6 });
    k.box(9, 3.6, 19, l.eyes, { at: [11.5, 0, 0], glow: 2.2, r: 1 });
    k.slab([[-10, 3], [17, 3], [13, 13], [-4, 17], [-15, 11]], 25, shade(l.coat, 0.1), { bevel: 5, gloss: 0.5 });
    k.slab([[2, -4], [17, -4], [11, -16], [1, -15]], 14, l.trim, { bevel: 3, gloss: 0.7 });
    k.lock([[3, 14, 0], [-10, 25, 0], [-30, 25, 0]], 4.6, l.trim, { flat: 0.5, gloss: 0.8 });
    k.lock([[2, 6, 14], [-10, 16, 18], [-24, 14, 20]], 3, l.trim, { mirror: true, gloss: 0.8 });
    return;
  }
  // Tapered anime skull: round crown, pointed chin
  const g = new THREE.SphereGeometry(1, 26, 20);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const low = max(0, -y);
    z *= 1 - low * low * 0.42;
    x *= 1 - low * low * (x > 0 ? 0.1 : 0.42);
    y = y < 0 ? y * 1.08 : y;
    p.setXYZ(i, x * 15.5, y * 16.5, z * 14.5);
  }
  g.computeVertexNormals();
  k.add(g, l.skin);
  k.ball(2, 3.6, 2.6, l.skin, { at: [-1, -1, 14.4], mirror: true, n: 10 });
  if (l.extra === 'beard') for (const [z, x] of [[0, 14], [5, 12.5], [-5, 12.5], [10, 7], [-10, 7]] as const) hair([[x - 3, -7, z], [x, -14, z * 0.9], [x - 2, -22 + abs(z) * 0.5, z * 0.6]], 5);
  if (l.extra === 'glasses') for (const z of [-6.3, 6.3]) k.torus(4.6, 0.55, '#d8dcec', { at: [15.4, -0.5, z], rot: [0, PI / 2 - z * 0.05, 0], gloss: 1, n: 20 });
  if (l.style !== 'bald') k.ball(16.6, 17.6, 15.8, l.hair, { at: [-2.6, 2.6, 0], gloss: 0.35, n: 26 });
  switch (l.style) {
    case 'swept':
      for (const [z, bz, len] of [[-11, -14, 3], [-6, -11, 0], [-1, -4.5, -3.5], [4, 3, -1.5], [9, 11.5, 1]] as const) hair([[0, 18, z * 0.6], [13, 16, z], [17.5, 5 + len, bz], [15.5, -2 + len, bz * 1.12]], 5.4, z === -1 ? 0.12 : 0);
      for (const [z, y] of [[-10, 12], [0, 20], [10, 13]] as const) hair([[4, y, z * 0.7], [-9, y + 9, z], [-25, y + 6, z * 1.3]], 6.4);
      for (const [z, y] of [[-12, 0], [-5, -4], [5, -4], [12, 0], [0, 6]] as const) hair([[-6, y + 5, z], [-18, y - 1, z * 1.15], [-26, y - 9, z * 1.2]], 6);
      hair([[4, 8, 13], [6, -2, 16], [4, -11, 15]], 3.4); hair([[4, 8, -13], [6, -2, -16], [4, -11, -15]], 3.4);
      break;
    case 'crop':
      for (const [z, len] of [[-9, 2], [-4, 0], [1, 1], [6, -1], [10, 2]] as const) hair([[0, 18, z * 0.6], [12, 16, z], [16.6, 8 + len, z * 1.08]], 5);
      for (const z of [-10, -3, 4, 11]) hair([[-8, 6, z], [-17, -4, z], [-18, -13, z * 0.9]], 5.4);
      hair([[3, 8, 13], [4, 0, 15.4], [3, -7, 14.5]], 3); hair([[3, 8, -13], [4, 0, -15.4], [3, -7, -14.5]], 3);
      break;
    case 'bun':
      for (const [z, bz] of [[-8, -13], [-3, -9], [3, 9], [8, 13]] as const) hair([[0, 18, z * 0.6], [13, 15, z], [16, 5, bz], [11, -5, bz * 1.15]], 5);
      k.ball(9.5, 9, 9.5, l.hair, { at: [-17, 13, 0], gloss: 0.6 });
      k.torus(6, 1.3, '#e0b04a', { at: [-12, 10, 0], rot: [0, PI / 2, 0.6], gloss: 1, n: 20 });
      break;
    case 'braid':
      for (const [z, bz, len] of [[-9, -13, 2], [-3, -8, 0], [3, 2, -2], [9, 11.5, 1]] as const) hair([[0, 18, z * 0.6], [13, 16, z], [17.3, 5 + len, bz], [14.5, -4 + len, bz * 1.15]], 5.6);
      for (const s of [-1, 1]) hair([[5, 9, 13 * s], [8, -4, 16 * s], [5, -20, 14.5 * s]], 3.8);
      break;
    case 'curls': {
      const n = 34;
      for (let i = 0; i < n; i++) {
        // Even scatter over the scalp, skipping the face
        const y = 1 - (i / (n - 1)) * 1.35;
        const r = Math.sqrt(max(0, 1 - y * y));
        const a = i * 2.39996;
        const [x, z] = [cos(a) * r, sin(a) * r];
        if (x > 0.35 && y < 0.45) continue;
        k.ball(7, 7, 7, i % 4 ? l.hair : shade(l.hair, 0.13), { at: [x * 17 - 2.5, y * 18 + 3.5, z * 18], n: 10 });
      }
      break;
    }
    case 'long':
      for (const [z, bz, len] of [[-9, -14, 0], [-4, -10, 3], [3, 8, 3], [9, 14, 0]] as const) hair([[0, 18, z * 0.6], [13, 16, z], [17, 4 + len, bz], [14, -8 + len, bz * 1.1]], 5.4);
      for (let i = 0; i < 9; i++) { const z = (i - 4) * 3.9; hair([[-7, 9, z], [-19, -8, z * 1.15], [-20, -34, z * 1.3], [-24 - (i % 3) * 3, -62 - (i % 2) * 8, z * 1.35]], 6.6, i % 2 ? 0.1 : 0); }
      for (const s of [-1, 1]) hair([[4, 9, 13 * s], [7, -8, 17 * s], [6, -26, 16 * s], [3, -44, 15 * s]], 4.6);
      break;
    default: break;
  }
  if (l.extra === 'goggles') {
    k.torus(16.6, 1.7, '#7a4a34', { at: [-1, 11, 0], rot: [PI / 2, -0.32, 0], n: 30 });
    k.tube(5, 4.4, 5, '#e4e6f0', { at: [15, 13.5, 5.6], rot: [0, 0, -1.25], mirror: true, gloss: 0.8 });
    k.tube(3.7, 3.7, 0.8, '#5fe0d0', { at: [17.6, 14.4, 5.6], rot: [0, 0, -1.25], mirror: true, glow: 1.1 });
  }
  if (l.extra === 'circlet') { k.torus(16.8, 0.8, '#ffe08a', { at: [-0.5, 7, 0], rot: [PI / 2, -0.2, 0], gloss: 1, n: 36 }); k.ball(1.6, 2.6, 1.6, '#9fecff', { at: [16.8, 9.5, 0], glow: 2.6 }); }
  void soft;
}

// ---------------------------------------------------------------- weapons: along +x from the grip

export function weapon(k: Kit, arm: Arm, tier = 0): void {
  const blade = BLADES[tier] ?? BLADES[0]!;
  const steel = '#dfe6f4';
  switch (arm) {
    case 'sabre':
      k.tube(1.9, 1.7, 13, '#3a3048', { rot: [0, 0, -PI / 2] });
      k.torus(4.2, 1, '#e8b84a', { at: [7, -2, 0], rot: [0, PI / 2, 0], gloss: 1, n: 20 });
      k.slab([[8, -2.4], [52, -1], [66, 6], [50, 3.2], [8, 2.2]], 1.6, steel, { bevel: 0.5, gloss: 1 });
      k.slab([[9, 2.4], [50, 3.6], [68, 7], [50, 5.4], [9, 3.8]], 1.3, blade, { bevel: 0, glow: 2.1 });
      break;
    case 'maul':
      k.tube(2.1, 2.1, 72, '#5a4658', { at: [18, 0, 0], rot: [0, 0, -PI / 2] });
      k.box(26, 34, 26, '#6d7699', { at: [58, 0, 0], r: 4, gloss: 0.6 });
      for (const y of [-1, 1]) k.box(30, 7, 30, '#e8b84a', { at: [58, y * 15, 0], r: 2.5, gloss: 0.9 });
      k.box(27, 9, 27, blade, { at: [58, 0, 0], glow: 1.8, r: 2 });
      break;
    case 'pike':
      k.tube(1.8, 1.8, 104, '#4a4668', { at: [16, 0, 0], rot: [0, 0, -PI / 2] });
      k.tube(3, 3, 5, '#e8b84a', { at: [64, 0, 0], rot: [0, 0, -PI / 2], gloss: 1 });
      k.slab([[66, -3], [78, -8], [106, 0], [78, 8], [66, 3]], 2.4, steel, { gloss: 1 });
      k.slab([[70, -1.4], [100, 0], [70, 1.4]], 3.2, blade, { bevel: 0, glow: 2.1 });
      k.lock([[64, 0, 0], [58, -9, 0], [48, -15, 0]], 3, '#d8475a');
      break;
    case 'claws':
      k.box(13, 8, 10, '#4a4668', { at: [2, 0, 0], r: 2, gloss: 0.5 });
      for (const z of [-3.6, 0, 3.6]) k.lock([[7, 0, z], [22, 2.4, z * 1.4], [38, -3, z * 1.7]], 2, blade, { glow: 1.9 });
      break;
    case 'rifle':
      k.slab([[-16, -8], [-14, 1], [-4, 3], [22, 3], [22, -2], [0, -2], [-6, -8]], 4.4, '#4a4358', { gloss: 0.4 });
      k.tube(1.5, 1.2, 28, '#d9a53c', { at: [34, 1, 0], rot: [0, 0, -PI / 2], gloss: 0.8 });
      k.ball(2.4, 2.4, 2.4, '#ffb43a', { at: [6, 4.4, 0], glow: 2 });
      break;
    case 'lance':
      k.tube(2, 2, 108, '#4a3a4a', { at: [22, 0, 0], rot: [0, 0, -PI / 2] });
      k.tube(7, 0.4, 42, '#d9a53c', { at: [94, 0, 0], rot: [0, 0, -PI / 2], gloss: 0.9, n: 8 });
      k.torus(8, 1.6, '#d9a53c', { at: [72, 0, 0], rot: [0, PI / 2, 0], gloss: 0.9, n: 20 });
      break;
    case 'twin':
      k.tube(2, 2, 12, '#3a2430', { rot: [0, 0, -PI / 2] });
      k.slab([[7, -4], [42, -11], [64, -2], [44, 4], [7, 4]], 2.6, steel, { gloss: 0.9 });
      k.slab([[8, -4], [42, -12.4], [65, -2.4], [42, -9.6], [8, -2]], 3, '#ff8a4a', { bevel: 0, glow: 1.9 });
      break;
    case 'shield':
      k.box(8, 14, 8, '#d9a53c', { at: [2, 0, 0] });
      k.slab([[4, -7], [40, -4], [48, 0], [40, 4], [4, 7]], 3, steel, { gloss: 0.8 });
      break;
    default: break;
  }
}
export function gun(k: Kit, kind: GunKind, tier = 0): void {
  const glow = BLADES[tier] ?? BLADES[0]!;
  const long = { pistol: 17, repeater: 25, scatter: 24, lancer: 42 }[kind];
  const fat = { pistol: 2.2, repeater: 2.8, scatter: 4.2, lancer: 2.6 }[kind];
  k.slab([[-2, 2], [-5, -9], [1, -10], [3, 2]], 4, '#3a3048');
  k.box(long * 0.72, fat * 2.5, fat * 2.2, '#c8cee4', { at: [long * 0.26, 3, 0], gloss: 0.7 });
  k.tube(fat * 0.72, fat * 0.6, long * 0.6, '#6d7699', { at: [long * 0.82, 3.4, 0], rot: [0, 0, -PI / 2], gloss: 0.7 });
  if (kind === 'scatter') k.tube(3, 3.4, long * 0.6, '#6d7699', { at: [long * 0.82, 3.4, 0], rot: [0, 0, -PI / 2], gloss: 0.7 });
  k.box(long * 0.4, 1.4, fat * 2.5, glow, { at: [long * 0.3, 3.4, 0], glow: 1.8, r: 0 });
}

// ---------------------------------------------------------------- the rig

/** Joint angles in radians; positive swings a hanging limb forward. */
interface Pose {
  x: number; y: number; roll: number;
  lean: number; twist: number; tip: number;
  head: number; look: number;
  aR: number; aRx: number; eR: number; aL: number; aLx: number; eL: number;
  lR: number; kR: number; lL: number; kL: number; wide: number;
  /** Wrist: weapon angle up, and swung across the body. */
  w: number; wy: number;
}
const REST: Pose = { x: 0, y: 0, roll: 0, lean: 0.06, twist: 0, tip: 0, head: 0.22, look: 0, aR: 0.12, aRx: 0.22, eR: 0.45, aL: -0.05, aLx: 0.24, eL: 0.4, lR: 0.16, kR: -0.14, lL: -0.16, kL: -0.14, wide: 0.1, w: 0.2, wy: 0 };
const KEYS = Object.keys(REST) as (keyof Pose)[];

function target(anim: Anim, k: number, t: number, run: number, arm: Arm): Pose {
  const p = { ...REST };
  const big = arm === 'maul' || arm === 'pike' || arm === 'lance';
  const breathe = sin(t * 2.4);
  if (big) Object.assign(p, { aR: 0.75, eR: 0.7, w: 0.15, aL: 0.5, eL: 1.1, aLx: -0.1 });
  if (run && anim !== 'dodge' && anim !== 'down' && anim !== 'dead') {
    const a = t * 11.5 * Math.sign(run) + (run < 0 ? 0 : 0);
    const [s, c] = [sin(a), cos(a)];
    const g = min(1, abs(run));
    Object.assign(p, { lR: s * 0.95 * g + 0.12, kR: -0.35 - max(0, c) * 1.15 * g, lL: -s * 0.95 * g + 0.12, kL: -0.35 - max(0, -c) * 1.15 * g, y: abs(c) * 4.5 - 2, lean: 0.3 * g, head: 0.02, aL: s * 1.05 * g, eL: 1.15, wide: 0.02 });
    if (anim === 'run') Object.assign(p, big ? { aR: 0.85, w: 0.2 } : { aR: -s * 0.95 * g - 0.2, eR: 1, w: -0.6, twist: s * 0.18 });
  }
  switch (anim) {
    case 'idle': p.y += breathe * 0.8; p.aR += breathe * 0.03; p.aL -= breathe * 0.03; break;
    case 'talk': Object.assign(p, { aL: 0.7 + sin(t * 4.2) * 0.18, eL: 1.35 + sin(t * 5.1) * 0.25, aLx: 0.35, head: 0.18 + sin(t * 6) * 0.05, look: sin(t * 1.7) * 0.12 }); break;
    case 'command': Object.assign(p, { aR: 1.5, eR: 0.05, w: -PI / 2, twist: 0.25, lean: 0.16 }); break;
    case 'cheer': Object.assign(p, { aR: 2.9, eR: 0.25, aL: 2.7, eL: 0.3, y: abs(sin(t * 7)) * 9, head: 0.4 }); break;
    case 'sit': Object.assign(p, { y: -24, lR: 1.5, lL: 1.5, kR: -1.5, kL: -1.5, aR: 0.6, aL: 0.6, eR: 0.9, eL: 0.9, lean: -0.05 }); break;
    case 'wind': Object.assign(p, { twist: -0.95, lean: -0.05, aR: 1.5, aRx: 1.2, eR: 1.35, w: 1, wy: 1, aL: 0.9, eL: 0.6, lR: -0.4, lL: 0.6, kL: -0.6, y: -5 }); break;
    case 'cut': Object.assign(p, { twist: 0.95, lean: 0.34, aR: 1.35, aRx: -0.5, eR: 0.15, w: -1.2, wy: -0.6, aL: -0.7, eL: 0.8, lR: 0.85, kR: -0.75, lL: -0.6, kL: -0.15, y: -9, x: 6 }); break;
    case 'back': Object.assign(p, { twist: -0.75 + k * 0.1, lean: 0.3, aR: 1.4, aRx: 1.05, eR: 0.15, w: -1.2, wy: 0.75, aL: 0.6, eL: 1, lL: 0.85, kL: -0.75, lR: -0.6, y: -9, x: 6 }); break;
    case 'finish': Object.assign(p, { twist: 0.5, lean: 0.5, aR: 1.55, aRx: 0, eR: 0, w: -PI / 2, wy: 0, aL: -1, eL: 0.4, lR: 1.05, kR: -0.95, lL: -0.85, kL: -0.1, y: -15, x: 12 }); break;
    case 'heavyWind': Object.assign(p, { twist: -0.5, lean: -0.26, aR: 3 + sin(t * 50) * 0.03 * k, aRx: 0.2, eR: 0.7, w: 0.6, aL: big ? 2.8 : 0.7, eL: 0.7, lR: -0.35, lL: 0.6, kL: -0.5, y: -3 }); break;
    case 'heavy': Object.assign(p, { twist: 0.35, lean: 0.85, aR: 1.15, aRx: 0, eR: 0, w: -1.5, aL: big ? 1.1 : -0.9, eL: 0.2, lR: 1.15, kR: -1.15, lL: -0.7, kL: -0.4, y: -18, x: 10 }); break;
    case 'dodge': Object.assign(p, { roll: -min(1, k * 1.18) * PI * 2, y: -20 + sin(min(1, k) * PI) * 12, lean: 1, head: -0.6, aR: 1.3, eR: 1.7, aL: 1.3, eL: 1.7, lR: 1.7, kR: -2.1, lL: 1.7, kL: -2.1 }); break;
    case 'parry': Object.assign(p, { twist: -0.35, lean: 0.12, aR: 1.75, aRx: -0.45, eR: 0.9, w: 0.35, wy: -1.2, aL: 1.3, eL: 1, lR: 0.5, kR: -0.4, lL: -0.5, y: -6 }); break;
    case 'heal': Object.assign(p, { aL: 1.9, eL: 1.5, aLx: -0.4, head: 0.35, lean: -0.05 }); break;
    case 'special': Object.assign(p, k < 0.4 ? { twist: -0.7, aR: 2.6, eR: 1, aL: 1.2, y: -8, lR: 0.5, lL: -0.6, kR: -0.6 } : { twist: 0.55, lean: 0.35, aR: 1.6, eR: 0, w: -PI / 2, aL: -1, y: -10, lR: 0.9, kR: -0.8, lL: -0.8, x: 5 }); break;
    case 'thread': Object.assign(p, { aL: 1.5, eL: 0.35, aLx: 0.3, aR: 1.2, eR: 0.9, twist: 0.3, lean: -0.14, y: p.y - 3 }); break;
    case 'aim': Object.assign(p, { aL: 1.62, eL: 0, aLx: 0, twist: p.twist + 0.3, head: 0.1, look: -0.2, ...(arm === 'rifle' ? { aR: 1.2, eR: 0.6, aRx: -0.2, w: -PI / 2 + 0.35 } : {}) }); break;
    case 'hurt': Object.assign(p, { lean: -0.5, head: -0.35, aR: -0.7, aL: 0.9, aLx: 0.8, aRx: 0.8, y: -6, lR: 0.5, lL: -0.2, kL: -0.7 }); break;
    case 'held': Object.assign(p, { y: 8 + sin(t * 16) * 2, head: 0.6, aR: 0, aL: 0, aRx: 0, aLx: 0, eR: 0.2, eL: 0.2, lR: sin(t * 9) * 0.3, lL: -sin(t * 9) * 0.3, tip: sin(t * 11) * 0.08 }); break;
    case 'down': Object.assign(p, { y: -36, lean: 1.0, head: 0.75, aR: 1.1, eR: 0.7, aL: 1.2 + sin(t * 3) * 0.12, eL: 0.5, lR: 1.4, kR: -2.3, lL: -0.2, kL: -1.5 }); break;
    case 'dead': Object.assign(p, { y: -50, roll: -1.5, aR: 1.4, aL: 0.4, eR: 0.2, lR: 0.2, lL: -0.1, head: 0.2 }); break;
    case 'run': break;
  }
  return p;
}

export class Figure3 {
  readonly root = new THREE.Group();
  readonly skin = new Skin();
  /** Where shots leave from and threads tie on, in world space. */
  readonly hand = new THREE.Group();
  /** Tip of the blade. */
  readonly tip = new THREE.Group();
  private readonly pose: Pose = { ...REST };
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly headJ = new THREE.Group();
  private readonly j: Record<'aR' | 'eR' | 'aL' | 'eL' | 'lR' | 'kR' | 'lL' | 'kL' | 'wrist', THREE.Group>;
  private readonly cloth: { joints: THREE.Group[]; rest: number; k: number }[] = [];
  private readonly face: THREE.MeshBasicMaterial | null = null;
  private readonly def: FigureLook;
  private readonly side: THREE.Group | null = null;
  private readonly fist: THREE.Group;
  private mood: Mood = 'open';
  private last = new THREE.Vector3();
  private drag = 0;

  constructor(f: FigureLook) {
    this.def = f;
    const { look: l, outfit } = f;
    const soft = !!f.soft;
    const key = `${l.skin}${l.hair}${l.style}${l.coat}${l.trim}${outfit}`;
    const regency = outfit === 'regency';
    const suit = outfit === 'void' ? '#26305a' : outfit === 'hollow' ? '#7f8898' : l.coat;
    const sleeve = suit;
    const legs = regency ? shade(l.coat, -0.35) : outfit === 'hollow' ? '#626a7c' : outfit === 'void' ? '#1c2448' : outfit === 'plate' ? '#4a5272' : '#2b3358';
    const boot = regency ? '#2c2236' : outfit === 'hollow' ? '#4a5060' : l.trim;
    const group = () => new THREE.Group();
    this.j = { aR: group(), eR: group(), aL: group(), eL: group(), lR: group(), kR: group(), lL: group(), kL: group(), wrist: group() };
    const { hips, torso, headJ, j } = this;
    this.root.add(this.body);
    this.body.add(hips);
    hips.add(torso);
    torso.add(headJ);
    this.root.scale.setScalar(f.size ?? 1);

    hips.add(part(this.skin, `hips:${key}`, (k) => {
      k.ball(9.6, 7.5, 11, legs, { at: [0, -1, 0] });
      k.tube(10.2, 9.8, 4.4, regency ? l.trim : '#3a2c3c', { at: [0, 5, 0], s: [0.86, 1, 1.06] });
      k.box(3, 5, 7, '#f0c050', { at: [8.8, 5, 0], gloss: 1, r: 1 });
    }));
    torso.position.y = 5;
    torso.add(part(this.skin, `torso:${key}`, (k) => {
      const wide = outfit === 'plate' ? 1.22 : regency ? 1.14 : soft ? 0.92 : 1.05;
      k.lathe([[8.6, -1], [8, 7], [10.4, 19], [11.6, 27], [9.4, 34], [4.4, 38], [0, 38.6]], suit, { s: [0.82, 1, wide], gloss: outfit === 'void' ? 0.6 : 0 });
      k.tube(4.1, 3.8, 9, l.style === 'robot' ? '#4a4a60' : regency || outfit === 'hollow' ? '#2c2236' : l.skin, { at: [0.6, 40, 0], n: 12 });
      if (outfit === 'uniform' || outfit === 'coat') {
        // Crew jacket: a broad coloured yoke that sweeps to a point, high collar, gold piping
        k.slab([[-13, 35], [13, 35], [15.5, 28], [0, 9], [-15.5, 28]], 3, l.trim, { at: [8.4, 0, 0], rot: [0, PI / 2, -0.1], bevel: 1 });
        k.slab([[-13, 35], [13, 35], [14.5, 25], [-14.5, 25]], 3, l.trim, { at: [-8.6, 0, 0], rot: [0, PI / 2, 0.08], bevel: 1 });
        k.torus(5.8, 2.3, l.trim, { at: [0, 38.4, 0], rot: [PI / 2, 0.12, 0], n: 22 });
        k.box(2, 3, 5, '#f4d060', { at: [10.8, 29, -7], gloss: 1 });
      }
      if (outfit === 'plate') {
        k.slab([[-14, 33], [14, 33], [15, 20], [9, 7], [-9, 7], [-15, 20]], 9, '#aab4d4', { at: [6.5, 0, 0], rot: [0, PI / 2, 0], bevel: 2.6, gloss: 0.7 });
        k.slab([[-13, 34], [13, 34], [12, 10], [-12, 10]], 8, '#aab4d4', { at: [-6.5, 0, 0], rot: [0, PI / 2, 0], bevel: 2.4, gloss: 0.5 });
        k.box(3, 7, 7, l.trim, { at: [12, 23, 0], glow: 1.3 });
        k.torus(7, 2.8, l.trim, { at: [0, 37, 0], rot: [PI / 2, 0, 0], n: 20 });
      }
      if (outfit === 'void') {
        for (const z of [-5.5, 5.5]) k.box(1.4, 24, 1.8, l.trim, { at: [9.8, 19, z], rot: [z * 0.02, 0, 0.04], glow: 1.8, r: 0 });
        k.ball(3.4, 3.4, 3.4, '#a8f0ff', { at: [9, 27, 0], glow: 1.8, n: 12 });
        k.torus(6.2, 2, l.trim, { at: [0, 38, 0], rot: [PI / 2, 0, 0], gloss: 0.8, n: 20 });
        k.box(8, 18, 16, '#3a4880', { at: [-10, 24, 0], r: 2.5, gloss: 0.5 });
      }
      if (regency) {
        k.slab([[-13, 34], [13, 34], [16, 24], [0, 5], [-16, 24]], 6, shade(l.coat, 0.14), { at: [7.4, 0, 0], rot: [0, PI / 2, 0], bevel: 2, gloss: 0.5 });
        k.slab([[-2.5, 32], [2.5, 32], [0, 8]], 8, l.trim, { at: [8.6, 0, 0], rot: [0, PI / 2, 0], bevel: 0.8, gloss: 0.9 });
        k.torus(8, 3, l.trim, { at: [-1, 37, 0], rot: [PI / 2, 0, 0], gloss: 0.8, n: 20 });
      }
      if (outfit === 'hollow') {
        k.torus(9, 3.4, '#aab2c0', { at: [0, 36, 0], rot: [PI / 2, 0, 0], n: 22 });
        k.box(11, 24, 21, '#5a6274', { at: [-11, 21, 0], r: 3 });
        for (const [y, z] of [[22, 3], [16, -4], [27, -2]] as const) k.box(1.6, 6, 1.4, l.trim, { at: [9.6, y, z], rot: [0.7 + z, 0, 0], glow: 2, r: 0 });
      }
    }));
    headJ.position.set(1.5, 54, 0);
    if (outfit === 'hollow') {
      headJ.add(part(this.skin, `hollowhead:${l.trim}`, (k) => {
        k.ball(16, 16.5, 16, '#8a94a4', { gloss: 0.4 });
        k.ball(12, 12, 13, '#0a0f1c', { at: [5, 0, 0], gloss: 1 });
        for (const z of [-5, 5]) k.ball(1.6, 2.6, 2.4, l.trim, { at: [16.4, 1, z], glow: 2.8, n: 10 });
        k.lock([[14, 10, -3], [17, 3, 0], [15, -8, 5]], 0.9, l.trim, { glow: 1.6 });
      }));
    } else {
      headJ.add(part(this.skin, `head:${key}${l.extra}${soft}`, (k) => head(k, l, soft)));
      if (l.style !== 'helm' && l.style !== 'robot') {
        this.face = new THREE.MeshBasicMaterial({ map: faceTexture(l, soft, 'open'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
        const m = new THREE.Mesh(FACE, this.face);
        m.scale.set(15.9, 17.3, 14.9);
        headJ.add(m);
      }
    }

    const armOf = (z: number, shoulder: THREE.Group, elbow: THREE.Group) => {
      shoulder.position.set(0, 32, z * (outfit === 'plate' ? 15.5 : regency ? 14.6 : soft ? 11.6 : 13.4));
      elbow.position.y = -20;
      torso.add(shoulder);
      shoulder.add(elbow);
      shoulder.add(part(this.skin, `arm:${key}${z}`, (k) => {
        k.limb([0, 0, 0], [0, -20, 0], 4.9, 4, sleeve);
        if (outfit === 'plate') k.ball(9, 8.4, 8.6, '#aab4d4', { at: [0, 1.5, z * 2], gloss: 0.7 }).torus(7.6, 1.4, l.trim, { at: [0, -2.5, z * 2], rot: [PI / 2, 0, 0], n: 20 });
        else if (regency) k.slab([[-9, 0], [-5, 9], [6, 9], [10, 0], [0, -5]], 11, l.trim, { at: [0, 1, z * 3], rot: [z * 0.2, 0, 0], bevel: 3, gloss: 0.8 });
        else k.ball(5.9, 5.4, 5.7, l.trim, { at: [0, 0.5, z * 0.6] });
      }));
      elbow.add(part(this.skin, `fore:${key}`, (k) => {
        k.limb([0, 0, 0], [0, -14, 0], 4.1, 3.6, sleeve);
        k.tube(4.8, 5.4, 8, regency ? l.trim : outfit === 'plate' ? '#aab4d4' : l.trim, { at: [0, -13, 0], n: 12, gloss: 0.3 });
        k.ball(4.1, 4.6, 4, regency || outfit === 'hollow' ? '#2c2236' : '#f6f2ea', { at: [0.4, -19.5, 0], n: 12 });
      }));
    };
    armOf(1, j.aR, j.eR);
    armOf(-1, j.aL, j.eL);
    const legOf = (z: number, hip: THREE.Group, knee: THREE.Group) => {
      hip.position.set(0, -2, z * 5.6);
      knee.position.y = -27;
      hips.add(hip);
      hip.add(knee);
      hip.add(part(this.skin, `thigh:${key}`, (k) => k.limb([0, 0, 0], [0, -27, 0], 6.4, 4.7, legs)));
      knee.add(part(this.skin, `shin:${key}`, (k) => {
        k.limb([0, 0, 0], [0, -22, 0], 4.8, 3.8, legs);
        k.lathe([[4.6, -26], [5, -18], [6, -8], [6.4, -5], [5.4, -5]], boot, { gloss: 0.4 });
        k.slab([[-5.4, -5], [-5.6, 3], [2, 4], [9, -0.5], [11.4, -5]], 9, boot, { at: [0.6, -23.5, 0], bevel: 2, gloss: 0.4 });
        if (regency || outfit === 'plate') k.ball(5.2, 5.4, 5, regency ? l.trim : '#aab4d4', { at: [1.8, -1, 0], n: 12, gloss: 0.7 });
      }));
    };
    legOf(1, j.lR, j.kR);
    legOf(-1, j.lL, j.kL);

    // Right hand: the blade. Left hand: the sidearm, shown while shooting.
    j.wrist.position.set(0.5, -19.5, 0);
    j.eR.add(j.wrist);
    if (f.arm !== 'none') j.wrist.add(part(this.skin, `w:${f.arm}${f.glow ?? 0}`, (k) => weapon(k, f.arm, f.glow)));
    this.tip.position.set(f.arm === 'pike' || f.arm === 'lance' ? 104 : 62, 0, 0);
    j.wrist.add(this.tip);
    this.fist = group();
    this.fist.position.set(0.5, -19.5, 0);
    j.eL.add(this.fist);
    this.hand.position.set(24, 3, 0);
    this.fist.add(this.hand);
    if (f.arm === 'claws' || f.arm === 'twin') {
      const off = part(this.skin, `w:${f.arm}${f.glow ?? 0}`, (k) => weapon(k, f.arm, f.glow));
      this.fist.add(off);
      if (f.arm === 'claws') this.side = off;
    }
    if (f.arm === 'shield') this.fist.add(part(this.skin, `bigshield:${l.trim}`, (k) => {
      k.slab([[-24, 34], [24, 34], [27, 0], [16, -34], [0, -46], [-16, -34], [-27, 0]], 6, shade(l.coat, 0.1), { at: [10, 0, 0], rot: [0, PI / 2, 0], bevel: 2.4, gloss: 0.6 });
      k.slab([[-5, 30], [5, 30], [5, -26], [0, -36], [-5, -26]], 9, l.trim, { at: [10, 0, 0], rot: [0, PI / 2, 0], gloss: 0.9 });
      k.ball(5, 6, 6, '#ffb43a', { at: [15, 4, 0], glow: 1.8 });
    }));
    if (f.gun && f.gun !== 'none') {
      const g = part(this.skin, `gun:${f.gun}`, (k) => gun(k, f.gun as GunKind));
      g.name = 'gun';
      g.rotation.z = -PI / 2;
      this.fist.add(g);
    }

    // Cloth: chains of flat links that trail behind movement.
    const strip = (from: THREE.Object3D, at: [number, number, number], n: number, len: number, w: [number, number], color: string, rest: number, k: number) => {
      const joints: THREE.Group[] = [];
      let on = from;
      for (let i = 0; i < n; i++) {
        const g = group();
        if (i) g.position.y = -len;
        else g.position.set(...at);
        const [a, b] = [w[0] + ((w[1] - w[0]) * i) / n, w[0] + ((w[1] - w[0]) * (i + 1)) / n];
        g.add(part(this.skin, `cloth:${color}:${len}:${a}:${b}`, (q) => q.slab([[-a / 2, 0.6], [a / 2, 0.6], [b / 2, -len - 0.6], [-b / 2, -len - 0.6]], 1.6, i % 2 ? shade(color, -0.06) : color, { rot: [0, PI / 2, 0], bevel: 0.3 })));
        on.add(g);
        joints.push(g);
        on = g;
      }
      this.cloth.push({ joints, rest, k });
    };
    if (f.cape) strip(torso, [-9, 35, 0], 5, 13, [24, 40], f.cape, 0.1, 0.8);
    if (f.scarf) {
      torso.add(part(this.skin, `scarf:${f.scarf}`, (k) => k.torus(6.8, 3.2, f.scarf!, { at: [0, 39.5, 0], rot: [PI / 2, 0.14, 0], n: 20 })));
      strip(torso, [-7, 39, 3.5], 6, 9.5, [7.5, 10], f.scarf, 0.55, 1.5);
      strip(torso, [-7, 38, -3.5], 5, 9, [7, 9], shade(f.scarf, -0.12), 0.4, 1.35);
    }
    if (outfit === 'coat' || l.style === 'long') for (const z of [-6.5, 0, 6.5]) strip(hips, [-6 + abs(z) * 0.2, 5, z], 3, 13, [8, 12], suit, 0.06, 0.45);
    else if (outfit === 'uniform') for (const z of [-5, 5]) strip(hips, [-7, 5, z], 2, 11, [9.5, 9], suit, 0.05, 0.35);
    if (regency) for (const z of [-7, 7]) strip(hips, [2, 4, z], 2, 11, [10, 8], shade(l.coat, 0.1), 0, 0.25);
    if (l.style === 'braid') {
      const joints: THREE.Group[] = [];
      let on: THREE.Object3D = headJ;
      for (let i = 0; i < 7; i++) {
        const g = group();
        if (i) g.position.y = -8;
        else g.position.set(-16, -3, 0);
        const r = 5.8 - i * 0.45;
        g.add(part(this.skin, `braid:${l.hair}${i}`, (k) => (i < 6 ? k.ball(r, 5.6, r, l.hair, { at: [0, -4, 0], gloss: 0.5, n: 12 }) : k.lock([[0, 1, 0], [0, -6, 0], [-2, -15, 0]], 4.4, l.hair).torus(3, 1.3, l.trim, { rot: [PI / 2, 0, 0], n: 14 }))));
        on.add(g);
        joints.push(g);
        on = g;
      }
      this.cloth.push({ joints, rest: 0.05, k: 0.8 });
    }
    this.play('idle', 0, 0, 1);
  }

  setMood(m: Mood): void {
    if (m === this.mood || !this.face) return;
    this.mood = m;
    this.face.map = faceTexture(this.def.look, !!this.def.soft, m);
  }

  /** `run` is signed: negative means stepping backwards while facing forward. */
  play(anim: Anim, k: number, t: number, dt: number, run = 0): void {
    const to = target(anim, k, t, run, this.def.arm);
    const snap = anim === 'cut' || anim === 'back' || anim === 'finish' || anim === 'heavy' || anim === 'hurt' ? 38 : anim === 'dodge' ? 60 : run ? 24 : 16;
    const f = 1 - Math.exp(-dt * snap);
    const p = this.pose;
    // A roll goes all the way round; coming out of it must not unwind.
    if (anim !== 'dodge' && p.roll < -PI) p.roll += PI * 2;
    for (const key of KEYS) p[key] += (to[key] - p[key]) * (key === 'roll' && anim === 'dodge' ? 1 : f);
    const { j } = this;
    this.body.position.set(p.x, 0, 0);
    this.hips.position.set(0, 58 + p.y, 0);
    this.hips.rotation.set(p.tip, 0, p.roll);
    this.torso.rotation.set(0, p.twist, -p.lean);
    this.headJ.rotation.set(0, -p.twist * 0.7 + p.look, p.head + p.lean * 0.6);
    j.aR.rotation.set(-p.aRx, 0, p.aR);
    j.aL.rotation.set(p.aLx, 0, p.aL);
    j.eR.rotation.z = p.eR;
    j.eL.rotation.z = p.eL;
    j.lR.rotation.set(-p.wide, 0, p.lR);
    j.lL.rotation.set(p.wide, 0, p.lL);
    j.kR.rotation.z = p.kR;
    j.kL.rotation.z = p.kL;
    j.wrist.rotation.set(0, p.wy, p.w);
    if (this.side) this.side.rotation.z = -0.4;
    const g = this.fist.getObjectByName('gun');
    if (g) {
      g.visible = anim === 'aim';
      if (this.side) this.side.visible = !g.visible;
    }
    // Cloth lifts with speed, measured from where the body really went.
    const now = this.root.getWorldPosition(new THREE.Vector3());
    const speed = dt > 0 && dt < 0.2 ? min(700, now.distanceTo(this.last) / dt) : 0;
    this.last.copy(now);
    this.drag += (speed / 300 - this.drag) * min(1, dt * 7);
    for (const c of this.cloth) {
      c.joints.forEach((q, i) => {
        const base = i ? 0 : -(c.rest + min(1.25, this.drag * c.k)) + p.lean;
        q.rotation.z = base + sin(t * (5 + this.drag * 4) - i * 0.9) * (0.05 + this.drag * 0.13) * (i ? 1 : 0.5);
        q.rotation.x = sin(t * 3.1 - i * 0.7) * 0.05 * (1 + this.drag);
      });
    }
  }
  dispose(): void {
    this.skin.dispose();
    this.face?.dispose();
  }
}

const SOFT: Partial<Record<CastId, true>> = { maro: true, mira: true, juno: true, ilma: true, tessaly: true };
export const isSoft = (id: CastId) => !!SOFT[id];
/** Anyone in the story, dressed as they usually are. */
export function person(id: CastId, o: Partial<FigureLook> = {}): Figure3 {
  const enemy = id === 'vael' || id === 'corvane' || id === 'tessaly';
  const f = new Figure3({ look: castOf(id).look, outfit: enemy || id === 'maro' || id === 'ilma' || id === 'adeyemi' ? 'coat' : 'uniform', arm: 'none', soft: isSoft(id), cape: enemy ? shade(castOf(id).look.trim, -0.2) : id === 'maro' ? '#27366e' : undefined, ...o });
  if (id === 'pip') f.root.scale.setScalar(0.72);
  if (id === 'ilma') f.root.add(glowSprite('#8fd8ff', 260, 0.35).translateY(70));
  return f;
}
