import * as THREE from 'three';
import { bridgeFloor } from './bridgeFloor.ts';
import { ephemeris, mapPosition, navigation } from './navigation.ts';
import { BRIDGE } from '../../sim/bridge.ts';
import { cosmos, saturn } from './orbit.ts';
import type { Figure3, FigureLook } from './people.ts';
import { enemyBody } from './beasts.ts';
import { bulkhead, cable, daylight, deck, decking, dusk, dust, gleam, godrays, haze, lamp, paint, rack, rail, seat, shaft, sheet, station } from './scenery.ts';
import { VESSELS, earthship } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, shade, type V3 } from './toon.ts';
import { screens } from './war.ts';
import { stricken } from './damage.ts';

/**
 * The rooms people talk in. Every one is laid out the same way so it can be filmed the same way: the bow is +x, windows
 * run down the far side (-z), and the camera stands on the near side looking aft, so faces and sky share the picture.
 */
const { PI, sin } = Math;
const FRONT = -PI / 2;

type Crew = [skin: string, hair: string, style: 'crop' | 'swept' | 'bun' | 'curls', soft: boolean];
const CREW: Crew[] = [
  ['#c89a7a', '#2a2430', 'crop', false], ['#7c4a34', '#1f1a22', 'curls', true], ['#eec3a4', '#8a4a2e', 'swept', false],
  ['#a87452', '#1c1a26', 'bun', true], ['#e6b694', '#c9a05a', 'crop', false], ['#5f3a2a', '#15131a', 'crop', false],
];
/** Ship's company in the ship's colours. */
const hand = (i: number, coat: string, trim: string): FigureLook => {
  const [skin, hair, style, soft] = CREW[i % CREW.length]!;
  return { look: { skin, hair, style, coat, trim, eyes: '#4a3a2e', age: 0.3 }, outfit: 'uniform', arm: 'none', soft } as FigureLook;
};

