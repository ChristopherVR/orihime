import * as THREE from 'three';
import { bridgeFloor } from './bridgeFloor.ts';
import { BRIDGE, COMMAND, HATCH, NAVIGATION, RELAY, STEPS, onDeck } from '../../sim/bridge.ts';
import { reliefDesk, routeLever } from './reliefDesk.ts';
import { wardroomLeaf } from './wardroom.ts';
import type { StageDef } from '../../sim/stages.ts';
import { inside, type Shape } from '../../sim/zone.ts';
import type { CastId } from '../../story/cast.ts';
import { spindle } from './lys.ts';
import { pen, type Ctx } from '../art/ink.ts';
import type { Anim, Figure3 } from './people.ts';
import type { Piece } from './props.ts';
import { cable, paint, rack, rail, seat, station } from './scenery.ts';
import { wing } from './ships.ts';
import { names, plaque, vigil } from './honours.ts';
import { Kit, Skin, dice, glowTexture, part, shade, type Put, type V3 } from './toon.ts';

/**
 * Inside the Orihime: the ship as a cutaway model you can walk about in. Rooms stand open to the camera, which looks
 * north and down, so the wall at the back of a room is tall, side walls fall away toward the viewer and the near side
 * is only a kerb. Between the rooms you see her hull, and past that, space.
 *
 * Where things stand is `STAGES.orihime`; this file only draws it. Everything that does not move is one mesh per room,
 * and every lamp, screen, wisp of steam and painted sign in the ship shares one mesh with its own kind.
 */
const { PI, sin, cos, abs, max, min, hypot } = Math;
const [BRASS, RED, CREAM, WOOD] = ['#d9a94e', '#c23b32', '#e9e2d0', '#84512f'];
const [WARM, COOL, TEAL, VIOLET] = ['#ffcf8a', '#8fc0ff', '#6fe8ff', '#b88aff'];
/** Height of a back wall, how far the ship goes on below the deck, and the tilt that faces the camera. */
const [TALL, SINK, FACE] = [172, 118, -0.87];

// ---------------------------------------------------------------- light, glass and lettering: one mesh for the whole ship each

