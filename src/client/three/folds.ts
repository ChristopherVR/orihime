import * as THREE from 'three';
import type { StageId } from '../../sim/stages.ts';
import { WORLDS, clouds, drawSky, stars, wash } from '../art/sky.ts';
import { world } from '../art/worlds.ts';
import type { FilmSet } from './stages.ts';
import { orihime } from './ships.ts';
import { dice, glowTexture, type V3 } from './toon.ts';
import { ease, screens } from './war.ts';

const { PI, sin, cos, min, max, hypot, exp } = Math;
const [GOLD, ICE] = ['#ffc870', '#8fe6ff'];

/** Lit threads in one draw call: each is a run of points that `at` moves every drawing. */
function threads(s: FilmSet, n: number, steps: number, color: (i: number) => string, k: number, at: (i: number, u: number, t: number, p: number, out: THREE.Vector3) => void): THREE.LineSegments {
  const pos = new Float32Array(n * steps * 6);
  const col = new Float32Array(n * steps * 6);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.set(color(i)).multiplyScalar(k);
    for (let q = 0; q < steps * 2; q++) col.set([c.r, c.g, c.b], (i * steps * 2 + q) * 3);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.frustumCulled = false;
  s.scene.add(m);
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  s.tick((beat) => {
    for (let i = 0; i < n; i++) {
      at(i, 0, beat.t, beat.k, a);
      for (let q = 0; q < steps; q++) {
        at(i, (q + 1) / steps, beat.t, beat.k, b);
        const o = (i * steps + q) * 6;
        pos.set([a.x, a.y, a.z, b.x, b.y, b.z], o);
        a.copy(b);
      }
    }
    g.getAttribute('position').needsUpdate = true;
  });
  return m;
}

/** Space drawn as cloth: a grid that `lift` bends. Lines run both ways, gold across and pale blue along. */
function cloth(s: FilmSet, size: V3, n: number, lift: (x: number, z: number, t: number, k: number) => number, at: V3 = [0, 0, 0], glow = 0.7): THREE.LineSegments {
  return threads(s, n * 2, 44, (i) => (i < n ? ICE : GOLD), glow, (i, u, t, k, out) => {
    const [a, b] = [((i % n) / (n - 1) - 0.5) * 2, (u - 0.5) * 2];
    const [x, z] = i < n ? [b * size[0], a * size[2]] : [a * size[0], b * size[2]];
    out.set(at[0] + x, at[1] + lift(x, z, t, k), at[2] + z);
  });
}

const night = (s: FilmSet, reach = 900) => s.light('#fff0d8', 1.9, '#7a98ff', '#2a2456', 1, [-0.5, 0.8, 0.7], { rim: '#9fd8ff', shade: '#12145a', reach });
const deep = (s: FilmSet) => s.backdrop((c, w, h) => { wash(c, w, h, ['#03040e', '#0c1234', '#05050f']); stars(c, w, h, 460, 23); clouds(c, w, h, ['#23408a', '#3a2a7a'], 14, 6, 0.14); });

/** Before a jump: the loom gathers speed and the cloth of space begins to draw in ahead of the bow. */
export function away(s: FilmSet): void {
  deep(night(s));
  s.craft(orihime(), -70, 6, 0, 0.42, 1.6, (b) => ({ thrust: 0.7 + b.k * 0.5, loom: ease(b.k * 1.1) * 0.55 }));
  cloth(s, [1100, 0, 900], 34, (x, z, t, k) => -120 + sin(x * 0.008 + t) * 5 + ease(k) * 190 * exp(-((x - 420) ** 2 + (z + 210) ** 2) / 42000), [0, 0, 0], 0.3);
  const lit = s.flare(ICE, 90, 420, 50, -210);
  s.tick((b) => lit(ease(b.k) * 0.8));
  s.drift(120, [2200, 800, 900], 5, '#cfe0ff', [-70, 0, 0]);
  s.cam([-300, 60, 640], [-150, 40, 560], [30, 10, 0], [60, 16, 0], 36);
}