interface Wall { x0: number; x1: number; z: number; y0: number; y1: number; top: number; n: number; rake: number; frame: string; edge: string; lip?: string }
/** A run of raked windows down the far side: sill, header, and mullions deep enough to throw a shadow. Glass is open air. */
function glazing(s: FilmSet, key: string, w: Wall, map: THREE.Texture): void {
  const { x0, x1, z, y0, y1, top, n, rake, frame, edge } = w;
  const len = x1 - x0;
  s.make(`glaze:${key}`, (k) => {
    const q = Math.hypot(y1 - y0, rake);
    const lean = Math.atan2(rake, y1 - y0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (len * i) / n;
      k.slab([[-5, -q / 2 - 6], [5, -q / 2 - 6], [3.4, q / 2 + 6], [-3.4, q / 2 + 6]], 22, frame, { at: [x, (y0 + y1) / 2, z + rake / 2], rot: [lean, 0, 0], bevel: 1.6, gloss: 0.3 });
      k.slab([[-1.1, -q / 2], [1.1, -q / 2], [0.8, q / 2], [-0.8, q / 2]], 24, edge, { at: [x, (y0 + y1) / 2, z + rake / 2], rot: [lean, 0, 0], bevel: 0.2, bare: true });
    }
    k.box(len + 40, 9, 34, frame, { at: [(x0 + x1) / 2, y0 - 3, z + 8], r: 2 }).box(len + 40, 2, 3, w.lip ?? edge, { at: [(x0 + x1) / 2, y0 + 1.4, z + 25.6], glow: w.lip ? 1 : 0, r: 0.4 });
    k.box(len + 40, 14, 40, frame, { at: [(x0 + x1) / 2, y1 + 5, z + rake + 4], r: 2 });
    // A thin bar two thirds up breaks each pane
    const u = 0.7;
    k.box(len, 2.4, 6, frame, { at: [(x0 + x1) / 2, y0 + (y1 - y0) * u, z + rake * u], r: 0.6 });
  });
  sheet(s, map, len + 40, y0, [(x0 + x1) / 2, y0 / 2, z + 14], [0, 0, 0], { lit: true, repeat: [len / 420, 0.5] });
  sheet(s, map, len + 40, top - y1, [(x0 + x1) / 2, (top + y1) / 2, z + rake + 12], [0, 0, 0], { lit: true, repeat: [len / 420, 0.4] });
}
/** Arches over the deck, running from the window side to the near side, with a lamp in each. */
function ribs(s: FilmSet, key: string, xs: number[], z0: number, z1: number, h: number, color: string, glow: string, k0 = 1): void {
  s.make(`ribs:${key}`, (k) => {
    for (const x of xs) {
      const pts: V3[] = [[x, h - 40, z0], [x, h - 14, z0 + (z1 - z0) * 0.14], [x, h, z0 + (z1 - z0) * 0.36], [x, h, z1]];
      for (let i = 0; i < 3; i++) { const [a, b] = [pts[i]!, pts[i + 1]!]; const [dy, dz] = [b[1] - a[1], b[2] - a[2]]; const q = Math.hypot(dy, dz); k.box(15, 13, q + 8, color, { at: [x, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [-Math.atan2(dy, dz), 0, 0], r: 2 }); }
      k.box(4, 1.6, (z1 - z0) * 0.3, glow, { at: [x, h - 7.4, z0 + (z1 - z0) * 0.56], glow: k0, r: 0 });
    }
    const [a, b] = [xs[0]! - 60, xs[xs.length - 1]! + 60];
    for (let i = 0; i < 6; i++) k.limb([a, h - 4 - (i % 2) * 5, z0 + (z1 - z0) * (0.3 + i * 0.05)], [b, h - 4 - (i % 2) * 5, z0 + (z1 - z0) * (0.3 + i * 0.05)], 1.8 + (i % 3), 1.8 + (i % 3), i % 3 ? shade(color, -0.4) : shade(color, 0.12), { bare: i % 2 > 0 });
  }).traverse((o) => void (o.castShadow = false));
}
/** Someone seated at a console: chair, desk, two upright screens. `turn` is the way they face. */
function post(s: FilmSet, key: string, x: number, z: number, turn: number, c: { seat: string; metal: string; body: string; lights: [string, string, string]; glass: string; w?: number; racks?: number; low?: boolean }, y = 0): void {
  const w = c.w ?? 64;
  s.make(`chair:${key}`, (k) => seat(k, c.seat, c.metal, false, c.low), x, y, z, turn);
  const n = c.racks ?? 2;
  s.make(`post:${key}:${w}:${n}`, (k) => { station(k, w, c.body, c.metal, c.lights); if (n) rack(k, w, c.metal, n); }, x, y, z, turn);
  if (!n) return;
  // The glass faces whoever sits here
  screens(s, Array.from({ length: n }, (_, i) => { const q = (i - (n - 1) / 2) * (w / n); const [lx, lz] = [64.5, q]; return { at: [x + Math.cos(turn) * lx + sin(turn) * lz, y + 67.4, z - sin(turn) * lx + Math.cos(turn) * lz] as V3, w: w / n - 6, h: 13, rot: [0, turn - PI / 2, 0] as V3, color: c.glass }; }), 1.1);
}
/** Ships and gunfire beyond the glass. */
function battle(s: FilmSet, at: V3, wide: number, hot: string): void {
  const d = dice(11);
  for (let i = 0; i < 4; i++) {
    const g = s.craft(earthship(i % 2 ? 'escort' : 'cruiser'), 0, 0, 0, 0.12, 1.1 + (i % 2) * 0.5);
    const [x, y, z] = [at[0] + (i - 1.6) * wide * 0.32, at[1] + (d() - 0.4) * 150, at[2] - i * 190];
    s.tick((b) => void g.position.set(x + b.t * 9, y + sin(b.t + i) * 3, z));
  }
  for (let i = 0; i < 9; i++) s.beam([at[0] + (d() - 0.7) * wide, at[1] + (d() - 0.4) * 260, at[2] - 200], [at[0] + wide * 1.4, at[1] + (d() - 0.2) * 420, at[2] - 900], i % 3 ? '#6fd8ff' : hot, 7 + d() * 6, 0.2 + i * 0.85, 0.28);
  for (let i = 0; i < 7; i++) s.blast(at[0] + (d() - 0.4) * wide, at[1] + (d() - 0.3) * 260, at[2] - 260 - d() * 300, 46 + d() * 50, 0.5 + i * 1.15);
}

// ---------------------------------------------------------------- the Magpie

/** The old cruiser: low, patched, painted a green nobody makes any more. `after`: the same room once Saturn is lost. */
export function magpie(s: FilmSet, after = false, order?: 'guns'|'helm'): void {
  const steel = '#46564f';
  const dark = '#28332f';
  if (after) s.light('#ffcf94', 1.25, '#4a628a', '#120e1c', 0.62, [0.5, 0.9, 0.55], { rim: '#7fa8e0', shade: '#06102e', warm: '#ffd8a0', reach: 300 });
  else s.light('#ffd9b8', 1.7, '#7a8aa8', '#3a1420', 0.9, [0.55, 0.9, 0.7], { rim: '#8fd0ff', shade: '#1a0c30', warm: '#ffc8a0', reach: 300 });
  if (after) cosmos(s);
  else saturn(s, { x: .62, y: .3, r: .39, tilt: -.29, open: .095 });
  const wall = bulkhead(steel, 4, { lamp: '#ffb45a', stripe: '#d8a03a' });
  const [X0, X1, Z0, Z1, H] = [-250, 260, -150, 190, 168];
  deck(s, decking('#4c5650', 3), X0 - 10, Z0, X1 + 160, Z1 + 160);
  sheet(s, bulkhead(shade(steel, -0.35), 9), X1 - X0 + 200, Z1 - Z0 + 120, [40, H + 8, 40], [PI / 2, 0, 0], { lit: true, repeat: [1.4, 1] });
  sheet(s, wall, Z1 - Z0 + 200, H + 10, [X0, H / 2, 90], [0, PI / 2, 0], { lit: true, repeat: [1.15, 1] });
  dusk(s, Z1 - Z0 + 200, 60, [X0 + 1, 30, 90], [0, PI / 2, 0], 0.6);
  glazing(s, 'magpie', { x0: X0, x1: X1 + 120, z: Z0, y0: 62, y1: 136, top: H + 10, n: 6, rake: 20, frame: '#3a4843', edge: '#7f9088', lip: after ? undefined : '#ff5a3a' }, wall);
  ribs(s, 'magpie', [-190, -70, 50, 170], Z0 + 26, Z1 + 60, H, '#34413c', after ? '#3a3a40' : '#ff5a3a', after ? 0 : 1.7);
  // Door aft, a rail round the command step, and the things forty years of crews have bolted on
  s.make('magpiebits', (k) => {
    k.box(8, 132, 78, dark, { at: [X0 + 4, 66, 78], r: 6 }).box(4, 120, 62, '#5a6a62', { at: [X0 + 8, 62, 78], r: 8 }).box(3, 120, 2.4, dark, { at: [X0 + 10.6, 62, 78], r: 0 });
    for (const z of [30, 126]) k.tube(4.4, 4.4, H, shade(steel, 0.1), { at: [X0 + 9, H / 2, z], n: 10 }).tube(6, 6, 5, '#d8a03a', { at: [X0 + 9, 60, z], n: 10 }).tube(6, 6, 5, '#d8a03a', { at: [X0 + 9, 120, z], n: 10 });
    k.box(5, 34, 44, '#2f3c37', { at: [X0 + 6, 104, -24], r: 2 }).box(5, 34, 44, '#2f3c37', { at: [X0 + 6, 104, -84], r: 2 });
    for (let i = 0; i < 10; i++) k.limb([X0 + 5, 40 + i * 3.4, -110 + (i % 2) * 4], [X0 + 5, 40 + i * 3.4, 4], 1.1, 1.1, i % 3 ? '#1c2522' : '#a8483a', { bare: true });
    // The command step
    k.lathe([[64, 0], [64, 6], [61, 8], [0, 8]], '#2b322e', { at: [-70, 0, 4], n: 28 }).torus(63.4, 0.9, '#d8a03a', { at: [-70, 7, 4], rot: [PI / 2, 0, 0], n: 40, glow: after ? 0 : 0.5 });
    // Fire bottles and a chart tube
    for (let i = 0; i < 2; i++) k.tube(5, 5, 26, '#c8452e', { at: [X0 + 13, 36, 146 + i * 13], n: 12, gloss: 0.6 }).ball(5, 4, 5, '#c8452e', { at: [X0 + 13, 49, 146 + i * 13], n: 12 });
  });
  s.make('magpierail', (k) => rail(k, [[-32, 58], [-10, 30], [-10, -24], [-32, -50]], 44, '#8f9c94', 0, 60));
  screens(s, [{ at: [X0 + 9, 104, -24], w: 38, h: 27, rot: [0, PI / 2, 0], color: after ? '#ff6a4a' : '#8fe0a8' }, { at: [X0 + 9, 104, -84], w: 38, h: 27, rot: [0, PI / 2, 0], color: '#ffb45a' }], after ? 0.4 : 1);
  const c = { seat: '#5a4634', metal: '#35403b', body: '#4a5a53', lights: (after ? ['#5a3a30', '#3a2a20', '#ffb45a'] : ['#ffb45a', '#ff5a3a', '#8fe0a8']) as [string, string, string], glass: after ? '#ff8a5a' : '#8fe0a8' };
  const COAT: [string, string] = ['#53625c', '#d8a03a'];
  // Kaito on the helm, closest to the bow; two more under the windows
  post(s, 'magpie', 66, 48, -0.3, c);
  const helm = s.actor('kaito', 66, 48, -0.3, 'work');
  for (const [i, x] of [-6, 96, 196].entries()) {
    if (after && i === 1) { s.make('chair:magpie', (k) => seat(k, c.seat, c.metal), x + 8, 12, -60, PI / 2 + 1.1).rotation.z = 1.35; continue; }
    post(s, 'magpie2', x, -58, PI / 2, { ...c, racks: 0, w: 72 });
    s.extra(hand(i, ...COAT), x, -58, PI / 2, 'work');
  }
  const captain=s.actor('maro',-70,6,-.62,'brace',{},8);
  const bar=s.make('Magpie command rail',(k)=>{
    k.limb([0,0,-28],[0,0,28],2.31,2.31,'#91837a',{n:16,gloss:.52});
    k.limb([0,0,-8],[0,0,8],2.37,2.37,'#51352d',{n:16,bare:true});
    for (const z of [-1,1]){
      k.limb([0,0,z*22],[0,0,z*28],2.59,2.59,'#b38449',{n:14,bare:true,gloss:.56});
      k.limb([0,0,z*25],[-2,-67,z*25],2.17,2.48,'#354844');
      k.tube(3.4,3.7,7,'#142231',{at:[-2,-64,z*25],n:12});
      k.tube(2.62,2.65,1.39,'#cd9553',{at:[-.4,-9,z*25],n:12});
    }
    k.box(8,14,49,'#182929',{at:[1,-13,0],rot:[0,0,-.16],r:2});
    for(let i=0;i<3;i++) k.box(.96,1,29-7*i,'#88e6ef',{at:[5.45-i*.29,-10-i*2.3,0],r:.14,glow:.88});
  },-70+33.6*Math.cos(-.62),76.5,6-33.6*sin(-.62),-.62);
  bar.traverse(o=>o.userData.wrists={[captain.root.id]:'both'});
  const sight = new THREE.Vector3();
  const course = new THREE.Vector3(301,139,-51);
  s.tick(({t,delivery=0,speaker})=>{
    captain.braceAt(bar);
    if (order==='helm') {
      helm.eyes(sight);
      const turn=THREE.MathUtils.smoothstep(t,1.32,2.37);
      sight.lerp(course,turn);
    } else if (speaker==='mira'||speaker==='reyes') {
      sight.set(230,113,52);
    } else {
      sight.set(380,127+6*sin(t*1.6),order==='guns'?126:-27);
    }
    captain.lookAtPoint(sight, (speaker==='maro'?-.06*sin(delivery*PI*2):.014*sin(t*2)));
  });
  if (after) {
    s.actor('reyes', -172, 58, -0.5);
    s.actor('mira', -108, 108, FRONT + 0.8, 'idle', { scarf: '#ffb02e' });
  } else {
    s.actor('mira', -176, 62, -0.3, 'idle', { scarf: '#ffb02e' });
    s.actor('reyes', -206, 4, -0.4);
    s.actor('pip', -150, 124, -0.5);
  }
  if (after) {
    s.make('magpieruin', (k) => {
      cable(k, [-120, H, -20], [30, H, -60], 42); cable(k, [-60, H, -70], [90, H, -40], 44, 1.2, '#7a2a20'); cable(k, [120, H, 30], [200, H, -50], 74, 2); cable(k, [-210, H, 30], [-150, H, -60], 50);
      k.limb([10, H, -30], [16, 104, -26], 1.3, 1.1, '#12141f'); k.limb([146, H, -10], [140, 96, -16], 1.5, 1.2, '#12141f');
      // A roof beam down across the windows
      k.box(260, 13, 15, '#2c3834', { at: [118, 116, -104], rot: [0, 0.1, -0.34], r: 2 });
      for (const [x, z, a] of [[150, 20, 0.4], [-20, 128, 1.3], [128, 112, 2.1], [170, 96, 0.9]] as const) k.box(30, 2, 18, '#39453f', { at: [x, 1.4, z], rot: [0, a, 0.05], r: 0.5 });
    });
    const hang = s.make('hanglamp', (k) => k.limb([0, 0, 0], [0, -30, 0], 0.8, 0.8, '#12141f').lathe([[13, -42], [9, -33], [3, -29], [0, -29]], '#5a6a62', { n: 16 }).ball(5, 4, 5, '#fff0c8', { at: [0, -40, 0], glow: 2.2 }), -150, H, 20);
    s.tick((b) => void (hang.rotation.x = sin(b.t * 1.3) * 0.08));
    s.glow('#ffd088', 150, 0.55, -150, H - 40, 20);
    shaft(s, [-150, H - 38, 20], [-152, 0, 22], 8, 96, '#ffcf8a', 0.2);
    lamp(s, '#ffc47a', 3, 380, -118, H - 40, 62);
    lamp(s, '#5f8fe0', 1.4, 420, 60, 110, -120);
    // Sparks from the broken beam and the split cables
    for (const [x, y, z, at] of [[16, 103, -26, 0.4], [140, 95, -16, 1.6], [205, 92, -100, 2.7]] as const) {
      const lit = s.flare('#ffd9a0', 11, x, y, z);
      const bits = Array.from({ length: 9 }, (_, i) => ({ g: s.glow('#ffd890', 3, 2.2, x, y, z), a: i * 2.4, v: 14 + (i % 4) * 9 }));
      s.tick((b) => { const u = (b.t + 3 - at) % 2.9; lit(u < 0.34 && Math.floor(u * 24) % 2 ? 1 : 0); bits.forEach((q) => { q.g.visible = u < 0.8; q.g.position.set(x + sin(q.a) * q.v * u, y + 8 * u - 92 * u * u, z + Math.cos(q.a) * q.v * u); }); });
    }
    haze(s, '#5a7ab0', 0.2, [[60, 60, -90, 620, 150], [-120, 40, -20, 420, 120], [180, 30, 60, 420, 90]]);
    dust(s, 90, '#ffd8a0', 90, [520, 160, 340], 1.7);
    s.cam([222, 104, 250], [190, 102, 226], [-54, 78, 10], [-50, 82, 12], 27);
  } else {
    battle(s, [60, 110, -620], 900, '#ff8a4a');
    lamp(s, '#ff4a30', 3.2, 420, -160, 150, 40);
    lamp(s, '#7fc8ff', 1.8, 420, 90, 110, -110);
    lamp(s, '#8fe0a8', 1, 140, 118, 74, 32);
    s.tick((b) => void (s.lights.fill.intensity = 0.9 * (0.86 + 0.14 * sin(b.t * 4.4))));
    for (const x of [-70, 50, 170]) shaft(s, [x, H - 8, 30], [x + 16, 0, 36], 7, 62, '#ff7a5a', 0.1);
    for (let i = 0; i < 3; i++) daylight(s, [-220 + i * 125, 134, -122], [-130 + i * 125, 134, -122], [70, -140, 190], '#8fc4ff', 0.16);
    haze(s, '#ff8a6a', 0.09, [[-60, 60, -80, 620, 160], [-160, 50, 20, 420, 130]]);
    gleam(s, '#ff6a4a', 0.32, 20, 100, 60, 180);
    s.jolt(1.65, 0.5).jolt(4.1, 0.35);
    s.cam([228, 104, 252], [192, 102, 222], [-48, 80, 6], [-50, 84, 6], 27);
    if(order) {
      captain.root.traverse(o=>o.receiveShadow=false);
      lamp(s,'#ffe3b9',57,197,14,153,57);
      if(order==='guns') s.cam([25,99,151],[10,94,137],[-56,102,7],[-55,104,6],35.4);
      else s.cam([-114,117,153],[-90,120,151],[-26,104,23],[-15,106,26],35.5);
    }
  }
}

// ---------------------------------------------------------------- the Penelope

export function penelope(s: FilmSet, damaged = false): void {
  const pale = '#b9c4d2';
  s.light('#fff0dc', 1.9, '#8fb4e8', '#2a2450', 1, [0.5, 0.95, 0.65], { rim: '#a8e8ff', shade: '#0c1a50', warm: '#ffe0b8', reach: 300 });
  saturn(s, { x: .3, y: .34, r: .46, tilt: .27, open: .12 });
  const [X0, X1, Z0, H] = [-240, 380, -170, 186];
  const wall = bulkhead(pale, 31, { rows: 3, lamp: '#5fd8d0' });
  deck(s, decking('#56627c', 8, false), X0 - 10, Z0, X1, 340, 0, 120);
  sheet(s, bulkhead('#8390a8', 14, { rows: 3 }), 700, 540, [70, H + 8, 80], [PI / 2, 0, 0], { lit: true, repeat: [1.2, 1] });
  // The aft bulkhead is built round the opening of the main screen
  const [sy, sz, sw, sh] = [104, -22, 128, 84];
  for (const [y0, y1, z0, z1] of [[0, sy - sh / 2, -170, 350], [sy + sh / 2, H + 10, -170, 350], [sy - sh / 2, sy + sh / 2, -170, sz - sw / 2], [sy - sh / 2, sy + sh / 2, sz + sw / 2, 350]] as const) sheet(s, wall, z1 - z0, y1 - y0, [X0, (y0 + y1) / 2, (z0 + z1) / 2], [0, PI / 2, 0], { lit: true, repeat: [(z1 - z0) / 520, (y1 - y0) / 196] });
  dusk(s, 520, 70, [X0 + 1, 35, 90], [0, PI / 2, 0], 0.5, '#141c40');
  glazing(s, 'penelope', { x0: X0, x1: X1, z: Z0, y0: 40, y1: 158, top: H + 10, n: 4, rake: 44, frame: '#8c99b0', edge: '#e8eef6', lip: '#5fe0d8' }, wall);
  ribs(s, 'penelope', [-150, 10, 170, 330], Z0 + 56, 300, H, '#94a2ba', '#d8f4ff', 1.5);
  // Main screen: a recess with whoever is calling standing in the light of their own ship
  s.make('callframe', (k) => {
    for (const [y, z, h, d] of [[sy + sh / 2 + 4, sz, 8, sw + 16], [sy - sh / 2 - 4, sz, 8, sw + 16], [sy, sz - sw / 2 - 4, sh, 8], [sy, sz + sw / 2 + 4, sh, 8]] as const) k.box(12, h, d, '#4a5670', { at: [X0 + 6, y, z], r: 2 });
    k.box(2, 1.6, sw, '#5fe0d8', { at: [X0 + 12.4, sy - sh / 2 - 1.4, sz], glow: 1.5, r: 0 });
  });
  callscreen(s, X0, sy, sz, sw, sh, damaged);
  // The plot: a lit table with the battle on it, and a rail round the step it stands on
  s.make('plot', (k) => {
    k.lathe([[30, 0], [26, 5], [15, 9], [15, 40], [38, 47], [40, 51], [0, 51]], '#5a6884', { n: 10, gloss: 0.5 }).torus(38, 1, '#5fe0d8', { at: [0, 51.4, 0], rot: [PI / 2, 0, 0], glow: 1.5, n: 40 });
    for (let i = 1; i < 4; i++) k.torus(i * 9.4, 0.3, '#5fe0d8', { at: [0, 52, 0], rot: [PI / 2, 0, 0], glow: 1.1, n: 36 });
  }, 14, 0, 18);
  const pins = s.make('pins', (k) => { const d = dice(6); for (let i = 0; i < 16; i++) { const [a, r] = [d() * PI * 2, 8 + d() * 24]; const y = 58 + d() * 13; const col = i % 3 ? '#ff8a5a' : '#8ff0e8'; k.limb([sin(a) * r, 52, Math.cos(a) * r], [sin(a) * r, y, Math.cos(a) * r], 0.18, 0.18, col, { glow: 0.9 }).slab([[-2.6, 0], [2, 1.4], [2, -1.4]], 1.2, col, { at: [sin(a) * r, y, Math.cos(a) * r], bevel: 0.2 }).ball(1, 1, 1, col, { at: [sin(a) * r, y, Math.cos(a) * r], glow: 2, n: 6 }); } }, 14, 0, 18);
  s.tick((b) => void (pins.rotation.y = b.t * 0.08));
  s.glow('#5fe0d8', 130, 0.3, 14, 62, 18);
  const c = { seat: '#2f4a6a', metal: '#5a6884', body: '#a4b0c4', lights: ['#5fe0d8', '#5fe0d8', '#ffc07a'] as [string, string, string], glass: '#5fe0d8', w: 76 };
  const COAT: [string, string] = ['#3f6a86', '#5fe0d8'];
  const officer = s.actor('elias', -46, 22, 2.55, damaged ? 'brace' : 'atEase');
  // Both halves of the call have their own key light. The bridge roof and
  // fallen spars should never cast a shadow into the Magpie's video feed.
  officer.root.traverse((o) => { o.receiveShadow = false; });
  lamp(s, '#ffe1bb', damaged ? 38 : 19, 152, X0 + 35, sy + 42, sz - 1);
  lamp(s, '#b3dfff', damaged ? 50 : 72, 172, -124, 144, -12);
  const captain = s.cast.get('maro')!.f!;
  const target = new THREE.Vector3();
  s.tick(({ t, delivery, speaker }) => {
    const reply = speaker === 'elias' ? sin((delivery ?? 0) * PI * 2) : 0;
    officer.lookAtPoint(captain.eyes(target), reply * .032 + .008 * sin(2 * t));
    captain.lookAtPoint(officer.eyes(target), .013 * sin(2.4 * t));
  });
  post(s, 'penelope', 128, 74, -0.2, c);
  s.extra(hand(1, ...COAT), 128, 74, -0.2, 'work');
  for (const [i, x] of [-60, 60, 190].entries()) { post(s, 'penelope2', x, -72, PI / 2, { ...c, racks: 0 }); s.extra(hand(i + 2, ...COAT), x, -72, PI / 2, 'work'); }
  battle(s, [120, 120, -700], 1100, '#ffb060');
  if (damaged) {
    const engineer=s.extra(hand(5, ...COAT), -125, 89, -1.65, 'tinker');
    stricken(s, H,officer,engineer);
    return;
  }
  s.extra(hand(5, ...COAT), -158, 156, -0.25, 'ease');
  lamp(s, '#5fe0d8', 1.6, 200, 14, 80, 18);
  lamp(s, '#a8d8ff', 1.6, 460, 80, 130, -130);
  for (let i = 0; i < 3; i++) daylight(s, [-200 + i * 160, 156, -124], [-80 + i * 160, 156, -124], [60, -156, 180], '#ffe0b8', 0.2);
  haze(s, '#a8c8ff', 0.1, [[0, 70, -110, 760, 170], [-140, 50, 30, 420, 130]]);
  gleam(s, '#8fe8ff', 0.34, 70, 60, 70, 210); gleam(s, '#ffe0b8', 0.3, -20, 96, 60, 150);
  s.jolt(2.2, 0.35);
  // Cut back to the camera built into Maro's screen for his reply.
  s.tick(({ t }) => {
    if (t < 3.37) s.cam([116, 122, 206], [64, 108, 168], [-124, 95, 0], [-127, 102, 1], 26);
    else s.cam([-210, 121, 35], [-201, 117, 38], [-46, 107, 30], [-46, 110, 30], 25);
  });
}

/** Windshield posts, glare shield and flight instruments between Juno and
 * the camera. They keep the seat enclosed through the wide end of the roll. */
function yoke(s:FilmSet) {
  const night='#141931', frame='#263149', lip='#465775', dark='#070e1c';
  const amber='#ffab43', blue='#59cfdf';
  s.make('Blue Flight / canopy',k=>{
    for(const side of [-1,1]) {
      const top=side<0?114:109.94;
      const x=side<0?-22.67:22.17;
      const h=top-65;
      k.box(8.4,h,5.8,night,{at:[x,top-h/2,6.31],r:.83});
      k.box(5.28,h-.64,1.96,frame,{at:[x,top-h/2,9.12],r:.48});
      k.box(.47,h-1.31,.88,lip,{at:[x-1.97*side,top-h/2,10.04],r:.21});
      k.box(.23,h-2.21,.88,'#cf7845',{at:[x-3.73*side,top-h/2,8.38],r:.082});
      k.box(5.08,8.33,1.77,dark,{at:[x,top-6.16,10.15],r:.57});
      k.box(3.98,7.62,.82,frame,{at:[x,top-6.14,11.13],r:.28});
      for(const dz of [-1,1]) for(const dy of [-1,1])
        k.tube(.219,.219,.24,'#b6c1cf',{at:[x+dz*1.46,top-6.14+dy*3.07,11.65],rot:[Math.PI/2,0,0],n:7});
      for(let i=0;i<3;i++) {
        const y=top-4.43-1.66*i;
        k.box(3.04,1.44,.26,dark,{at:[x,y,11.69],r:.17});
        k.box(2.16,.49,.21,i===2 ? amber : blue,{at:[x,y,11.83],glow:i===2?1.25:.74,r:.08});
      }
      k.box(31,21,8,night,{at:[side*21,83,14],rot:[.06,.06*side,.22*side],r:1.24});
      k.box(30,.46,3.46,lip,{at:[side*18.9,93.11,16.8],rot:[.06,.06*side,.22*side],r:.18});
      k.box(27,18.93,4.9,frame,{at:[side*22,81.44,16.5],rot:[.06,.06*side,.22*side],r:.68});
      k.box(13.56,10.51,1.06,dark,{at:[side*17.74,84.25,19],rot:[.06,.06*side,.22*side],r:.32});
      for(let i=0;i<7;i++) {
        const z=19.55-i*.056, x=side*(13.1+1.52*i), h=2.18+3.66*Math.abs(Math.cos(1.79*i+side*.86));
        k.box(.747,h,.27,i===6?amber:blue,{at:[x,81.06+.31*i+h*.5,z],rot:[.06,.06*side,.22*side],glow:.65});
      }
    }
    k.box(31.24,26.9,7,night,{at:[0,81.22,13.9],r:2.28});
    k.box(28.7,18.4,2.92,frame,{at:[0,84,17.26],r:1.31});
    k.box(26.54,.241,.29,lip,{at:[0,92.53,18.66],r:.12});
    k.box(21.82,10.26,1.04,dark,{at:[0,86.9,18.61],r:.46});
    for(let i=-5;i<=5;i++){
      k.box(.12,i%2===0 ? 1.42:.78,.31,blue,{at:[i*1.9,90.12,19.22],glow:.87});
      k.box(1.54,.32,.34,i<1?amber:blue,{at:[i*1.9,87.61,19.22],glow:i<3?1:.36});
    }
    k.box(64,17.44,4.61,night,{at:[0,69,16.35],r:1.24});
  },0,-1.4,8.1);
}
/** The pilot actually grips the crossbar. The two cuffs follow the rotation
 * of the shaft while the wrists roll together on its axis. */
export function column(s:FilmSet, pilot:Figure3) {
  const bar=s.make('Blue Flight / control column',k=>{
    const rubber='#252333', alloy='#83839a', dark='#242c42';
    k.limb([0,0,-17],[0,0,17],1.84,1.84,dark);
    k.limb([0,0,0],[4,-16,0],2.47,1.41,alloy);
    k.box(5,5,11,dark,{r:1.35});
    for(const side of [-1,1]) {
      k.limb([0,0,side*9],[0,0,side*17.7],2.1,2.1,rubber);
      for(const z of [8.61,17.49]) k.limb([0,0,z*side],[0,0,(z+.46)*side],2.28,2.28,alloy);
      k.box(5.7,6.7,4.8,dark,{at:[.28,1.02,side*7.51],r:1.4});
      k.tube(1.04,1.34,1.04,'#d35329',{at:[-.6,4.46,side*7.31],glow:.41,n:8});
      k.box(.26,.48,2.73,'#8ce4c6',{at:[3.14,1.45,side*7.41],glow:1.22});
    }
  },0,93.6,18,-PI/2);
  s.tick(({t})=>{
    bar.rotation.set(.037*sin(t*2.28),-PI/2+.013*sin(t*1.98),-.164*sin(t*2.72+.48),'ZYX');
    bar.position.z=14.64+1.08*sin(t*2.17);
    pilot.braceAt(bar);
  });
}

/** The captain of the Magpie, live: really there, behind glass, in her own ship's red light. */
function callscreen(s: FilmSet, x: number, y: number, z: number, w: number, h: number, damaged: boolean): void {
  const back = sheet(s, bulkhead('#3c4a44', 4, { lamp: '#ffb45a', stripe: '#d8a03a' }), w + 264, h + 192, [x - 110, y, z], [0, PI / 2, 0], { k: 0.8, tint: '#ffb0a0' });
  back.name = 'call backdrop';
  // Her height puts her eyes a third of the way down the screen
  const caller = s.actor('maro', x - 46, z - 23, -0.1, 'atEase', {}, y - 190);
  caller.root.scale.setScalar(1.8);
  caller.root.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  const m = s.cast.get('maro')!;
  m.comm = true;
  caller.restMood = damaged ? 'sad' : 'calm';
  s.tick(({t,k,delivery,mouth})=>{
    const nod=sin(Math.PI*(delivery??k));
    caller.holdDirection(.15+.137*sin(t*.73),.045+.016*sin(t*2.13)-.064*nod-.015*mouth,-.044*nod);
    caller.glance(-.26,-.08);
  });
  s.people.find((q) => q.name === 'maro')!.free = true;
  const lines = document.createElement('canvas');
  [lines.width, lines.height] = [4, 128];
  const g = lines.getContext('2d')!;
  for (let i = 0; i < 64; i++) { g.fillStyle = i % 2 ? 'rgba(20,60,90,.55)' : 'rgba(120,220,255,.2)'; g.fillRect(0, i * 2, 4, 2); }
  const t = new THREE.CanvasTexture(lines);
  s.own(t);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  const glass = sheet(s, t, w, h, [x + 2, y, z], [0, PI / 2, 0], { opacity: 0.17, order: 3 });
  s.tick((b) => void ((glass.material as THREE.MeshBasicMaterial).map!.offset.y = (b.t * 0.1) % 1));
}

// ---------------------------------------------------------------- the Orihime

/** Two decks, a wall of glass, and a ceiling strung like a loom. The room the whole game comes home to. */
export function bridgeShell(s: FilmSet) {
  const [navy, brass] = ['#2c3c6a', '#d9a94e'];
  s.light('#ffe2b8', 2, '#7f9ce8', '#2a1c48', 0.95, [0.5, 0.95, 0.6], { rim: '#a8d4ff', shade: '#0a1450', warm: '#ffe0b0', reach: 380 });
  cosmos(s, 'blue');
  const [X0, X1, Z0, H] = [BRIDGE.hatch.x, 420, -210, 240];
  const wall = bulkhead(navy, 21, { rows: 4, lamp: '#ffcf7a' });
  deck(s, decking('#4a5478', 5, false), X0 - 20, Z0, X1, 380, 0, 130);
  sheet(s, bulkhead('#22305a', 22), 860, 640, [40, H + 10, 90], [PI / 2, 0, 0], { lit: true, repeat: [1.4, 1.1] });
  // The wardroom passage opens onto the raised deck, behind the chair.
  // Preserve the bulkhead UVs on either side of the working doors.
  const aft=(z0:number,z1:number)=>{
    const mid=(z0+z1)/2;
    const panel=sheet(s,wall,z1-z0,H+10,[X0,H/2,mid],[0,PI/2,0],
      {lit:true,repeat:[1.2*(z1-z0)/640,1]});
    (panel.material as THREE.MeshToonMaterial).map!.offset.x=1.2*(420-z1)/640;
    dusk(s,z1-z0,90,[X0+1,45,mid],[0,PI/2,0],.55,'#060a28');
  };
  aft(-220,BRIDGE.hatch.z-41);
  aft(BRIDGE.hatch.z+41,420);
  glazing(s, 'orihime', { x0: X0, x1: X1, z: Z0, y0: 48, y1: 196, top: H + 12, n: 6, rake: 54, frame: '#34457c', edge: brass, lip: '#ffcf7a' }, wall);
  ribs(s, 'orihime', [-240, -110, 20, 150, 280], Z0 + 66, 340, H, '#34457c', '#ffe0a8', 1.7);
  // Threads of brass from rib to rib, drawn together over the captain's place
  s.make('warp', (k) => { for (let i = 0; i < 26; i++) k.limb([-300 + i * 24, H - 10, -110], [-120 + i * 4, H - 34, 40], 0.7, 0.7, i % 4 ? brass : '#ffe9b0', { gloss: 1, bare: true, glow: i % 4 ? 0 : 1.1 }).limb([-120 + i * 4, H - 34, 40], [-300 + i * 24, H - 10, 230], 0.7, 0.7, i % 4 ? brass : '#ffe9b0', { gloss: 1, bare: true, glow: i % 4 ? 0 : 1.1 }); k.torus(58, 3, brass, { at: [-68, H - 35, 40], rot: [PI / 2, 0, 0], gloss: 1, n: 40 }); }).traverse((o) => void (o.castShadow = false));
  // The upper deck: two steps, a brass rail, and the ship's clock on the bulkhead behind it
  const UP = BRIDGE.upper;
  s.make('quarterdeck', bridgeFloor);
  s.make('bridge clock', k => {
    // Clock face: rings and a needle's-eye hand
    k.torus(46, 3.4, brass, { at: [X0 + 5, 164, 30], rot: [0, PI / 2, 0], gloss: 1, n: 48 }).torus(36, 0.8, '#ffe0a0', { at: [X0 + 5, 164, 30], rot: [0, PI / 2, 0], glow: 1.3, n: 48 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.box(1.4, i % 6 ? 3 : 7, 1.4, '#ffe0a0', { at: [X0 + 5, 164 + sin(a) * 40, 30 + Math.cos(a) * 40], rot: [PI / 2 - a, 0, 0], glow: 1, r: 0 }); }
  });
  const c = { seat: '#34457c', metal: '#8a7446', body: '#3c4d86', lights: ['#ffcf7a', '#7fe0ff', '#7fe0ff'] as [string, string, string], glass: '#8fe0ff', w: 74 };
  const COAT: [string, string] = ['#e2dccb', '#c8485e'];
  const {pilot,engineer,navigator}=BRIDGE;
  s.make('Navigation',navigation,navigator.x,0,navigator.z,-PI/2);
  const stars=s.make('Course plot',ephemeris,navigator.x,109,navigator.z);
  s.glow('#5ab4ff',198,.3,navigator.x,109,navigator.z);
  s.tick(({t})=>{
    const {yaw,height}=mapPosition(t);
    stars.position.y=height;
    stars.rotation.y=yaw-PI/2;
  });
  post(s, 'orihime', pilot.x, pilot.z, pilot.yaw, c);
  post(s, 'orihimeb', engineer.x, engineer.z, engineer.yaw, { ...c, seat: '#2c3a68', glass: '#ffcf7a', low: true });
  for (const [i, x] of [100, 230].entries()) { post(s, 'orihimec', x, -112, PI / 2, { ...c, racks: 0 }); s.extra(hand(i, ...COAT), x, -112, PI / 2, 'work'); }
  lamp(s, '#ffcf8a', 2.2, 360, -180, 200, 70);
  lamp(s, '#7fb8ff', 2.4, 520, 90, 150, -150);
  lamp(s, '#8fe0ff', 1.1, 150, 130, 78, 60);
  for (let i = 0; i < 5; i++) daylight(s, [-310 + i * 125, 194, -156], [-210 + i * 125, 194, -156], [90, -194, 220], '#a8ccff', 0.24);
  shaft(s, [-68, H - 36, 40], [-120, UP, 50], 30, 96, '#ffdca0', 0.24);
  haze(s, '#8fb4ff', 0.12, [[40, 80, -140, 900, 210], [-190, 70, 0, 460, 150]]);
  gleam(s, '#8fc0ff', 0.4, 40, 30, 90, 260); gleam(s, '#ffd89a', 0.36, -60, 170, 70, 170);
  dust(s, 80, '#ffe4b8', 120, [700, 210, 420], 1.8);
  s.cam([232, 106, 286], [186, 108, 246], [-66, 98, 10], [-62, 100, 12], 29);
}

// ---------------------------------------------------------------- the Regency

const GUARD = { look: { skin: '#a9b592', hair: '#1c1420', style: 'helm', coat: '#4a1c34', trim: '#d9a94e', eyes: '#ffb43a', age: 0.3 }, outfit: 'regency', arm: 'lance', soft: false } as FigureLook;

/** A hall built like the inside of a loom, so that every line in it runs to one chair. */
export function throne(s: FilmSet): void {
  const [wine, gold, dark] = ['#5a1a34', '#d9a94e', '#2a0c20'];
  s.light('#ffc890', 1.9, '#a84a78', '#2a0a26', 0.82, [0.42, 0.72, 0.8], { rim: '#ff9a5a', shade: '#2c0428', warm: '#ffd0a0', reach: 420 });
  s.scene.background = new THREE.Color('#12040e');
  s.scene.fog = new THREE.Fog('#3a0f28', 500, 2300);
  deck(s, paint('marble', 512, 512, (c, w, h) => { const d = dice(3); c.fillStyle = '#4a1a34'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { c.fillStyle = i % 3 ? '#3a1228' : '#5a2440'; c.fillRect((i % 2) * 256, Math.floor(i / 2) * 256, 256, 256); } c.strokeStyle = '#a8763a'; c.lineWidth = 5; c.strokeRect(2, 2, 508, 508); c.strokeRect(130, 130, 252, 252); for (let i = 0; i < 26; i++) { c.strokeStyle = 'rgba(255,190,200,.1)'; c.lineWidth = 1 + d() * 2; c.beginPath(); c.moveTo(d() * w, d() * h); c.bezierCurveTo(d() * w, d() * h, d() * w, d() * h, d() * w, d() * h); c.stroke(); } }, true), -1100, -1100, 1100, 700, 0, 260);
  // The rose window: their woven sun, forty times the height of a man
  sheet(s, paint('rose', 1024, 1024, (c, w) => {
    const m = w / 2; c.translate(m, m);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, m); g.addColorStop(0, '#fff0c0'); g.addColorStop(0.25, '#ffb04a'); g.addColorStop(0.6, '#c83a3a'); g.addColorStop(1, '#5a1440'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, m - 4, 0, PI * 2); c.fill();
    c.strokeStyle = '#1c0614';
    for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2; c.lineWidth = i % 4 ? 5 : 13; c.beginPath(); c.moveTo(Math.cos(a) * 90, sin(a) * 90); c.quadraticCurveTo(Math.cos(a + 0.28) * 300, sin(a + 0.28) * 300, Math.cos(a) * 506, sin(a) * 506); c.stroke(); c.beginPath(); c.moveTo(Math.cos(a) * 90, sin(a) * 90); c.quadraticCurveTo(Math.cos(a - 0.28) * 300, sin(a - 0.28) * 300, Math.cos(a) * 506, sin(a) * 506); c.stroke(); }
    for (const [q, t] of [[92, 16], [210, 9], [350, 12], [500, 22]] as const) { c.lineWidth = t; c.beginPath(); c.arc(0, 0, q, 0, PI * 2); c.stroke(); }
  }), 860, 860, [0, 560, -1050], [0, 0, 0], { k: 1.05, fog: false, opacity: 0.999 });
  s.make('nave', (k) => {
    k.box(2300, 1500, 40, dark, { at: [0, 700, -1090], r: 0 });
    k.torus(440, 26, gold, { at: [0, 560, -1046], gloss: 0.8, n: 72 });
    for (const x of [-1, 1]) for (let i = 0; i < 5; i++) {
      const z = 210 - i * 270;
      k.lathe([[62, 0], [62, 26], [44, 40], [36, 60], [32, 700], [60, 760], [60, 800]], wine, { at: [x * 380, 0, z], n: 12, gloss: 0.3 }).torus(40, 5, gold, { at: [x * 380, 150, z], rot: [PI / 2, 0, 0], gloss: 0.9, n: 28 }).torus(46, 4, '#ff8a3a', { at: [x * 380, 44, z], rot: [PI / 2, 0, 0], glow: 1.3, n: 28 });
      k.slab([[-46, 700], [-46, 250], [0, 200], [46, 250], [46, 700]], 5, i % 2 ? '#8a1f34' : '#6a1838', { at: [x * 336, 0, z], rot: [0, 0, 0], bevel: 0.6 }).torus(20, 3, gold, { at: [x * 336, 420, z + 5], n: 24, gloss: 0.8 });
    }
    // Threads from every column to the chair
    for (let i = 0; i < 44; i++) { const x = (i - 21.5) * 30; k.limb([x, 900, 120 - Math.abs(x) * 0.4], [x * 0.09, 330, -196], 1.2, 0.8, i % 5 ? '#a8763a' : '#ffd08a', { gloss: 0.8, bare: true, glow: i % 5 ? 0 : 0.9 }); }
    k.box(130, 1.2, 900, '#8a1f2e', { at: [0, 0.6, 330], r: 0 }).box(4, 1.6, 900, gold, { at: [-62, 0.8, 330], r: 0 }).box(4, 1.6, 900, gold, { at: [62, 0.8, 330], r: 0 });
  }).traverse((o) => void (o.castShadow = false));
  const Y = 72;
  s.make('dais', (k) => { for (let i = 0; i < 4; i++) k.box(470 - i * 74, 18, 380 - i * 52, i % 2 ? '#3c1228' : '#4a1832', { at: [0, 9 + i * 18, -150], r: 1.4 }).box(472 - i * 74, 2, 3, gold, { at: [0, 17 + i * 18, 41 - i * 26], r: 0, gloss: 0.9 }); });
  s.make('thronechair', (k) => {
    seat(k, '#7a1c30', gold, false);
    k.slab([[-22, 0], [-22, 120], [-30, 190], [-34, 190], [-40, 0]], 66, dark, { bevel: 3 });
    for (const z of [-1, 1]) { k.lock([[-24, 0, z * 36], [-26, 120, z * 40], [-40, 230, z * 22], [-46, 290, 0]], 5, gold, { gloss: 1 }).box(34, 5, 8, gold, { at: [2, 47, z * 17], r: 2, gloss: 0.9 }).box(4, 40, 6, gold, { at: [14, 24, z * 17], r: 1.4, gloss: 0.9 }); for (let i = 0; i < 5; i++) k.lock([[-28, 60 + i * 26, z * 34], [-34, 96 + i * 34, z * (54 + i * 7)], [-40, 150 + i * 40, z * (56 + i * 13)]], 2.6, gold, { gloss: 1, tip: 0.1 }); }
    k.torus(15, 2, '#ffd08a', { at: [-20, 116, 0], rot: [0, PI / 2, 0], glow: 1.3, n: 30 });
  }, 0, Y, -120, FRONT);
  s.actor('vael', 0, -120, FRONT, 'sit', {}, Y);
  s.actor('corvane', -112, 120, PI / 2 - 1.05, 'ease');
  for (const [x, z] of [[-272, -10], [272, -10], [-250, 130], [250, 130], [-280, -240], [280, -240]] as const) s.extra(GUARD, x, z, x < 0 ? 0 : PI, 'idle', 0);
  s.glow('#ff8a4a', 900, 0.4, 0, 520, -980);
  godrays(s, [0, 540, -800], 2300, '#ff9a5a', 0.42, 7, 0.1);
  lamp(s, '#ffb070', 2.4, 420, 40, 230, 30);
  lamp(s, '#ff5a4a', 2, 700, 0, 200, -420);
  haze(s, '#ff8a6a', 0.2, [[0, 90, -480, 1700, 340], [-300, 60, -200, 900, 200]]);
  gleam(s, '#ffb070', 0.55, 150, 210, 90, 330); gleam(s, '#ffb070', 0.5, -190, 210, 80, 300);
  dust(s, 90, '#ffc08a', 220, [900, 460, 700], 2.2);
  s.cam([140, 96, 340], [80, 122, 262], [-30, 146, -80], [-20, 158, -90], 38);
}

