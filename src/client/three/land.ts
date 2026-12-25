import * as THREE from 'three';
import type { StageId, Theme } from '../../sim/stages.ts';
import type { Shape } from '../../sim/zone.ts';
import { magpie, orihime } from './ships.ts';
import { Kit, Skin, dice, part, shade, type V3 } from './toon.ts';

const { PI, sin, cos, min, max, hypot, floor } = Math;

/** Country round a mission: the ground carries on past the edge of the floor and climbs into cliffs. */
interface Lie {
  /** How high it stands `gap` units from the nearest floor; `q` and `w` are broad and fine noise, 0..1. */
  rise: (gap: number, q: number, w: number) => number;
  colors: [low: string, high: string, bands: string];
  /** Height of one band of rock, in units; 0 for none. */
  band: number;
  flat: boolean;
}
const step = (a: number, b: number, x: number) => { const u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Cut a slope into shelves. */
const shelf = (h: number, s: number) => (floor(h / s) + step(0.62, 1, h / s - floor(h / s))) * s;
const LIES: Partial<Record<Theme, Lie>> = {
  mars: { rise: (g, q, w) => shelf(step(20, 900, g) * (260 + q * 460) + step(0, 46, g) * 44 + w * 26, 74) + w * 14, colors: ['#8c3c2a', '#e08a58', '#6e2a2c'], band: 37, flat: true },
  ice: { rise: (g, q, w) => step(0, 60, g) * 34 + step(120, 900, g) * q * 190 + w * 30, colors: ['#7f9cc8', '#eaf3fb', '#b9d0ea'], band: 0, flat: false },
  glass: { rise: (g, q, w) => step(20, 800, g) * (60 + q * 300) + w * 34, colors: ['#b98aa0', '#f6e2cc', '#caa0b8'], band: 60, flat: true },
};
export const hasLand = (t: Theme) => !!LIES[t];

const hash = (x: number, y: number) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
function noise(x: number, y: number): number {
  const [i, j] = [floor(x), floor(y)];
  const [u, v] = [x - i, y - j].map((q) => q * q * (3 - 2 * q)) as [number, number];
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

/** Height of the land at a spot. It never climbs high enough to stand between the camera and a floor behind it. */
export function landscape(theme: Theme, all: Shape[]): (x: number, y: number) => number {
  const lie = LIES[theme]!;
  const boxes = all.map((s) => (s.kind === 'rect' ? s : { x0: s.x - s.r, x1: s.x + s.r, y0: s.y - s.r, y1: s.y + s.r }));
  return (x, y) => {
    let gap = Infinity;
    let room = Infinity;
    all.forEach((s, i) => {
      const b = boxes[i]!;
      const d = s.kind === 'rect' ? hypot(max(b.x0 - x, 0, x - b.x1), max(b.y0 - y, 0, y - b.y1)) : max(0, hypot(x - s.x, y - s.y) - s.r);
      gap = min(gap, d);
      if (x > b.x0 - 90 && x < b.x1 + 90 && y > b.y0) room = min(room, max(0, y - b.y1));
    });
    if (gap <= 0) return -14;
    const h = lie.rise(gap, noise(x * 0.0016 + 3, y * 0.0016 + 8), noise(x * 0.009, y * 0.009) * 0.65 + noise(x * 0.031, y * 0.031) * 0.35);
    return -8 + step(0, 34, gap) * min(h, 10 + room * 0.8);
  };
}

export function ground(theme: Theme, all: Shape[], at: (x: number, y: number) => number): THREE.Mesh {
  const lie = LIES[theme]!;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of all) {
    const b = s.kind === 'rect' ? s : { x0: s.x - s.r, x1: s.x + s.r, y0: s.y - s.r, y1: s.y + s.r };
    [x0, y0, x1, y1] = [min(x0, b.x0), min(y0, b.y0), max(x1, b.x1), max(y1, b.y1)];
  }
  [x0, x1, y0, y1] = [x0 - 2100, x1 + 2100, y0 - 2300, y1 + 1100];
  const cell = 52;
  const [nx, ny] = [Math.ceil((x1 - x0) / cell), Math.ceil((y1 - y0) / cell)];
  let g: THREE.BufferGeometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0, nx, ny).rotateX(-PI / 2).translate((x0 + x1) / 2, 0, (y0 + y1) / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    // Nudge the grid so no edge of rock runs dead straight
    const [x, z] = [p.getX(i), p.getZ(i)];
    const [jx, jz] = [x + (hash(x, z) - 0.5) * cell * 0.6, z + (hash(z, x) - 0.5) * cell * 0.6];
    p.setXYZ(i, jx, at(jx, jz), jz);
  }
  if (lie.flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  const mat = new THREE.MeshToonMaterial();
  const [low, high, bands] = lie.colors.map((c) => new THREE.Color(c));
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uLow: { value: low }, uHigh: { value: high }, uBands: { value: bands }, uBand: { value: lie.band } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;\nvUp = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      uniform vec3 uLow, uHigh, uBands; uniform float uBand; varying vec3 vAt; varying vec3 vUp;
      float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      float top = smoothstep(0.5, 0.78, normalize(vUp).y);
      // Brushwork: long strokes on the flat, layers in the cliff
      float stroke = nn(vAt.xz * vec2(0.006, 0.021)) * 0.6 + nn(vAt.xz * vec2(0.02, 0.07)) * 0.4;
      vec3 flatland = mix(uHigh, mix(uLow, uHigh, 0.55), step(0.56, stroke) * 0.55 + step(0.7, stroke) * 0.45);
      vec3 cliff = mix(uLow, uHigh, 0.22 + 0.16 * step(0.5, nn(vAt.xz * 0.03 + vAt.y * 0.02)));
      if (uBand > 0.0) {
        float layer = vAt.y / uBand + nn(vAt.xz * 0.004) * 1.4;
        cliff = mix(cliff, uBands, step(0.55, fract(layer)) * 0.75);
        cliff *= 0.86 + 0.28 * hh(vec2(floor(layer), 3.0));
        cliff *= 1.0 - 0.3 * step(0.93, fract(layer * 2.0));
      }
      diffuseColor.rgb = mix(cliff, flatland, top);`);
  };
  mat.customProgramCacheKey = () => `land:${theme}`;
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.userData.own = true;
  return m;
}

// ---------------------------------------------------------------- landmarks

const SNOW = '#e8f2fb';
const RUST = '#8a4a3c';

/** A freighter that never left: hull locked in the ice, holds open, snow a yard deep. */
const freighter = (k: Kit) => {
  k.loft([[-430, 60, -70, 60, 3], [-380, 84, -90, 62, 3.4], [300, 84, -90, 64, 3.4], [400, 46, -90, 84, 2], [470, 5, -40, 104, 1.6]], '#39465e', { n: 26 });
  k.loft([[-432, 62, -92, -34, 3], [-380, 86, -92, -34, 3.4], [300, 86, -92, -34, 3.4], [396, 48, -92, -30, 2]], RUST, { n: 26 });
  k.box(640, 10, 150, SNOW, { at: [-50, 66, 0], r: 4 });
  k.slab([[-60, 0], [-60, 150], [30, 150], [44, 96], [60, 0]], 146, '#8d9ab2', { at: [-330, 66, 0], bevel: 4 });
  k.box(98, 12, 170, SNOW, { at: [-344, 222, 0], r: 5 });
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) k.box(3, 16, 14, j === 1 && i === 2 ? '#ffd98a' : '#1e2a40', { at: [-282 + j * -4, 176 - j * 34, -52 + i * 21], r: 0, rot: [0, 0, 0.22], ...(j === 1 && i === 2 ? { glow: 1.6 } : {}) });
  k.tube(24, 30, 110, '#6a3a38', { at: [-392, 240, 0], n: 16 });
  for (const x of [-190, -20, 150]) {
    k.box(110, 14, 110, '#5a6884', { at: [x, 74, 0], r: 3 });
    k.limb([x + 78, 66, 0], [x + 78, 210, 0], 7, 5, '#c89a3c').limb([x + 78, 200, 0], [x + 6, 146, 46], 4, 3, '#c89a3c').limb([x + 78, 200, 0], [x + 150, 146, -46], 4, 3, '#c89a3c');
  }
  for (const [x, z, h] of [[-120, 88, 40], [60, 90, 62], [230, 82, 34], [330, 60, 50]] as const) k.tube(0, 7, h, '#cfe6fa', { at: [x, 58 - h / 2, z], n: 6, gloss: 0.8, mirror: true });
};
/** Dockside gantry crane. */
const gantry = (k: Kit) => {
  for (const x of [-130, 130]) for (const z of [-70, 70]) k.limb([x, 0, z], [x * 0.7, 420, z * 0.7], 15, 11, '#c89a3c');
  for (const y of [120, 250]) for (const z of [-60, 60]) k.box(240 - y * 0.24, 11, 11, '#a87c30', { at: [0, y, z], r: 2 });
  k.box(640, 34, 74, '#d8a840', { at: [70, 432, 0], r: 6 });
  k.box(644, 9, 84, SNOW, { at: [70, 454, 0], r: 3 });
  k.box(84, 74, 90, '#39465e', { at: [-50, 392, 0], r: 6 }).box(4, 30, 60, '#ffd98a', { at: [-6, 392, 0], glow: 1.3, r: 0 });
  k.limb([310, 420, 0], [310, 190, 0], 3, 3, '#1e2a40', { bare: true }).box(120, 46, 56, '#b84a3c', { at: [310, 166, 0], r: 4 });
};
const tenement = (k: Kit) => {
  const d = dice(8);
  k.box(260, 520, 170, '#4f6288', { at: [0, 260, 0], r: 4 }).box(150, 330, 200, '#5c709a', { at: [180, 165, 20], r: 4 });
  k.box(276, 18, 186, SNOW, { at: [0, 526, 0], r: 6 }).box(162, 16, 214, SNOW, { at: [180, 336, 20], r: 6 });
  for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { const lit = d() < 0.07; k.box(22, 28, 3, lit ? '#ffd98a' : '#2a3858', { at: [-100 + i * 40, 60 + j * 52, 86], r: 0, bare: true, ...(lit ? { glow: 1.5 } : {}) }); }
  for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) k.box(22, 28, 3, '#2a3858', { at: [138 + i * 42, 60 + j * 54, 121], r: 0, bare: true });
  k.ball(190, 46, 150, SNOW, { at: [40, 0, 60] });
};

/** One of the relay's great ears. */
const dish = (k: Kit) => {
  k.lathe([[96, 0], [70, 40], [44, 60], [38, 250], [54, 262], [0, 264]], '#8a8fa4', { n: 12 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + 0.4; k.limb([cos(a) * 130, 0, sin(a) * 130], [cos(a) * 36, 190, sin(a) * 36], 9, 6, '#5a6078'); }
  k.lathe([[0, 0], [90, 16], [170, 62], [214, 122], [206, 126], [164, 74], [86, 28], [0, 12]], '#d8c8b8', { at: [0, 280, 14], rot: [0.75, 0, 0.2], n: 32, gloss: 0.2 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; k.limb([cos(a) * 120 * 0.9, 318 + sin(a) * 60, 60 + sin(a) * 60], [-30, 420, 150], 4, 3, '#5a6078'); }
  k.ball(17, 17, 17, '#ff6a4a', { at: [-30, 424, 152], glow: 1.6, n: 12 });
  k.box(90, 60, 70, '#a8603c', { at: [110, 30, 40], r: 5 }).box(50, 18, 3, '#ffd98a', { at: [110, 40, 76], glow: 1.2, r: 0 });
};
const dome = (k: Kit) => {
  k.lathe([[190, 0], [196, 30], [186, 40], [176, 90], [130, 142], [60, 168], [0, 172]], '#cdb8a4', { n: 22, gloss: 0.3 });
  for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2; k.limb([cos(a) * 192, 20, sin(a) * 192], [cos(a) * 66, 168, sin(a) * 66], 7, 5, '#7a5a50'); }
  k.box(160, 70, 90, '#b8987c', { at: [0, 35, 200], r: 10 }).box(60, 46, 6, '#2a1c28', { at: [0, 28, 246], r: 4 }).box(64, 5, 8, '#ffb45a', { at: [0, 56, 247], glow: 1.5, r: 0 });
  k.add(new THREE.DodecahedronGeometry(60, 0), '#2a1a22', { at: [90, 118, 80], bare: true });
};
const pipeline = (k: Kit) => {
  for (let i = 0; i < 7; i++) { k.tube(22, 22, 200, i % 3 ? '#a86a48' : '#8a5440', { at: [i * 200 - 600, 58, 0], rot: [0, 0, PI / 2], n: 14 }).torus(24, 5, '#5a4048', { at: [i * 200 - 500, 58, 0], rot: [0, PI / 2, 0], n: 18 }); k.box(16, 60, 60, '#5a4048', { at: [i * 200 - 600, 26, 0], r: 2 }); }
};

type Mark = [build: (k: Kit) => void, name: string, x: number, y: number, turn: number, size: number, sink?: number];
const MARKS: Partial<Record<StageId, Mark[]>> = {
  harbor: [
    [freighter, 'freighter', -790, 960, 1.45, 1.1], [freighter, 'freighter', 1010, 60, 1.72, 1.15], [freighter, 'freighter', 170, -1620, 1.52, 0.95], [freighter, 'freighter', -1080, -2560, 1.62, 1.1], [freighter, 'freighter', 1010, -4050, 1.4, 1.15],
    [gantry, 'gantry', 860, 1290, 0.25, 1], [gantry, 'gantry', -960, 120, 0.5, 0.95], [gantry, 'gantry', 1120, -900, PI - 0.4, 1], [gantry, 'gantry', 1130, -2500, PI - 0.2, 1.1], [gantry, 'gantry', -1010, -3850, 0.3, 1.1], [gantry, 'gantry', 800, -5050, PI - 0.3, 1.05],
    [tenement, 'tenement', 620, -1330, -0.2, 0.7], [tenement, 'tenement', 1560, 900, -0.3, 1.1], [tenement, 'tenement', -1620, 500, 0.3, 1.1], [tenement, 'tenement', -1250, -1500, 0.2, 1], [tenement, 'tenement', 1650, -1700, -0.2, 1.2], [tenement, 'tenement', -1200, -3250, 0.25, 0.9], [tenement, 'tenement', 1300, -3150, -0.2, 0.9], [tenement, 'tenement', -900, -5350, 0.3, 1], [tenement, 'tenement', 1100, -5700, -0.3, 1.2],
  ],
  mars: [
    [dish, 'dish', -870, -1290, 0.5, 1.15], [dish, 'dish', 900, -1720, -0.4, 1.3], [dish, 'dish', -860, -2560, 0.2, 1.5], [dish, 'dish', 40, -3160, 0, 1.4], [dish, 'dish', 1190, -560, 0.1, 1],
    [dome, 'dome', -900, 1420, 0.3, 0.85], [dome, 'dome', 2010, 420, -0.4, 1.1], [dome, 'dome', -2320, 700, 0.3, 1], [dome, 'dome', 760, -2820, 0, 1],
    [pipeline, 'pipeline', -1330, -420, 0.12, 0.9], [pipeline, 'pipeline', 720, 1080, -0.5, 0.62],
  ],
};

/** Everything standing about on the land that belongs to one mission. */
export function landmarks(stage: StageId, at: (x: number, y: number) => number): THREE.Group {
  const root = new THREE.Group();
  const skin = new Skin();
  skin.width.value = 0.0011;
  for (const [build, name, x, y, turn, size] of MARKS[stage] ?? []) {
    const g = part(skin, `mark:${name}`, build);
    // Sit it on the lowest ground under its footprint, so nothing hovers
    const foot = Math.min(...([[0, 0], [120, 0], [-120, 0], [0, 120], [0, -120]] as const).map(([a, b]) => at(x + a, y + b)));
    g.position.set(x, max(0, foot) - 10, y);
    g.rotation.y = turn;
    g.scale.setScalar(size);
    root.add(g);
  }
  const berth = (c: ReturnType<typeof magpie>, p: V3, turn: number, size: number, tilt = 0) => {
    c.pose(0, { thrust: 0, power: 0, aim: 0, limp: true, loom: 0 });
    c.root.position.y = 0;
    c.root.traverse((o) => { if (o instanceof THREE.Sprite) o.visible = false; });
    const g = new THREE.Group();
    g.add(c.root);
    g.position.set(...(p as [number, number, number]));
    g.rotation.set(0, turn, tilt);
    g.scale.setScalar(size);
    root.add(g);
  };
  // She put down where there was room, and her crew walked from there
  if (stage === 'mars') berth(magpie(), [850, 74 + max(at(760, 1400), at(940, 1540)), 1450], 2.6, 2.5, 0.03);
  // What the whole mission is a walk towards: a bow the size of a street, coming out of the ice
  if (stage === 'harbor') berth(orihime(), [0, 100, -6040], -PI / 2, 5.2);
  return root;
}
/** Loose drifts against the feet of the walls. */
export const drift = (color: string) => (k: Kit) => k.ball(90, 20, 46, color).ball(54, 15, 34, shade(color, -0.05), { at: [58, 0, 18] });