/** Close on the rings as the shuttles catch. */
export function rings(s: FilmSet): void {
  deep(night(s, 700));
  const M = 5;
  s.craft(orihime(), 330, -10, 0, 0.62, M, (b) => ({ thrust: 1, loom: 0.4 + ease(b.k) * 0.6 }));
  // Threads thrown aft from the shuttles, gathering on a point
  const eye = new THREE.Vector3(-84 * M, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.62).add(new THREE.Vector3(330, -5, 0));
  const back = new THREE.Vector3(-1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.62);
  const side = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.62);
  threads(s, 48, 18, (i) => (i % 3 ? ICE : GOLD), 1.1, (i, u, t, k, out) => {
    const a = (i / 48) * PI * 2 + t * (1.4 + k * 5) + u * 1.6;
    const r = 45 * M * (1 - u * 0.86);
    out.copy(eye).addScaledVector(back, u * 520 * ease(k * 2.4)).addScaledVector(side, sin(a) * r);
    out.y += cos(a) * r;
  });
  s.cam([-300, 90, 760], [-200, 30, 640], [10, 20, 60], [-20, 10, 120], 40);
}

/** From behind the crew: silhouettes at the windows while the way opens. */
export function windows(s: FilmSet): void {
  s.light('#8fd0ff', 0.9, '#4a6ac8', '#140e28', 0.5, [0, 0.5, -1], { rim: '#a8ecff', shade: '#060c3a' }).floor('#10162c');
  s.backdrop((c, w, h) => { wash(c, w, h, ['#04050f', '#101a48', '#060612']); stars(c, w, h, 380, 31); });
  s.make('windowframes', (k) => {
    k.box(900, 74, 30, '#1c2440', { at: [0, 40, -210], r: 3 }).box(900, 60, 40, '#1c2440', { at: [0, 292, -200], r: 3 });
    for (let i = -3; i <= 3; i++) k.slab([[-7, 0], [-7, 210], [7, 210], [7, 0]], 26, '#2a3558', { at: [i * 128, 70, -208], bevel: 2 });
    for (let i = 0; i < 30; i++) k.box(5, 2.4, 3, i % 4 ? '#ffb45a' : '#ff6a4a', { at: [(i - 14.5) * 27, 78, -192], glow: 1.3, r: 0 });
  });
  const hole = s.flare(ICE, 330, 0, 170, -900);
  threads(s, 64, 20, (i) => (i % 3 ? ICE : GOLD), 0.8, (i, u, t, k, out) => {
    const a = (i / 64) * PI * 2 + u * (0.6 + k * 1.6) + t * 0.2;
    const r = 30 + (1 - u) * 1500;
    out.set(cos(a) * r, 170 + sin(a) * r * 0.7, -900 - exp(-r / 260) * 500 * k);
  });
  s.tick((b) => { hole(0.12 + ease(b.k) ** 2 * 1.5); s.lights.sun.intensity = 0.7 + b.k * 2; });
  for (const [id, x, z, y] of [['maro', 0, 40, 22], ['kaito', -170, -70, 0], ['mira', 170, -70, 0], ['juno', -300, -60, 0], ['pip', 300, -60, 0]] as const) s.actor(id, x, z, PI / 2, id === 'maro' ? 'command' : 'idle', {}, y);
  s.make('stand', (k) => k.lathe([[90, 0], [84, 21], [0, 22]], '#222c4c', { n: 10 }), 0, 0, 40);
  screens(s, [{ at: [-226, 100, -186], w: 90, h: 46, rot: [-0.5, 0, 0] }, { at: [-96, 100, -186], w: 90, h: 46, rot: [-0.5, 0, 0], color: GOLD }, { at: [96, 100, -186], w: 90, h: 46, rot: [-0.5, 0, 0] }, { at: [226, 100, -186], w: 90, h: 46, rot: [-0.5, 0, 0], color: GOLD }], 0.8);
  s.cam([-60, 150, 420], [0, 158, 330], [0, 150, -200], [0, 160, -200], 44);
}