/** Corvane's flagship: bone and bronze, and officers who do not turn round. */
export function enemyBridge(s: FilmSet, parley = false): void {
  const [bone, bronze, hull] = ['#6a5a5c', '#b8843e', '#33243f'];
  s.light('#ffc890', 1.8, '#7a5ac0', '#240c34', 0.85, [0.5, 0.9, 0.65], { rim: '#ff9a6a', shade: '#1c0640', warm: '#ffd0a0', reach: 320 });
  cosmos(s, 'red');
  const [X0, X1, Z0, H] = [-260, 400, -180, 210];
  deck(s, decking('#3c2c44', 26), X0 - 20, Z0, X1, 360, 0, 110);
  const wall = bulkhead(hull, 27, { rows: 3, lamp: '#ffb43a' });
  sheet(s, wall, 560, H + 10, [X0, H / 2, 100], [0, PI / 2, 0], { lit: true, repeat: [1, 1] });
  dusk(s, 560, 90, [X0 + 1, 45, 100], [0, PI / 2, 0], 0.6, '#12041c');
  s.make('ribcage', (k) => {
    for (let i = 0; i < 7; i++) { const x = X0 + 20 + i * 108; k.lock([[x, 0, Z0 + 6], [x + 8, 96, Z0 - 14], [x + 4, 176, Z0 + 26], [x - 20, 232, Z0 + 150], [x - 34, 236, Z0 + 330]], 12, bone, { tip: 0.5, gloss: 0.3 }); k.lock([[x + 54, 0, Z0], [x + 62, 60, Z0 - 10], [x + 50, 100, Z0 + 2]], 4, bronze, { tip: 0.1, gloss: 0.8 }); }
    k.box(X1 - X0 + 40, 44, 20, hull, { at: [70, 22, Z0], r: 3 }).box(X1 - X0 + 40, 3, 6, '#ffb43a', { at: [70, 45, Z0 + 8], glow: 1.2, r: 0 });
    for (let i = 0; i < 4; i++) k.lock([[X0 - 10, 216 + i * 5, Z0 + 90 + i * 60], [70, 246, Z0 + 100 + i * 64], [X1, 216, Z0 + 90 + i * 60]], 7, i % 2 ? hull : bone, { tip: 1 });
    // The standard hangs between two bronze stanchions on the aft bulkhead.
    const back = X0 + 5;
    k.box(5,184,115,'#1e1428',{ at:[back,117,22], r:2 });
    k.box(3,171,95,'#642338',{ at:[back+4,119,22], r:.75 });
    k.limb([back+7,202,-49],[back+7,202,93],3,3,bronze,{ gloss:.86 });
    for (const side of [-1,1]) {
      const z = 22 + side*45;
      k.limb([back+6,32,z],[back+6,202,z],1.6,1.6,bronze);
      k.limb([back+7,73,z],[back+7,35,22],1.6,1.6,bronze);
      for(let i=0;i<3;i++){
        const a=side*(11+i*9);
        k.limb([back+7,114+i*13,22],[back+7,135+i*13,22+a],2.3,2.8,bronze,{gloss:.4});
        k.limb([back+7,135+i*13,22+a],[back+7,152+i*13,22+a*1.1],2.8,.14,bronze);
      }
      for(let i=0;i<8;i++)k.box(1.4,2.5,2.5,bronze,{at:[back+7,87+13*i,z-side*6],rot:[PI/4,0,0]});
    }
    k.limb([back+7,94,22],[back+7,185,22],4,.1,'#ffb560',{glow:.54});
  }).traverse((o) => void (o.castShadow = false));
  s.make('corvanestep', (k) => k.lathe([[82, 0], [78, 8], [64, 9], [62, 17], [0, 17]], '#2c1c38', { n: 9, gloss: 0.3 }).torus(72, 1, '#ffb43a', { at: [0, 9, 0], rot: [PI / 2, 0, 0], glow: 1, n: 40 }), -48, 0, 24);
  const c = { seat: '#5a2438', metal: '#5a4a40', body: '#46345a', lights: ['#ffb43a', '#ff5a3a', '#ffb43a'] as [string, string, string], glass: '#ffb45a', w: 72 };
  const foe = (i: number): FigureLook => ({ look: { skin: '#a9b592', hair: ['#4a4038', '#7a2038', '#efe9da'][i % 3]!, style: (['crop', 'swept', 'bun'] as const)[i % 3]!, coat: '#3a4438', trim: '#b8843e', eyes: '#d0b040', age: 0.4 }, outfit: 'uniform', arm: 'none', soft: i % 3 === 2 }) as FigureLook;
  s.actor('corvane', -48, 24, -0.6, 'atEase', {}, 17);
  post(s, 'rim', 106, 72, -0.24, c); s.extra(foe(0), 106, 72, -0.24, 'work');
  for (const [i, x] of [-20, 96, 212].entries()) { post(s, 'rim2', x, -84, PI / 2, { ...c, racks: 0 }); s.extra(foe(i + 1), x, -84, PI / 2, 'work'); }
  s.extra(GUARD, -206, 156, -0.2, 'idle');
  if (!parley) s.extra(GUARD, -206, -70, -0.2, 'idle');
  for (let i = 0; i < 6; i++) { const g = s.craft((i % 2 ? VESSELS.destroyer : VESSELS.carrier)!(), 0, 0, 0, 0.1, 1.1); s.tick((b) => void g.position.set(-300 + i * 230 + b.t * 6, 120 + ((i * 67) % 160), -900 - (i % 3) * 380)); }
  lamp(s, '#ffa050', 2.4, 360, -90, 170, 80); lamp(s, '#a86aff', 2, 460, 90, 120, -140);
  for (let i = 0; i < 3; i++) daylight(s, [-200 + i * 170, 176, -140], [-90 + i * 170, 176, -140], [70, -176, 190], '#ff9a6a', 0.2);
  haze(s, '#c86a9a', 0.12, [[0, 70, -110, 800, 180]]);
  gleam(s, '#ff9a5a', 0.4, 30, 120, 70, 220);
  s.cam([238, 106, 270], [196, 108, 232], [-52, 92, 14], [-46, 98, 14], 29);
}

