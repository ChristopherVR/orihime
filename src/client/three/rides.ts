import * as THREE from 'three';
import type { HeroId } from '../../sim/types.ts';
import { castOf } from '../../story/cast.ts';
import { Figure3, isSoft } from './people.ts';
import { Plume, Skin, mark, part } from './toon.ts';

const { PI, sin, cos, abs, min } = Math;

/** Something with a person in it. */
export interface Ride3 {
  root: THREE.Group;
  skins: Skin[];
  pilot: Figure3;
  pose: (t: number, dt: number, s: { speed: number; leap: number; fire: number; limp: boolean; lean: number; aim: number }) => void;
  drop: () => void;
}

const STEEL = '#c8d0e8';
const NAVY = '#2b3a78';

function pilot(hero: HeroId, color: string): Figure3 {
  return new Figure3({ look: castOf(hero).look, outfit: 'uniform', arm: 'none', scarf: color, soft: isSoft(hero) });
}

/** Strider frame: an open cockpit on two enormous legs, with a cannon for each arm. */
export function strider(hero: HeroId, color: string): Ride3 {
  const skin = new Skin();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(part(skin, `striderhull:${color}`, (k) => {
    k.slab([[-34, -20], [-40, 16], [-24, 40], [-8, 34], [-6, 6], [26, 8], [36, -8], [24, -24]], 66, STEEL, { bevel: 7, gloss: 0.5 });
    k.slab([[-6, 6], [26, 8], [36, -8], [28, -14], [0, -10]], 70, color, { bevel: 5, gloss: 0.5 });
    k.box(8, 12, 40, '#ffe08a', { at: [35, -14, 0], glow: 1.5, r: 3 });
    for (const z of [-22, 22]) k.limb([-22, 30, z], [18, 12, z], 3.4, 2.8, NAVY, { gloss: 0.6 });
    k.torus(23, 3, NAVY, { at: [-4, 40, 0], rot: [0, PI / 2, 0], n: 28 });
    // Pack: two exhausts and a rack of rockets
    k.box(26, 44, 50, NAVY, { at: [-42, 14, 0], r: 6 });
    for (const z of [-15, 15]) k.tube(8, 11, 20, '#5a648c', { at: [-46, -14, z], rot: [0, 0, 0.35], gloss: 0.5 });
    for (let i = 0; i < 6; i++) k.tube(4, 0.5, 12, '#ff6a4a', { at: [-30 + (i % 3) * 11, 46, i < 3 ? -20 : 20], n: 10 });
  }));
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(0, 14, s * 46);
    g.add(part(skin, `striderarm:${color}`, (k) => {
      k.ball(17, 17, 15, color, { gloss: 0.6 });
      k.limb([0, 0, 0], [8, -26, 0], 9, 8, NAVY);
      k.box(46, 20, 22, STEEL, { at: [18, -30, 0], r: 5, gloss: 0.5 });
      for (const [y, z] of [[-25, -5], [-25, 5], [-35, 0]] as const) k.tube(3.6, 3.2, 34, '#4a5272', { at: [54, y, z], rot: [0, 0, -PI / 2], gloss: 0.7 });
      k.box(6, 4, 23, '#ffc84a', { at: [30, -30, 0], glow: 1.3, r: 0 });
    }));
    g.add(mark('gun', 72, -28, 0));
    body.add(g);
    return g;
  });
  for (let i = 0; i < 6; i++) body.add(mark('tube', -30 + (i % 3) * 11, 53, i < 3 ? -20 : 20));
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    const knee = new THREE.Group();
    const foot = new THREE.Group();
    hip.position.set(-4, 78, s * 27);
    knee.position.set(20, -34, 0);
    foot.position.set(-22, -38, 0);
    hip.add(part(skin, 'striderthigh', (k) => k.ball(15, 15, 13, NAVY).limb([0, 0, 0], [20, -34, 0], 12, 10, STEEL, { gloss: 0.4 }).ball(11, 11, 12, '#ffc84a', { at: [20, -34, 0], gloss: 0.8 })), knee);
    knee.add(part(skin, 'stridershin', (k) => k.limb([0, 0, 0], [-22, -38, 0], 10, 8, NAVY).slab([[4, 4], [-8, -34], [-18, -30], [-8, 6]], 18, STEEL, { bevel: 3 })), foot);
    foot.add(part(skin, 'striderfoot', (k) => { k.slab([[-22, -5], [-16, 5], [6, 9], [26, -1], [28, -6]], 28, STEEL, { bevel: 4, gloss: 0.4 }); for (const z of [-9, 9]) k.lock([[18, 0, z], [30, -2, z], [38, -6, z]], 5, '#5a648c'); }));
    root.add(hip);
    return { hip, knee, foot };
  });
  const jets = [-15, 15].map((z) => { const p = new Plume(46, 12, '#7fdcff'); p.root.position.set(-50, -24, z); p.root.rotation.z = PI / 2 - 0.35; body.add(p.root); return p; });
  const who = pilot(hero, color);
  who.root.position.set(-8, -30, 0);
  who.root.scale.setScalar(0.8);
  body.add(who.root);
  let walk = 0;
  return {
    root, skins: [skin, who.skin], pilot: who, drop: () => { skin.dispose(); who.dispose(); },
    pose: (t, dt, s) => {
      const go = min(1, s.speed / 200);
      walk += dt * (4.5 + s.speed / 60) * go;
      const up = s.leap > 0 ? sin(s.leap * PI) * 70 : 0;
      const bob = abs(sin(walk)) * 7 * go;
      body.position.y = 104 + up + bob + sin(t * 2) * 1.2 - (s.limp ? 34 : 0);
      body.rotation.set(sin(walk) * 0.05 * go, 0, -0.1 * go - (s.limp ? 0.4 : 0));
      legs.forEach((l, i) => {
        const a = walk + i * PI;
        l.hip.position.y = 78 + up + bob * 0.5 - (s.limp ? 30 : 0);
        l.hip.rotation.z = up ? 0.7 : sin(a) * 0.6 * go;
        l.knee.rotation.z = up ? -1.1 : -Math.max(0, cos(a)) * 0.75 * go;
        l.foot.rotation.z = -l.hip.rotation.z - l.knee.rotation.z;
      });
      arms.forEach((g, i) => { g.rotation.y = -s.aim; g.position.x = -(s.fire && Math.floor(t * 20) % 2 === i ? 7 : 0); });
      jets.forEach((j) => j.set(up ? 1.4 : 0.12, t));
      who.play(s.limp ? 'hurt' : 'sit', 0, t, dt, 0);
    },
  };
}