/** Head-on: she runs at the fold, and through the camera. */
export function bow(s: FilmSet): void {
  deep(night(s));
  const ship = s.craft(orihime(), 0, 0, 0, -PI / 2 + 0.16, 1.7, { thrust: 1.4, loom: 1, power: 0 });
  s.tick((b) => { ship.position.set(-46 + b.k * 34, -16, -760 + ease(b.k * 0.9) ** 2 * 1150); ship.rotation.z = sin(b.t * 0.8) * 0.05; });
  threads(s, 90, 22, (i) => (i % 4 ? ICE : GOLD), 1, (i, u, t, k, out) => {
    const a = (i / 90) * PI * 2 + t * 0.35 + u * 0.5;
    const r = 60 + (1 - u) * 900 * (1 - k * 0.4);
    out.set(cos(a) * r, sin(a) * r * 0.8, 420 - u * (300 + k * 900));
  });
  s.drift(200, [1600, 1000, 1800], 8, '#dff2ff', [0, 0, 900]);
  s.jolt(1.2, 0.5).jolt(2.2, 1).cam([110, 26, 520], [60, 12, 470], [0, 4, 0], [0, 0, 0], 42);
}

/** Inside the stitch: a sleeve of cloth, warp and weft, with the ship as the needle. */
export function weave(s: FilmSet): void {
  s.light('#dff4ff', 1.7, '#8f8cff', '#4a2a7a', 1.25, [-0.3, 0.7, 0.8], { rim: '#c8f4ff', shade: '#1c0e6a' });
  s.backdrop((c, w, h) => { wash(c, w, h, ['#060420', '#1c1258', '#070420']); clouds(c, w, h, ['#4a3aff', '#2ac0ff', '#ff9a5a'], 22, 4, 0.13); });
  const ship = s.craft(orihime(), 0, 0, 0, PI / 2 + 0.1, 1.15, { thrust: 1.4, loom: 1 });
  s.tick((b) => { ship.position.set(sin(b.t * 1.3) * 12, sin(b.t * 1.9) * 8 - 6, 190 - ease(b.k) * 420); ship.rotation.z = sin(b.t * 1.1) * 0.09; });
  const [LONG, N] = [3600, 36];
  // The sleeve wanders, so the way ahead bends out of sight.
  const bend = (z: number, t: number) => [sin(z * 0.0014 + t * 1.2) * 190 * min(1, max(0, 300 - z) / 1400), cos(z * 0.0011 + t * 0.9) * 120 * min(1, max(0, 300 - z) / 1400)] as const;
  threads(s, N, 60, (i) => (i % 3 ? ICE : '#a88cff'), 0.75, (i, u, t, _k, out) => {
    const z = 700 - u * LONG;
    const a = (i / N) * PI * 2 + z * 0.0006 + t * 0.25;
    const r = 235 + sin(z * 0.02 + i * PI - t * 26) * 9;
    const [x, y] = bend(z, t);
    out.set(cos(a) * r + x, sin(a) * r + y, z);
  });
  threads(s, 46, 108, (i) => (i % 5 ? GOLD : '#ffffff'), 0.85, (i, u, t, _k, out) => {
    const z = 700 - ((((i / 46) * LONG - t * 1500) % LONG) + LONG) % LONG;
    const a = u * PI * 2;
    // Over one thread and under the next
    const r = 235 + sin(a * (N / 2) + i * PI) * 10;
    const [x, y] = bend(z, t);
    out.set(cos(a) * r + x, sin(a) * r + y, z);
  });
  const end = s.flare('#e8f8ff', 260, 0, 0, -2800);
  s.tick((b) => end(0.5 + ease(b.k) ** 3 * 9));
  s.drift(260, [900, 700, 3400], 8, '#e8f4ff', [0, 0, 1500]);
  s.jolt(0, 1.2).cam([130, 84, 720], [36, 40, 540], [0, 0, -200], [0, 0, -700], 46);
}