/** The one warm room aboard: a table, too many mugs, and a window. */
export function mess(s: FilmSet): void {
  s.light('#ffdca8', 1.9, '#8a8ae0', '#4a2440', 0.95, [-0.4, 0.95, 0.75], { rim: '#ffe0b0', shade: '#241460', warm: '#ffdca8', reach: 280 });
  cosmos(s, 'violet');
  const Z = -150;
  deck(s, paint('planks', 512, 512, (c, w, h) => { const d = dice(6); for (let i = 0; i < 8; i++) { c.fillStyle = ['#8a5a40', '#7c4e38', '#96664a'][i % 3]!; c.fillRect(0, i * 64, w, 64); c.fillStyle = 'rgba(30,10,20,.6)'; c.fillRect(0, i * 64, w, 3); c.fillRect(d() * w, i * 64, 3, 64); for (let j = 0; j < 7; j++) { c.fillStyle = 'rgba(40,16,20,.16)'; c.fillRect(d() * w, i * 64 + d() * 60, 60 + d() * 120, 2); } } c.fillRect(0, 0, 0, h); }, true), -500, Z, 500, 420, 0, 180);
  const wall = bulkhead('#c8a888', 71, { rows: 3 });
  // One long window over the bench
  const [wx, wy, ww, wh] = [20, 128, 330, 62];
  for (const [x0, x1, y0, y1] of [[-500, 500, 0, wy - wh / 2], [-500, 500, wy + wh / 2, 260], [-500, wx - ww / 2, wy - wh / 2, wy + wh / 2], [wx + ww / 2, 500, wy - wh / 2, wy + wh / 2]] as const) sheet(s, wall, x1 - x0, y1 - y0, [(x0 + x1) / 2, (y0 + y1) / 2, Z], [0, 0, 0], { lit: true, repeat: [(x1 - x0) / 700, (y1 - y0) / 260] });
  s.make('messwindow', (k) => {
    for (const y of [wy - wh / 2 - 4, wy + wh / 2 + 4]) k.box(ww + 24, 8, 20, '#8a5a40', { at: [wx, y, Z + 6], r: 2, gloss: 0.4 });
    for (let i = 0; i < 4; i++) k.box(i % 3 ? 5 : 9, wh, 16, '#8a5a40', { at: [wx - ww / 2 + (i * ww) / 3, wy, Z + 5], r: 1.4 });
    // Padded bench under it, shelf of jars, a chalk board, the kettle corner
    k.box(420, 26, 34, '#7a4a3a', { at: [wx, 13, Z + 20], r: 2 }).box(420, 38, 9, '#b0483e', { at: [wx, 62, Z + 8], r: 4 });
    k.box(120, 4, 20, '#8a5a40', { at: [-250, 150, Z + 12], r: 1 }); for (let i = 0; i < 7; i++) k.tube(6, 6, 16, ['#c8483a', '#e0a83a', '#5f8a6a', '#6a86b0'][i % 4]!, { at: [-300 + i * 16, 160, Z + 12], n: 12, gloss: 0.5 }).tube(5, 5, 3, '#e8dcc0', { at: [-300 + i * 16, 169.5, Z + 12], n: 12 });
    k.box(110, 92, 48, '#6a7a9a', { at: [-256, 46, Z + 26], r: 3 }).box(116, 5, 52, '#e8dcc0', { at: [-256, 94, Z + 27], r: 1.4 }).lathe([[11, 0], [13, 4], [11, 16], [4, 21], [0, 22]], '#c8ccd8', { at: [-236, 96.5, Z + 30], n: 20, gloss: 1 }).lock([[-225, 106, Z + 30], [-216, 112, Z + 30], [-212, 118, Z + 30]], 1.8, '#c8ccd8');
    k.box(92, 60, 4, '#2c4a40', { at: [282, 140, Z + 4], r: 1 }).box(98, 4, 7, '#8a5a40', { at: [282, 171, Z + 4], r: 1 }).box(98, 4, 7, '#8a5a40', { at: [282, 109, Z + 4], r: 1 }); for (let i = 0; i < 5; i++) k.box(30 + ((i * 37) % 38), 2, 1, '#f0f0e0', { at: [270, 160 - i * 10, Z + 7], r: 0, bare: true });
    // Beams and a string of lamps
    for (let i = 0; i < 4; i++) k.box(14, 14, 460, '#7a4a3a', { at: [-300 + i * 200, 224, Z + 230], r: 2 });
    cable(k, [-380, 218, Z + 60], [20, 218, Z + 60], 30, 0.6); cable(k, [20, 218, Z + 60], [400, 218, Z + 60], 30, 0.6);
  }).traverse((o) => void (o.castShadow = false));
  for (let i = 0; i < 13; i++) { const u = (i + 0.5) / 13; const x = -380 + u * 780; const y = 214 - 30 * sin(((u * 2) % 1) * PI); s.make('bulb', (k) => k.ball(3, 3.8, 3, '#ffe0a0', { glow: 1.7, n: 10 }), x, y, Z + 60); s.glow('#ffc870', 40, 0.5, x, y, Z + 60); }
  s.make('messtable2', (k) => {
    k.box(260, 3.4, 74, '#b87a4e', { at: [0, 45.8, 0], r: 1.4, gloss: 0.5 }).box(262, 2, 76, '#7a4a3a', { at: [0, 43.6, 0], r: 0.8 });
    for (const x of [-70, 70]) k.tube(5, 5, 42, '#5a6484', { at: [x, 21, 6], n: 12 }).tube(20, 16, 3, '#5a6484', { at: [x, 1.6, 6], n: 16 });
    for (const [x, z, col] of [[-96, 14, '#e0603e'], [-12, 20, '#e8b04a'], [60, 12, '#4a9aa8'], [100, 22, '#9a7ad0']] as const) k.lathe([[4, 0], [4.6, 1], [5, 11], [4.2, 11], [4, 2], [0, 2]], col, { at: [x, 47.6, z], n: 18, gloss: 0.5 }).torus(3, 0.9, col, { at: [x + 6, 53.6, z], n: 14 });
    for (const [x, z] of [[-50, 14], [26, 22]] as const) { k.lathe([[7, 0], [11, 1.4], [11.6, 2.2], [0, 1.4]], '#f0ece4', { at: [x, 47.6, z], n: 26, gloss: 0.6 }); for (let i = 0; i < 4; i++) k.ball(3.2, 2.4, 3.2, '#d8984a', { at: [x + Math.cos(i * 1.6) * 4, 51, z + sin(i * 1.6) * 4], n: 10 }); }
    k.lathe([[8, 0], [9, 3], [7, 10], [5, 12], [0, 12]], '#5f8a6a', { at: [70, 47.6, -14], n: 18 }); for (let i = 0; i < 7; i++) k.lock([[70, 58, -14], [70 + Math.cos(i) * 8, 70 + (i % 3) * 5, -14 + sin(i) * 8], [70 + Math.cos(i) * 16, 72 + (i % 3) * 7, -14 + sin(i) * 14]], 1.8, i % 2 ? '#4a9a5a' : '#6ab86a', { flat: 0.4, tip: 0.1 });
  });
  const stool = (x: number, z: number) => s.make('stool', (k) => k.lathe([[14, 0], [13, 2], [4, 4], [4, 24], [12, 26], [13, 29.4], [0, 29.4]], '#b0483e', { n: 18 }), x, 0, z);
  for (const [id, x, z, t] of [['mira', -62, -62, FRONT + 0.12], ['kaito', 8, -64, FRONT - 0.06], ['juno', 158, 4, PI + 0.3]] as const) { stool(x, z); s.actor(id, x, z, t, 'work'); }
  s.actor('pip', -164, 34, -0.7, 'idle');
  for (const x of [-60, 60]) { s.make('pendant', (k) => k.tube(0.8, 0.8, 90, '#3a2a3a', { at: [0, 50, 0], n: 6 }).lathe([[20, -8], [14, 2], [4, 6], [0, 6]], '#e0603e', { n: 24, gloss: 0.4 }).ball(6, 5, 6, '#fff0c0', { at: [0, -5, 0], glow: 1.6 }), x, 158, 14); s.glow('#ffd088', 130, 0.4, x, 150, 14); }
  lamp(s, '#ffcf88', 2.6, 330, 0, 140, 30);
  haze(s, '#ffd8a8', 0.1, [[0, 110, -100, 800, 180]]);
  dust(s, 50, '#ffe8c0', 120, [500, 180, 300], 1.5);
  s.cam([-80, 118, 316], [-34, 110, 280], [0, 78, -30], [0, 78, -30], 38);
}