const NOISE = 'float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }';
/** Cards that share a shader. `extra` numbers per card reach it as vec4s called a and b. */
class Cards {
  private readonly pos: number[] = [];
  private readonly uv: number[] = [];
  private readonly a: number[] = [];
  private readonly b: number[] = [];
  add(at: V3, rot: V3, w: number, h: number, a: number[], b: number[], uv: [number, number, number, number] = [0, 0, 1, 1]): void {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')), new THREE.Vector3(w, h, 1));
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      const p = new THREE.Vector3(x - 0.5, y - 0.5, 0).applyMatrix4(m);
      this.pos.push(p.x, p.y, p.z);
      this.uv.push(uv[0] + (uv[2] - uv[0]) * x, uv[1] + (uv[3] - uv[1]) * y);
      this.a.push(...a);
      this.b.push(...b);
    }
  }
  mesh(mat: THREE.Material, order: number): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    for (const [name, list, n] of [['position', this.pos, 3], ['uv', this.uv, 2], ['a', this.a, 4], ['b', this.b, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = order;
    m.frustumCulled = false;
    return m;
  }
}
const clock = { value: 0 };
const cardMaterial = (fragment: string, add: boolean, vertex = '') => new THREE.ShaderMaterial({
  uniforms: { uT: clock }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
  vertexShader: `attribute vec4 a, b; uniform float uT; varying vec2 vUv; varying vec4 vA, vB; ${NOISE} void main() { vUv = uv; vA = a; vB = b; vec3 p = position; ${vertex} gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform float uT; varying vec2 vUv; varying vec4 vA, vB; ${NOISE} void main() { ${fragment} }`,
});

/** How a light behaves: [depth, speed, phase, kind], kind 0 breathes, 1 blinks, 2 burns like a flame, 3 is a chasing light. */
type Beat = [number, number, number, number];
const STILL: Beat = [0, 0, 0, 0];
const lightMaterial = () => cardMaterial(`
  vec2 q = vUv * 2.0 - 1.0;
  float r = length(q);
  float k = vA.w < 0.5 ? pow(max(0.0, 1.0 - r), 2.0) + 0.6 * pow(max(0.0, 1.0 - r * 3.2), 2.0)
    : vA.w < 1.5 ? smoothstep(1.0, 0.72, abs(q.x)) * smoothstep(1.0, 0.72, abs(q.y))
    : vA.w < 2.5 ? smoothstep(1.0, 0.6, abs(q.x)) * pow(clamp(vUv.y, 0.0, 1.0), 1.4)
    : smoothstep(1.0, 0.96, r) * (0.3 + 0.7 * smoothstep(0.7, 1.0, r));
  float w = sin(uT * vB.y + vB.z);
  float beat = vB.w < 0.5 ? 1.0 - vB.x * (0.5 - 0.5 * w) : vB.w < 1.5 ? 1.0 - vB.x * step(0.0, w) : vB.w < 2.5 ? 1.0 - vB.x * (0.5 + 0.3 * w + 0.2 * sin(uT * vB.y * 2.7 + vB.z * 3.0)) : 1.0 - vB.x + vB.x * pow(max(0.0, w), 6.0);
  gl_FragColor = vec4(vA.rgb * k * beat, 1.0);`, true);

/** Screens draw themselves: 0 scrolling text, 1 a trace, 2 a sweep, 3 bars, 4 a chart with a course on it. */
const screenMaterial = () => cardMaterial(`
  vec2 q = vUv;
  float t = uT + vB.y * 7.0;
  float k = 0.0;
  float cols = vB.z;
  float rows = vB.w;
  if (vB.x < 0.5) { float up = floor(t * 1.6); vec2 c = floor(vec2(q.x * cols, q.y * rows - 0.0)); float id = c.y - up; float len = 0.3 + 0.65 * h1(vec2(id, vB.y)); k = step(0.32, fract(q.y * rows)) * step(q.x, len) * step(0.26, h1(vec2(c.x, id + vB.y))) * 0.8; }
  else if (vB.x < 1.5) { float x = q.x * 9.0 - t * 2.0; float beat = pow(max(0.0, sin(x)), 18.0) * 0.55 - pow(max(0.0, sin(x + 0.5)), 24.0) * 0.25; k = smoothstep(0.07, 0.02, abs(q.y - 0.42 - beat)) + 0.14 * step(0.92, fract(q.x * 8.0)) + 0.14 * step(0.9, fract(q.y * 6.0)); }
  else if (vB.x < 2.5) { vec2 d = (q - 0.5) * vec2(rows, 1.0); float r = length(d) * 2.0; float an = fract((atan(d.y, d.x) + t * 1.4) / 6.2832); k = step(r, 0.92) * (0.14 + 0.5 * pow(an, 5.0)) + smoothstep(0.03, 0.01, abs(r - 0.9)) + 0.6 * smoothstep(0.025, 0.01, abs(r - 0.5)) + smoothstep(0.07, 0.04, length(d - vec2(0.16, 0.12))) * pow(an, 2.0); }
  else if (vB.x < 3.5) { float c = floor(q.x * cols); float tall = 0.25 + 0.6 * abs(sin(t * (0.6 + h1(vec2(c, 2.0))) + c * 1.7)); k = step(0.24, fract(q.x * cols)) * step(q.y, tall) * step(0.24, fract(q.y * rows)) * 0.9; }
  else { vec2 c = floor(q * vec2(cols, rows)); float star = step(0.9, h1(c + vB.y)); k = star * smoothstep(0.5, 0.2, length(fract(q * vec2(cols, rows)) - 0.5)) + smoothstep(0.02, 0.008, abs(q.y - 0.3 - q.x * 0.4 - 0.12 * sin(q.x * 5.0))) * step(0.5, fract(q.x * 14.0 - t * 0.6)); }
  float rim = step(0.03, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)));
  gl_FragColor = vec4(vA.rgb * (0.16 + k * rim * 1.25 + 0.05 * step(0.5, fract(q.y * 40.0 - uT * 3.0))) * vA.w, 1.0);`, false);

/** Steam: each card is a puff that rises from its place, swells and is gone. a: colour, strength. b: rise, speed, phase, drift. */
const steamMaterial = () => cardMaterial(`
  vec2 q = vUv * 2.0 - 1.0;
  float u = fract(uT * vB.y + vB.z);
  float an = atan(q.y, q.x);
  float edge = 0.74 + 0.1 * abs(sin(an * 3.0 + vB.z * 40.0)) + 0.05 * abs(sin(an * 5.0 - vB.z * 17.0));
  float r = length(q);
  gl_FragColor = vec4(vA.rgb * (r < edge * 0.62 ? 1.0 : 0.82), step(r, edge) * vA.w * smoothstep(0.0, 0.15, u) * (1.0 - u) * (1.0 - u));`, false, `
  float u = fract(uT * b.y + b.z);
  vec2 q = (uv - 0.5) * (0.35 + u * 1.5) * 60.0;
  p += vec3(q.x + b.w * u + sin(uT * 0.9 + b.z * 30.0) * 9.0 * u, q.y * 0.65 + b.x * u, -q.y * 0.76);`);

// ---------------------------------------------------------------- painted surfaces

const grain = (c: Ctx, r: () => number, n: number, light: string, dark: string) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? light : dark; c.fillRect(r() * 512, r() * 512, 10 + r() * 60, 1 + r() * 2); } };
/** Decks, 512 pixels to 256 units. */
const DECKS: Record<string, (c: Ctx, r: () => number) => void> = {
  steel: (c, r) => plates(c, r, '#58648a', 256, 128),
  shop: (c, r) => { plates(c, r, '#545a72', 256, 256); for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(20,16,30,${0.08 + r() * 0.12})`; c.beginPath(); c.ellipse(r() * 512, r() * 512, 14 + r() * 50, 8 + r() * 30, r() * 3, 0, 7); c.fill(); } },
  navy: (c, r) => plates(c, r, '#38446f', 512, 256, '#d9a94e'),
  pad: (c, r) => plates(c, r, '#5d6988', 512, 512),
  wood: (c, r) => {
    for (let j = 0; j < 8; j++) {
      let x = -r() * 300;
      while (x < 512) { const w = 260 + r() * 120; c.fillStyle = ['#9a6a45', '#8f6040', '#a5744c', '#94653f'][Math.floor(r() * 4)]!; c.fillRect(x, j * 64, w, 64); for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(60,26,14,${0.08 + r() * 0.12})`; c.fillRect(x + 6, j * 64 + 6 + r() * 52, w - 12, 1 + r() * 2); } c.fillStyle = 'rgba(38,16,14,.75)'; c.fillRect(x, j * 64, 3, 64); for (const q of [14, 46]) { c.fillStyle = 'rgba(38,16,14,.55)'; c.fillRect(x + 9, j * 64 + q, 5, 5); } x += w; }
      c.fillStyle = 'rgba(38,16,14,.75)'; c.fillRect(0, j * 64, 512, 3.4);
      c.fillStyle = 'rgba(255,226,180,.13)'; c.fillRect(0, j * 64 + 3.4, 512, 2);
    }
  },
  clinic: (c, r) => tiles(c, r, 128, ['#a9c4c0', '#b4cdc8'], 'rgba(60,96,104,.55)'),
  diner: (c, r) => tiles(c, r, 128, ['#c9b48e', '#9c5a44'], 'rgba(60,28,26,.6)'),
  club: (c, r) => { tiles(c, r, 128, ['#34285c', '#2c2150'], 'rgba(150,110,230,.28)'); },
  mat: (c, r) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const up = (i + j) % 2; c.fillStyle = up ? '#76835c' : '#6c7a56'; c.fillRect(i * 256, j * 256, 256, 256); for (let q = 0; q < 42; q++) { c.fillStyle = `rgba(30,40,20,${0.05 + r() * 0.08})`; if (up) c.fillRect(i * 256, j * 256 + q * 6.1, 256, 2); else c.fillRect(i * 256 + q * 6.1, j * 256, 2, 256); } c.fillStyle = '#2f3b3c'; if (up) { c.fillRect(i * 256, j * 256, 256, 9); c.fillRect(i * 256, j * 256 + 247, 256, 9); } else { c.fillRect(i * 256, j * 256, 9, 256); c.fillRect(i * 256 + 247, j * 256, 9, 256); } } },
  loom: (c, r) => plates(c, r, '#3d3a72', 256, 256, '#7a62b8'),
  hull: (c, r) => { plates(c, r, '#2b3558', 256, 128); grain(c, r, 60, 'rgba(255,255,255,.03)', 'rgba(0,0,10,.12)'); },
};
function plates(c: Ctx, r: () => number, base: string, w: number, h: number, inlay?: string): void {
  c.fillStyle = base; c.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += h) for (let x = 0; x < 512; x += w) {
    c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.07})` : `rgba(0,0,20,${r() * 0.12})`;
    c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(8,10,34,.7)'; c.lineWidth = 5; c.strokeRect(x, y, w, h);
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, w - 8, h - 8);
    if (inlay) { c.strokeStyle = inlay; c.globalAlpha = 0.5; c.lineWidth = 3; c.strokeRect(x + 14, y + 14, w - 28, h - 28); c.globalAlpha = 1; }
    else for (const [a, b] of [[14, 14], [w - 18, 14], [14, h - 18], [w - 18, h - 18]] as const) { c.fillStyle = 'rgba(8,10,34,.5)'; c.fillRect(x + a, y + b, 5, 5); }
  }
  grain(c, r, 26, 'rgba(255,255,255,.05)', 'rgba(0,0,20,.08)');
}
function tiles(c: Ctx, r: () => number, size: number, colors: [string, string], seam: string): void {
  for (let y = 0; y < 512; y += size) for (let x = 0; x < 512; x += size) {
    c.fillStyle = colors[(x / size + y / size) % 2]!; c.fillRect(x, y, size, size);
    c.fillStyle = `rgba(20,10,30,${r() * 0.07})`; c.fillRect(x, y, size, size);
    c.strokeStyle = seam; c.lineWidth = 4; c.strokeRect(x, y, size, size);
  }
  grain(c, r, 20, 'rgba(255,255,255,.05)', 'rgba(20,0,30,.05)');
}
const deckMap = (kind: string) => { const t = paint(`quarters:${kind}`, 512, 512, (c) => DECKS[kind]!(c, pen(kind.length * 7 + 3)), true); return t; };

/** Lettering and drawings, all on one sheet. Words first, then eight pictures along the bottom. */
const WORDS = ['BRIDGE', 'SICK BAY', 'MESS', 'FLIGHT DECK', 'AIRLOCK CLUB', 'WORKSHOP', 'LOOM ROOM', 'TRAINING', 'ORIHIME', 'GALLERY', '01', '02', '03', 'KEEP CLEAR','PENELOPE'] as const;
type Word = (typeof WORDS)[number];
const PRINT = { w: 1024, h: 1024, row: 96 };
function printSheet(c: Ctx): void {
  const { w, h, row } = PRINT;
  c.clearRect(0, 0, w, h);
  c.font = "700 92px 'Saira Extra Condensed', 'Arial Narrow', sans-serif";
  c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#fff';
  WORDS.forEach((t, i) => c.fillText(t, (i % 2) * 512 + 256, Math.floor(i / 2) * row + row * 0.54, 490));
  // What the crew's children sent, and what the crew pinned up themselves
  const y = h - 256;
  const wax = (color: string, wide: number, pts: [number, number][]) => { c.strokeStyle = color; c.lineWidth = wide; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); };
  const ring = (color: string, wide: number, a: number, b: number, q: number, fill?: string) => { c.beginPath(); c.arc(a, b, q, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = color; c.lineWidth = wide; c.stroke(); };
  const card = (i: number, color: string) => { const [a, b] = [(i % 8) * 128, y]; c.fillStyle = color; c.fillRect(a + 6, b + 6, 116, 116); return [a, b] as const; };
  let [a, b] = card(0, '#fbf3df');
  ring('#e8862a', 6, a + 40, b + 40, 16, '#ffc83a'); for (let i = 0; i < 8; i++) wax('#e8862a', 5, [[a + 40 + cos(i * 0.785) * 22, b + 40 + sin(i * 0.785) * 22], [a + 40 + cos(i * 0.785) * 31, b + 40 + sin(i * 0.785) * 31]]); wax('#4a9a4a', 7, [[a + 14, b + 104], [a + 60, b + 96], [a + 114, b + 104]]); wax('#3a6ac8', 5, [[a + 74, b + 98], [a + 74, b + 74], [a + 90, b + 60], [a + 106, b + 74], [a + 106, b + 98]]);
  [a, b] = card(1, '#e6f0fb');
  wax('#c23b32', 6, [[a + 18, b + 78], [a + 90, b + 78], [a + 112, b + 62], [a + 90, b + 52], [a + 18, b + 52], [a + 18, b + 78]]); wax('#e0a53c', 6, [[a + 14, b + 58], [a + 4, b + 52]]); wax('#e0a53c', 6, [[a + 14, b + 72], [a + 4, b + 80]]); for (let i = 0; i < 4; i++) ring('#3a6ac8', 4, a + 34 + i * 17, b + 65, 5, '#fff'); wax('#c23b32', 5, [[a + 50, b + 52], [a + 58, b + 32], [a + 74, b + 52]]);
  [a, b] = card(2, '#fde9ea');
  ring('#5a3a2a', 5, a + 44, b + 44, 15, '#e8b88a'); wax('#5a3a2a', 5, [[a + 44, b + 60], [a + 44, b + 94], [a + 34, b + 112]]); wax('#5a3a2a', 5, [[a + 44, b + 94], [a + 54, b + 112]]); ring('#5a3a2a', 5, a + 88, b + 58, 11, '#c08a66'); wax('#5a3a2a', 5, [[a + 88, b + 70], [a + 88, b + 98], [a + 80, b + 112]]); wax('#5a3a2a', 5, [[a + 88, b + 98], [a + 96, b + 112]]); wax('#c23b32', 5, [[a + 44, b + 74], [a + 66, b + 82], [a + 88, b + 80]]);
  [a, b] = card(3, '#f3f0d0');
  ring('#2a2430', 5, a + 62, b + 74, 26, '#4a4658'); wax('#2a2430', 6, [[a + 42, b + 56], [a + 40, b + 34], [a + 56, b + 48]]); wax('#2a2430', 6, [[a + 70, b + 48], [a + 86, b + 34], [a + 84, b + 56]]); ring('#f0c65a', 3, a + 53, b + 70, 4, '#f0c65a'); ring('#f0c65a', 3, a + 72, b + 70, 4, '#f0c65a'); wax('#2a2430', 5, [[a + 88, b + 88], [a + 108, b + 80], [a + 106, b + 60]]);
  [a, b] = card(4, '#223058');
  ring('#f0c65a', 3, a + 64, b + 50, 28); ring('#f0c65a', 2, a + 64, b + 50, 38); wax('#f0c65a', 3, [[a + 22, b + 100], [a + 106, b + 100]]); wax('#8fc0ff', 3, [[a + 34, b + 110], [a + 94, b + 110]]); ring('#fff', 2, a + 64, b + 50, 6, '#fff');
  [a, b] = card(5, '#e8d8b0');
  for (let i = 0; i < 8; i++) wax(i % 3 ? '#4a4040' : '#b03a32', 4, [[a + 18, b + 24 + i * 12], [a + 60 + ((i * 37) % 44), b + 24 + i * 12]]);
  [a, b] = card(6, '#c23b32');
  wax('#fff0d0', 7, [[a + 30, b + 90], [a + 64, b + 26], [a + 98, b + 90], [a + 30, b + 90]]); ring('#fff0d0', 5, a + 64, b + 70, 10);
  [a, b] = card(7, '#d8e8d8');
  wax('#3a7a5a', 5, [[a + 64, b + 108], [a + 64, b + 60]]); for (const [p, q] of [[0, -18], [17, -6], [11, 14], [-11, 14], [-17, -6]] as const) ring('#c8508a', 4, a + 64 + p, b + 46 + q, 9, '#f0a0c0'); ring('#e0a53c', 3, a + 64, b + 46, 7, '#ffd23a');
}
/** Where a word or a picture is on the sheet. */
const wordAt = (t: Word): [number, number, number, number] => { const i = WORDS.indexOf(t); const [x, y] = [(i % 2) / 2, (Math.floor(i / 2) * PRINT.row) / PRINT.h]; return [x, 1 - y - PRINT.row / PRINT.h, x + 0.5, 1 - y]; };
const drawingAt = (i: number): [number, number, number, number] => [(i % 8) / 8, 1 - (PRINT.h - 128) / PRINT.h, ((i % 8) + 1) / 8, 1 - (PRINT.h - 256) / PRINT.h];

// ---------------------------------------------------------------- building

/** Everything the rooms hang their lights and moving parts on. */
type Approach = (players:readonly {x:number;y:number}[])=>number;
class Yard {
  approach:Approach=()=>0;
  readonly root = new THREE.Group();
  readonly ticks: ((t: number) => void)[] = [];
  readonly skin = new Skin();
  readonly lights = new Cards();
  readonly screens = new Cards();
  readonly steam = new Cards();
  readonly prints = new Cards();
  readonly shades = new Cards();
}
const rgb = (hex: string, k: number) => { const c = new THREE.Color(hex).multiplyScalar(k); return [c.r, c.g, c.b]; };

/** A place to build at: shapes are given relative to it, and land in the room's one mesh. */
class Bay extends Kit {
  readonly yard: Yard;
  private readonly to: Kit;
  private readonly m: THREE.Matrix4;
  private readonly yaw: number;
  constructor(yard: Yard, to: Kit, x = 0, z = 0, yaw = 0, y = 0) {
    super();
    [this.yard, this.to, this.yaw] = [yard, to, yaw];
    this.m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
  }
  at(x: number, z: number, yaw = 0, y = 0): Bay {
    const p = this.world([x, y, z]);
    return new Bay(this.yard, this.to, p[0], p[2], this.yaw + yaw, p[1]);
  }
  world(p: V3): V3 {
    const v = new THREE.Vector3(...p).applyMatrix4(this.m);
    return [v.x, v.y, v.z];
  }
  override add(geo: THREE.BufferGeometry, color: string, o: Put = {}): this {
    const s = o.s ?? 1;
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(o.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...((o.rot ?? [0, 0, 0]) as [number, number, number]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)));
    this.to.add(g.applyMatrix4(this.m), color, { gloss: o.gloss, glow: o.glow, bare: o.bare });
    return this;
  }
  /** A square-cut block: most of a ship is made of them. */
  b(w: number, h: number, d: number, color: string, x: number, y: number, z: number, o: Put & { r?: number } = {}): this {
    return this.box(w, h, d, color, { at: [x, y, z], r: 0, ...o });
  }
  /** Paint on the deck. */
  mark(w: number, d: number, color: string, x: number, z: number, turn = 0, y = 0.7): this {
    return this.add(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), color, { at: [x, y, z], rot: [0, turn, 0], bare: true });
  }
  hoop(r0: number, r1: number, color: string, x: number, z: number, y = 0.8, glow = 0, n = 56): this {
    return this.add(new THREE.RingGeometry(r0, r1, n).rotateX(-PI / 2), color, { at: [x, y, z], bare: true, glow: glow || undefined });
  }
  /** A pool of light on the deck. */
  pool(x: number, z: number, w: number, d: number, color: string, k = 0.4, beat: Beat = STILL, kind = 0): this {
    const p = this.world([x, 1.6, z]);
    this.yard.lights.add(p, [-PI / 2, this.yaw, 0], w, d, [...rgb(color, k), kind], beat);
    return this;
  }
  /** The glow round a lamp. */
  halo(x: number, y: number, z: number, size: number, color: string, k = 0.8, beat: Beat = STILL): this {
    this.yard.lights.add(this.world([x, y, z]), [FACE, 0, 0], size, size, [...rgb(color, k), 0], beat);
    return this;
  }
  /** Light washing down a wall that faces the camera. kind 2 fades downward. */
  wash(x: number, y: number, z: number, w: number, h: number, color: string, k = 0.35, beat: Beat = STILL, kind = 2, tilt = 0): this {
    this.yard.lights.add(this.world([x, y, z]), [tilt, this.yaw, 0], w, h, [...rgb(color, k), kind], beat);
    return this;
  }
  /** `kind` as in screenMaterial; `tilt` leans it back. */
  screen(x: number, y: number, z: number, w: number, h: number, color: string, kind: number, tilt = 0, k = 1, yaw = 0): this {
    const rows = kind === 2 ? w / h : kind === 0 ? max(4, Math.round(h / 4.2)) : max(4, Math.round(h / 5));
    this.yard.screens.add(this.world([x, y, z]), [tilt, this.yaw + yaw, 0], w, h, [...rgb(color, 1), k], [kind, (abs(x * 7 + z * 3 + w) % 11) + kind, max(6, Math.round(w / 4)), rows]);
    return this;
  }
  puffs(x: number, y: number, z: number, n: number, rise: number, speed: number, color = '#dfe6ff', k = 0.4, drift = 10): this {
    const p = this.world([x, y, z]);
    for (let i = 0; i < n; i++) this.yard.steam.add(p, [0, 0, 0], 0.001, 0.001, [...rgb(color, 1), k], [rise, speed, i / n + 0.013 * (x % 7), drift]);
    return this;
  }
  word(t: Word, x: number, z: number, h: number, color = CREAM, k = 0.75, turn = 0, w = h * 5.33): this {
    this.yard.prints.add(this.world([x, 1.1, z]), [-PI / 2, this.yaw + turn, 0], w, h, [...rgb(color, 1), k], [0, 0, 0, 0], wordAt(t));
    return this;
  }
  sign(t: Word, x: number, y: number, z: number, h: number, color = CREAM, w = h * 5.33): this {
    this.yard.prints.add(this.world([x, y, z]), [0, this.yaw, 0], w, h, [...rgb(color, 1), 1], [0, 0, 0, 0], wordAt(t));
    return this;
  }
  drawing(i: number, x: number, y: number, z: number, size: number, tip = 0): this {
    this.yard.prints.add(this.world([x, y, z]), [0, this.yaw, tip], size, size, [0.92, 0.9, 0.88, 1], [0, 0, 0, 0], drawingAt(i));
    return this;
  }
  /** Soft dark where something meets the deck. */
  dark(x: number, z: number, w: number, d: number, k = 0.4, turn = 0, y = 0.5): this {
    this.yard.shades.add(this.world([x, y, z]), [-PI / 2, this.yaw + turn, 0], w, d, [0.01, 0.01, 0.05, k], [0, 0, 0, 0]);
    return this;
  }
  /** Something that moves by itself. Built in its own space, hung at a point. */
  live(key: string, x: number, y: number, z: number, tick: ((g: THREE.Group, t: number) => void) | null, build: (k: Kit) => void): THREE.Group {
    const g = part(this.yard.skin, `quarters:${key}`, build);
    g.position.set(...(this.world([x, y, z]) as [number, number, number]));
    g.rotation.y = this.yaw;
    this.yard.root.add(g);
    if (tick) this.yard.ticks.push((t) => tick(g, t));
    return g;
  }
  mug(x: number, y: number, z: number, color = CREAM): this {
    return this.tube(3, 3.3, 7, color, { at: [x, y + 3.5, z], n: 8 }).torus(2.4, 0.8, color, { at: [x + 4, y + 3.6, z], n: 8, bare: true });
  }
}

/** Somebody at work who will never be spoken to: one mesh with the room. Seated, facing +x. */
function crewmate(k: Bay, coat: string, hair: string, skin: string): void {
  k.stack([[27, 9, 8, 9], [42, 10, 7.4, 7.6], [56, 12, 8, 8], [63, 7, 5, 6]], coat, { n: 12 });
  k.ball(7.6, 9, 7.4, skin, { at: [2, 75, 0], n: 10 }).ball(9.2, 9, 9, hair, { at: [-1, 78, 0], n: 10 });
  for (const z of [-1, 1]) k.limb([0, 57, z * 12], [8, 43, z * 14], 4, 3.4, coat, { n: 7 }).limb([8, 43, z * 14], [25, 50, z * 9], 3.4, 2.6, coat, { n: 7 }).limb([2, 29, z * 5], [22, 29, z * 6], 5.4, 4.6, '#2a3150', { n: 7 }).limb([22, 29, z * 6], [20, 5, z * 6], 4.4, 3.4, '#23263a', { n: 7 });
}

// ---------------------------------------------------------------- walls

interface Look { deck: string; high: string; low: string; trim: string; lamp: string; tall?: number }
const STYLE = {
  bridge: { deck: 'navy', high: '#34467e', low: WOOD, trim: BRASS, lamp: WARM },
  fore: { deck: 'steel', high: '#3b4872', low: '#2c375e', trim: BRASS, lamp: WARM },
  gallery: { deck: 'wood', high: '#3d4d84', low: '#5a2f2c', trim: BRASS, lamp: WARM, tall: 196 },
  sick: { deck: 'clinic', high: '#8db4b0', low: '#4f7f86', trim: CREAM, lamp: '#eafff4' },
  mess: { deck: 'diner', high: '#c08a58', low: '#6f3d30', trim: CREAM, lamp: WARM },
  spine: { deck: 'steel', high: '#3b4872', low: '#2c375e', trim: BRASS, lamp: WARM },
  flight: { deck: 'pad', high: '#4c5b84', low: '#a3352f', trim: CREAM, lamp: '#fff0d0' },
  club: { deck: 'club', high: '#3b2a68', low: '#22183f', trim: '#ff7ae0', lamp: '#ff9ae8' },
  loom: { deck: 'loom', high: '#373a7a', low: '#262354', trim: BRASS, lamp: VIOLET },
  shop: { deck: 'shop', high: '#525a74', low: '#3a3f58', trim: '#e0a53c', lamp: '#ffb866' },
  drill: { deck: 'mat', high: '#4d6464', low: '#6a4630', trim: CREAM, lamp: WARM },
} satisfies Record<string, Look>;
type RoomId = keyof typeof STYLE;
/** Which room each piece of `STAGES.orihime.floor` belongs to, in the same order. */
const ROOMS: RoomId[] = ['bridge', 'fore', 'gallery', 'sick', 'sick', 'mess', 'mess', 'spine', 'flight', 'flight', 'club', 'club', 'loom', 'shop', 'shop', 'drill', 'drill'];
/** Passages: low walls, and deck that slides under the rooms they join. */
const PASSAGE = new Set([1, 4, 6, 7, 9, 11, 14, 16]);

type Side = 'n' | 's' | 'w' | 'e';
/** The parts of a room's edge that are not doorways. */
function runs(shapes: Shape[], i: number, side: Side): [number, number][] {
  const s = shapes[i]!;
  if (s.kind !== 'rect') return [];
  const flat = side === 'n' || side === 's';
  const [a, b] = flat ? [s.x0, s.x1] : [s.y0, s.y1];
  const free = (q: number) => { const [x, y] = flat ? [q, side === 'n' ? s.y0 - 2 : s.y1 + 2] : [side === 'w' ? s.x0 - 2 : s.x1 + 2, q]; return !shapes.some((o, j) => j !== i && inside(o, x, y, 0)); };
  const out: [number, number][] = [];
  let from: number | null = null;
  for (let q = a; q <= b; q += 2) {
    if (free(q + 1) && q < b) from ??= q;
    else if (from !== null) { if (q - from > 6) out.push([from, q]); from = null; }
  }
  return out;
}

/** The tall wall at the back of a room. `open`: stretches left out because something else stands there. */
function backWall(k: Bay, x0: number, x1: number, z: number, st: Look, seed: number, windows: [number, number][] = [], plain = false): void {
  const H = st.tall ?? TALL;
  const d = dice(seed);
  const cuts = [x0, ...windows.flat(), x1];
  for (let i = 0; i < cuts.length; i += 2) {
    const [a, b] = [cuts[i]!, cuts[i + 1]!];
    const [w, m] = [b - a, (a + b) / 2];
    if (w < 1) continue;
    k.b(w, SINK + 14, 26, shade(st.low, -0.45), m, (14 - SINK) / 2, z - 13);
    k.b(w, 48, 20, st.low, m, 38, z - 12).b(w, 5, 25, st.trim, m, 64, z - 12, { gloss: 0.6 });
    k.b(w, H - 80, 18, st.high, m, 66 + (H - 80) / 2, z - 12);
    k.b(w, 17, 28, shade(st.high, -0.3), m, H - 6, z - 13).b(w, 4, 4, st.trim, m, H + 0.5, z + 1, { gloss: 0.6 });
    k.b(w - 6, 2.6, 3, st.lamp, m, H - 17, z + 1, { glow: 1.5 });
    k.wash(m, H - 60, z + 1.5, w, 86, st.lamp, 0.34).pool(m, z + 46, w * 1.04, 120, st.lamp, 0.16, STILL, 1);
    // Frames, and whatever forty yards of ship's plumbing needs between them
    const n = max(1, Math.round(w / 128));
    for (let j = 0; j <= n; j++) k.b(13, H - 8, 30, shade(st.high, -0.16), a + (w * j) / n + (j ? (j === n ? -6 : 0) : 6), (H - 8) / 2, z - 12);
    for (let j = 0; j < n && !plain; j++) {
      const c = a + (w * (j + 0.5)) / n;
      const pick = d();
      if (pick < 0.24) { for (let q = 0; q < 6; q++) k.b(46, 3, 3, shade(st.high, -0.5), c, 86 + q * 8, z - 2, { bare: true }); k.b(56, 54, 3, shade(st.high, -0.2), c, 106, z - 3.4); }
      else if (pick < 0.46) for (const q of [-14, 0, 12]) k.tube(4, 4, H - 84, q ? shade(st.high, 0.16) : '#b0603a', { at: [c + q, 66 + (H - 84) / 2, z + 1], n: 8, gloss: 0.5 }).b(12, 6, 9, st.trim, c + q, 96 + q, z + 1);
      else if (pick < 0.64) { k.b(44, 46, 9, shade(st.high, -0.1), c, 104, z); k.b(5, 5, 3, '#7dffae', c - 12, 118, z + 5, { glow: 1.6 }).b(5, 5, 3, '#ff5a4a', c - 2, 118, z + 5, { glow: 1.6 }); k.tube(8, 8, 3, CREAM, { at: [c + 6, 100, z + 5], rot: [PI / 2, 0, 0], n: 14 }); }
      else if (pick < 0.8) k.b(60, 4, 10, shade(st.high, 0.12), c, 90, z).b(16, 14, 8, RED, c - 14, 99, z).b(12, 20, 8, '#4a8a8a', c + 8, 102, z);
    }
  }
  for (const [a, b] of windows) glass(k, a, b, z, st);
  k.dark((x0 + x1) / 2, z, x1 - x0, 84, 0.6);
}
/** Tall windows onto space, with a deep sill people sit things on. */
function glass(k: Bay, a: number, b: number, z: number, st: Look): void {
  const H = st.tall ?? TALL;
  const [w, m] = [b - a, (a + b) / 2];
  k.b(w, SINK + 26, 26, shade(st.low, -0.3), m, (26 - SINK) / 2, z - 13).b(w, 6, 34, st.trim, m, 29, z - 13, { gloss: 0.6 });
  k.b(w, 18, 30, shade(st.high, -0.3), m, H - 7, z - 13).b(w, 4, 4, st.trim, m, H + 0.5, z + 2, { gloss: 0.6 });
  const n = max(1, Math.round(w / 92));
  for (let j = 0; j <= n; j++) k.b(j % n ? 7 : 12, H - 42, 20, shade(st.high, -0.1), a + (w * j) / n + (j ? (j === n ? -6 : 0) : 6), 32 + (H - 42) / 2, z - 13).b(2, H - 46, 22, st.trim, a + (w * j) / n + (j ? (j === n ? -6 : 0) : 6), 32 + (H - 42) / 2, z - 13, { bare: true });
  k.b(w, 5, 14, shade(st.high, -0.1), m, H * 0.66, z - 13);
  // Two streaks of reflection a pane, and starlight lying across the deck
  for (let j = 0; j < n; j++) {
    const c = a + (w * (j + 0.5)) / n;
    k.wash(c - 14, H / 2 + 10, z - 9, 20, H - 56, COOL, 0.17, STILL, 1).wash(c + 8, H / 2 + 10, z - 9, 7, H - 56, COOL, 0.14, STILL, 1);
    k.pool(c + 26, z + 92, w / n - 16, 176, COOL, 0.3, STILL, 2);
  }
}
/** Side walls fall away toward the camera, like a model with the front cut off. */
function sideWall(k: Bay, x: number, a: number, b: number, top: (z: number) => number, out: number, st: Look): void {
  const th = 22;
  const slope = (y0: number, over: number, thick: number, color: string, o: Put = {}) => k.slab([[a, y0], [b, y0], [b, top(b) + over], [a, top(a) + over]], thick, color, { at: [x + out * th * 0.5, 0, 0], rot: [0, -PI / 2, 0], bevel: 0, ...o });
  slope(-SINK, 0, th, shade(st.high, -0.12));
  const cap = (over: number, thick: number, at: number, color: string) => k.slab([[a, top(a)], [b, top(b)], [b, top(b) + over], [a, top(a) + over]], thick, color, { at: [at, 0, 0], rot: [0, -PI / 2, 0], bevel: 0, gloss: 0.3 });
  cap(6, th + 6, x + out * th * 0.5, shade(st.high, -0.34));
  cap(8, 4, x - out * 1.5, st.trim);
  k.b(3, 12, b - a, st.low, x - out * 1.4, 6, (a + b) / 2);
  const n = max(1, Math.round((b - a) / 120));
  for (let j = 0; j < n; j++) { const z = a + ((b - a) * (j + 0.5)) / n; const h = top(z); if (h > 56) k.b(7, h - 16, 12, shade(st.high, -0.3), x - out * 1, (h - 16) / 2, z); }
  k.dark(x, (a + b) / 2, b - a, 64, 0.5, PI / 2);
}
/** The near side: a kerb, and below it the ship's side with people's cabins lit up in it. */
function kerb(k: Bay, a: number, b: number, z: number, st: Look, seed: number): void {
  const [w, m] = [b - a, (a + b) / 2];
  k.b(w, 9 + SINK, 22, shade(st.high, -0.38), m, (9 - SINK) / 2, z + 11).b(w, 4, 5, st.trim, m, 9.6, z + 2.4, { gloss: 0.6 }).b(w, 3, 25, shade(st.high, -0.34), m, 9, z + 12);
  k.b(w, 5, 3, shade(st.high, -0.1), m, -40, z + 23, { bare: true }).b(w, 8, 4, shade(st.high, -0.55), m, -96, z + 23, { bare: true });
  const d = dice(seed);
  for (let x = a + 34; x < b - 24; x += 58) if (d() < 0.72) {
    const lit = d() < 0.6;
    k.tube(12, 12, 3, shade(st.high, -0.05), { at: [x, -66, z + 22.6], rot: [PI / 2, 0, 0], n: 14 }).tube(8.4, 8.4, 3, lit ? '#ffc878' : '#121a36', { at: [x, -66, z + 23.6], rot: [PI / 2, 0, 0], n: 14, ...(lit ? { glow: 0.95 + d() * 0.4 } : { gloss: 1 }) });
    if (lit) k.halo(x, -66, z + 27, 70, WARM, 0.32);
  }
}

/** A doorway north to south, as seen from the south: two posts, a thin lintel, a lamp either side. */
function gateway(k: Bay, z: number, half: number, name: Word, st: Look): void {
  const H = 178;
  for (const s of [-1, 1]) {
    k.box(20, H, 34, shade(st.high, -0.25), { at: [s * (half + 10), H / 2, z - 11], r: 3 }).b(5, H - 30, 36, st.trim, s * (half + 1.5), H / 2, z - 11, { gloss: 0.6 });
    k.slab([[0, 0], [38, 0], [0, -42]], 14, st.trim, { at: [-s * -half, H, z - 11], rot: [0, s > 0 ? PI : 0, 0], bevel: 1, gloss: 0.6 });
    k.b(6, 30, 4, st.lamp, s * (half + 11), 104, z + 7, { glow: 1.7 }).halo(s * (half + 11), 104, z + 14, 130, st.lamp, 0.5).pool(s * (half + 20), z + 34, 150, 110, st.lamp, 0.3);
  }
  k.b(half * 2 + 40, 9, 16, shade(st.high, -0.2), 0, H, z - 11).b(half * 2 + 40, 4, 4, st.trim, 0, H + 5, z - 2, { gloss: 0.6 });
  sill(k, 0, z - 10, half * 2, 0);
  k.word(name, 0, z + 34, 30);
}
/** The strip you step over: hazard paint and a line of light. */
function sill(k: Bay, x: number, z: number, w: number, yaw: number): void {
  const c = k.at(x, z, yaw);
  c.mark(w, 26, '#1d2340', 0, 0, 0, 0.6);
  for (let i = 0; i < w / 26 - 0.5; i++) c.mark(11, 20, '#d9a43c', -w / 2 + 13 + i * 26, 0, 0, 0.9);
  for (const s of [-1, 1]) c.b(w, 1.4, 2.4, WARM, 0, 0.8, s * 15, { glow: 1.3, bare: true });
  c.pool(0, 0, w * 1.2, 90, WARM, 0.2);
}
/** A doorway east to west: the arch is cut away with the wall it stands in. */
function sideDoor(k: Bay, x: number, z0: number, z1: number, st: Look): void {
  const [hi, lo] = [148, 58];
  k.box(34, hi, 18, shade(st.high, -0.25), { at: [x, hi / 2, z0 - 9], r: 3 }).b(36, hi - 24, 4, st.trim, x, hi / 2, z0 - 1, { gloss: 0.6 });
  k.box(34, lo, 18, shade(st.high, -0.25), { at: [x, lo / 2, z1 + 9], r: 3 }).b(36, 5, 20, st.trim, x, lo + 2, z1 + 9, { gloss: 0.6 });
  // The lintel is one brass hoop, swept down from the tall post to the short one
  k.lock([[x, hi, z0 - 8], [x, hi + 16, z0 + (z1 - z0) * 0.3], [x, hi - 12, z0 + (z1 - z0) * 0.72], [x, lo, z1 + 9]], 3.4, st.trim, { tip: 1, gloss: 0.7, n: 14 });
  k.b(20, 26, 4, st.lamp, x, 92, z0 + 2, { glow: 1.6 }).halo(x, 92, z0 + 10, 130, st.lamp, 0.5).pool(x, z0 + 50, 170, 150, st.lamp, 0.3);
  k.b(16, 4, 16, st.lamp, x, lo + 6, z1 + 9, { glow: 1.4 }).halo(x, lo + 8, z1 + 12, 80, st.lamp, 0.5);
  sill(k, x, (z0 + z1) / 2, z1 - z0, PI / 2);
}
/** Painted arrowheads: this way. */
function chevrons(k: Bay, x: number, z: number, yaw: number, color: string): void {
  const c = k.at(x, z, yaw);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) c.mark(18, 5, shade(color, -0.12 * i), -i * 13, s * 6, s * 0.72, 0.9);
}
/** The plain end of a passage: a short post and a lamp either side. */
function elbow(k: Bay, x: number, z0: number, z1: number, st: Look): void {
  k.box(26, 96, 14, shade(st.high, -0.25), { at: [x, 48, z0 - 7], r: 2 }).b(28, 4, 16, st.trim, x, 97, z0 - 7, { gloss: 0.6 }).b(9, 24, 4, st.lamp, x, 70, z0 + 1, { glow: 1.5 }).halo(x, 70, z0 + 8, 100, st.lamp, 0.45);
  k.box(26, 26, 14, shade(st.high, -0.25), { at: [x, 13, z1 + 7], r: 2 }).b(12, 5, 8, st.lamp, x, 28, z1 + 7, { glow: 1.5 }).halo(x, 30, z1 + 12, 90, st.lamp, 0.45);
}
/** An open grating over machinery: a pit, a shaft turning in it, pipes, and the furnace light from further down. */
function pit(k: Bay, x: number, z0: number, z1: number, w: number, key: string): void {
  const [d, m] = [z1 - z0, (z0 + z1) / 2];
  k.b(w + 8, 4, d, '#0d1122', x, -96, m, { bare: true });
  for (const s of [-1, 1]) k.b(4, 96, d, '#2a3355', x + s * (w / 2 + 2), -48, m, { bare: true }).b(6, 3, d + 12, BRASS, x + s * (w / 2 + 3), 1.2, m, { bare: true, gloss: 0.5 });
  k.b(w + 8, 96, 4, '#36416a', x, -48, z0 - 2, { bare: true }).b(w + 12, 3, 6, BRASS, x, 1.2, z0 - 3, { bare: true }).b(w + 12, 3, 6, BRASS, x, 1.2, z1 + 3, { bare: true });
  for (const [q, r, c] of [[-w * 0.36, 7, '#a8583a'], [w * 0.34, 9, '#4f6a8a'], [w * 0.16, 4, '#d9a94e']] as const) k.tube(r, r, d, c, { at: [x + q, -62 - r, m], rot: [PI / 2, 0, 0], n: 9, gloss: 0.5, bare: true });
  for (let z = z0 + 60; z < z1; z += 120) k.b(w, 10, 14, '#3b466e', x, -40, z).b(12, 5, 4, '#ff8a3a', x, -40, z + 9, { glow: 1.7 });
  for (let z = z0 + 9; z < z1; z += 18) k.b(w, 2.4, 3, '#7e8cb4', x, 0, z, { bare: true });
  for (const q of [-w / 6, w / 6]) k.b(3, 2.6, d, '#7e8cb4', x + q, 0, m, { bare: true });
  for (let z = z0 + 70; z < z1; z += 130) k.yard.lights.add(k.world([x, -80, z]), [-PI / 2, 0, 0], w * 1.3, 170, [...rgb('#ff7a2e', 0.75), 0], [0.35, 1.7, z, 0]);
  k.live(`shaft:${key}`, x, -46, m, (g, t) => void (g.rotation.z = t * 2.2), (q) => { q.tube(8, 8, d - 20, '#8d98bd', { rot: [PI / 2, 0, 0], n: 8, gloss: 0.6, bare: true }); for (let z = -d / 2 + 50; z < d / 2; z += 96) q.box(34, 8, 12, '#d9a94e', { at: [0, 0, z], r: 0, bare: true }).box(8, 34, 12, '#d9a94e', { at: [0, 0, z], r: 0, bare: true }); });
}

// ---------------------------------------------------------------- furniture, by the `kind` it has in STAGES.orihime.props

const SHIRTS = ['#c23b32', '#3f7f92', '#d9a94e', '#6a55a0', '#4a8a6a'];
type Make = (k: Bay, r: number, n: number) => void;
const FURNITURE: Record<string, Make> = {
  holotable: (k, r) => {
    k.lathe([[r * 0.66, 0], [r * 0.6, 10], [r * 0.46, 18], [r * 0.5, 40], [r * 0.95, 48], [r, 52], [r, 57], [r * 0.9, 58], [0, 58]], '#31406f', { n: 36, gloss: 0.4 }).torus(r * 0.97, 2.6, BRASS, { at: [0, 57, 0], rot: [PI / 2, 0, 0], n: 44, gloss: 0.8 });
    k.hoop(r * 0.8, r * 0.86, TEAL, 0, 0, 59, 1.4).hoop(r * 0.5, r * 0.515, TEAL, 0, 0, 59, 0.9).lathe([[r * 0.8, 0], [0, 0.4]], '#0f3a5a', { at: [0, 58.4, 0], n: 32, glow: 0.8 });
    k.pool(0, 0, 420, 380, '#4ac8ff', 0.4, [0.12, 5, 0, 0]).halo(0, 96, 30, 300, '#4ab4ff', 0.36, [0.12, 5, 0, 0]);
    for (let i = 0; i < 6; i++) k.b(7, 3, 4, ['#ff5a4a', '#ffd23a', '#7dffae'][i % 3]!, cos(i * 1.05 + 0.3) * r * 0.93, 59, sin(i * 1.05 + 0.3) * r * 0.93, { glow: 1.6 });
    k.mug(-r * 0.55, 59, r * 0.62);
    // What it shows: a star with its worlds, our small ship, and rather more of theirs
    k.live('plot', 0, 96, 0, (g, t) => { g.rotation.y = t * 0.24; g.position.y = 96 + sin(t * 1.3) * 2; }, (q) => {
      q.ball(8, 8, 8, '#ffb84a', { glow: 1.6, n: 12 });
      for (const [a, t] of [[26, 0.7], [42, 0.5], [60, 0.6]] as const) q.torus(a, t, '#3aa8e8', { rot: [PI / 2, 0, 0], n: 44, glow: 1 });
      for (const [a, b, s, c] of [[26, 1, 3, '#8fdcff'], [42, 3.4, 4.4, '#ff8a5a'], [60, 5.2, 3.6, '#a8f0d8']] as const) q.ball(s, s, s, c, { at: [cos(b) * a, 0, sin(b) * a], glow: 1.5, n: 10 });
      q.slab([[-9, -4], [13, 0], [-9, 4], [-5, 0]], 2, '#ffffff', { at: [30, 12, 26], rot: [PI / 2, 0, 0.6], glow: 1.7, bevel: 0 });
      for (let i = 0; i < 6; i++) q.slab([[-6, -3], [7, 0], [-6, 3]], 1.6, '#ff4a4a', { at: [-34 - (i % 3) * 9, 10 + (i % 2) * 7, -30 + i * 6], rot: [PI / 2, 0, -0.5], glow: 1.7, bevel: 0 });
    });
  },
  duty: (k, r, n) => {
    // Along the side walls, looking outward at them
    const west = k.world([0, 0, 0])[0] < 0;
    const c = k.at(0, 0, west ? PI : 0);
    station2(c, r, n);
  },
  plotter: (k, r) => {
    k.box(r * 1.7, 44, r * 1.2, WOOD, { at: [0, 22, 0], r: 3 }).box(r * 1.9, 5, r * 1.4, shade(WOOD, 0.12), { at: [0, 47, 0], r: 1.5, gloss: 0.4 });
    k.b(r * 1.5, 1, r, '#e8d8b0', 0, 50.2, 0, { rot: [0, 0.06, 0] }).torus(9, 0.8, '#3a6ac8', { at: [-10, 51, 2], rot: [PI / 2, 0, 0], n: 20, bare: true }).limb([-30, 51, 14], [26, 51, -12], 0.8, 0.8, RED, { bare: true, n: 6 }).b(30, 2, 5, BRASS, 18, 51.6, 12, { rot: [0, 0.5, 0], gloss: 1 }).mug(-28, 50, -14, '#3f7f92');
    for (let i = 0; i < 4; i++) k.tube(3.4, 3.4, 40, ['#e8d8b0', '#d8c49a', '#8fb0c8'][i % 3]!, { at: [r * 0.62 - i * 7, 26, r * 0.72], rot: [0, 0, 0.1 * i], n: 8 });
    k.limb([r * 0.7, 50, -r * 0.4], [r * 0.7, 82, -r * 0.4], 1.6, 1.4, BRASS, { n: 7 }).limb([r * 0.7, 82, -r * 0.4], [r * 0.2, 92, -4], 1.4, 1.2, BRASS, { n: 7 }).lathe([[10, 0], [4, 8], [0, 9]], RED, { at: [r * 0.2, 84, -4], n: 14 }).halo(r * 0.2, 82, 2, 90, WARM, 0.6).pool(0, 10, 220, 180, WARM, 0.3);
  },
  tree: (k, r, n) => {
    k.lathe([[r * 0.66, 0], [r * 0.9, 30], [r, 34], [r, 40], [r * 0.86, 41], [r * 0.82, 36], [0, 36]], ['#c8683e', '#4a7a9a', '#c8683e', '#e0d4b8'][n % 4]!, { n: 20 }).hoop(0, r * 0.82, '#3a2420', 0, 0, 37);
    k.lock([[0, 34, 0], [4, 64, 2], [-3, 96, 0], [2, 122, 0]], 6, '#6a4630', { tip: 0.6, n: 7 });
    const [x, , z] = k.world([0, 0, 0]);
    k.live(`crown${n % 3}`, 0, 100, 0, (g, t) => g.rotation.set(sin(t * 0.7 + x) * 0.035, sin(t * 0.31 + x) * 0.08, sin(t * 0.9 + z + x) * 0.045), (q) => {
      const d = dice(n % 3 + 4);
      for (let i = 0; i < 34; i++) {
        const [a, up] = [i * 2.4, d()];
        const len = 30 + d() * 24;
        const c: V3 = [cos(a) * (6 + up * 5), 10 + up * 36, sin(a) * (6 + up * 5)];
        q.lock([c, [cos(a) * len * 0.6, c[1] + 14 - up * 3, sin(a) * len * 0.6], [cos(a) * len, c[1] + 2 - (1 - up) * 16, sin(a) * len]], 7.5, ['#3f8a52', '#57a85c', '#2f7050', '#7cc068'][i % 4]!, { flat: 0.3, n: 4 });
      }
      if (n % 3 === 1) for (let i = 0; i < 9; i++) q.ball(4.4, 4.4, 4.4, '#ff9a2e', { at: [cos(i * 2.1) * 26, 16 + (i % 4) * 9, sin(i * 2.1) * 24 + 6], n: 8, gloss: 0.7 });
    });
    // Its own small sun, on an arm from the wall
    k.limb([-20, 176, -48], [-8, 186, -20], 2.2, 2.2, BRASS, { n: 7 }).lathe([[20, 0], [17, 6], [6, 14], [0, 15]], BRASS, { at: [-6, 172, -14], n: 18, gloss: 0.8 }).ball(9, 5, 9, '#fff2c8', { at: [-6, 172, -14], glow: 2, n: 12 });
    k.halo(-6, 166, -4, 190, '#ffe0a0', 0.75).pool(0, 14, 250, 220, '#ffe0a0', 0.5);
  },
  planter: (k, r, n) => {
    k.box(r * 3.2, 26, r * 1.5, '#5a2f2c', { at: [0, 13, 0], r: 3 }).b(r * 3.3, 4, r * 1.6, BRASS, 0, 26, 0, { gloss: 0.6 }).b(r * 2.9, 2, r * 1.2, '#3a2420', 0, 28, 0);
    const d = dice(n + 9);
    for (let i = 0; i < 22; i++) { const [x, z, a] = [(d() - 0.5) * r * 2.7, (d() - 0.5) * r * 0.9, d() * 6]; k.lock([[x, 26, z], [x + cos(a) * 6, 38 + d() * 8, z + sin(a) * 5], [x + cos(a) * 17, 34 + d() * 10, z + sin(a) * 12]], 4.4, ['#4a9a58', '#6ab868', '#377a54'][i % 3]!, { flat: 0.34, n: 3 }); if (i % 3 === 0) k.ball(4, 3.4, 4, n % 2 ? '#ffd84a' : '#ff7a9a', { at: [x + cos(a) * 12, 47 + d() * 5, z + sin(a) * 8], n: 7 }); }
  },
  settle: (k, _, i) => {
    const [c, n] = [k.at(38, 0), Math.floor(i / 3)];
    // Slatted benches: the ones by the glass have no back to them
    for (let i = 0; i < 4; i++) c.box(132, 5, 9, i % 2 ? WOOD : shade(WOOD, 0.1), { at: [0, 30, -16 + i * 11], r: 1.5 });
    for (const x of [-46, 46]) c.b(8, 28, 40, '#2c375e', x, 14, 0).b(10, 3, 44, BRASS, x, 27, 0, { gloss: 0.7 });
    if (n % 3 === 0) { c.box(30, 8, 26, '#4a7a86', { at: [-44, 37, 0], r: 3, rot: [0, 0.2, 0] }).mug(38, 32.6, 4, '#c23b32'); c.b(16, 2, 21, '#e8d8b0', 14, 33.6, -4, { rot: [0, 0.5, 0] }); }
    if (n % 3 === 1) guitar(c.at(22, 3, 0.1, 34));
    if (n % 3 === 2) { c.box(24, 5, 30, '#d8a04a', { at: [40, 35.4, 0], r: 2 }).box(23, 5, 29, '#a8485a', { at: [40, 40.6, 0], r: 2, rot: [0, 0.14, 0] }); c.b(18, 14, 11, '#6a4a34', -36, 40, 4, { rot: [0, 0.4, 0] }); }
  },
  cot: (k, _, n) => {
    const c = k.at(0, 42);
    c.box(82, 10, 172, '#cfd8e4', { at: [0, 26, 0], r: 3 }).box(76, 11, 164, '#f2efe8', { at: [0, 35, 0], r: 4 }).box(50, 10, 28, '#ffffff', { at: [0, 43, -62], r: 4 });
    const rug = ['#3f8a9a', '#c8604a', '#d9a94e'][n % 3]!;
    c.box(80, 9, 104, rug, { at: [0, 39, 28], r: 4 }).b(81, 2, 10, CREAM, 0, 43.4, -14).b(81, 2, 4, shade(rug, -0.3), 0, 43.4, 56).b(81, 2, 4, shade(rug, -0.3), 0, 43.4, 66);
    for (const x of [-36, 36]) for (const z of [-78, 78]) c.tube(3, 3, 24, '#8a95ac', { at: [x, 12, z], n: 7 });
    c.b(84, 40, 5, '#b8c4d4', 0, 40, -86).b(84, 22, 4, '#b8c4d4', 0, 34, 86);
    if (n % 3 === 1) { c.ball(9, 9, 8, '#b07a4a', { at: [6, 52, -44], n: 10 }).ball(7, 7, 6.6, '#b07a4a', { at: [6, 63, -50], n: 10 }).ball(3, 3, 2, '#b07a4a', { at: [0, 69, -50], n: 6 }).ball(3, 3, 2, '#b07a4a', { at: [12, 69, -50], n: 6 }); }
    // Curtain on its rail, half drawn; the trace of whoever slept here last, on the wall
    c.limb([52, 128, -92], [52, 128, 60], 1.8, 1.8, BRASS, { n: 6 }).limb([52, 128, 60], [52, 0, 60], 1.8, 1.8, BRASS, { n: 6 });
    for (let i = 0; i < 9; i++) c.lathe([[7.4, 0], [6, 50], [5, 108], [0, 108]], i % 2 ? '#e4eef0' : '#c4dcdf', { at: [52 + (i % 2 ? 2.6 : -2.6), 18, -84 + i * 9.6], n: 7 });
    c.b(52, 36, 6, '#2c4a58', 0, 112, -96).screen(0, 112, -92.6, 46, 30, ['#7dffc0', '#8fe0ff', '#ffd08a'][n % 3]!, 1).wash(0, 60, -92, 110, 90, '#a8fff0', 0.18, STILL, 0);
  },
  tank: (k, r) => {
    k.lathe([[r, 0], [r, 14], [r * 0.84, 22], [0, 22]], '#4f7f86', { n: 24, gloss: 0.4 }).lathe([[r * 0.84, 0], [r, 8], [r, 20], [r * 0.6, 28], [0, 28]], '#4f7f86', { at: [0, 142, 0], n: 24, gloss: 0.4 });
    k.tube(r * 0.7, r * 0.7, 120, '#2fae8e', { at: [0, 82, 0], n: 24, glow: 0.62 }).torus(r * 0.86, 2, CREAM, { at: [0, 22, 0], rot: [PI / 2, 0, 0], n: 28 }).torus(r * 0.86, 2, CREAM, { at: [0, 142, 0], rot: [PI / 2, 0, 0], n: 28 });
    for (const a of [0.5, 2.6, 4.2, 5.6]) k.limb([cos(a) * r * 0.84, 18, sin(a) * r * 0.84], [cos(a) * r * 0.84, 146, sin(a) * r * 0.84], 2, 2, CREAM, { n: 6 });
    // Something is growing in it: a cutting, not a patient
    k.lock([[0, 26, 0], [6, 60, 0], [-4, 96, 4], [3, 122, 0]], 4, '#a8ffcf', { glow: 1, n: 7 });
    for (let i = 0; i < 6; i++) k.lock([[0, 52 + i * 11, 2], [cos(i * 2.2) * 12, 60 + i * 11, 6], [cos(i * 2.2) * 21, 54 + i * 11, 8]], 4, '#c8ffe0', { flat: 0.4, n: 3, glow: 1.1 });
    k.halo(0, 84, 34, 230, '#5affc8', 0.42, [0.25, 1.4, 0, 0]).pool(0, 20, 260, 220, '#5affc8', 0.3, [0.25, 1.4, 0, 0]);
  },
  doctor: (k) => {
    const c = k.at(0, 37);
    c.box(66, 6, 146, WOOD, { at: [0, 49, 0], r: 2, gloss: 0.4 });
    for (const z of [-52, 52]) c.box(58, 46, 34, shade(WOOD, -0.15), { at: [0, 23, z], r: 2 }).b(3, 3, 14, BRASS, 30, 34, z).b(3, 3, 14, BRASS, 30, 18, z);
    // One orange, kept where he can see it
    c.lathe([[7, 0], [10, 2.6], [9, 3], [0, 1.6]], '#e4eef0', { at: [14, 52, 10], n: 14 }).ball(6.6, 6.2, 6.6, '#ff8a1e', { at: [14, 60, 10], n: 14, gloss: 0.5 }).lock([[14, 66, 10], [17, 68, 11], [21, 67, 13]], 2, '#4a9a4a', { flat: 0.4, n: 3 });
    c.b(24, 5, 32, '#6a55a0', -14, 54, -16, { rot: [0, 0.2, 0] }).b(22, 4, 30, '#c8604a', -13, 58.6, -15, { rot: [0, -0.1, 0] }).b(20, 1, 28, '#f6f0dc', 12, 52.6, -32, { rot: [0, 0.16, 0] }).b(18, 1, 26, '#f6f0dc', 2, 52.8, 40, { rot: [0, -0.4, 0] }).mug(20, 52, 36, '#6a55a0');
    // Microscope, lamp, a skull with a paper hat
    c.lathe([[10, 0], [9, 3], [0, 3]], '#2c375e', { at: [-8, 52, 22], n: 14 }).limb([-14, 54, 22], [-14, 74, 22], 2.6, 2.4, '#2c375e', { n: 7 }).limb([-15, 82, 22], [-3, 64, 22], 3.4, 2.4, BRASS, { n: 9, gloss: 0.8 });
    c.lathe([[9, 0], [8, 3], [0, 3]], BRASS, { at: [-18, 52, -56], n: 12 }).limb([-18, 54, -56], [-20, 84, -56], 1.6, 1.4, BRASS, { n: 6 }).lathe([[14, 0], [8, 10], [0, 11]], '#2f8a7a', { at: [-12, 80, -54], n: 16 }).ball(5, 4, 5, '#fff0c0', { at: [-12, 79, -54], glow: 1.8, n: 9 }).halo(-12, 78, -46, 120, WARM, 0.7).pool(14, -10, 260, 260, WARM, 0.36);
    // A swivel chair pushed back
    const s = k.at(-46, 60, -0.5);
    s.lathe([[14, 0], [4, 5], [4, 26], [0, 26]], '#8a95ac', { n: 10 }).box(26, 6, 26, '#2f6a72', { at: [0, 29, 0], r: 3 }).box(5, 34, 24, '#2f6a72', { at: [-13, 48, 0], r: 2.4 });
  },
  trolley: (k, r) => {
    for (const y of [16, 46]) k.box(r * 1.9, 3, r * 1.2, '#dfe6ee', { at: [0, y, 0], r: 1, gloss: 0.7 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.limb([x * r * 0.86, 5, z * r * 0.5], [x * r * 0.86, 56, z * r * 0.5], 1.4, 1.4, '#9aa6bc', { n: 6 }).ball(4, 4, 4, '#23263a', { at: [x * r * 0.86, 4, z * r * 0.5], n: 7 });
    k.tube(5, 5, 14, '#7ad8c8', { at: [-14, 54, 0], n: 9, gloss: 0.8 }).tube(4, 4, 18, '#c86a8a', { at: [-3, 56, 5], n: 9, gloss: 0.8 }).tube(6, 6, 9, '#e8e0c8', { at: [9, 52, -4], n: 9 }).b(16, 4, 10, RED, 12, 49, 7).b(3, 1, 9, '#fff', 12, 51.6, 7).b(9, 1, 3, '#fff', 12, 51.6, 7);
  },
  table8: (k, _, n) => {
    const c = k.at(124, 0);
    c.box(318, 6, 58, '#d8c8a0', { at: [0, 47, 0], r: 2.4, gloss: 0.3 }).b(320, 3, 60, BRASS, 0, 43, 0);
    for (const x of [-120, 0, 120]) c.slab([[-14, 0], [14, 0], [7, 42], [-7, 42]], 40, '#6f3d30', { at: [x, 0, 0], bevel: 1 });
    for (const s of [-1, 1]) { c.box(300, 5, 17, WOOD, { at: [0, 28, s * 42], r: 2 }); for (const x of [-110, 110]) c.b(8, 26, 14, '#6f3d30', x, 13, s * 42); }
    // Supper, mostly eaten
    const d = dice(n + 3);
    for (let i = 0; i < 7; i++) {
      const [x, z] = [-134 + i * 44 + d() * 12, (i % 2 ? 1 : -1) * (13 + d() * 5)];
      if (d() < 0.72) c.b(26, 1.6, 18, ['#4a7a9a', '#b8604a', '#5a8a6a'][i % 3]!, x, 51, z, { rot: [0, d() - 0.5, 0] }).lathe([[4, 0], [8, 2.4], [7, 2.8], [0, 1.4]], CREAM, { at: [x - 4, 51.8, z], n: 10 }).ball(5, 2.6, 5, ['#e8b84a', '#7ab860', '#d88a4a'][i % 3]!, { at: [x - 4, 53.4, z], n: 8 });
      if (d() < 0.6) c.mug(x + 15, 50, z * 0.3, SHIRTS[(i + n) % 5]!);
    }
    c.lathe([[5, 0], [6, 5], [3, 10], [2, 16], [0, 16]], '#4a8a9a', { at: [4, 50, 0], n: 10, gloss: 0.8 });
    for (let i = 0; i < 5; i++) c.lock([[4, 64, 0], [4 + cos(i * 1.3) * 6, 76, sin(i * 1.3) * 5], [4 + cos(i * 1.3) * 13, 80 - (i % 2) * 5, sin(i * 1.3) * 10]], 1.4, '#4a9a58', { n: 3 }).ball(4, 3, 4, i % 2 ? '#ffd84a' : '#ffffff', { at: [4 + cos(i * 1.3) * 13, 81 - (i % 2) * 5, sin(i * 1.3) * 10], n: 7 });
    // A lamp over each table, on a cord; the galley one swings with the ship
    const swing = c.live('messlamp', 0, 205, 0, (g, t) => void (g.rotation.z = sin(t * 1.15 + n) * 0.07), (q) => { q.limb([0, -20, 0], [0, -52, 0], 1, 1, '#2a2230', { n: 5 }).lathe([[17, 0], [15, 4], [5, 12], [0, 13]], '#c8452e', { at: [0, -70, 0], n: 18, gloss: 0.5 }).ball(7, 4, 7, '#fff0c0', { at: [0, -70, 0], glow: 2, n: 10 }); });
    swing.traverse((o) => void (o.castShadow = false));
    c.halo(0, 134, 8, 150, WARM, 0.5).pool(0, 0, 460, 250, WARM, 0.62);
  },
  galley: (k) => {
    const c = k.at(84, 14);
    c.box(236, 50, 44, '#6f3d30', { at: [0, 25, 0], r: 3 }).box(246, 6, 54, '#cfd6e0', { at: [0, 53, 0], r: 2, gloss: 0.8 });
    for (let i = 0; i < 6; i++) c.b(34, 34, 2, i % 2 ? '#d8c8a0' : '#c8452e', -96 + i * 38.4, 24, 22.6);
    // Kettle, pans, bread, a pyramid of mugs
    c.live('kettle', -78, 56, 4, (g, t) => { const boil = max(0, sin(t * 0.5)); g.rotation.z = sin(t * 38) * 0.02 * boil; }, (q) => q.lathe([[15, 0], [17, 6], [14, 18], [6, 22], [0, 23]], '#d9a94e', { n: 18, gloss: 0.9 }).ball(3, 3, 3, '#2a2230', { at: [0, 25, 0], n: 8 }).lock([[14, 8, 0], [24, 14, 0], [29, 21, 0]], 4, '#d9a94e', { tip: 0.6, gloss: 0.9 }).torus(13, 1.6, '#2a2230', { at: [0, 20, 0], arc: PI, n: 14 }));
    c.puffs(-49, 78, 4, 5, 70, 0.34, '#ffffff', 0.5, 14);
    for (const [x, y] of [[40, 0], [48, 0], [56, 0], [44, 7], [52, 7], [48, 14]] as const) c.mug(x + 10, 56 + y, 0, SHIRTS[(x + y) % 5]!);
    c.box(26, 10, 14, '#c8823e', { at: [4, 61, 6], r: 4 }).box(24, 9, 13, '#d8984a', { at: [2, 60, -9], r: 4 }).b(44, 2, 34, '#a87848', 3, 56.6, 0).tube(15, 15, 16, '#8d98ad', { at: [96, 64, 0], n: 16, gloss: 0.8 }).tube(16, 16, 2, '#cfd6e0', { at: [96, 73, 0], n: 16, gloss: 0.8 });
    c.puffs(96, 82, 0, 4, 60, 0.26, '#fff4e0', 0.4, -10);
  },
  oranges: (k, r) => {
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.b(r * 1.7, 9, 3, i % 2 ? '#c89a5e' : '#b88a50', 0, 7 + i * 12, s * r * 0.62).b(3, 9, r * 1.24, i % 2 ? '#c89a5e' : '#b88a50', s * r * 0.85, 7 + i * 12, 0);
    k.b(r * 1.6, 3, r * 1.2, '#8a5f34', 0, 24, 0);
    const d = dice(5);
    for (let i = 0; i < 17; i++) k.ball(7, 6.8, 7, i % 4 ? '#ff8a1e' : '#ffa63a', { at: [(d() - 0.5) * r * 1.3, 31 + (i > 11 ? 9 : 0) + d() * 3, (d() - 0.5) * r * 0.86], n: 9, gloss: 0.5 });
    k.drawing(6, 0, 20, r * 0.64 + 2.4, 24);
  },
  urn: (k, r) => {
    // Low, because it stands on the near side: a crate table with somebody's gramophone on it
    k.box(r * 1.6, 24, r * 1.4, '#6f3d30', { at: [0, 12, 0], r: 2 }).box(30, 9, 26, WOOD, { at: [0, 29, 0], r: 2 }).tube(11, 11, 1.6, '#1a1622', { at: [-2, 34.6, 0], n: 18, gloss: 1 }).tube(3.4, 3.4, 2, RED, { at: [-2, 35, 0], n: 10 });
    k.lock([[12, 34, -8], [18, 46, -10], [6, 55, -2]], 3, BRASS, { tip: 1, n: 6 }).lathe([[3, 0], [6, 8], [15, 17], [14, 17.4], [0, 6]], BRASS, { at: [5, 54, -2], rot: [0.8, 0, 0.6], n: 14, gloss: 0.8 });
  },
  ammo: (k, r, n) => crate(k, r, n),
  drum: (k, r, n) => {
    const col = ['#c08a3a', '#3f7f92', '#a3352f'][n % 3]!;
    k.lathe([[r * 0.86, 0], [r * 0.9, 3], [r * 0.82, 6], [r * 0.82, 26], [r * 0.9, 29], [r * 0.82, 32], [r * 0.82, 56], [r * 0.9, 59], [r * 0.8, 62], [0, 60]], col, { n: 18, gloss: 0.4 }).b(r * 0.7, 20, 3, CREAM, 0, 42, r * 0.8);
  },
  toolcart: (k, r) => {
    k.box(r * 1.9, 40, r * 1.2, RED, { at: [0, 26, 0], r: 3, gloss: 0.4 }); for (let i = 0; i < 3; i++) k.b(r * 1.7, 10, 2, shade(RED, 0.14), 0, 14 + i * 12.5, r * 0.62).b(12, 2.4, 3, CREAM, 0, 16 + i * 12.5, r * 0.68);
    k.limb([-14, 48, 2], [10, 48, -4], 1.6, 1.6, '#cfd6e0', { n: 6, gloss: 0.9 }).tube(4, 4, 11, '#ffd23a', { at: [14, 52, 6], n: 8 }).mug(-16, 46, -7);
    for (const x of [-1, 1]) k.tube(5, 5, 5, '#1a1622', { at: [x * r * 0.7, 5, r * 0.5], rot: [PI / 2, 0, 0], n: 9 });
  },
  wingA: (k) => fighter(k, '#3f8fa8', '01'), wingB: (k) => fighter(k, '#d8475a', '02'), wingC: (k) => fighter(k, '#e0a53c', '03', true),
  stack: (k, r) => {
    k.box(r * 1.7, 74, r * 1.2, '#1c1436', { at: [0, 37, 0], r: 4 }).box(r * 1.5, 50, r * 1.1, '#271c48', { at: [0, 99, 0], r: 4 }).b(r * 1.74, 3, r * 1.24, '#ff7ae0', 0, 74, 0, { glow: 1.1 });
    for (const [y, q] of [[36, 0.62], [98, 0.44]] as const) k.torus(r * q, 3.4, '#8a6ad8', { at: [0, y, r * 0.6], n: 24 }).live(`cone${q}`, 0, y, r * 0.58, (g, t) => g.scale.set(1, 1, 1 + max(0, sin(t * 13.4)) ** 3 * 0.9), (c) => c.ball(36 * q * 0.86, 36 * q * 0.86, 6, q > 0.5 ? '#5a3aa8' : '#ff7ae0', { glow: q > 0.5 ? 0.7 : 1.2, n: 16 }));
  },
  turntables: (k) => {
    k.slab([[-88, 0], [-76, 62], [76, 62], [88, 0]], 54, '#2c2050', { bevel: 4, gloss: 0.4 });
    for (const x of [-40, 40]) {
      k.tube(28, 28, 5, '#141020', { at: [x, 66, 0], n: 32, gloss: 0.8 });
      k.tube(8, 8, 6, x < 0 ? '#ff7ae0' : '#5fd8ff', { at: [x, 67, 0], glow: 1.5 });
    }
    for (let i = 0; i < 9; i++) {
      k.live(`vu${i % 2}`, (i - 4) * 15, 8, 30, (g, t) => {
        g.scale.y = 0.2 + Math.abs(sin(t * (5 + (i % 4)) + i * 1.7));
      }, (bar) => bar.box(10, 40, 4, i % 2 ? '#5fd8ff' : '#ff7ae0', {at:[0,20,0], glow: 1.7 }));
    }
    k.halo(0, 90, 0, 420, '#c05aff', 0.5, [0.4, 2.2, 0, 0]);
  },
  jukebox: (k, r) => {
    k.slab([[-r * 0.8, 0], [-r * 0.8, 92], [-r * 0.5, 118], [0, 128], [r * 0.5, 118], [r * 0.8, 92], [r * 0.8, 0]], r * 1.1, '#6a2a3a', { bevel: 3, gloss: 0.4 });
    for (const [q, c] of [[0.66, '#ff9a3a'], [0.5, '#ff5ad8'], [0.36, '#5fd8ff']] as const) { k.torus(r * q, 2.4, c, { at: [0, 88, r * 0.58], arc: PI, n: 22, glow: 1.5 }); for (const s of [-1, 1]) k.b(4.8, 50, 4, c, s * r * q, 63, r * 0.58, { glow: 1.5 }); }
    k.b(r * 0.9, 26, 4, '#241838', 0, 24, r * 0.56).screen(0, 74, r * 0.62, r * 0.6, 34, '#ffd08a', 3); for (let i = 0; i < 5; i++) k.b(3, 22, 3, BRASS, (i - 2) * 6.4, 24, r * 0.6, { gloss: 0.8 });
    k.halo(0, 80, r, 220, '#ff7ab8', 0.5, [0.4, 2.2, 0, 0]).pool(0, r + 24, 220, 160, '#ff8ab0', 0.5, [0.4, 2.2, 0, 0]);
  },
  counter: (k) => {
    const c = k.at(0, 125);
    c.box(46, 54, 306, '#5a2438', { at: [0, 27, 0], r: 4 }).box(60, 6, 318, '#c88a4a', { at: [-4, 57, 0], r: 2.4, gloss: 0.7 }).b(3, 4, 306, '#ff7ae0', -24, 48, 0, { glow: 1.5 }).b(4, 4, 300, BRASS, -28, 12, 0, { gloss: 0.8 });
    for (let i = 0; i < 6; i++) c.b(2, 26, 36, '#7a3450', -24, 28, -125 + i * 50);
    c.pool(-44, 0, 130, 380, '#ff7ae0', 0.45);
    for (const [z, col] of [[-110, '#7dffae'], [-96, '#ffb43a'], [30, '#8fdcff'], [72, '#ff8ae0']] as const) c.lathe([[4, 0], [5, 3], [1, 6], [1, 9], [6, 16], [6, 18], [0, 13]], col, { at: [-10, 60, z], n: 10, glow: 0.9 });
    c.tube(9, 11, 19, '#cfd6e0', { at: [4, 69, -40], n: 12, gloss: 1 }).b(20, 1, 28, '#e8d8b0', -12, 60.6, -20, { rot: [0, 0.3, 0] }).mug(-14, 60, 110);
  },
  stool: (k, r) => { k.lathe([[12, 0], [11, 3], [3.4, 5], [3.4, 32], [0, 32]], BRASS, { n: 12, gloss: 0.7 }).lathe([[r, 0], [r * 1.05, 4], [r * 0.9, 9], [0, 10]], '#d84a5a', { at: [0, 31, 0], n: 16 }); },
  cafe: (k, r, n) => {
    k.lathe([[r * 0.5, 0], [r * 0.4, 3], [4, 6], [4, 38], [0, 38]], BRASS, { n: 14, gloss: 0.6 }).tube(r * 0.82, r * 0.82, 4, '#3a2a68', { at: [0, 40, 0], n: 24 }).torus(r * 0.8, 1.6, TEAL, { at: [0, 42, 0], rot: [PI / 2, 0, 0], n: 28, glow: 1.5 });
    k.ball(5, 6, 5, '#ffb04a', { at: [0, 48, 0], n: 9, glow: 1.5 }).halo(0, 50, 6, 100, '#ffb04a', 0.55, [0.35, 7, n, 2]).pool(0, 0, 200, 180, '#ff9ae0', 0.22);
    k.lathe([[4, 0], [5, 3], [1, 6], [1, 9], [6, 15], [0, 12]], n % 2 ? '#ff8ae0' : '#7dffae', { at: [12, 42, 7], n: 9, glow: 0.8 });
  },
  reactor: (k, r) => {
    k.lathe([[r * 1.04, 0], [r, 20], [r * 0.8, 30], [r * 0.74, 44], [0, 44]], '#474e70', { n: 28, gloss: 0.3 }).torus(r * 0.98, 4, '#e0a53c', { at: [0, 20, 0], rot: [PI / 2, 0, 0], n: 40 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.2; k.lock([[cos(a) * r * 0.86, 24, sin(a) * r * 0.86], [cos(a) * r * 0.98, 92, sin(a) * r * 0.98], [cos(a) * r * 0.74, 160, sin(a) * r * 0.74], [cos(a) * r * 0.3, 186, sin(a) * r * 0.3]], 8, '#7a84ac', { tip: 0.8, gloss: 0.5, n: 8 }); }
    k.lathe([[r * 0.42, 0], [r * 0.5, 8], [r * 0.4, 22], [r * 0.2, 28], [0, 28]], '#474e70', { at: [0, 178, 0], n: 20 }).tube(15, 15, 90, '#b0603a', { at: [0, 236, 0], n: 12, gloss: 0.5 });
    // It breathes: about as often as someone asleep
    const beat: Beat = [0.55, 1.25, 0, 0];
    const breath = (t: number) => 0.5 + 0.5 * sin(t * 1.25);
    k.live('core', 0, 104, 0, (g, t) => { g.scale.setScalar(0.86 + breath(t) * 0.16); g.rotation.y = t * 0.5; }, (q) => q.ball(40, 46, 40, '#ff9a3a', { glow: 1.45, n: 22 }).lathe([[41.5, -8], [43, 0], [41.5, 8]], '#ffe0a0', { glow: 1.7, n: 28 }));
    k.live('coreringA', 0, 104, 0, (g, t) => g.rotation.set(0.5 + sin(t * 0.4) * 0.2, t * 0.9, 0), (q) => { q.torus(62, 4, BRASS, { rot: [PI / 2, 0, 0], n: 44, gloss: 0.9 }); for (let i = 0; i < 6; i++) q.box(12, 12, 12, '#e4e2ee', { at: [cos(i * PI / 3) * 62, 0, sin(i * PI / 3) * 62], r: 2 }); });
    k.halo(0, 104, 70, 520, '#ff8a2e', 0.62, beat).pool(20, 40, 760, 640, '#ff8a3a', 0.6, beat).pool(0, 0, 330, 300, '#ffb04a', 0.6, beat);
    for (let i = 0; i < 3; i++) k.b(10, 6, 4, '#ff5a3a', -30 + i * 14, 34, r * 0.8, { glow: 1.7 });
    k.puffs(r * 0.72, 40, r * 0.66, 5, 90, 0.3, '#ffe8d0', 0.4, 24);
  },
  motor: (k, r) => {
    // An engine off one of the fighters, on a stand, in pieces that all have a tag
    for (const x of [-1, 1]) k.slab([[-16, 0], [16, 0], [8, 36], [-8, 36]], 8, '#e0a53c', { at: [x * r * 0.5, 0, 0], rot: [0, PI / 2, 0], bevel: 0.8 });
    k.tube(20, 20, r * 1.5, '#8d98bd', { at: [0, 54, 0], rot: [0, 0, PI / 2], n: 20, gloss: 0.6 }).tube(24, 24, 9, '#474e70', { at: [-r * 0.5, 54, 0], rot: [0, 0, PI / 2], n: 20 }).tube(24, 24, 9, '#474e70', { at: [r * 0.3, 54, 0], rot: [0, 0, PI / 2], n: 20 }).lathe([[14, 0], [22, 20], [20, 20], [0, 6]], '#5a4a4a', { at: [-r * 0.72, 54, 0], rot: [0, 0, PI / 2], n: 18 });
    for (let i = 0; i < 5; i++) k.limb([-20 + i * 9, 72, 8], [-24 + i * 9, 40, 22], 1.6, 1.6, i % 2 ? '#c8452e' : '#3f7f92', { n: 5 });
    k.live('fan', r * 0.76, 54, 0, (g, t) => void (g.rotation.x = t * (1.5 + sin(t * 0.6))), (q) => { q.ball(7, 7, 7, BRASS, { n: 10, gloss: 0.8 }); for (let i = 0; i < 7; i++) q.slab([[-3, 5], [3, 5], [5, 19], [-3, 19]], 1.6, '#dfe6ee', { rot: [(i / 7) * PI * 2, PI / 2 + 0.4, 0], bevel: 0.2 }); });
    k.b(14, 4, 9, RED, 16, 77, -4).halo(r * 0.76 + 8, 62, 12, 60, '#ffe0a0', 0.8, [1, 23, 0, 1]);
  },
  sheeted: (k, r) => {
    // Nobody has been told what this is. It has wings.
    k.lathe([[r * 0.8, 0], [r * 0.7, 8], [0, 8]], '#3a3f58', { n: 16 });
    const [c, fold] = ['#d8cfb8', '#a89f8e'];
    k.lathe([[r * 1.12, 0], [r * 1.02, 4], [r * 0.5, 9], [0, 9]], shade(c, -0.08), { n: 11 });
    k.ball(r * 0.86, 56, 25, c, { at: [0, 4, 0], n: 18 }).ball(21, 36, r * 0.98, c, { at: [12, 2, 0], n: 18 }).limb([-34, 34, 0], [-47, 104, 0], 21, 5, c, { n: 10 }).limb([26, 26, 0], [r * 0.98, 12, 0], 26, 11, c, { n: 12 });
    // Folds pulled down to the pegs, and a rope to be sure
    for (const [x, z, y, hx, hz] of [[-20, 22, 40, -30, 50], [-44, 14, 40, -58, 34], [36, 18, 30, 50, 40], [12, 52, 22, 2, 66], [22, 50, 22, 34, 62], [4, 24, 42, -8, 48]] as const) k.limb([x, y, z], [hx, 7, hz], 1.2, 3.4, fold, { n: 5, bare: true });
    for (const x of [-16, 32]) k.lock([[x, 5, -44], [x, 44, -23], [x, 61 - max(0, x) * 0.22, 0], [x, 44, 24], [x, 5, 46]], 2, '#8a5a34', { n: 6 }).b(6, 9, 6, '#474e70', x, 5, 47);
    k.b(15, 20, 1.4, '#ffd23a', 6, 40, 28, { rot: [-0.5, 0, 0.1] }).b(9, 2, 1.6, '#4a3a2a', 6, 42, 28.8, { rot: [-0.5, 0, 0.1], bare: true });
  },
  hoist: (k, r) => {
    k.box(r * 1.4, 14, r * 1.4, '#474e70', { at: [0, 7, 0], r: 2 }).box(18, 200, 18, '#e0a53c', { at: [0, 104, 0], r: 2 });
    for (let i = 0; i < 6; i++) k.b(20, 10, 20, '#2a2438', 0, 30 + i * 34, 0);
    k.box(150, 15, 15, '#e0a53c', { at: [58, 206, 14], rot: [0, -0.36, 0], r: 2 });
    k.live('hook', 116, 200, 36, (g, t) => g.rotation.set(sin(t * 0.8) * 0.05, 0, sin(t * 1.1) * 0.07), (q) => q.limb([0, 0, 0], [0, -56, 0], 1.2, 1.2, '#2a2438', { n: 5 }).box(12, 14, 10, '#c8452e', { at: [0, -60, 0], r: 2 }).lock([[0, -66, 0], [7, -76, 0], [0, -84, 0], [-7, -77, 0]], 2.8, '#cfd6e0', { tip: 0.6, n: 8 }));
  },
  loomring: (k, r) => loomRing(k, r),
  duty2: (k, r, n) => station2(k.at(0, 0, k.world([0, 0, 0])[0] < 0 ? 2.4 : 0.74), r, n, true),
  dummy: (bay, r, n) => {
    const k = bay.at(0, 0, 0.9);
    k.lathe([[r, 0], [r * 0.9, 6], [6, 9], [5, 40], [0, 40]], '#3a3f58', { n: 16 });
    k.stack([[36, 10, 8, 8], [56, 14, 10, 10], [80, 17, 11, 11], [92, 10, 8, 8]], '#e0c48c', { n: 14 }).ball(10, 12, 10, '#e0c48c', { at: [0, 106, 0], n: 12 }).limb([0, 78, -34], [0, 78, 34], 4.4, 4.4, WOOD, { n: 8 });
    k.torus(12, 1.4, '#6a4630', { at: [0, 58, 0], rot: [PI / 2, 0, 0], n: 16 }).tube(10, 10, 2, RED, { at: [-11, 72, 0], rot: [0, 0, PI / 2], n: 14 });
    if (n % 2) k.lathe([[11, 0], [12, 4], [8, 12], [0, 13]], '#4a5a7a', { at: [0, 112, 0], n: 12, gloss: 0.5 }); else k.b(3, 3, 9, '#2a2438', -9.4, 108, 0);
  },
  arms: (k, r) => {
    k.box(r * 1.8, 74, 14, WOOD, { at: [0, 37, -22], r: 2 });
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 13; k.limb([x, 14, -10], [x, 96, -14], 1.7, 0.9, ['#cfd6e0', '#8a5a34', '#cfd6e0', '#8a5a34'][i]!, { n: 6, gloss: 0.8 }).b(11, 2.6, 4, BRASS, x, 34, -10.4).b(3.4, 15, 4, '#3a2a28', x, 24, -10); }
    k.b(r * 1.8, 4, 20, shade(WOOD, 0.1), 0, 12, -14).b(r * 1.8, 4, 8, shade(WOOD, 0.1), 0, 62, -12);
  },
  mats: (k) => { for (let i = 0; i < 4; i++) k.tube(12, 12, 62, i % 2 ? '#3f7f92' : '#a3352f', { at: [(i % 3) * 25 - 24, i > 2 ? 34 : 12, 0], rot: [PI / 2, 0, 0], n: 14 }).tube(5, 5, 63, CREAM, { at: [(i % 3) * 25 - 24, i > 2 ? 34 : 12, 0], rot: [PI / 2, 0, 0], n: 10, bare: true }); k.b(26, 3, 18, CREAM, 0, 26, -8, { rot: [0, 0.3, 0.1] }); },
};

function guitar(k: Bay): void {
  k.slab([[-22, -9], [-14, -12], [-6, -8], [2, -9.6], [9, -6], [9, 6], [2, 9.6], [-6, 8], [-14, 12], [-22, 9], [-25, 0]], 6, '#c87a36', { at: [0, 4, 0], rot: [-PI / 2, 0, 0], bevel: 1, gloss: 0.6 }).tube(4, 4, 1, '#2a1a18', { at: [-1, 7.6, 0], n: 12 }).b(40, 2, 4, '#4a2a20', 26, 7.4, 0).b(10, 2.4, 6.4, '#4a2a20', 48, 7.4, 0).b(2, 2, 11, '#4a2a20', -14, 7.8, 0);
}
function crate(k: Bay, r: number, n: number): void {
  const col = ['#5a6a4e', '#6a6250', '#4e5f78'][n % 3]!;
  const c = k.at(0, 0, (n % 5) * 0.14 - 0.28);
  c.box(r * 1.6, r * 0.9, r * 1.2, col, { at: [0, r * 0.45, 0], r: 2 }); for (const x of [-0.55, 0.55]) c.b(r * 0.14, r * 0.94, r * 1.26, shade(col, -0.3), x * r, r * 0.45, 0);
  c.b(r * 0.6, 4, 3, CREAM, 0, r * 0.5, r * 0.62).b(r * 0.34, 4, 4, BRASS, 0, r * 0.72, r * 0.62);
  if (n % 2) c.box(r, r * 0.6, r * 0.8, shade(col, 0.14), { at: [-r * 0.1, r * 1.22, 0], rot: [0, 0.3, 0], r: 2 });
  else c.b(20, 2, 14, '#e8d8b0', 0, r * 0.93, 0, { rot: [0, 0.4, 0] }).mug(r * 0.44, r * 0.9, -4);
}
/** A console with somebody at it, facing +x. `bare`: nobody on duty. */
function station2(k: Bay, r: number, n: number, bare = false): void {
  const s = r / 44;
  k.slab([[r * 0.1, 40], [r * 0.12, 46], [r * 0.5, 50], [r * 0.68, 78], [r * 0.95, 80], [r * 0.98, 0], [r * 0.6, 0], [r * 0.5, 38]], r * 1.7, '#3d4c82', { bevel: 1.4, gloss: 0.3 }).b(3, 3, r * 1.7, BRASS, r * 0.86, 81, 0, { gloss: 0.8 });
  for (const q of [-1, 1]) k.screen(r * 0.575, 65, q * r * 0.4, r * 0.7, 24, n % 2 ? '#8fe0ff' : '#ffcf7a', [0, 3, 2, 4, 1][(n + (q > 0 ? 2 : 0)) % 5]!, -0.6, 1, -PI / 2);
  for (let i = 0; i < 9; i++) k.b(3, 2, 4, ['#ffcf7a', '#ff6a4a', '#7fe0ff', '#7dffae'][(i * 3 + n) % 4]!, r * 0.3, 50, (i - 4) * r * 0.17, { glow: 1.5 });
  k.pool(r * 0.2, 0, 150 * s, 170 * s, n % 2 ? '#6fd0ff' : '#ffc070', 0.34);
  if (bare) return;
  const c = k.at(-r * 0.36, 0);
  c.lathe([[15, 0], [5, 4], [5, 23], [0, 23]], '#8a7446', { n: 10 }).box(25, 6, 23, '#2c375e', { at: [2, 26, 0], r: 2.4 }).box(5, 26, 21, '#2c375e', { at: [-13, 44, 0], r: 2 });
  crewmate(c, n % 2 ? CREAM : '#3a5a8a', ['#3a2430', '#c9a05a', '#1c1a26', '#8a4a2e', '#d8d6dc'][n % 5]!, ['#e2b08c', '#7c4a34', '#c89a7a', '#eec3a4'][n % 4]!);
}
/** One of the wing, chocked and hosed up, nose to the west. */
function fighter(k: Bay, color: string, no: Word, open = false): void {
  const S = 2.7;
  const c = wing(color);
  // Engines are cold: only the airframe, not its flames
  c.root.children.slice(1).forEach((o) => o.removeFromParent());
  const p = k.world([0, 44, 0]);
  c.root.position.set(...(p as [number, number, number]));
  c.root.rotation.y = PI;
  c.root.scale.setScalar(S);
  k.yard.root.add(c.root);
  for (const [x, z] of [[-58, 0], [34, -34], [34, 34]] as const) k.limb([x, 34, z], [x, 9, z], 3.4, 3, '#8d98bd', { n: 7 }).tube(9, 9, 7, '#1a1622', { at: [x, 9, z], rot: [PI / 2, 0, 0], n: 14 }).b(6, 7, 12, '#e0a53c', x - 12, 3.5, z).b(6, 7, 12, '#e0a53c', x + 12, 3.5, z);
  k.dark(8, 0, 230, 200, 0.6).pool(0, 0, 420, 330, '#dfe8ff', 0.22);
  k.hoop(118, 122, CREAM, 0, 0, 0.8).word(no, 156, 4, 54, color, 0.95, 0, 54 * 5.33);
  // Fuel line, looping off to its valve
  k.lock([[92, 40, 10], [120, 20, 26], [128, 4, 60], [168, 4, 84]], 4.4, '#2a2438', { tip: 1, n: 12 }).tube(9, 9, 8, RED, { at: [170, 5, 85], n: 12 });
  if (open) { k.b(30, 3, 22, color, -6, 2, 118, { rot: [0, 0.4, 0] }).tube(10, 10, 6, '#8d98bd', { at: [34, 4, 116], n: 12 }).box(34, 26, 20, '#e0a53c', { at: [-84, 13, 40], r: 2 }); for (let i = 0; i < 4; i++) k.b(22, 3, 4, '#e0a53c', -8, 12 + i * 12, 50 - i * 3); }
  k.b(18, 3, 26, '#ffd23a', -34, 1.5, 44, { rot: [0, 0.3, 0] });
}

/** The ring drive lies in the deck, with the Spindle from Lys on its cradle in the middle and the thread running between. */
function loomRing(k: Bay, r: number): void {
  const beat: Beat = [0.3, 2.1, 0, 0];
  // The well
  k.lathe([[r - 10, 0], [r - 6, -40], [r - 26, -92], [0, -96]], '#1c1a44', { n: 40, bare: true }).hoop(0, r - 26, '#4a2a9a', 0, 0, -92, 0.5);
  k.lathe([[r - 12, 0], [r - 12, 5], [r + 2, 5], [r + 4, 0]], BRASS, { n: 56, gloss: 0.7 }).torus(r - 14, 1.6, VIOLET, { at: [0, 3, 0], rot: [PI / 2, 0, 0], glow: 1.7, n: 64 });
  k.yard.lights.add(k.world([0, -70, 0]), [-PI / 2, 0, 0], r * 2.4, r * 2.4, [...rgb('#8a5aff', 0.95), 0], beat);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2 + PI / 12; k.limb([cos(a) * (r - 4), 4, sin(a) * (r - 4)], [cos(a) * (r - 4), 42, sin(a) * (r - 4)], 1.8, 1.6, BRASS, { n: 6 }); }
  k.torus(r - 4, 2.4, BRASS, { at: [0, 43, 0], rot: [PI / 2, 0, 0], n: 60, gloss: 0.8 }).torus(r - 4, 1, BRASS, { at: [0, 24, 0], rot: [PI / 2, 0, 0], n: 60 });
  // Great ring, geared, with a spool at every other tooth
  const spun: string[] = ['#b88aff', '#ff9ae8', '#8fd0ff'];
  k.live('ringout', 0, -34, 0, (g, t) => void (g.rotation.y = t * 0.22), (q) => {
    q.torus(r - 34, 9, '#e4e2ee', { rot: [PI / 2, 0, 0], n: 60, gloss: 0.6 }).torus(r - 34, 3, BRASS, { at: [0, 9, 0], rot: [PI / 2, 0, 0], n: 60, gloss: 0.8 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; q.box(13, 12, 9, i % 2 ? '#8a7ac8' : BRASS, { at: [cos(a) * (r - 20), 0, sin(a) * (r - 20)], rot: [0, -a, 0], r: 0 }); if (i % 2) q.tube(6, 6, 17, spun[(i >> 1) % 3]!, { at: [cos(a) * (r - 34), 15, sin(a) * (r - 34)], n: 9, glow: 1 }); }
    for (let i = 0; i < 24; i++) { const [a, b] = [(i / 24) * PI * 2, (i / 24) * PI * 2 + 1.9]; q.limb([cos(a) * (r - 34), 15, sin(a) * (r - 34)], [cos(b) * 26, 66, sin(b) * 26], 0.8, 0.7, spun[i % 3]!, { glow: 1.5, n: 4 }); }
  });
  k.live('ringin', 0, -8, 0, (g, t) => g.rotation.set(sin(t * 0.5) * 0.16, -t * 0.5, cos(t * 0.5) * 0.16), (q) => { q.torus(r - 78, 5, BRASS, { rot: [PI / 2, 0, 0], n: 48, gloss: 0.9 }); for (let i = 0; i < 8; i++) q.ball(5, 5, 5, '#ff9ae8', { at: [cos(i * PI / 4) * (r - 78), 0, sin(i * PI / 4) * (r - 78)], n: 8, glow: 1.6 }); });
  // Cradle and capsule
  k.lathe([[40, -96], [30, -60], [16, -30], [14, 20], [24, 34], [0, 34]], '#3b3670', { n: 20, gloss: 0.4 });
  for (const s of [-1, 1]) for (const z of [-1, 1]) k.lock([[s * 10, 30, z * 8], [s * 34, 36, z * 20], [s * 40, 62, z * 21]], 4.4, BRASS, { tip: 0.7, gloss: 0.8, n: 6 });
  const key = k.live('spindle', 0, 62, 0, (g, t) => {
    g.position.y = 62 + sin(t * 1.05) * 3;
    g.rotation.set(t * .45, sin(t * .3) * .14, .05);
  }, spindle);
  key.scale.setScalar(1.22);
  k.halo(0, 74, 40, 330, '#c89aff', 0.6, beat).pool(0, 0, 780, 700, '#8a5aff', 0.5, beat);
  k.puffs(0, -60, 0, 5, 110, 0.16, '#b8a0ff', 0.22, 30);
}

// ---------------------------------------------------------------- what each room has that no other does

const upperLeft = BRIDGE.platform.port - BRIDGE.hatch.z;
const upperRight = BRIDGE.platform.starboard - BRIDGE.hatch.z;
const lift = BRIDGE.upper;
const step = BRIDGE.platform.tread;

/** Ease boots, selection rings and nameplates up and down the same two
 * shallow steps. Only the approach through the doors continues aft. */
export function deckHeight(x:number,z:number) {
  if(z < STEPS.y-step || z > HATCH.y+step || x < upperLeft-step || x > upperRight+step)return 0;
  const edge=Math.min(z-STEPS.y,HATCH.y-z,x-upperLeft,upperRight-x);
  return lift * THREE.MathUtils.clamp(1+edge/step,0,1);
}

/** The gallery is wide enough for four. Keep the bronze seam and the
 * two carved leaves at their film size, with a wider return on each.
 * The near wall falls away like the other cutaway walls as we pass. */
function bridgeDoors(k:Bay) {
  const bay=k.at(HATCH.x,HATCH.y,0,lift);
  const halves=[-1,1].map(d=>{
    const port=bay.at(0,0,-PI/2);
    const panel=port.live('wardroom '+d,0,0,0,null,q=>{
      wardroomLeaf(q,-d);
      q.box(7,153,58,'#212342',{at:[-3,76,-71*d],r:1});
      q.box(3,145,54,'#76392f',{at:[.8,76,-71*d],r:1.5});
      q.box(1,137,49,'#722b3e',{at:[2.3,76,-71*d],r:1});
      for(const z of [47,89,93])q.box(1.4,136,1.3,BRASS,{at:[3,76,-z*d],r:.33});
      for(const y of [18,42,110,134]){
        q.box(1.17,3,42,BRASS,{at:[3,y,-68*d],r:.52});
        q.box(1.32,1.12,27,WARM,{at:[3.3,y,-68*d],glow:1.17,bare:true});
      }
      q.torus(13,1.93,BRASS,{at:[3.4,76,-68*d],rot:[0,PI/2,0],n:32});
      q.box(1.76,10,10,BRASS,{at:[3.4,76,-68*d],rot:[PI/4,0,0]});
    });
    panel.name='Wardroom door '+d;
    const casing=bay.live('wardroom jamb '+d,0,0,0,null,q=>{
      q.box(110,158,14,'#23315b',{at:[d*155,78,11],r:2});
      q.box(95,143,3,'#313d6c',{at:[d*158,76,19],r:1});
      for(const x of [106,205]){
        q.box(11,158,23,'#181b37',{at:[x*d,79,11],r:2});
        q.box(4,154,7,BRASS,{at:[x*d,77,23],r:.76});
        q.box(1.3,142,2,'#ffe4a5',{at:[x*d,77,27],glow:1.42});
      }
      for(const y of [7,28,136,151])
        q.box(106,4,5,BRASS,{at:[155*d,y,21],r:.6});
      for(let i=-1;i<=1;i++)
        q.box(22,22,3,i?BRASS:'#ffd890',{at:[(155+27*i)*d,82,21],rot:[0,0,PI/4],r:1.1,glow:i?undefined:1.03});
    });
    return {panel,casing,d};
  });
  const bar=bay.live('wardroom lintel',0,0,0,null,q=>{
    q.box(226,12,21,'#252d4e',{at:[0,155,3],r:1.7});
    q.box(225,4,24,BRASS,{at:[0,151,4],r:.88});
    q.box(132,2,3,WARM,{at:[0,157,14],r:.33,glow:1.69});
    for(let i=-1;i<=1;i++)q.box(8,8,4,BRASS,{at:[i*14,157,17],r:.56,rot:[0,0,PI/4]});
  });
  // Also respond to a wingmate approaching from behind a shared camera.
  k.yard.approach=players=>{
    let gap=Infinity,forward=0;
    for(const p of players){
      const dy=p.y-HATCH.y;
      gap=min(gap,hypot(max(0,abs(p.x)-86),dy));
      forward=max(forward,THREE.MathUtils.smoothstep(-dy,-34,95));
    }
    const unlock=1-THREE.MathUtils.smoothstep(gap,192,244);
    const travel=1-THREE.MathUtils.smoothstep(gap,87,214);
    bar.scale.y=1-forward*.986;
    bar.visible=forward<.96;
    for(const {panel,casing,d} of halves){
      panel.position.set(d*101*travel,lift,HATCH.y-6.6*unlock);
      panel.scale.y=casing.scale.y=1-.93*forward;
      panel.visible=travel<.999 && forward<.96;
    }
    return travel;
  };
  sill(bay,0,0,200,0);
}

function watchDeck(k:Bay) {
  const origin=onDeck({x:0,z:0});
  bridgeFloor(k.at(origin.x,origin.y,PI/2));
  // The cutaway has stairs on the gallery side of the hatch, where
  // the film set has a level corridor.
  k.b(200,lift/2,step,'#2a3866',0,lift/4,HATCH.y+step/2,{r:1.4});
  k.b(162,2,2,WARM,0,lift/2-1,HATCH.y+step,{glow:1.14});
  k.at(0,0,0,lift).pool(COMMAND.x,COMMAND.y,342,286,WARM,.43);
  bridgeDoors(k);
  // The same indexed keys, paired screens and low blue seats as in
  // the film. Clock and relief positions remain clear of the centre lane.
  for(const post of [BRIDGE.pilot,BRIDGE.engineer]){
    const p=onDeck(post),desk=k.at(p.x,p.y,PI/2+post.yaw);
    const low=post===BRIDGE.engineer;
    seat(desk,low?'#2c3a68':'#34457c','#8a7446',false,low);
    station(desk,74,'#3c4d86','#8a7446',['#ffcf7a','#7fe0ff','#7fe0ff']);
    rack(desk,74,'#8a7446',2);
    for(const d of [-1,1])desk.screen(64.32,67.4,18.5*d,31,13,low?'#ffcf7a':'#8fe0ff',d>0?2:3,0,1,-PI/2);
    desk.pool(40,0,135,148,low?WARM:COOL,.33);
  }
  const radio=k.at(RELAY.x-155,RELAY.y,PI/2);
  reliefDesk(radio);
  routeLever(radio.at(-40,144,0,80));
  k.pool(RELAY.x,RELAY.y,153,195,'#7be2ff',.31);
}

type Dress = (k: Bay, st: Look) => void;
const DRESS: Partial<Record<RoomId, Dress>> = {
  bridge: (k, st) => {
    watchDeck(k);
    k.pool(0,NAVIGATION.y,420,360,'#8fc8ff',.36);
    // The step down to the pit, and its rail
    k.b(880, 9, 16, st.trim, 0, 3, -1256, { gloss: 0.7 });
    rail(k, [[-436, -1262], [-70, -1262]], 40, BRASS, 0, 74); rail(k, [[70, -1262], [436, -1262]], 40, BRASS, 0, 74); rail(k, [[-70, -1262], [70, -1262]], 40, BRASS, 0, 70);
    bow(k, st);
    // Shoes somebody kicked off, and a cushion, by the plotting table
    k.box(26, 7, 26, '#c8604a', { at: [215, 4, -600], rot: [0, 0.4, 0], r: 3 });
  },
  fore: (k) => { pit(k, 0, -470, -110, 76, 'fore'); lane(k, -540, 0); },
  gallery: (k, st) => {
    for (const [z, w, c] of [[230, 150, '#7c2831'], [230, 120, '#97353a']] as const) k.mark(1720, w, c, 0, z, 0, z === 230 && w === 150 ? 0.4 : 0.5);
    for (const s of [-1, 1]) k.mark(1720, 3, BRASS, 0, 230 + s * 66, 0, 0.7).mark(1720, 1.6, BRASS, 0, 230 + s * 56, 0, 0.7);
    for (let i = 0; i < 27; i++) k.mark(17, 17, i % 2 ? '#c8944a' : '#b8505a', -832 + i * 64, 230, PI / 4, 0.7);
    gateway(k, 0, 100, 'BRIDGE', st);
    southDoor(k, 412, 100, st); chevrons(k, 0, 372, -PI / 2, CREAM);
    k.word('SICK BAY', -1000, 268, 28, CREAM, 0.85, 0, 92).word('MESS', 1004, 268, 28, CREAM, 0.85, 0, 110);
    for (const s of [-1, 1]) { chevrons(k, s * 915, 215, s > 0 ? 0 : PI, CREAM); elbow(k, s * 950, 120, 310, st); }
    memorial(k, 645, st);
    // On the sill: a brass telescope, a jam jar of tea, and the ship's cat, who is not on any list
    k.limb([-690, 52, -2], [-650, 62, -16], 4, 5.4, BRASS, { n: 9, gloss: 1 }).limb([-672, 33, -6], [-672, 54, -8], 2, 2, BRASS, { n: 6 }).mug(-560, 32, -4, '#3f7f92');
    k.live('cat', -450, 33, -6, (g, t) => g.scale.set(1, 1 + sin(t * 1.4) * 0.04, 1), (q) => { q.ball(15, 9, 9, '#3a3444', { at: [0, 7, 0], n: 14 }).ball(7, 6.4, 6.4, '#3a3444', { at: [13, 8, 4], n: 12 }).lock([[-13, 5, 0], [-15, 4, 8], [-2, 3, 12], [8, 3, 11]], 3, '#3a3444', { tip: 0.6 }); for (const z of [0, 7]) q.lock([[12, 12, z], [12, 18, z]], 2.6, '#3a3444', { n: 3 }); q.ball(3, 2.4, 3, CREAM, { at: [19, 6, 5], n: 7 }); });
    // Between the windows: what she looks like from outside, and her name
    k.b(118, 58, 4, WOOD, -212, 112, 1).b(108, 48, 5, '#223058', -212, 112, 1.6).slab([[-46, 0], [-30, 8], [6, 10], [16, 20], [22, 10], [48, 1], [40, -6], [-30, -9]], 3, CREAM, { at: [-212, 110, 5], bevel: 0.6 }).b(118, 3, 6, BRASS, -212, 80, 2);
    k.live('clockhand', 175, 108, 3.6, (g, t) => void (g.rotation.z = -t * 0.105), (q) => q.box(2, 17, 1.4, '#2a2230', { at: [0, 7, 0], r: 0 }));
  },
  sick: (k, st) => {
    sideDoor(k, -1068, 120, 310, st);
    // A path of stars somebody painted for the children, back when she was going to carry children
    for (let i = 0; i < 9; i++) k.slab([[0, 7], [1.8, 2.2], [6.6, 2.2], [2.8, -1], [4, -6], [0, -3], [-4, -6], [-2.8, -1], [-6.6, 2.2], [-1.8, 2.2]].map(([a, b]) => [a! * 1.5, b! * 1.5]), 0.6, i % 2 ? '#e8b84a' : '#e88a7a', { at: [-1130 - i * 46, 0.9, 214 + sin(i * 1.3) * 14], rot: [-PI / 2, 0, i], bevel: 0, bare: true });
    k.b(66, 1, 22, RED, -1420, 0.7, 330, { bare: true }).b(22, 1.1, 66, RED, -1420, 0.7, 330, { bare: true }).hoop(56, 61, RED, -1420, 330);
    k.b(64, 74, 12, '#e8eef0', -1190, 110, 4).b(3, 70, 13, '#9ab0b8', -1190, 110, 4.6).b(18, 6, 2, RED, -1174, 128, 11).b(6, 18, 2, RED, -1174, 128, 11.2);
    for (const [i, x] of [[0, -1545], [2, -1376], [7, -1690]] as const) k.drawing(i, x, 104, 1.5 - 50, 34, i ? 0.06 : -0.08);
    k.pool(-1420, 250, 760, 460, '#e4fff6', 0.3);
  },
  mess: (k, st) => {
    sideDoor(k, 1068, 120, 310, st);
    // The hatch: a lit kitchen seen through the wall
    k.b(200, 74, 3, '#ffdca0', 1574, 102, -58.4, { glow: 0.95 }).b(212, 7, 14, BRASS, 1574, 142, -56, { gloss: 0.7 }).b(7, 80, 12, BRASS, 1471, 102, -56).b(7, 80, 12, BRASS, 1677, 102, -56);
    k.b(196, 4, 8, WOOD, 1574, 112, -55); for (let i = 0; i < 9; i++) k.tube(6 + (i % 3), 5, 15 + (i % 4) * 3, ['#c8452e', '#3f7f92', '#e8d8b0', '#d9a94e'][i % 4]!, { at: [1494 + i * 20, 122, -54], n: 9 });
    for (let i = 0; i < 6; i++) k.limb([1500 + i * 30, 138, -52], [1500 + i * 30, 124, -52], 0.8, 0.8, '#2a2230', { n: 4 });
    k.halo(1574, 100, -40, 340, '#ffc070', 0.55).pool(1574, 40, 420, 190, '#ffc070', 0.6);
    // The board: drawings from home, the watch list, one tile of a mission patch
    k.b(172, 84, 5, WOOD, 1240, 106, -57).b(160, 72, 6, '#b8854e', 1240, 106, -56);
    [[0, -58, 122], [1, -20, 126], [2, 20, 120], [3, 58, 124], [5, -50, 88], [4, -8, 86], [7, 30, 86], [6, 62, 88]].forEach(([i, x, y]) => k.drawing(i!, 1240 + x!, y!, -52.4, 31, (i! % 3 - 1) * 0.09).ball(1.6, 1.6, 1.6, i! % 2 ? RED : '#ffd23a', { at: [1240 + x!, y! + 13, -51.6], n: 6 }));
    k.limb([1200, 156, -52], [1280, 156, -52], 3, 3, BRASS, { n: 7 }).halo(1240, 150, -44, 200, WARM, 0.5).pool(1240, 10, 260, 200, WARM, 0.5);
    k.b(70, 40, 3, '#26483f', 1384, 112, -57).b(74, 3, 4, WOOD, 1384, 91, -56); for (let i = 0; i < 4; i++) k.b(30 + (i * 13) % 24, 2, 1, CREAM, 1378, 124 - i * 8, -55, { bare: true });
  },
  spine: (k) => {
    pit(k, 0, 560, 830, 76, 'spineA'); pit(k, 0, 1100, 1440, 76, 'spineB'); lane(k, 420, 1490);
    const st = STYLE.spine;
    k.word('FLIGHT DECK', -178, 1036, 32, CREAM, 0.85, 0, 132).word('AIRLOCK CLUB', 178, 1036, 32, '#ffb0f0', 0.85, 0, 132);
    for (const s of [-1, 1]) { chevrons(k, s * 62, 960, s > 0 ? 0 : PI, s > 0 ? '#ff9ae8' : CREAM); elbow(k, s * 100, 860, 1060, st); }
    k.word('GALLERY', 0, 486, 28, CREAM, 0.7, 0, 130);
    k.puffs(-84, 4, 700, 5, 80, 0.3, '#dfe6ff', 0.32, 16).puffs(84, 4, 1250, 5, 80, 0.26, '#dfe6ff', 0.32, -16);
  },
  flight: (k, st) => {
    sideDoor(k, -248, 860, 1060, st);
    // Launch rails, out through the doors and over the edge
    for (const z of [800, 1100]) {
      for (const s of [-1, 1]) k.b(900, 6, 7, '#8d98bd', -1330, 3, z + s * 17, { gloss: 0.6 }).b(900, 2, 12, '#23263a', -1330, 1, z + s * 17, { bare: true });
      k.mark(330, 26, '#23263a', -1070, z, 0, 0.6);
      for (let i = 0; i < 14; i++) k.pool(-900 - i * 62, z, 60, 40, '#7fd0ff', 1, [1, 3.4, -i * 0.5, 3]);
      for (let x = -1300; x > -1770; x -= 78) k.b(12, 10, 66, '#4c5b84', x, -7, z).limb([x, -8, z], [x + 60, -112, z], 4, 6, '#36426c', { n: 6 });
      k.b(16, 26, 84, RED, -1784, 4, z).b(4, 8, 80, '#ff5a4a', -1794, 10, z, { glow: 1.7 }).halo(-1794, 10, z, 220, '#ff5a4a', 0.7, [0.8, 2.4, z, 0]);
    }
    // The bay door: runners, a tall leaf slid back to the north, a short stump to the south, and the field that keeps the air in
    k.box(40, TALL + 12, 44, '#a3352f', { at: [-1250, (TALL + 12) / 2, 668], r: 3 }).b(44, 8, 48, CREAM, -1250, TALL + 10, 668).box(40, 40, 40, '#a3352f', { at: [-1250, 20, 1236], r: 3 }).b(44, 6, 44, CREAM, -1250, 42, 1236);
    for (let i = 0; i < 5; i++) k.b(42, 11, 45.4, i % 2 ? '#1d2340' : '#e0a53c', -1250, 26 + i * 11, 668, { bare: true });
    k.b(26, SINK, 520, shade(st.high, -0.3), -1253, -SINK / 2 - 1, 950).b(30, 5, 520, '#e0a53c', -1252, 1, 950);
    for (let i = 0; i < 26; i++) k.mark(26, 11, '#1d2340', -1222, 700 + i * 20, 0.5, 0.9);
    k.mark(30, 520, '#e0a53c', -1222, 950, 0, 0.7);
    k.pool(-1246, 950, 150, 620, '#3aa0ff', 0.75, [0.3, 1.6, 0, 0]);
    for (let i = 0; i < 9; i++) k.halo(-1238, 6, 700 + i * 62, 90, '#5fc0ff', 0.7, [0.6, 2, i * 0.7, 0]);
    // Lanes and letters big enough to read from the gallery
    for (const z of [690, 950, 1206]) for (let i = 0; i < 12; i++) k.mark(38, 5, '#e8c04a', -1150 + i * 66, z, 0, 0.7);
    k.word('KEEP CLEAR', -1090, 950, 60, '#e8c04a', 0.7, 0, 220).word('ORIHIME', -400, 1010, 56, CREAM, 0.5, 0, 230);
    k.mark(8, 180, '#e8c04a', -300, 960, 0, 0.7);
    // Along the back: suits on their hooks, a shelf of helmets, the board where the wing chalks its landings
    const at = -1000;
    for (let i = 0; i < 4; i++) { const x = at + i * 44; k.stack([[0, 10, 6, 6], [34, 13, 7, 7], [62, 15, 7, 7], [70, 8, 6, 6]], ['#3f8fa8', '#d8475a', '#e0a53c', CREAM][i]!, { at: [x, 34, 641], n: 9 }).limb([x, 108, 638], [x, 100, 646], 1.6, 1.6, BRASS, { n: 5 }).ball(11, 11, 11, CREAM, { at: [x, 133, 645], n: 12, gloss: 0.6 }).ball(7, 6, 6, '#3a6ac8', { at: [x, 132, 651], n: 9, gloss: 1 }); }
    k.b(190, 4, 24, WOOD, at + 66, 120, 648);
    k.screen(-740, 112, 646, 120, 52, '#ffd08a', 0).b(130, 62, 4, '#23263a', -740, 112, 643);
    k.sign('02', -1105, 118, 645.6, 70, CREAM, 100).drawing(1, -640, 112, 645.4, 32, 0.05);
    for (let i = 0; i < 3; i++) k.pool(-1000 + i * 260, 960, 420, 560, '#dfe8ff', 0.16);
  },
  club: (k, st) => {
    sideDoor(k, 272, 860, 1060, st);
    // The old airlock itself, sealed for good, with a neon round it
    k.tube(74, 74, 10, '#4a4470', { at: [590, 100, 640], rot: [PI / 2, 0, 0], n: 36 }).torus(70, 7, '#8a80b8', { at: [590, 100, 646], n: 40, gloss: 0.7 }).torus(83, 2.6, '#ff5ad8', { at: [590, 100, 648], n: 48, glow: 1.9 }).torus(26, 4, BRASS, { at: [590, 100, 650], n: 26, gloss: 0.9 });
    for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.limb([590 + cos(a) * 24, 100 + sin(a) * 24, 650], [590 + cos(a) * 62, 100 + sin(a) * 62, 648], 3.4, 3.4, '#8a80b8', { n: 6 }); }
    k.halo(590, 100, 662, 380, '#ff5ad8', 0.26, [0.3, 3.3, 0, 0]);
    k.sign('AIRLOCK CLUB', 850, 118, 646, 30, '#ffb0f0', 116).b(124, 36, 3, '#1c1436', 850, 118, 643);
    // Stage: a lit edge, coloured cloth
    k.b(330, 2, 118, '#3a2566', 590, 0.6, 716, { bare: true }).b(330, 2, 4, '#ff7ae0', 590, 1.6, 776, { glow: 1.6 }).b(4, 2, 118, '#ff7ae0', 425, 1.6, 716, { glow: 1.6 }).b(4, 2, 118, '#ff7ae0', 755, 1.6, 716, { glow: 1.6 });
    // Dance floor: five by five, each panel on its own beat
    k.b(336, 1.4, 336, '#141028', 590, 0.6, 985, { bare: true });
    const hue = ['#ff5ad8', '#5ab8ff', '#ffc84a', '#8aff9a', '#b07aff'];
    for (let i = 0; i < 25; i++) { const [a, b] = [i % 5, Math.floor(i / 5)]; const [x, z] = [590 + (a - 2) * 65, 985 + (b - 2) * 65]; k.mark(60, 60, '#2c2456', x, z, 0, 1.4).pool(x, z, 64, 64, hue[(a * 2 + b * 3) % 5]!, 0.62, [0.86, 3.35, (a + b * 2) * 1.26, 0], 1); }
    // Bulbs strung along the back wall
    for (let i = 0; i < 19; i++) { const x = 290 + i * 33.4; const y = 152 - abs(sin(i * 0.62)) * 14; if (abs(x - 590) < 92) continue; k.ball(3.4, 4.4, 3.4, hue[i % 5]!, { at: [x, y, 650], glow: 1.6, n: 7 }).halo(x, y, 654, 54, hue[i % 5]!, 0.6, [0.7, 3.35, i * 1.6, 0]); if (i) k.limb([x, y + 4, 649], [x - 33.4, 156 - abs(sin((i - 1) * 0.62)) * 14, 649], 0.7, 0.7, '#1a1430', { n: 4, bare: true }); }
    // Behind the bar: shelves, and a neon bird
    k.b(12, 64, 250, '#2a1c4a', 912, 60, 945); for (const y of [44, 70]) { k.b(18, 3, 244, '#c88a4a', 908, y, 945); for (let i = 0; i < 16; i++) k.tube(3.6, 2, 17, ['#7dffae', '#ffb43a', '#8fdcff', '#ff8ae0', '#c8452e'][(i * 3 + y) % 5]!, { at: [906, y + 10, 835 + i * 14.6], n: 7, glow: 0.75 }); }
    k.pool(880, 945, 150, 330, '#ffb060', 0.4);
    k.word('AIRLOCK CLUB', 330, 1010, 20, '#ff9ae8', 0.7, 0, 110);
  },
  loom: (k, st) => {
    gateway(k, 1500, 100, 'LOOM ROOM', st);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.mark(150, i % 2 ? 2 : 4, i % 2 ? '#8a6ad8' : BRASS, cos(a) * 262, 1860 + sin(a) * 262, -a, 0.6); }
    k.hoop(196, 199, BRASS, 0, 1860, 0.7).hoop(336, 341, BRASS, 0, 1860, 0.7).hoop(346, 348, BRASS, 0, 1860, 0.7);
    // Thread from the ring drawn up over the back wall, where the ship takes it
    for (let i = 0; i < 26; i++) { const a = -PI * 0.5 + (i - 12.5) * 0.105; if (abs(cos(a) * 380) < 118) continue; k.limb([cos(a) * 372, 160, 1860 + sin(a) * 372], [cos(a) * 372, 26, 1860 + sin(a) * 372], 0.9, 0.9, ['#b88aff', '#ff9ae8', '#8fd0ff'][i % 3]!, { glow: 1.4, n: 4, bare: true }); }
    // Where Ilma stands
    k.lathe([[40, 0], [38, 3], [30, 3.4], [0, 3.4]], '#4a4688', { at: [205, 0, 2015], n: 30 }).hoop(30, 34, TEAL, 205, 2015, 3.8, 1.6).hoop(14, 16, TEAL, 205, 2015, 3.8, 1.2).pool(205, 2015, 260, 230, '#6fd8ff', 0.6, [0.2, 9, 0, 0]);
    k.word('WORKSHOP', -420, 1912, 28, CREAM, 0.85, 0, 92).word('TRAINING', 420, 1912, 28, CREAM, 0.85, 0, 92);
    for (const s of [-1, 1]) { chevrons(k, s * 330, 1860, s > 0 ? 0 : PI, CREAM); elbow(k, s * 372, 1765, 1955, st); }
  },
  shop: (k, st) => {
    sideDoor(k, -488, 1765, 1955, st);
    // Everything has a painted outline to go back to, and almost none of it has
    k.b(196, 74, 5, '#c8a06a', -722, 112, 1503).b(200, 4, 8, WOOD, -722, 150, 1504).b(200, 4, 8, WOOD, -722, 75, 1504);
    for (let i = 0; i < 9; i++) { const x = -806 + i * 21; const h = 24 + ((i * 17) % 22); if (i % 4 === 3) k.torus(9, 3, '#3f7f92', { at: [x, 114, 1508], n: 16, gloss: 0.6 }); else k.b(5, h, 4, i % 2 ? '#8a5a34' : '#cfd6e0', x, 112, 1508, { gloss: 0.6 }).b(13, 9, 5, ['#cfd6e0', '#c8452e', '#474e70'][i % 3]!, x, 112 + h / 2, 1508, { gloss: 0.7 }); }
    k.halo(-722, 158, 1520, 230, '#ffc880', 0.5).pool(-700, 1600, 460, 300, '#ffc880', 0.6);
    // Warmest wall on the ship, so this is where the washing goes
    k.live('washing', -565, 154, 1514, (g, t) => { g.rotation.x = sin(t * 0.9) * 0.07; }, (q) => {
      cable(q, [-62, 0, 0], [62, 0, 0], 6, 0.9, '#e8e0c8');
      q.slab([[-13, 0], [13, 0], [22, -9], [16, -17], [12, -13], [12, -44], [-12, -44], [-12, -13], [-16, -17], [-22, -9]], 2, '#c23b32', { at: [-36, -5, 0], bevel: 0.4 }).slab([[-13, 0], [13, 0], [13, -34], [2, -34], [0, -12], [-2, -34], [-13, -34]], 2, '#3a5a8a', { at: [6, -6, 0], bevel: 0.4 });
      for (const [x, c] of [[30, '#ffd23a'], [40, '#ffd23a'], [52, '#8ad0a0']] as const) q.slab([[-3, 0], [3, 0], [3, -12], [8, -17], [6, -21], [-3, -17]], 2, c, { at: [x, -4, 0], bevel: 0.4 });
      for (const x of [-48, -24, -4, 16, 30, 40, 52]) q.box(2, 5, 3, WOOD, { at: [x, -4, 0], r: 0 });
    });
    // Work lines on the deck; drawings; a pin-up of a gearbox
    k.hoop(118, 126, '#e0a53c', -1056, 1604, 0.8); for (let i = 0; i < 10; i++) k.mark(15, 40, i % 2 ? '#1d2340' : '#e0a53c', -934 + (i % 2), 1520 + i * 15, 0.5, 0.6);
    k.hoop(84, 88, '#e0a53c', -1030, 2030, 0.8).b(56, 1, 76, '#3a6ab0', -700, 0.8, 2020, { rot: [0, 0.3, 0], bare: true }).b(40, 1.1, 3, CREAM, -700, 0.9, 2010, { rot: [0, 0.3, 0], bare: true }).b(3, 1.1, 50, CREAM, -704, 0.9, 2020, { rot: [0, 0.3, 0], bare: true }).torus(14, 1, CREAM, { at: [-696, 1, 2032], rot: [PI / 2, 0, 0], n: 20, bare: true });
    k.limb([-676, 2.4, 1990], [-640, 2.4, 2006], 2.4, 2, '#cfd6e0', { n: 6, gloss: 0.8 }).mug(-742, 0, 2052, '#c23b32');
    for (const [x, c] of [[-1120, '#b0603a'], [-1100, '#4f6a8a'], [-1136, '#d9a94e']] as const) k.tube(7, 7, TALL, c, { at: [x, TALL / 2, 1506], n: 9, gloss: 0.5 });
    k.pool(-830, 1890, 330, 280, '#ffe0b0', 0.42);
    k.sign('KEEP CLEAR', -930, 126, 1504.6, 26, '#ffd23a', 90);
  },
  drill: (k, st) => {
    sideDoor(k, 488, 1765, 1955, st);
    k.hoop(0, 132, '#8f3a36', 770, 1880, 0.5).hoop(132, 140, CREAM, 770, 1880, 0.7).hoop(60, 63, CREAM, 770, 1880, 0.7);
    for (const s of [-1, 1]) k.mark(6, 34, CREAM, 770 + s * 26, 1880, 0, 0.8);
    // Butts on the back wall, a banner between them, paper lamps over the ring
    for (const x of [905, 985]) for (const [q, c] of [[30, CREAM], [22, RED], [14, CREAM], [6, RED]] as const) k.tube(q, q, 3, c, { at: [x, 112, 1562 + (30 - q) * 0.12], rot: [PI / 2, 0, 0], n: 22, bare: q < 30 });
    k.limb([905, 112, 1566], [918, 116, 1584], 1.4, 0.8, WOOD, { n: 5 }).limb([992, 118, 1566], [1000, 126, 1584], 1.4, 0.8, WOOD, { n: 5 });
    k.slab([[-40, 0], [40, 0], [40, -62], [0, -78], [-40, -62]], 3, RED, { at: [770, 156, 1564], bevel: 0.6 }).torus(17, 2.4, BRASS, { at: [770, 128, 1567], n: 24 }).slab([[-8, -8], [0, 12], [8, -8], [0, -3]], 2, BRASS, { at: [770, 128, 1567], bevel: 0.3 });
    for (const x of [690, 850]) { k.ball(15, 17, 15, '#ffe0a0', { at: [x, 142, 1586], glow: 1.1, n: 14 }).b(9, 3, 9, '#2a2438', x, 160, 1586).b(9, 3, 9, '#2a2438', x, 124, 1586).halo(x, 142, 1600, 200, WARM, 0.6).pool(x, 1650, 300, 260, WARM, 0.4); }
    k.pool(770, 1880, 460, 420, '#ffe0b0', 0.34);
    k.box(24, 9, 90, WOOD, { at: [1024, 22, 1990], r: 2 });
  },
};

/** Thirty ships, a plate and a lamp for each. Nobody has ever seen all the lamps out. */
let solitary: THREE.Group | undefined;
/** Recovering Elias's log changes the gallery itself on the return trip. */
export function placeLamp(moved: boolean) {
  if(!solitary) return;
  solitary.position.set(moved ? 446 : 645, moved ? 49 : 94, moved ? 15 : 12);
  solitary.rotation.y = moved ? -.64 : 0;
}
function memorial(k: Bay, x: number, st: Look): void {
  const [w, h] = [410, 128];
  k.b(w, h, 8, '#1a1626', x, 96, 2).b(w + 14, 7, 14, BRASS, x, 34, 3, { gloss: 0.7 }).b(w + 14, 7, 14, BRASS, x, 162, 3, { gloss: 0.7 });
  for (const s of [-1, 1]) k.box(12, 142, 16, shade(st.low, -0.1), { at: [x + s * (w / 2 + 6), 94, 3], r: 2 }).lathe([[9, 0], [7, 6], [0, 14]], BRASS, { at: [x + s * (w / 2 + 6), 166, 3], n: 12, gloss: 0.8 });
  names.forEach((ship,i)=>{
    const [dx,dy] = plaque(i), px=x+dx, py=106+dy;
    k.b(30, 12, 3, ship==='Penelope' ? '#ffe0a0' : BRASS, px, py, 7.4, { gloss: 0.9 });
    if(ship==='Penelope') {
      k.sign('PENELOPE',px,py,9.2,6,'#49270c',29);
      solitary=k.live('memorial-lamp', px, py-12, 12, null, q=>vigil(q));
      return;
    }
    k.b(20, 1.6, 1, '#5a3a1a', px, py + 1.6, 9.2, { bare: true }).b(13, 1.4, 1, '#5a3a1a', px, py - 2, 9.2, { bare: true });
    k.lathe([[3.6, 0], [2.6, 2.6], [0, 3]], BRASS, { at: [px, py - 17, 9], n: 8 }).ball(1.9, 3.4, 1.9, '#ffd890', { at: [px, py - 11.6, 9.4], glow: 2, n: 7 });
    k.halo(px, py - 11, 13, 42, '#ffb45a', 0.76, [0.5, 5 + (i % 7) * 0.9, i * 2.4, 2]);
  });
  k.wash(x, 92, 10, w + 60, 170, '#ffa850', 0.2, STILL, 0).pool(x, 50, 560, 230, '#ffb060', 0.62, [0.12, 4, 0, 2]);
  // What people have left on the ledge
  for (const [dx, c] of [[-150, RED], [-120, '#ffd23a'], [40, CREAM], [140, '#ff9ab0']] as const) { k.lathe([[4, 0], [5, 8], [3.4, 11], [0, 11]], '#4a7a9a', { at: [x + dx, 37, 8], n: 8 }); for (let i = 0; i < 4; i++) k.ball(3.6, 3, 3.6, c, { at: [x + dx + cos(i * 1.7) * 5, 53 + (i % 2) * 4, 8 + sin(i * 1.7) * 3], n: 6 }); }
  k.slab([[-9, 0], [0, 5], [9, 0], [3, 1], [0, 13], [-3, 1]], 1.2, '#f6f0dc', { at: [x - 60, 38, 9], bevel: 0 }).slab([[-9, 0], [0, 5], [9, 0], [3, 1], [0, 13], [-3, 1]], 1.2, '#f0b0a0', { at: [x - 40, 38, 9], rot: [0, 0.6, 0], bevel: 0 }).lathe([[8, 0], [8.8, 4], [8.4, 6], [0, 7]], '#46526a', { at: [x + 90, 38, 8], n: 12 });
  k.mark(w, 4, BRASS, x, 34).mark(w - 40, 2, BRASS, x, 42);
}
/** A run of passage: a painted line each side, pipes along the low walls, lamps at ankle height. */
function lane(k: Bay, z0: number, z1: number): void {
  for (const s of [-1, 1]) {
    k.mark(3, z1 - z0, '#d9a43c', s * 52, (z0 + z1) / 2);
    for (let z = z0 + 60; z < z1 - 30; z += 120) { if (s && z > 840 && z < 1080) continue; k.b(5, 5, 26, WARM, s * 98, 20, z, { glow: 1.6 }).halo(s * 94, 20, z, 90, WARM, 0.45).pool(s * 74, z, 110, 120, WARM, 0.34); }
    for (const [q, r, c] of [[0, 5, '#b0603a'], [13, 3.4, '#8d98bd']] as const) for (const [a, b] of z0 > 0 ? [[z0 + 10, 840], [1080, z1 - 10]] as const : [[z0 + 10, z1 - 30]] as const) k.tube(r, r, b - a, c, { at: [s * (118 + q * 0.5), 40 + q * 0.4, (a + b) / 2], rot: [PI / 2, 0, 0], n: 8, gloss: 0.5 });
  }
}
/** The near door of a room: bollards instead of posts, so nobody is hidden on the way through. */
function southDoor(k: Bay, z: number, half: number, st: Look): void {
  for (const s of [-1, 1]) k.box(20, 40, 26, shade(st.high, -0.25), { at: [s * (half + 10), 20, z + 18], r: 3 }).b(22, 4, 28, st.trim, s * (half + 10), 41, z + 18, { gloss: 0.6 }).b(10, 8, 12, st.lamp, s * (half + 10), 46, z + 18, { glow: 1.7 }).halo(s * (half + 10), 50, z + 24, 130, st.lamp, 0.55).pool(s * (half + 6), z - 30, 220, 180, st.lamp, 0.34);
  sill(k, 0, z, half * 2, 0);
}
/** Forward of the rail: two steps of consoles going down to the great window. */
function bow(k: Bay, st: Look): void {
  const [A, B, FAR] = [-46, -92, -1560];
  k.b(880, 8, 150, '#2a3868', 0, A - 4, -1330, { bare: true }).b(880, SINK + A + 40, 12, '#22305c', 0, A - 40, -1408).b(800, 8, 170, '#22305c', 0, B - 4, -1480, { bare: true }).b(880, -A, 6, '#34467e', 0, A / 2, -1262).b(870, 3, 4, WARM, 0, A - 1, -1404, { glow: 1.3 });
  k.b(860, 3, 4, WARM, 0, -8, -1265, { glow: 1.2 });
  const desk = (x: number, z: number, y: number, w: number, n: number, hue: string) => {
    const c = k.at(x, z, 0, y);
    c.slab([[0, 0], [0, 34], [16, 40], [26, 62], [34, 62], [40, 0]], w, '#3d4c82', { rot: [0, PI / 2, 0], bevel: 1.2, gloss: 0.3 }).b(w, 3, 4, BRASS, 0, 63, -30, { gloss: 0.8 });
    for (let i = 0; i < n; i++) c.screen((i - (n - 1) / 2) * (w / n), 53, -17.6, w / n - 12, 22, i % 2 ? '#ffcf7a' : hue, [2, 0, 4, 3, 1][(i + n) % 5]!, -0.43);
    for (let i = 0; i < w / 13; i++) c.b(5, 2, 4, ['#ffcf7a', '#ff6a4a', '#7fe0ff', '#7dffae'][(i * 7 + n) % 4]!, -w / 2 + 8 + i * 13, 38, -7, { glow: 1.4 });
    c.pool(0, 20, w * 1.3, 150, hue, 0.4);
  };
  const sat = (x: number, z: number, y: number, i: number) => { const c = k.at(x, z, PI / 2, y); c.lathe([[14, 0], [5, 4], [5, 24], [0, 24]], '#8a7446', { n: 10 }).box(25, 5, 23, '#34457c', { at: [2, 27, 0], r: 2 }).box(5, 30, 21, '#34457c', { at: [-13, 46, 0], r: 2 }); crewmate(c, i % 2 ? CREAM : '#c8485e', ['#3a2430', '#c9a05a', '#1c1a26', '#8a4a2e', '#d8d6dc'][i % 5]!, '#e2b08c'); };
  desk(-235, -1350, A, 250, 3, '#8fe0ff'); desk(235, -1350, A, 250, 3, '#8fe0ff'); sat(-280, -1326, A, 0); sat(-190, -1326, A, 1); sat(235, -1326, A, 3);
  desk(0, -1500, B, 340, 5, '#7dffd0'); sat(-80, -1476, B, 4); sat(80, -1476, B, 1);
  // The window: three great panes, leaning out over the bow
  const pts: [number, number][] = [[-452, -1250], [-452, -1400], [-270, FAR], [270, FAR], [452, -1400], [452, -1250]];
  const [low, high, rake] = [B + 6, 196, 62];
  for (let i = 0; i < pts.length - 1; i++) {
    const [[x0, z0], [x1, z1]] = [pts[i]!, pts[i + 1]!];
    const len = hypot(x1 - x0, z1 - z0);
    const c = k.at((x0 + x1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0));
    const side = i === 0 || i === 4;
    c.b(len + 14, SINK + low + 26, 22, '#2c3a68', 0, (low + 26 - SINK) / 2 - 10, -8).b(len + 14, 5, 28, BRASS, 0, low + 28, -8, { gloss: 0.7 });
    if (side) continue;
    const tall = hypot(high - low, rake);
    const lean = -Math.atan2(rake, high - low);
    const mid: V3 = [0, (low + high) / 2 + 14, -8 - rake / 2];
    c.b(len + 30, 16, 26, '#34467e', 0, high + 14, -8 - rake, { rot: [lean, 0, 0] }).b(len + 32, 4, 29, BRASS, 0, high + 24, -8 - rake, { gloss: 0.7 }).b(len, 6, 14, '#34467e', 0, low + 28 + tall * 0.6, -8 - rake * 0.62);
    const n = side ? 1 : Math.round(len / 108);
    for (let j = 0; j <= n; j++) { const x = -len / 2 + (len * j) / n; c.b(j % n ? 10 : 18, tall, 20, '#34467e', x, mid[1], mid[2], { rot: [lean, 0, 0] }).b(3, tall, 22, BRASS, x, mid[1], mid[2], { rot: [lean, 0, 0], bare: true }); if (j < n) { const q = x + len / n / 2; c.wash(q - 16, mid[1], mid[2], 26, tall, '#7fb8ff', 0.13, STILL, 1, lean).wash(q + 12, mid[1], mid[2], 8, tall, '#7fb8ff', 0.11, STILL, 1, lean); } }
  }
  for (const s of [-1, 1]) k.box(30, 216, 34, '#34467e', { at: [s * 454, 100, -1262], r: 3 }).b(34, 5, 38, st.trim, s * 454, 210, -1262).b(5, 90, 4, WARM, s * 454, 96, -1243, { glow: 1.6 }).halo(s * 450, 96, -1236, 200, WARM, 0.55);
  k.pool(0, -1180, 900, 260, COOL, 0.3);
}

// ---------------------------------------------------------------- outside

/** Her hull as it shows between the rooms: north is the bow. Waisted by the bridge so the gallery windows look onto space. */
const HULL: [number, number][] = [
  [0, -2700], [44, -2300], [84, -1640], [330, -1610], [500, -1430], [560, -1400], [600, -1240], [600, -640], [470, -500], [230, -430], [210, -120], [330, -40], [1000, -36], [1160, -150], [1800, -150], [1960, -20], [1960, 420], [1840, 600], [1240, 640],
  [1120, 720], [1120, 1240], [1200, 1420], [1200, 2120], [1000, 2330], [520, 2420], [380, 2560], [-380, 2560], [-520, 2420], [-1120, 2330], [-1330, 2160], [-1330, 1400], [-1290, 1330], [-1290, 620], [-1500, 580], [-1800, 560], [-1920, 420], [-1920, 0], [-1780, -140], [-1100, -140], [-1000, -36], [-330, -40], [-210, -120], [-230, -430], [-470, -500], [-600, -640], [-600, -1240], [-560, -1400], [-500, -1430], [-330, -1610], [-84, -1640], [-44, -2300],
];
function hull(k: Bay, floors: Shape[]): void {
  const Y = -SINK;
  // Lights along her edge
  HULL.forEach(([x, z], i) => {
    const [u, v] = HULL[(i + 1) % HULL.length]!;
    const len = hypot(u - x, v - z);
    const yaw = -Math.atan2(v - z, u - x);
    const c = k.at((x + u) / 2, (z + v) / 2, yaw, Y);
    c.b(len + 10, 16, 26, '#3a4878', 0, 2, 0).b(len + 10, 3, 4, BRASS, 0, 11, 12, { bare: true }).b(len + 8, 130, 14, '#1d2648', 0, -66, 0);
    if (len > 60) for (let q = -len / 2 + 40; q < len / 2 - 20; q += 130) c.b(8, 7, 8, '#bfe0ff', q, 15, 0, { glow: 1.5 }).halo(q, 18, 4, 80, '#8fc8ff', 0.6);
  });
  const d = dice(12);
  const clear = (x: number, z: number, m: number) => !floors.some((s) => inside(s, x, z, -m));
  const on = (x: number, z: number, m: number) => { let odd = false; for (let i = 0, j = HULL.length - 1; i < HULL.length; j = i++) { const [[a, b], [c, e]] = [HULL[i]!, HULL[j]!]; if (hypot(a - x, b - z) < m) return false; if (b > z !== e > z && x < ((c - a) * (z - b)) / (e - b) + a) odd = !odd; } return odd; };
  for (let i = 0; i < 520; i++) {
    const [x, z] = [-1900 + d() * 3800, -2300 + d() * 4800];
    if (!on(x, z, 90) || !clear(x, z, 60)) continue;
    const [pick, c] = [d(), k.at(x, z, 0, Y)];
    if (pick < 0.3) c.b(60 + d() * 60, 12 + d() * 16, 40 + d() * 40, ['#36426e', '#2e3a62', '#405084'][i % 3]!, 0, 8, 0);
    else if (pick < 0.5) c.tube(18, 15, 22, '#405084', { at: [0, 11, 0], n: 10 }).tube(10, 10, 3, '#0e1328', { at: [0, 22, 0], n: 10 });
    else if (pick < 0.66) { for (let q = 0; q < 4; q++) c.b(70, 14, 5, '#4a5a90', 0, 7, q * 11 - 16); }
    else if (pick < 0.78) { c.limb([0, 0, 0], [0, 70 + d() * 40, 0], 2.2, 1, '#8d98bd', { n: 5 }).ball(3.4, 3.4, 3.4, '#ff5a4a', { at: [0, 74, 0], glow: 1.8, n: 7 }).halo(0, 74, 4, 90, '#ff5a4a', 0.8, [0.9, 1.9, x, 1]); }
    else if (pick < 0.88) c.b(16, 9, 16, '#ffc878', 0, 4, 0, { glow: 0.9 }).b(24, 6, 24, '#405084', 0, 3, 0).halo(0, 12, 6, 80, WARM, 0.4);
  }
  // Ducts running fore and aft beside the spine
  for (const s of [-1, 1]) for (const [q, r, c] of [[150, 13, '#4a5a90'], [178, 9, '#7a4a3a'], [198, 6, '#405084']] as const) k.tube(r, r, 700, c, { at: [s * q, Y + r, 1230], rot: [PI / 2, 0, 0], n: 9, bare: q !== 150 });
  // Gun houses either side of the bridge, trained forward
  for (const s of [-1, 1]) {
    const c = k.at(s * 760, -860, 0, Y + 10);
    k.at(s * 660, -860, 0, Y).b(330, 26, 330, '#2e3a62', 0, -4, 0).b(330, 130, 300, '#1d2648', 0, -72, 0);
    c.tube(112, 104, 34, '#36426e', { at: [0, 10, 0], n: 28 }).slab([[-96, -80], [96, -80], [84, 60], [50, 96], [-50, 96], [-84, 60]], 62, '#4a5a90', { at: [0, 56, 0], rot: [-PI / 2, 0, 0], bevel: 6 });
    for (const x of [-46, 0, 46]) c.tube(13, 10, 250, '#5a6aa0', { at: [x, 62, -190], rot: [-PI / 2 + 0.06, 0, 0], n: 12, gloss: 0.5 }).tube(14, 14, 16, RED, { at: [x, 69, -300], rot: [-PI / 2 + 0.06, 0, 0], n: 12 });
  }
  // Four engines aft
  for (const x of [-270, -90, 90, 270]) { k.lathe([[52, 0], [66, 60], [60, 62], [0, 20]], '#3a4878', { at: [x, Y - 30, 2560], rot: [PI / 2, 0, 0], n: 22 }); k.halo(x, Y - 20, 2660, 420, '#5ab4ff', 1, [0.25, 3 + x * 0.002, x, 0]).halo(x, Y - 20, 2630, 170, '#dff2ff', 1); }
}
/** Beyond the hull: stars going by, because she is under way, and the galaxy she is making for. */
function space(root: THREE.Group): void {
  const d = dice(77);
  const n = 1100;
  const [pos, col] = [new Float32Array(n * 3), new Float32Array(n * 3)];
  for (let i = 0; i < n; i++) { pos.set([(d() - 0.5) * 7600, -420 - d() * 1700, d() * 7200], i * 3); col.set(rgb(['#ffffff', '#bcd4ff', '#ffe4c0'][i % 3]!, 0.5 + d() ** 3 * 2.2), i * 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('tone', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uT: clock }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 tone; uniform float uT; varying vec3 vC; void main() { vec3 p = position; p.z = mod(p.z + uT * (30.0 + 40.0 * fract(p.x * 0.137)), 7200.0) - 3500.0; vC = tone * smoothstep(-3500.0, -3000.0, p.z) * smoothstep(3700.0, 3200.0, p.z); vec4 at = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(14000.0 / -at.z, 2.5, 11.0); gl_Position = projectionMatrix * at; }',
    fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * pow(max(0.0, 1.0 - r), 1.5), 1.0); }',
  }));
  stars.frustumCulled = false;
  const far = paint('andromeda', 512, 512, (c) => {
    const r = pen(31);
    const disc = (x: number, y: number, q: number, color: string, a: number) => { const m = c.createRadialGradient(x, y, 0, x, y, q); m.addColorStop(0, color); m.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = m; c.fillRect(x - q, y - q, q * 2, q * 2); };
    c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); c.globalCompositeOperation = 'lighter';
    disc(256, 256, 240, '#24305e', 0.8);
    for (let i = 0; i < 900; i++) { const t = r() ** 0.7; const a = t * 7 + (i % 2) * PI + (r() - 0.5) * 0.9; const q = 16 + t * 214; disc(256 + cos(a) * q, 256 + sin(a) * q, 5 + r() * 16, i % 5 ? '#5a78d8' : i % 3 ? '#d89ac8' : '#ffd8a0', 0.16); }
    for (let i = 0; i < 260; i++) { const t = r(); const a = t * 7 + (i % 2) * PI + (r() - 0.5) * 0.8; const q = 20 + t * 214; c.globalAlpha = 0.5 + r() * 0.5; c.fillStyle = '#fff'; c.fillRect(256 + cos(a) * q, 256 + sin(a) * q, 1.6, 1.6); }
    disc(256, 256, 70, '#ffd8a0', 1); disc(256, 256, 26, '#ffffff', 1);
  });
  const cloud = (map: THREE.Texture | null, color: string, k: number, x: number, y: number, z: number, w: number, h: number, turn = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(color).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.set(x, y, z);
    m.rotation.set(FACE, 0, turn, 'YXZ');
    m.renderOrder = -1;
    root.add(m);
  };
  cloud(far, '#ffffff', 1.25, 210, -900, -2500, 1500, 620, 0.42);
  root.add(stars);
}

// ---------------------------------------------------------------- the ship, put together

type Interior=Piece & {approach:Approach};
let built: Interior | null = null;
/** The whole inside of the ship. Built the first time you come aboard and kept. */
export function quarters(stage: StageDef): Interior {
  if (built) return built;
  const yard = new Yard();
  const { root } = yard;
  const shapes = stage.floor.map((f) => f.shape);
  const zone = (id: RoomId) => shapes.filter((_, i) => ROOMS[i] === id);
  const room = (key: string, build: (k: Bay) => void) => {
    const g = part(yard.skin, `quarters:room:${key}`, (kit) => build(new Bay(yard, kit)));
    root.add(g);
    return g;
  };
  for (const id of Object.keys(STYLE) as RoomId[]) room(id, (k) => {
    const st: Look = STYLE[id];
    shapes.forEach((_, i) => { if (ROOMS[i] === id) enclose(k, shapes, i, st, id); });
    stage.props.forEach((p, i) => { if (zone(id).some((s) => inside(s, p.x, p.y, 0)) && FURNITURE[p.kind]) FURNITURE[p.kind]!(k.at(p.x, p.y), p.r, i); });
    DRESS[id]?.(k, st);
  });
  room('hull', (k) => hull(k, shapes)).traverse((o) => void (o.castShadow = false));
  // Her skin, under everything
  const shell = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(HULL.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-PI / 2), new THREE.MeshToonMaterial({ map: deckMap('hull') }));
  shell.position.y = -SINK;
  root.add(tiled(shell));
  shapes.forEach((s, i) => root.add(deck(s, STYLE[ROOMS[i]!].deck, !PASSAGE.has(i) ? 0 : ROOMS[i] === 'spine' || ROOMS[i] === 'fore' ? -0.5 : -1)));
  space(root);

  const print = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: PRINT.w, height: PRINT.h }));
  print.colorSpace = THREE.SRGBColorSpace;
  print.anisotropy = 8;
  const draw = () => { printSheet((print.image as HTMLCanvasElement).getContext('2d')!); print.needsUpdate = true; };
  draw();
  // Lettering is painted again once the ship's own typeface has arrived
  void document.fonts?.load("700 92px 'Saira Extra Condensed'").then(draw, () => {});
  const ink = cardMaterial('vec4 t = texture2D(map, vUv); gl_FragColor = vec4(t.rgb * vA.rgb, t.a * vA.a);', false);
  ink.fragmentShader = `uniform sampler2D map; ${ink.fragmentShader}`;
  ink.uniforms.map = { value: print };
  root.add(
    yard.shades.mesh(cardMaterial('vec2 q = abs(vUv * 2.0 - 1.0); gl_FragColor = vec4(vA.rgb, vA.a * (1.0 - q.y) * smoothstep(1.0, 0.9, q.x));', false), 1),
    yard.prints.mesh(ink, 2), yard.screens.mesh(screenMaterial(), 2), yard.lights.mesh(lightMaterial(), 3), yard.steam.mesh(steamMaterial(), 4),
  );
  // Lights sweeping the dance floor
  ['#ff5ad8', '#5ab8ff', '#ffc84a', '#8aff9a'].forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture('dot'), color: new THREE.Color(c).multiplyScalar(1.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.renderOrder = 3;
    root.add(m);
    yard.ticks.push((t) => { m.position.set(590 + sin(t * (0.9 + i * 0.2) + i * 2) * 190, 2, 985 + cos(t * (1.1 + i * 0.13) + i) * 170); m.scale.setScalar(0.9 + abs(sin(t * 6.7)) * 0.4); });
  });
  built = { root, approach:yard.approach, tick: (t) => { clock.value = t; for (const f of yard.ticks) f(t); } };
  return built;
}
/** World-sized texture coordinates, so decks run on from room to room. */
function tiled(m: THREE.Mesh): THREE.Mesh {
  const [p, uv] = [m.geometry.getAttribute('position'), m.geometry.getAttribute('uv')];
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 256, -p.getZ(i) / 256);
  m.receiveShadow = true;
  return m;
}
/** Openings in the deck: where, and how big. The same places `pit` and the loom are built. */
const WELLS: Shape[] = [
  { kind: 'rect', x0: -38, y0: -470, x1: 38, y1: -110 }, { kind: 'rect', x0: -38, y0: 560, x1: 38, y1: 830 }, { kind: 'rect', x0: -38, y0: 1100, x1: 38, y1: 1440 }, { kind: 'circle', x: 0, y: 1860, r: 152 },
];
function deck(s: Shape, kind: string, y: number): THREE.Mesh {
  const out = new THREE.Shape();
  if (s.kind === 'rect') out.moveTo(s.x0, -s.y0).lineTo(s.x1, -s.y0).lineTo(s.x1, -s.y1).lineTo(s.x0, -s.y1).closePath();
  else out.absarc(s.x, -s.y, s.r, 0, PI * 2);
  for (const w of WELLS) {
    if (!inside(s, w.kind === 'rect' ? (w.x0 + w.x1) / 2 : w.x, w.kind === 'rect' ? (w.y0 + w.y1) / 2 : w.y, 10)) continue;
    const hole = new THREE.Path();
    if (w.kind === 'rect') hole.moveTo(w.x0, -w.y0).lineTo(w.x1, -w.y0).lineTo(w.x1, -w.y1).lineTo(w.x0, -w.y1).closePath();
    else hole.absarc(w.x, -w.y, w.r, 0, PI * 2);
    out.holes.push(hole);
  }
  const m = tiled(new THREE.Mesh(new THREE.ShapeGeometry(out, 48).rotateX(-PI / 2), new THREE.MeshToonMaterial({ map: deckMap(kind) })));
  m.position.y = y;
  return m;
}
/** Walls round one piece of floor, wherever it does not open into another. */
function enclose(k: Bay, shapes: Shape[], i: number, st: Look, id: RoomId): void {
  const s = shapes[i]!;
  if (s.kind === 'circle') return drum(k, shapes, i, st);
  const low = PASSAGE.has(i);
  const windows: [number, number][] = id === 'gallery' ? [[-850, -380], [225, 400]] : [];
  if (id !== 'bridge') for (const [a, b] of runs(shapes, i, 'n')) backWall(k, a, b, s.y0, low ? { ...st, tall: 150 } : st, i * 7 + Math.round(a), windows.filter(([p, q]) => p > a && q < b), id === 'sick' || id === 'mess' || id === 'club');
  for (const [a, b] of runs(shapes, i, 's')) kerb(k, a, b, s.y1, st, i * 5 + Math.round(a));
  const H = st.tall ?? TALL;
  const top = (z: number) => (low ? 34 : 34 + (H - 34) * max(0, 1 - (z - s.y0) / (s.y1 - s.y0)) ** 1.15);
  for (const side of ['w', 'e'] as const) for (const [a, b] of runs(shapes, i, side)) {
    if (id === 'flight' && side === 'w') continue;
    sideWall(k, side === 'w' ? s.x0 : s.x1, a, b, top, side === 'w' ? -1 : 1, st);
  }
}
/** The loom room's round wall: tall at the back, sweeping down to a kerb at the front. */
function drum(k: Bay, shapes: Shape[], i: number, st: Look): void {
  const s = shapes[i] as Extract<Shape, { kind: 'circle' }>;
  const n = 72;
  for (let j = 0; j < n; j++) {
    const a = ((j + 0.5) / n) * PI * 2;
    if (shapes.some((o, q) => q !== i && inside(o, s.x + cos(a) * (s.r + 4), s.y + sin(a) * (s.r + 4), -4))) continue;
    const up = -sin(a);
    const h = up > 0 ? 34 + (TALL - 34) * min(1, up * 1.4) : max(9, 34 + up * 60);
    const w = (PI * 2 * (s.r + 24)) / n + 1;
    const yaw = -(a + PI / 2);
    const at = (r: number, y: number): V3 => [s.x + cos(a) * r, y, s.y + sin(a) * r];
    k.box(w, h + SINK, 22, j % 6 ? st.high : shade(st.high, -0.2), { at: at(s.r + 11, (h - SINK) / 2), rot: [0, yaw, 0], r: 0 }).box(w, 5, 28, shade(st.high, -0.3), { at: at(s.r + 12, h + 2), rot: [0, yaw, 0], r: 0 }).box(w - 1.6, 7, 4, st.trim, { at: at(s.r - 1, h + 2), rot: [0, yaw, 0], r: 0, gloss: 0.6 });
    if (h > 60) { k.box(w, 40, 4, st.low, { at: at(s.r - 1, 26), rot: [0, yaw, 0], r: 0 }).box(w, 3, 5, st.trim, { at: at(s.r - 1, 47), rot: [0, yaw, 0], r: 0 }); if (h > 120) k.box(w - 3, 3, 4, st.lamp, { at: at(s.r - 1, h - 14), rot: [0, yaw, 0], r: 0, glow: 1.4 }); if (j % 6 === 0) k.box(11, h + 6, 32, shade(st.high, -0.3), { at: at(s.r + 9, h / 2), rot: [0, yaw, 0], r: 0 }); }
    else if (up < -0.2 && j % 2) k.box(16, 16, 4, '#ffc878', { at: at(s.r + 23, -66), rot: [0, yaw, 0], r: 6, glow: 0.9 });
    if (up > 0) k.dark(s.x + cos(a) * s.r, s.y + sin(a) * s.r, w * 1.1, 70, 0.4, yaw);
  }
}

// ---------------------------------------------------------------- the people

/** What each of the crew is doing when nobody is talking to them, and which way they face to do it. */
export const POSTS: Partial<Record<CastId, { anim: Anim; yaw: number }>> = {
  maro: { anim: 'sit', yaw: -PI/2-BRIDGE.chair.yaw }, kaito: { anim: 'pore', yaw: PI / 2 }, mira: { anim: 'tinker', yaw: PI }, reyes: { anim: 'read', yaw: 1.1 }, juno: { anim: 'sit', yaw: 2 }, pip: { anim: 'tend', yaw: 1.15 }, ilma: { anim: 'idle', yaw: 2 },
};
/** Hands them whatever they are holding or sitting on. Returns what to do each frame. */
export function dressCrew(who: CastId, f: Figure3): (t: number) => void {
  const give = (on: THREE.Object3D, key: string, at: V3, build: (k: Kit) => void) => {
    const g = part(f.skin, `quarters:crew:${key}`, build);
    g.position.set(at[0], at[1], at[2]);
    on.add(g);
    return g;
  };
  // `tip` rides on the right hand, 62 along.
  if (who === 'juno') give(f.root, 'seat', [-4, 0, 0], (k) => k.box(36, 27, 40, '#5a6a4e', { at: [0, 13.5, 0], r: 2 }).box(38, 4, 42, '#3f4c38', { at: [0, 27, 0], r: 1 }).box(4, 5, 14, CREAM, { at: [19, 14, 0], r: 0 }).box(4, 4, 6, BRASS, { at: [19, 21, 0], r: 0 }));
  if (who === 'mira') give(f.tip, 'wrench', [-62, 0, 0], (k) => k.box(26, 2.4, 3.4, '#cfd6e0', { at: [9, 0, 0], r: 0.8, gloss: 0.9 }).torus(4.4, 1.7, '#cfd6e0', { at: [25, 0, 0], arc: 4.6, n: 14, gloss: 0.9 }));
  if (who === 'pip') give(f.tip, 'can', [-62, 0, 0], (k) => k.lathe([[8, 0], [9, 3], [9, 15], [7, 17], [0, 17]], '#4a8a9a', { at: [0, -20, 0], n: 16, gloss: 0.6 }).torus(8, 1.3, '#4a8a9a', { at: [0, -2, 0], arc: PI, n: 14 }).limb([7, -16, 0], [24, -3, 0], 2.4, 1.6, '#4a8a9a', { n: 7 }).lathe([[1.6, 0], [4.6, 5], [0, 5]], BRASS, { at: [23, -4, 0], rot: [0, 0, -0.9], n: 10 }));
  if (who !== 'ilma') return () => {};
  // Ilma is light and nothing else: thrown up from the plate she stands on, and not quite steady
  f.root.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(46, 26, 150, 28, 1, true).translate(0, 78, 0), new THREE.ShaderMaterial({
    uniforms: { uT: clock }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uT; varying vec2 vUv; void main() { float k = pow(max(0.0, 1.0 - vUv.y), 1.7) * (0.5 + 0.3 * step(0.5, fract(vUv.y * 26.0 - uT * 0.9))); gl_FragColor = vec4(vec3(0.2, 0.62, 0.85) * k * 0.5, 1.0); }',
  }));
  f.root.add(beam);
  return (t) => {
    const slip = sin(t * 31) * sin(t * 7.3) > 0.86 ? 0.45 : 1;
    f.skin.fade((0.62 + sin(t * 2.3) * 0.05) * slip);
    f.skin.flash.value.setRGB(0.03, 0.2 + sin(t * 9) * 0.015, 0.32);
    f.root.position.set(sin(t * 53) > 0.985 ? 3 : 0, 5 + sin(t * 1.2) * 1.6, 0);
  };
}
