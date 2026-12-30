import { ephemeris, mapPosition, navigation } from './navigation.ts';
import { orbitalGun, freight, landingPad, LAUNCH_YAW } from './outpost.ts';
import { relayDish, trackSky } from './antenna.ts';
import { STONE, type Stone } from './stone.ts';
import * as THREE from 'three';
import type { ShotKind } from '../../sim/types.ts';
import { tracer } from './blasts.ts';
import { rock, wreck } from './ships.ts';
import { Plume, Skin, dice, glowSprite, glowTexture, part, shade, type Kit } from './toon.ts';

const { PI, sin, cos, max, min } = Math;
const shared = new Skin();
const still = (key: string, build: (k: Kit) => void) => part(shared, key, build);

/** Something in the scenery, with an optional idle motion. */
export interface Piece {
  root: THREE.Object3D;
  tick?: (t: number) => void;
}

/** Furniture. `r` is its solid radius, so what you see is what you bump into. */
export function prop(kind: string, r: number, seed: number, stone: Stone = STONE.luna, skin = shared): Piece {
  const root = new THREE.Group();
  const key = `${kind}:${r}:${seed % 3}`;
  const make = (b: (k: Kit) => void) => root.add(part(skin, key, b));
  root.rotation.y = kind === 'chairCommand' ? PI / 2 : ['crate', 'container'].includes(kind) ? (seed % 5) * 0.16 - 0.3 : 0;
  switch (kind) {
    case 'crate':
      make((k) => { k.box(r * 1.5, r * 1.3, r * 1.5, '#8a7a5e', { at: [0, r * 0.65, 0], r: 4 }); for (const y of [0.16, 1.14]) k.box(r * 1.6, r * 0.2, r * 1.6, '#5f6a94', { at: [0, r * y, 0], r: 2, gloss: 0.4 }); k.box(r * 0.5, r * 0.3, r * 1.62, '#e0a53c', { at: [0, r * 0.65, 0], r: 1 }); });
      break;
    case 'launchPad':
    case 'landingPad':
      if (kind === 'launchPad') root.rotation.y = LAUNCH_YAW - PI/2;
      make(k => landingPad(k, r));
      break;
    case 'orbitalGun':
    case 'silentGun':
      return orbitalGun(skin, r, kind === 'silentGun');
    case 'container':
      make((k) => freight(k, r, ['#b04a42', '#3f7f92', '#c08a3a'][seed % 3]!));
      break;
    case 'crane':
      make((k) => { k.lathe([[r, 0], [r * 0.9, 16], [r * 0.5, 26], [0, 26]], '#5a6486'); k.tube(r * 0.24, r * 0.2, 210, '#e0a53c', { at: [0, 125, 0] }); k.box(r * 0.9, 34, r * 0.8, '#5a6486', { at: [0, 220, 0], r: 5 }); k.box(250, 15, 15, '#e0a53c', { at: [78, 246, 0], rot: [0, 0, 0.16] }); k.box(44, 34, 34, '#4a4a64', { at: [-52, 226, 0] }); k.tube(1.2, 1.2, 120, '#2a2438', { at: [190, 205, 0], n: 5 }); k.lock([[190, 146, 0], [202, 130, 0], [188, 120, 0]], 5, '#c8cce0'); k.ball(5, 5, 5, '#ff5a4a', { at: [202, 278, 0], glow: 2.4 }); });
      break;
    case 'dish': {
      // Keep the antenna, feed and rim on a single pivot. Both surfaces of
      // the reflector are modelled so it still reads when it sweeps past us.
      make(k => {
        k.lathe([[r, 0], [r * .95, 14], [r * .67, 23], [r * .47, 26], [0, 26]], '#665866', { n: 12 });
        k.tube(r * .42, r * .29, r * .81, '#8e8ca0', { at: [0, r * .63, 0], n: 12 });
        for (let i = 0; i < 6; i++) {
          const a = i * PI / 3;
          k.limb([cos(a) * r * .82, 13, sin(a) * r * .82], [cos(a) * r * .30, r * .91, sin(a) * r * .30], 4, 3, '#473949', { n: 6 });
        }
        k.tube(r * .46, r * .46, 9, '#e29b48', { at: [0, r, 0], n: 16 });
        k.ball(r * .31, r * .31, r * .31, '#39314b', { at: [0, r * 1.15, 0] });
        k.box(30, 28, 19, '#b55637', { at: [1, 34, r * .52], r: 3 });
        k.box(19, 4, 3, '#9ee8ff', { at: [1, 39, r * .52 + 10], glow: 1.4, r: 0 });
      });
      const head = relayDish(skin, r, r * 1.32);
      root.add(head);
      return { root, tick: t => trackSky(head, t) };
    }
    case 'tank':
      make((k) => { k.box(r * 1.6, 22, r * 1.6, '#4a4060', { at: [0, 11, 0], r: 4 }); k.ball(r * 0.95, r * 0.95, r * 0.95, '#e09a5a', { at: [0, r * 1.05, 0], gloss: 0.6 }); k.torus(r * 0.97, 5, '#8a3a34', { at: [0, r * 1.05, 0], rot: [PI / 2, 0, 0] }); k.tube(12, 10, 24, '#aab2cc', { at: [0, r * 2.05, 0] }); });
      break;
    case 'pillar':
      make((k) => { k.lathe([[r, 0], [r, 16], [r * 0.7, 26], [r * 0.62, 190], [r, 206], [r, 226], [0, 228]], '#4c4070', { n: 8, gloss: 0.3 }); for (const y of [60, 110, 160]) k.torus(r * 0.68, 4, '#ff8a3e', { at: [0, y, 0], rot: [PI / 2, 0, 0], glow: 1.7, n: 24 }); });
      break;
    case 'loom': {
      make((k) => { k.lathe([[r, 0], [r * 0.95, 14], [0, 16]], '#2c2348'); for (const z of [-1, 1]) k.limb([0, 12, z * r * 0.8], [0, 200, z * r * 0.62], 11, 9, '#6a54a8', { gloss: 0.5 }); k.limb([0, 200, -r * 0.8], [0, 200, r * 0.8], 12, 12, '#e0a53c', { gloss: 0.8 }); });
      const strings = part(skin, `loomstrings${r}`, (k) => { for (let i = 0; i < 13; i++) k.limb([0, 194, (i - 6) * r * 0.1], [sin(i) * 7, 16, (i - 6) * r * 0.028], 1.1, 1.1, i % 3 ? '#b88aff' : '#ff9ae8', { glow: 1.7 }); });
      root.add(strings, glowSprite('#a05aff', r * 4.4, 0.55).translateY(110));
      return { root, tick: (t) => void strings.scale.set(1 + sin(t * 9 + seed) * 0.25, 1, 1 + sin(t * 7) * 0.05) };
    }
    case 'reactor': {
      make((k) => { k.lathe([[r, 0], [r * 0.95, 26], [r * 0.6, 40], [0, 40]], '#3a2f58'); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; k.lock([[cos(a) * r * 0.8, 20, sin(a) * r * 0.8], [cos(a) * r * 1.05, 90, sin(a) * r * 1.05], [cos(a) * r * 0.4, 168, sin(a) * r * 0.4]], 10, '#6a5f90', { gloss: 0.5 }); } });
      const core = part(skin, `core${r}`, (k) => k.ball(r * 0.52, r * 0.52, r * 0.52, '#ffb04a', { glow: 1.8 }).torus(r * 0.74, 5, '#ffe0a0', { rot: [1.2, 0, 0], glow: 1.4 }));
      core.position.y = 100;
      const halo = glowSprite('#ff7a2e', r * 6, 0.8).translateY(100);
      root.add(core, halo);
      return { root, tick: (t) => { core.rotation.set(t, t * 1.4, 0); halo.scale.setScalar(r * (5.6 + sin(t * 4) * 0.5)); } };
    }
    case 'crystal':
      make((k) => { const d = dice(seed + 2); for (let i = 0; i < 8; i++) { const [a, q, h] = [d() * PI * 2, i ? r * (0.3 + d() * 0.5) : 0, r * (i ? 0.7 + d() * 1.1 : 2.8)]; k.add(new THREE.CylinderGeometry(0, r * (i ? 0.2 : 0.34), h, 6), ['#ffb0ea', '#9ff0e4', '#c8a8ff'][(seed + i) % 3]!, { at: [cos(a) * q, h * 0.46, sin(a) * q], rot: [sin(a) * 0.42 * (i ? 1 : 0), d(), -cos(a) * 0.42 * (i ? 1 : 0)], gloss: 1 }); } });
      root.add(glowSprite('#ffb8f0', r * 3.6, 0.3).translateY(r));
      break;
    case 'bones':
      make((k) => { for (let i = 0; i < 6; i++) for (const z of [-1, 1]) k.lock([[(i - 2.5) * r * 0.42, 0, z * r * 0.75], [(i - 2.5) * r * 0.44, r * 1.3, z * r * 0.72], [(i - 2.5) * r * 0.4 - 8, r * 1.75, z * r * 0.12]], 9, '#f0e4cc'); k.limb([-r * 1.2, 7, 0], [r * 1.2, 7, 0], 10, 8, '#e0d2b8'); });
      break;
    case 'pipe':
      make((k) => { for (const [x, h] of [[-0.45, 150], [0.4, 190]] as const) { k.tube(r * 0.34, r * 0.34, h, '#5f7086', { at: [x * r, h / 2, 0], gloss: 0.4 }); for (const y of [0.25, 0.7]) k.torus(r * 0.36, 4, '#3a4656', { at: [x * r, h * y, 0], rot: [PI / 2, 0, 0], n: 20 }); } k.ball(7, 7, 7, '#6fe8ff', { at: [r * 0.4, 190, 0], glow: 1.9 }); });
      break;
    case 'bed':
      make((k) => { k.box(r * 2, 22, r * 1.05, '#dcd8d2', { at: [0, 20, 0], r: 6 }); k.box(r * 1.3, 9, r * 1.1, '#4fa8b4', { at: [r * 0.3, 32, 0], r: 4 }); k.box(r * 0.4, 9, r * 0.8, '#ffffff', { at: [-r * 0.72, 33, 0], r: 4 }); });
      break;
    case 'console':
      make((k) => { k.slab([[-r * 0.8, 0], [-r * 0.8, 44], [r * 0.1, 56], [r * 0.6, 34], [r * 0.6, 0]], r * 1.9, '#3a4578', { bevel: 3, gloss: 0.4 }); k.box(3, 42, r * 1.5, '#5fe0ff', { at: [-r * 0.42, 74, 0], rot: [0, 0, 0.25], glow: 0.9, r: 0 }); for (let i = 0; i < 8; i++) k.box(5, 3, 5, ['#ff5a4a', '#ffd23a', '#7dffae', '#8fdcff'][i % 4]!, { at: [r * 0.34, 47, (i - 3.5) * r * 0.2], glow: 1.8, r: 0 }); });
      root.rotation.y = -PI / 2;
      break;
    case 'chairCommand':
      make((k) => { k.lathe([[r * 0.8, 0], [r * 0.5, 10], [8, 14], [8, 30], [0, 30]], '#3a4578'); k.box(r * 1.2, 11, r * 1.2, '#c2404c', { at: [0, 36, 0], r: 4 }); k.box(11, 66, r * 1.15, '#c2404c', { at: [-r * 0.55, 70, 0], rot: [0, 0, 0.14], r: 5 }); k.box(r * 1.1, 7, 8, '#e0b04a', { at: [2, 56, r * 0.62], mirror: true, gloss: 0.8 }); });
      break;
    case 'locker':
      make((k) => { k.box(r * 1.6, 120, r * 1.3, '#7f88ac', { at: [0, 60, 0], r: 4, gloss: 0.3 }); for (const x of [-0.4, 0.4]) k.box(r * 0.7, 108, 3, '#929cc4', { at: [x * r, 60, r * 0.66] }).box(4, 14, 3, '#e0b04a', { at: [x * r + 6, 60, r * 0.7] }); });
      break;
    case 'engine': {
      make((k) => { k.lathe([[r, 0], [r * 0.95, 22], [r * 0.7, 30], [0, 30]], '#3a4578'); k.torus(r * 0.8, 11, '#e4e2ee', { at: [0, 92, 0], gloss: 0.8 }); k.limb([-r * 0.7, 26, 0], [-r * 0.78, 70, 0], 9, 9, '#7f88ac'); k.limb([r * 0.7, 26, 0], [r * 0.78, 70, 0], 9, 9, '#7f88ac'); });
      const spin = part(new Skin(), `heart${r}`, (k) => { k.ball(r * 0.3, r * 0.3, r * 0.3, '#8fe6ff', { glow: 2 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; k.limb([0, 0, 0], [cos(a) * r * 0.68, sin(a) * r * 0.68, 0], 4, 2, '#ffe08a', { glow: 1.4 }); } });
      spin.position.y = 92;
      root.add(spin, glowSprite('#4ab4ff', r * 4, 0.7).translateY(92));
      return { root, tick: (t) => void (spin.rotation.z = t * 1.6) };
    }
    case 'speaker': {
      make((k) => { k.box(r * 1.6, 130, r * 1.2, '#241c3c', { at: [0, 65, 0], r: 5 }); for (const [y, q] of [[42, 0.58], [94, 0.4]] as const) k.torus(r * q, 5, '#6a54a8', { at: [0, y, r * 0.6], n: 28 }); });
      const cone = part(new Skin(), `cone${r}`, (k) => k.ball(r * 0.4, r * 0.4, 7, '#ff7ae0', { at: [0, 42, r * 0.6], glow: 1.4 }).ball(r * 0.24, r * 0.24, 6, '#5fd8ff', { at: [0, 94, r * 0.6], glow: 1.4 }));
      root.add(cone);
      return { root, tick: (t) => void (cone.position.z = Math.max(0, sin(t * 13.4)) ** 3 * 7) };
    }
    case 'bar':
      make((k) => { k.box(r * 3, 58, r * 0.9, '#6a3050', { at: [0, 29, 0], r: 5 }); k.box(r * 3.2, 7, r * 1.15, '#d8a860', { at: [0, 61, 0], r: 3, gloss: 0.7 }); for (let i = 0; i < 9; i++) k.tube(5, 3, 26, ['#7dffae', '#ffb43a', '#8fdcff', '#ff8ae0'][i % 4]!, { at: [(i - 4) * r * 0.3, 77, -6], n: 8, glow: 0.9 }); });
      break;
    case 'stool': make((k) => { k.tube(4, 4, 34, '#aab2cc', { at: [0, 17, 0] }); k.tube(17, 17, 8, '#d84a5a', { at: [0, 37, 0] }); }); break;
    case 'table':
      make((k) => { k.tube(6, 6, 44, '#aab2cc', { at: [0, 22, 0] }); k.tube(r, r, 6, '#3a4578', { at: [0, 46, 0], n: 28 }); k.torus(r * 0.86, 2, '#5fd8ff', { at: [0, 50, 0], rot: [PI / 2, 0, 0], glow: 1.8 }); });
      break;
    case 'spool':
      make((k) => { for (const y of [10, 136]) k.lathe([[r, -10], [r * 1.06, 0], [r, 10], [0, 10]], '#d8a066', { at: [0, y, 0], n: 32 }); const col = ['#3a9aa8', '#e8c04a', '#8a5ac8'][seed % 3]!; for (let i = 0; i < 11; i++) k.torus(r * 0.68, 7, i % 2 ? col : shade(col, -0.12), { at: [0, 26 + i * 9.8, 0], rot: [PI / 2, 0, 0], n: 30 }); k.lathe([[r * 0.66, 0], [r * 0.66, 126], [0, 126]], col, { at: [0, 10, 0], bare: true }); });
      break;
    case 'button':
      make((k) => { const col = seed % 2 ? '#e8c04a' : '#4a9ac8'; k.lathe([[0, 0], [r, 0], [r * 1.05, 10], [r, 22], [r * 0.76, 26], [r * 0.7, 18], [0, 18]], col, { n: 36, gloss: 0.8 }); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.tube(r * 0.12, r * 0.12, 3, '#2a1a28', { at: [x * r * 0.24, 19, z * r * 0.24], bare: true }); });
      break;
    case 'rock': root.add(rock(seed, r, false, { stone })); break;
    case 'wreck': root.add(wreck(seed)); break;
    default: make((k) => k.ball(r, r * 0.8, r, '#6a6078', { at: [0, r * 0.5, 0] }));
  }
  return { root };
}