/** Sand skiff: a sled with a sail-fin, a ram for a bow and somebody standing on the back. */
export function skiff(hero: HeroId, color: string): Ride3 {
  const skin = new Skin();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(part(skin, `skiff:${color}`, (k) => {
    k.loft([[-58, 13, -4, 7, 1.6], [-20, 22, -9, 9, 1.8], [30, 18, -8, 8, 1.6], [66, 5, -3, 5, 1.2]], '#f0e9dc', { gloss: 0.5, n: 22 });
    k.loft([[-54, 14, -7, 1, 1.6], [-20, 23, -13, 0, 1.8], [30, 19, -11, 0, 1.6], [70, 4, -3, 2, 1.2]], color, { gloss: 0.5, n: 22 });
    k.slab([[52, -3], [92, 1], [56, 7]], 7, '#e8b04a', { gloss: 0.9, bevel: 2 });
    k.slab([[-54, 4], [-78, 46], [-66, 46], [-30, 6]], 4, color, { bevel: 1.5 });
    for (const z of [-1, 1]) k.slab([[-30, 0], [-52, 30], [-34, 32], [16, 0]], 4, NAVY, { at: [0, -4, z * 18], rot: [z * 1.75, 0, 0], bevel: 1 });
    k.tube(9, 11, 26, '#5a648c', { at: [-58, 0, 13], rot: [0, 0, PI / 2], mirror: true, gloss: 0.6 });
    for (const z of [-12, 12]) k.tube(3, 2.6, 34, '#4a5272', { at: [44, 9, z], rot: [0, 0, -PI / 2], gloss: 0.7 });
    k.limb([14, 6, 0], [22, 44, 0], 2, 2, NAVY).limb([22, 44, -13], [22, 44, 13], 2, 2, '#e8b04a');
    k.box(5, 3, 26, '#8fe6ff', { at: [60, 3, 0], glow: 1.6, r: 0 });
  }));
  for (const z of [-12, 12]) body.add(mark('gun', 62, 9, z));
  const jets = [-13, 13].map((z) => { const p = new Plume(58, 13, '#8fe6ff'); p.root.position.set(-72, 0, z); body.add(p.root); return p; });
  const who = pilot(hero, color);
  who.root.position.set(-14, 6, 0);
  who.root.scale.setScalar(0.86);
  body.add(who.root);
  return {
    root, skins: [skin, who.skin], pilot: who, drop: () => { skin.dispose(); who.dispose(); },
    pose: (t, dt, s) => {
      body.position.y = 22 + sin(t * 3.4) * 3 - (s.limp ? 14 : 0);
      body.rotation.set(s.lean, 0, min(0.13, s.speed / 3600) + (s.leap ? 0.08 : 0));
      jets.forEach((j) => j.set(s.limp ? 0 : 0.3 + s.speed / 480 + (s.leap ? 0.7 : 0), t));
      who.play(s.limp ? 'hurt' : s.fire ? 'aim' : 'thread', 0, t, dt, 0);
    },
  };
}