/** Where each mission is, as first seen from space. */
function place(c: CanvasRenderingContext2D, w: number, h: number, to: StageId): void {
  const sky = (a: string, b: string, cloud: string[], seed: number) => { wash(c, w, h, [a, b, a]); stars(c, w, h, 420, seed); clouds(c, w, h, cloud, 20, seed, 0.15); };
  switch (to) {
    case 'jupiter': case 'penelope':
      sky('#0a0610', '#2a1424', ['#6a2f3c', '#3a1a3a'], 5);
      return world(c, w * 0.76, h * 0.6, h * 0.66, { ...WORLDS.jupiter, light: -2.6 });
    case 'mars': case 'box':
      sky('#0a0508', '#241018', ['#5a2430', '#2a1a3a'], 8);
      return world(c, w * 0.76, h * 0.72, h * 0.7, WORLDS.mars);
    case 'nightforge':
      sky('#040410', '#160e30', ['#3a1a5a', '#5a2a1a'], 6);
      return world(c, w * 0.78, h * 0.86, h * 0.66, { ...WORLDS.forge, light: -2.2 });
    case 'kharis':
      sky('#0a0a24', '#3a2a5a', ['#c08ab0', '#5a6ac8'], 12);
      return world(c, w * 0.76, h * 0.7, h * 0.6, WORLDS.kharis);
    case 'reef': return drawSky(c, w, h, 'reef');
    case 'choir': return drawSky(c, w, h, 'nebula');
    case 'vault': return drawSky(c, w, h, 'comet');
    case 'gate': return drawSky(c, w, h, 'rim');
    default:
      sky('#04050f', '#101a44', ['#23408a'], 7);
      return world(c, w * 0.76, h * 0.76, h * 0.7, { ...WORLDS.earth, light: -2.2 });
  }
}

/** Out the other side: the cloth splits like a seam, and she comes through trailing thread. */
export const arrive = (to: StageId) => (s: FilmSet): void => {
  night(s, 1100).backdrop((c, w, h) => place(c, w, h, to));
  const SEAM: V3 = [-420, 20, -120];
  const ship = s.craft(orihime(), 0, 0, 0, 0.26, 1.75, (b) => ({ thrust: max(0.35, 1.4 - b.t * 0.3), loom: max(0, 0.9 - b.t * 0.4) }));
  s.tick((b) => { const u = 1 - exp(-b.t * 1.15); ship.position.set(-900 + u * 960, 4, 40 - u * 40); ship.visible = b.t > 0.16; });
  // The seam: a needle's eye of light that closes behind her
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTexture('dot'), color: new THREE.Color(ICE).multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  s.add(seam, ...(SEAM as [number, number, number]));
  const lit = s.flare('#cff4ff', 420, SEAM[0], SEAM[1], SEAM[2]);
  s.tick((b) => {
    const open = ease(b.t * 5) * max(0, 1 - max(0, b.t - 0.5) * 0.55);
    seam.scale.set(max(0.01, 170 * open), 1300 * max(0.02, open), 1);
    lit(max(0, 1.7 - b.t * 1.1));
  });
  const d = dice(12);
  const loose = Array.from({ length: 54 }, () => ({ a: d() * PI * 2, r: 20 + d() * 74, k: 0.4 + d() * 0.8, w: d() * 6 }));
  // Threads still caught on her hull: they stretch, snap, and fall slack.
  threads(s, 54, 16, (i) => (i % 3 ? ICE : GOLD), 1, (i, u, t, _k, out) => {
    const q = loose[i]!;
    const snap = max(0, t - 0.8 - q.k);
    const [x, y, z] = [ship.position.x + 60 - q.k * 210, cos(q.a) * q.r * 0.8, sin(q.a) * q.r * 0.5];
    const far = u * max(0, 1 - snap * 0.7);
    out.set(x + (SEAM[0] - x) * far, y + (SEAM[1] - y) * far + sin(u * 7 + t * 5 + q.w) * snap * 26, z + (SEAM[2] - z) * far);
    if (snap > 1.4) out.set(x, y, z);
  });
  const motes = Array.from({ length: 70 }, () => ({ g: s.glow(d() < 0.3 ? GOLD : '#d8f6ff', 9, 1.7, 0, 0, 0), p: [(d() - 0.5) * 520, (d() - 0.5) * 150, (d() - 0.5) * 130] as V3, k: d() }));
  s.tick((b) => motes.forEach((m) => { m.g.visible = b.t > 0.5; m.g.position.set(ship.position.x + m.p[0] - b.t * 50 * m.k, m.p[1] * (1 + b.t * 0.24), m.p[2] * (1 + b.t * 0.2)); m.g.scale.setScalar(max(0.01, 10 - b.t * 1.7 * (0.5 + m.k)) * (0.6 + hypot(sin(b.t * 9 + m.k * 30)) * 0.6)); }));
  s.drift(120, [2400, 900, 900], 5, '#dfe8ff', [-50, 0, 0]);
  s.jolt(0.1, 1.8).cam([-330, -20, 620], [-90, 40, 740], [-170, 10, 0], [70, 16, 0], 38);
};