export type Thing = 'tug' | 'mains' | 'beacon' | 'chest' | 'chestOpen' | 'grave' | 'heal' | 'exit' | 'secretExit' | 'crackWall' | 'bench' | 'helm' | 'signal' | 'training' | 'look' | 'buoy';
/** Things you use. All of them move or glow, so they read as useful from across the room. */
export function thing(kind: Thing, tier = 0): Piece {
  const root = new THREE.Group();
  const skin = new Skin();
  const add = (key: string, b: (k: Kit) => void) => {
    const g = part(skin, `thing:${key}`, b);
    root.add(g);
    return g;
  };
  switch (kind) {
    case 'tug':
    case 'mains': {
      const lit=tier>0?'#76ffdf':'#ffcf7c';
      const gold='#ba834e', ink='#221c37', trim=kind==='tug'?'#2c5e81':'#7b2640';
      add('transfer:'+kind+':'+tier,k=>{
        k.tube(39,34,12,ink,{at:[0,6,0],n:8});
        k.tube(33,31,6,gold,{at:[0,15,0],n:8});
        k.box(47,36,31,trim,{at:[0,32,0],r:4});
        k.box(71,9,46,ink,{at:[0,54,0],r:2});
        k.box(68,3,37,gold,{at:[0,58,0],r:1});
        k.box(58,3,32,ink,{at:[0,60,0],r:1});
        for(const i of [-1,0,1])k.box(12,3,17,lit,{at:[i*17,62,0],glow:1.45});
        for(const d of [-1,1])k.limb([19*d,16,-9],[24*d,78,-17],3.3,3,gold);
        if(kind==='tug'){
          k.limb([20,74,-16],[32,128,-16],1.92,.48,ink);
          k.ball(2.8,3.1,2.8,lit,{at:[32,128,-16],glow:2});
        }else{
          for(const y of [22,33,44])k.torus(26,1.82,lit,{at:[0,y,0],rot:[PI/2,0,0],glow:1.22});
        }
      });
      const disc=add('transfer light:'+kind+':'+tier,k=>{
        k.torus(22,2,gold);
        if(kind==='tug'){
          k.slab([[-13,-7],[0,16],[13,-7],[0,-2]],2,lit,{glow:1.67});
        }else{
          k.ball(8,8,8,lit,{glow:1.7});
          for(let i=0;i<8;i++){
            const a=i*PI/4;
            k.box(7,2,2,lit,{at:[14*cos(a),14*sin(a),0],rot:[0,0,a],glow:1.44});
          }
        }
      });
      disc.position.set(0,99,-14);
      disc.rotation.x=-.71;
      const halo=glowSprite(lit,151,.42).translateY(104);
      root.add(halo);
      return {root,tick:t=>{disc.position.y=99+3.9*sin(2.43*t);halo.scale.setScalar(141+21*sin(t*2.43));}};
    }
    case 'beacon': {
      add('beacon', (k) => { k.lathe([[34, 0], [32, 8], [14, 16], [7, 26], [6, 96], [15, 104], [0, 104]], '#4a5890', { gloss: 0.5 }); for (const a of [0, 1, 2, 3]) k.limb([cos(a * PI / 2) * 14, 104, sin(a * PI / 2) * 14], [cos(a * PI / 2) * 11, 138, sin(a * PI / 2) * 11], 1.8, 1.8, '#e8b84a'); k.lathe([[22, 138], [16, 146], [3, 160], [0, 170]], '#e8b84a', { gloss: 0.9 }); });
      const flame = add('beaconflame', (k) => k.lock([[0, 106, 0], [2, 120, 0], [0, 142, 0]], 11, '#ffd880', { glow: 2.4 }));
      const halo = glowSprite('#ffb84a', 300, 0.75).translateY(122);
      root.add(halo);
      return { root, tick: (t) => { flame.rotation.y = t * 3; flame.scale.set(1, 1 + sin(t * 9) * 0.05, 1); halo.scale.setScalar(280 + sin(t * 3) * 36); } };
    }
    case 'buoy': {
      // Navigation buoy: a lamp in a gold cage, a spindle hung below it, solar wings and a slow gyro ring
      add('buoy', (k) => {
        k.lathe([[0, -74], [3, -70], [5, -40], [13, -30], [17, -14], [17, 8], [11, 16], [0, 17]], '#8b96ab', { gloss: 0.5, n: 20 });
        k.lathe([[17.6, -9], [17.6, -4]], '#e8b84a', { n: 20 }).lathe([[17.6, 1], [17.6, 3]], '#e8b84a', { n: 20 });
        for (const a of [0, 1, 2, 3, 4]) k.limb([cos(a * 1.257) * 11, 15, sin(a * 1.257) * 11], [cos(a * 1.257) * 7, 48, sin(a * 1.257) * 7], 1.1, 0.9, '#e8b84a');
        k.lathe([[9, 47], [8, 51], [2, 55], [0.6, 82], [0, 82]], '#e8b84a', { gloss: 0.8, n: 16 });
        for (const z of [-1, 1]) {
          k.limb([0, -8, z * 16], [0, -8, z * 30], 1.6, 1.6, '#4a5268');
          k.box(27, 1.4, 52, '#22386e', { at: [0, -8, z * 57], gloss: 0.9, r: 0.4 });
          for (let i = 0; i < 5; i++) k.box(27.6, 1.8, 1, '#c8d0de', { at: [0, -8, z * (32 + i * 12.5)], r: 0 });
        }
      });
      const ring = add('buoyring', (k) => { k.torus(46, 1.8, '#c8d0de', { gloss: 0.7, n: 60 }); for (let i = 0; i < 12; i++) k.box(3, 3, 3, '#ffc86a', { at: [cos(i * PI / 6) * 46, sin(i * PI / 6) * 46, 0], glow: 1.6, r: 0 }); });
      const lamp = add('buoylamp', (k) => k.ball(7, 11, 7, '#ffd890', { at: [0, 31, 0], glow: 2.2 }));
      const halo = glowSprite('#ffb84a', 120, 0.7).translateY(31);
      root.add(halo);
      root.rotation.set(0.35, 0.5, 0.12);
      return { root, tick: (t) => { ring.rotation.set(PI / 2 + sin(t * 0.7) * 0.35, 0, t * 0.5); lamp.scale.setScalar(1 + sin(t * 3) * 0.07); halo.scale.setScalar(110 + max(0, sin(t * 2.4)) ** 6 * 110); } };
    }
    case 'chest': case 'chestOpen': {
      const col = ['#5a6aa0', '#5a6aa0', '#7a4ab8', '#c8842a'][tier] ?? '#5a6aa0';
      const open = kind === 'chestOpen';
      add(`chest${tier}`, (k) => { k.box(58, 26, 38, col, { at: [0, 13, 0], r: 4, gloss: 0.4 }); for (const x of [-22, 22]) k.box(7, 28, 41, '#e8b84a', { at: [x, 13, 0], r: 1.5, gloss: 0.9 }); });
      const lid = add(`lid${tier}`, (k) => { k.add(new THREE.CylinderGeometry(20, 20, 58, 20, 1, false, 0, PI).rotateZ(PI / 2).toNonIndexed(), col, { rot: [0, 0, 0], gloss: 0.4 }); for (const x of [-22, 22]) k.torus(20.5, 3, '#e8b84a', { at: [x, 0, 0], rot: [0, PI / 2, 0], arc: PI, n: 20, gloss: 0.9 }); k.box(9, 12, 6, '#ffe08a', { at: [0, 0, 20], glow: open ? 0.6 : 1.7, r: 2 }); });
      lid.position.y = 26;
      if (open) { lid.rotation.x = -1.7; lid.position.set(0, 34, -18); return { root }; }
      const halo = glowSprite(['#8fdcff', '#8fdcff', '#c88aff', '#ffc84a'][tier] ?? '#8fdcff', 150, 0.6).translateY(26);
      root.add(halo);
      return { root, tick: (t) => { halo.scale.setScalar(140 + sin(t * 2.6) * 34); } };
    }
    case 'grave': {
      const g = add('grave', (k) => { for (const [x, y, z, a] of [[-10, 5, 4, 0.3], [9, 5, -3, 1], [0, 14, 0, 0.7]] as const) k.box(15, 9, 12, '#aab4d8', { at: [x, y, z], rot: [0, a, 0.2], gloss: 0.8 }); });
      const halo = glowSprite('#ffcf6a', 120, 0.9).translateY(22);
      root.add(halo);
      return { root, tick: (t) => { g.position.y = 6 + sin(t * 3) * 4; g.rotation.y = t; halo.scale.setScalar(110 + sin(t * 4) * 20); } };
    }
    case 'heal': {
      const g = add('heal', (k) => { k.box(10, 30, 10, '#ffffff', { glow: 1.3, r: 2 }); k.box(30, 10, 10, '#ffffff', { glow: 1.3, r: 2 }); });
      root.add(glowSprite('#5affa0', 130, 0.9).translateY(26));
      return { root, tick: (t) => { g.position.y = 28 + sin(t * 3) * 5; g.rotation.y = t * 1.6; } };
    }
    case 'exit': case 'secretExit': {
      const col = kind === 'exit' ? '#6fd8ff' : '#d88aff';
      const rings = [0, 1, 2, 3].map(() => add(`exit${col}`, (k) => k.torus(66, 2.6, col, { rot: [PI / 2, 0, 0], glow: 1.9, n: 48 })));
      root.add(glowSprite(col, 260, 0.5).translateY(40));
      return { root, tick: (t) => rings.forEach((g, i) => { const u = (t * 0.35 + i / 4) % 1; g.position.y = u * 150; g.scale.setScalar(Math.max(0.01, sin(u * PI) ** 0.5)); }) };
    }
    case 'crackWall': {
      add('crackwall', (k) => { for (const [x, y, z, s] of [[0, 34, 0, 34], [-18, 22, 24, 24], [16, 20, -26, 25], [10, 62, 6, 20]] as const) k.add(new THREE.DodecahedronGeometry(s, 0), '#8a5a50', { at: [x, y, z], rot: [x, y, z] }); for (const [y, z, a] of [[26, 0, 0.5], [44, 8, -0.6], [58, -4, 0.4]] as const) k.box(3, 26, 3, '#ffc070', { at: [31, y, z], rot: [a, 0, 0], glow: 1.8, r: 0 }); });
      const halo = glowSprite('#ffa84a', 170, 0.5).translateY(40);
      root.add(halo);
      return { root, tick: (t) => halo.scale.setScalar(150 + sin(t * 2) * 50) };
    }
    case 'signal': {
      add('signal', (k) => { k.ball(18, 18, 18, '#5a6a9a', { gloss: 0.6 }); k.tube(2, 2, 60, '#aab2cc', { at: [0, 40, 0] }); k.ball(6, 6, 6, '#ff6a4a', { at: [0, 74, 0], glow: 2.5 }); });
      const halo = glowSprite('#ff7a5a', 160, 1).translateY(74);
      root.add(halo);
      return { root, tick: (t) => halo.scale.setScalar(60 + ((t * 0.9) % 1) * 280) };
    }
    case 'bench': {
      add('bench', (k) => { k.box(150, 10, 62, '#d8a04a', { at: [0, 54, 0], r: 3, gloss: 0.4 }); k.box(136, 48, 50, '#4a5890', { at: [0, 25, 0], r: 4 }); k.box(24, 20, 20, '#7f88ac', { at: [-46, 68, 0], r: 4 }); k.limb([34, 58, -14], [44, 104, -14], 5, 4, '#e4e2ee'); k.limb([44, 104, -14], [12, 112, 4], 4, 3, '#e4e2ee'); k.lathe([[14, 0], [6, 16], [0, 18]], '#c2404c', { at: [10, 96, 5] }); k.slab([[-20, -2], [24, 0], [34, 5], [24, 4], [-20, 3]], 3, '#8fdcff', { at: [8, 62, 8], rot: [PI / 2, 0, 0.2], glow: 1.5, bevel: 0 }); });
      const s = glowSprite('#ffd08a', 90, 1).translateX(8).translateY(68);
      root.add(s);
      return { root, tick: (t) => void (s.visible = sin(t * 23) + sin(t * 7) > 0.4) };
    }
    case 'helm': {
      add('navigation',navigation).name='Navigation';
      const map=add('course plot',ephemeris);
      map.name='Course plot';
      root.add(glowSprite('#5ab4ff',198,.3).translateY(109));
      return { root, tick: (t) => {
        const {yaw,height}=mapPosition(t);
        map.rotation.y=yaw;
        map.position.y=height;
      } };
    }
    case 'look': {
      // Set into the deck: an eye, stitched in brass, that opens and shuts. Flat, because you stand on it
      add('look', (k) => { k.lathe([[25, 0], [24, 1.2], [0, 1.2]], '#1d2548', { n: 32 }).torus(24, 1.3, '#e8b84a', { at: [0, 1.2, 0], rot: [PI / 2, 0, 0], n: 36, gloss: 0.9 }); });
      const eye = add('lookeye', (k) => { for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const [u, v] = [(i - 3) * 5.2, (i - 2.4) * 5.2]; const at = (q: number) => s * 9 * (1 - (q / 19) ** 2); if (i < 6) k.limb([u, 1.8, at(u)], [v, 1.8, at(v)], 0.9, 0.9, '#ffd98a', { glow: 1.5, n: 5 }); } k.tube(4, 4, 0.8, '#ffd98a', { at: [0, 1.8, 0], n: 16, glow: 1.7 }); });
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(130, 130).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture('dot'), color: '#ffb84a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.position.y = 2.4;
      root.add(halo);
      return { root, tick: (t) => { eye.scale.z = max(0.12, min(1, 1.5 + sin(t * 0.9) * 3)); halo.scale.setScalar(0.85 + sin(t * 2.2) * 0.18); } };
    }
    case 'training':
      add('training', (k) => { k.slab([[-30, 0], [-26, 74], [14, 84], [30, 60], [30, 0]], 66, '#4a5890', { bevel: 4, gloss: 0.4 }); k.box(3, 44, 50, '#1a3a5a', { at: [21, 70, 0], rot: [0, 0, 0.7], glow: 0.8, r: 0 }); k.slab([[-14, -10], [0, 14], [14, -10], [0, -3]], 3, '#ff9a5a', { at: [25, 73, 0], rot: [0, PI / 2, 0.7], glow: 2, bevel: 0 }); });
      root.rotation.y = -PI / 2;
      root.add(glowSprite('#ff8a5a', 130, 0.4).translateY(80));
      return { root };
  }
}