/** The Clockwork Baron's music box, and three people the height of its feet. */
export function box(s: FilmSet): void {
  s.light('#ffdc98', 2, '#b87ab0', '#3c1040', 0.9, [-0.5, 0.85, 0.7], { rim: '#ffe0a0', shade: '#36063c', warm: '#ffe0a0', reach: 620 });
  s.scene.background = new THREE.Color('#1c0a1c');
  s.scene.fog = new THREE.Fog('#4a1c3a', 700, 2400);
  deck(s, paint('boards', 512, 512, (c, w, h) => { const d = dice(8); for (let i = 0; i < 4; i++) { c.fillStyle = ['#7a3a34', '#8a4438', '#6e322f'][i % 3]!; c.fillRect(i * 128, 0, 128, h); c.fillStyle = 'rgba(20,4,16,.7)'; c.fillRect(i * 128, 0, 5, h); for (let j = 0; j < 14; j++) { c.fillStyle = 'rgba(30,6,20,.16)'; c.fillRect(i * 128 + d() * 120, d() * h, 2.4, 100 + d() * 200); } } c.fillRect(0, 0, 0, w); }, true), -1300, -900, 1300, 700, 0, 420);
  sheet(s, paint('paper', 512, 512, (c, w, h) => { c.fillStyle = '#6a2444'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#7a2c4c' : '#5c1e3c'; c.fillRect(i * 128, 0, 128, h); } c.fillStyle = '#c8885a'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const [x, y] = [i * 128 + 64, j * 128 + (i % 2) * 64]; c.beginPath(); for (let a = 0; a < 16; a++) { const q = a % 2 ? 9 : 24; c.lineTo(x + Math.cos((a / 16) * PI * 2) * q, y + sin((a / 16) * PI * 2) * q); } c.fill(); } }, true), 2600, 1500, [0, 750, -880], [0, 0, 0], { lit: true, repeat: [5, 3] });
  s.make('giantbox', (k) => {
    for (const [x, z] of [[-230, 150], [230, 150], [-230, -150], [230, -150]] as const) k.ball(34, 26, 34, '#d9a94e', { at: [x, 20, z], gloss: 1 });
    k.box(520, 150, 360, '#7a3826', { at: [0, 112, 0], r: 8, gloss: 0.6 }).box(536, 16, 376, '#d9a94e', { at: [0, 44, 0], r: 5, gloss: 1 }).box(536, 14, 376, '#d9a94e', { at: [0, 186, 0], r: 5, gloss: 1 }).box(480, 4, 320, '#a83248', { at: [0, 194, 0], r: 1 });
    // Marquetry: a sunburst on the front, brass corners
    for (let i = 0; i < 17; i++) { const a = (i / 16) * PI; k.slab([[0, 0], [70, -5], [70, 5]], 2, i % 2 ? '#d9a94e' : '#c87a4a', { at: [0, 62, 181], rot: [0, 0, a], bevel: 0.3, gloss: 0.8 }); }
    for (let i = 0; i < 24; i++) { const [a, b] = [(i / 24) * PI, ((i + 1) / 24) * PI]; k.limb([Math.cos(a) * 74, 62 + sin(a) * 74, 181], [Math.cos(b) * 74, 62 + sin(b) * 74, 181], 3, 3, '#d9a94e', { gloss: 1 }); } for (const x of [-1, 1]) for (const y of [70, 160]) k.box(46, 46, 4, '#d9a94e', { at: [x * 232, y, 181], r: 6, gloss: 1 }).ball(4, 4, 3, '#8a5a2a', { at: [x * 232, y, 184] });
    // Lid, thrown back, with its mirror
    k.box(520, 330, 18, '#7a3826', { at: [0, 354, -210], rot: [-0.2, 0, 0], r: 8, gloss: 0.6 }).box(450, 264, 8, '#a8704a', { at: [0, 352, -198], rot: [-0.2, 0, 0], r: 6, gloss: 1 }).box(464, 8, 12, '#d9a94e', { at: [0, 482, -224], rot: [-0.2, 0, 0], r: 3, gloss: 1 });
    // The comb the drum plays, and the train that turns it
    for (let i = 0; i < 26; i++) k.box(6, 3, 74 + i * 1.6, '#d8dce8', { at: [-196 + i * 8.6, 236, 96 - i * 0.8], r: 0.5, gloss: 1 }); k.box(236, 18, 26, '#8a94a8', { at: [-88, 226, 142], r: 3, gloss: 0.6 });
    k.limb([262, 112, 0], [330, 112, 0], 9, 9, '#d9a94e', { gloss: 1 }); for (const z of [-1, 1]) k.torus(34, 9, '#d9a94e', { at: [352, 112, z * 34], rot: [0, PI / 2, 0], gloss: 1, n: 30 });
  });
  const drum = s.make('drum2', (k) => { k.tube(46, 46, 232, '#e0b04a', { rot: [0, 0, PI / 2], gloss: 1, n: 40 }); const d = dice(2); for (let i = 0; i < 90; i++) { const a = d() * PI * 2; k.tube(1.4, 1.8, 7, '#fff0c0', { at: [(d() - 0.5) * 210, Math.cos(a) * 48, sin(a) * 48], rot: [a, 0, 0], n: 6 }); } for (const x of [-120, 120]) k.tube(56, 56, 8, '#a87a2e', { at: [x, 0, 0], rot: [0, 0, PI / 2], n: 40, gloss: 1 }); }, -88, 256, 4);
  const cog = (key: string, r: number, n: number, x: number, y: number, z: number, v: number) => { const g = s.make(key, (k) => { k.tube(r, r, 10, '#c8923a', { rot: [PI / 2, 0, 0], gloss: 1, n: 36 }).tube(r * 0.24, r * 0.24, 16, '#8a5a2a', { rot: [PI / 2, 0, 0] }); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; k.box(r * 0.2, r * 0.17, 10, '#c8923a', { at: [Math.cos(a) * r * 1.07, sin(a) * r * 1.07, 0], rot: [0, 0, a], r: 0.6, gloss: 1 }); } }, x, y, z); s.tick((b) => void (g.rotation.z = b.t * v)); };
  cog('cogA', 42, 22, 96, 250, -80, 0.7); cog('cogB', 24, 13, 164, 246, -76, -1.2);
  const doll = s.beast(enemyBody('baron'), 150, 40, FRONT, 0.46);
  doll.position.y = 196;
  s.tick((b) => { drum.rotation.x = b.t; doll.rotation.y = FRONT + b.t * 0.6; });
  // The rest of the nursery, too big to look at all at once
  s.make('nursery', (k) => {
    for (const [x, y, z, t, c] of [[-560, 90, -420, 0.3, '#c8483a'], [-660, 90, -240, -0.2, '#3a7aa0'], [-600, 270, -340, 0.6, '#e0a83a']] as const) k.box(180, 180, 180, c, { at: [x, y, z], rot: [0, t, 0], r: 12 }).box(130, 130, 184, shade(c, 0.24), { at: [x, y, z], rot: [0, t, 0], r: 6 });
    k.lathe([[96, 0], [96, 18], [54, 34], [54, 190], [96, 206], [96, 224], [0, 224]], '#d8a87a', { at: [560, 0, -360], n: 30 }).lathe([[56, 36], [84, 60], [88, 112], [84, 164], [56, 188]], '#4a9ab0', { at: [560, 0, -360], n: 30 });
    k.limb([-420, 14, 330], [-250, 18, 420], 3.4, 1, '#d8dce8', { gloss: 1 }).torus(11, 2, '#d8dce8', { at: [-430, 14, 325], rot: [PI / 2, 0, 0], n: 20, gloss: 1 });
  });
  const small = 0.8;
  for (const [id, x, z, t] of [['juno', -86, 330, PI / 2 + 0.6], ['kaito', -8, 344, PI / 2 + 0.05], ['pip', 62, 330, PI / 2 - 0.5]] as const) s.actor(id, x, z, t, 'idle').root.scale.setScalar(id === 'pip' ? small * 0.72 : small);
  shaft(s, [-120, 900, 160], [0, 190, 20], 120, 320, '#ffe0a0', 0.32);
  lamp(s, '#ffd088', 1.3, 600, 60, 380, 330);
  dust(s, 120, '#ffe8b0', 260, [1000, 560, 700], 3);
  s.cam([-90, 92, 660], [20, 74, 590], [6, 178, 0], [6, 190, 0], 42);
}

/** Juno's seat, canopy and illuminated switch banks, looking aft. */
export function cockpit(s:FilmSet) {
  const stars=cosmos(s,'navy');
  stars.saturn({x:.94,y:.17,r:.38,tilt:-.45,open:.09,dim:.54});
  const steel='#28354a', panel='#1a2232', lamp='#ffc354';
  const seat=s.make('interceptor cockpit', k=>{
    k.box(40,51,6,panel,{ at:[0,88,-19],r:4 });
    k.box(24,29,7,steel,{at:[0,116,-19],r:3});
    k.box(19,24,4,'#162136',{at:[0,115,-15],r:3});
    for(const side of [-1,1]){
      const edge=(pts:V3[],r:number,col:string)=>k.lock(pts.map(([x,y,z]):V3=>[side*x,y,z]),r,col,{n:7});
      edge([[0,127,-43],[18,126,-41],[28,117,-40],[34,87,-37]],2.6,steel);
      edge([[0,126,-40],[18,125,-38],[27,116,-37],[33,87,-34]],.43,'#cd793b');
      edge([[18,126,-41],[26,141,-24],[38,152,24]],3.1,steel);
      edge([[19,126,-38],[27,141,-21],[39,152,22]],.41,'#ad642b');
      edge([[28,117,-40],[44,100,-13],[58,94,19]],3.1,steel);
      edge([[30,118,-40],[46,101,-13],[60,95,19]],.49,'#ab683c');
      edge([[22,75,-16],[22,104,-18],[18,111,-17],[12,111,-16]],2.7,steel);
      edge([[11,75,-14],[13,98,-12],[12,111,-13]],2.45,'#873434');
      edge([[24,88,-16],[24,102,-16],[18,111,-13]],.8,'#884532');
      k.box(5.9,4.6,4,'#a88d70',{at:[side*12.4,104,-11],r:.6});
      k.box(3.7,2.6,1,'#402937',{at:[side*12.4,104,-8.7],r:.4});
      k.box(5.8,14,4,panel,{at:[side*15,114,-15],r:1.7});
      for(let i=0;i<3;i++)k.box(2,1.45,1,lamp,{at:[side*14.2,116-2.1*i,-12.6],glow:1.58});
      k.box(30,25,16,steel,{at:[side*41,84,-9],rot:[-.29,side*-.34,side*.15],r:2.5});
      k.box(25,13,4,panel,{at:[side*42,90,1],rot:[-.29,side*-.34,side*.15],r:1.8});
      for(let i=0;i<6;i++)for(let row=0;row<2;row++)k.box(2.6,1.9,1.6,row?'#69e8dc':lamp,
        {at:[side*(34+3.35*i),92+.44*i-3*row,2+1.26*i],rot:[-.27,side*-.34,side*.15],glow:1.09});
    }
  });
  seat.name='interceptor cockpit';
  yoke(s);
  for(let i=0;i<7;i++) {
    const y=90+i*27;
    s.beam([-330,y-125,-465],[380,y+100,-800],'#ff7430',1.6,.08+i*.47,.23);
    s.beam([418,y+102,-670],[-318,y-205,-780],'#7bccff',1.1,.41+i*.51,.19);
  }
  const pulse=s.glow('#ff923d',65,.64,-42,128,-23);
  s.tick(({t})=>{
    const k=t%.47;
    pulse.material.opacity=.058+.46*Math.exp(-18*Math.abs(k-.18));
    s.roll=.06+.068*sin(t*2.72);
    s.lights.sun.intensity=2.13+.85*Math.exp(-19*Math.abs(k-.18));
  });
}