/** Projectiles point along +x. */
/** Gunfire between ships: long straight threads of light. `grow` lets them pay out of the muzzle. */
export function shipShot(kind: ShotKind, pink: boolean, friendly: boolean): (Piece & { grow?: THREE.Object3D; len?: number }) | null {
  const flame = glowTexture('flame');
  const make = (len: number, w: number, color: string, head: number, n = 1) => {
    const root = new THREE.Group();
    const grow = tracer(len, w, color, flame, n);
    root.add(grow, glowSprite(color, head, 1.1));
    return { root, grow, len };
  };
  if (pink) {
    const m = shotModel(kind, pink, friendly);
    m.root.add(tracer(120, 5, '#ff4aa8', flame));
    return m;
  }
  if (kind === 'shell') return make(210, 1.35, '#3aa8ff', 30, 3);
  if (kind === 'slug') return friendly ? make(90, 1.4, '#4ac8ff', 20) : make(90, 2.2, '#ff7a3a', 34);
  if (kind === 'lance') return make(300, 4.6, '#8fe6ff', 150);
  if (kind === 'bolt') return make(120, 2.8, '#ff4a26', 44);
  return null;
}

export function shotModel(kind: ShotKind, pink: boolean, friendly: boolean): Piece {
  const root = new THREE.Group();
  if (pink) {
    root.add(still('shotpink', (k) => k.ball(13, 13, 13, '#ff4aa8', { glow: 1.6 }).ball(6, 6, 6, '#ffffff', { at: [2, 8, 4], glow: 2 }).torus(18, 2, '#ff9ad8', { rot: [PI / 2, 0, 0], glow: 1.8, n: 24 })), glowSprite('#ff3a9a', 90, 1));
    return { root };
  }
  const bolt = (len: number, w: number, color: string, glow: number) => root.add(still(`bolt:${len}:${w}:${color}`, (k) => k.limb([-len / 2, w * 0.7, 0], [len / 2, w * 0.7, 0], w * 0.2, w * 0.62, '#ffffff', { glow: 2 }).limb([-len, 0, 0], [len / 2, 0, 0], w * 0.1, w, color, { glow: 1.5 })), glowSprite(color, glow, 0.9));
  switch (kind) {
    case 'slug': bolt(26, 3, friendly ? '#4ac8ff' : '#ffa02e', 56); break;
    case 'lance': bolt(110, 7, '#8fe6ff', 170); break;
    case 'shell': bolt(60, 5, '#6ab8ff', 100); break;
    case 'bolt': bolt(34, 6.5, '#ff8a2e', 74); break;
    case 'orb': root.add(still('orb', (k) => k.ball(11, 11, 11, '#ffb43a', { glow: 1.8 })), glowSprite('#ff8a2e', 84, 0.9)); break;
    case 'shard': root.add(still('shard', (k) => k.add(new THREE.OctahedronGeometry(9).scale(1.9, 0.8, 0.8), '#9ffff0', { glow: 1.5 })), glowSprite('#4affd8', 70, 0.7)); break;
    case 'pin': root.add(still('pin', (k) => { k.limb([-26, 0, 0], [30, 0, 0], 2.4, 0.8, '#f0f4ff', { gloss: 1 }); k.ball(9, 9, 9, '#ffd23a', { at: [-28, 0, 0], gloss: 1 }); })); break;
    case 'missile': case 'torpedo': {
      const col = kind === 'missile' ? '#f0e9dc' : '#c8435a';
      root.add(still(kind, (k) => { k.loft([[-15, 4.5, -4.5, 4.5, 1], [8, 4.5, -4.5, 4.5, 1], [20, 0.6, -0.6, 0.6, 1]], col, { n: 10, gloss: 0.6 }); k.box(4, 9.6, 9.6, kind === 'missile' ? '#d8475a' : '#e0a53c', { at: [2, 0, 0] }); for (const a of [0, PI / 2]) k.box(8, 18, 1.4, '#5a6486', { at: [-13, 0, 0], rot: [a, 0, 0] }); }));
      const p = new Plume(34, 13, kind === 'missile' ? '#4ab4ff' : '#ff7a4a');
      p.root.position.x = -16;
      root.add(p.root);
      return { root, tick: (t) => p.set(0.9, t) };
    }
  }
  return { root };
}
