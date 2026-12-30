import * as THREE from 'three';
import type { EnemyKind } from '../../sim/types.ts';
import { CAST } from '../../story/cast.ts';
import { Figure3, type Anim, type FigureLook } from './people.ts';
import { Duel } from './swordplay.ts';
import type { Move } from '../../sim/enemies/moves.ts';
import { VESSELS } from './ships.ts';
import { Kit, Skin, dice, part, shade, type V3 } from './toon.ts';

const { PI, sin, cos, abs, max, min } = Math;

/** What an enemy is up to, boiled down for drawing. */
export type Act = 'move' | 'wind' | 'act' | 'rest' | 'stun' | 'roar' | 'dead';
export interface BodyState {
  act: Act;
  /** Progress through the act, 0..1. */
  k: number;
  /** Boss move shape: swing, thrust, shoot, slam, charge, cast, dive. */
  pose: string;
  /** Ground speed, units per second. */
  speed: number;
  /** Available during a boss move. Film blocking uses its own clock. */
  combat?: { move:string; span:number; attack:Move };
  /** Where the guns point relative to the body, radians. */
  aim: number;
}
export interface Body3 {
  root: THREE.Object3D;
  skin: Skin;
  pose: (t: number, dt: number, s: BodyState) => void;
  /** Where shots leave a hand-held gun, relative to the feet and facing +x. */
  muzzle?: THREE.Vector3;
  dispose?: () => void;
}

const BRASS = '#e0a53c';
const AMBER = '#ffb43a';
/** War machines: dark plate, a paler plate over it, and bare mechanism. */
const [PLATE, PALE, WORKS] = ['#54506e', '#77738f', '#2b283a'];
/** What grows out of the glass: chitin, its worn edges, and two colours of crystal. */
const [CHITIN, EDGE, GEM, ROSE] = ['#6d4280', '#b078a4', '#8fe6da', '#e3a2d6'];
const [SAND, RUST] = ['#94664a', '#6b4238'];
const G = () => new THREE.Group();
const at = (o: THREE.Object3D, p: V3) => (o.position.set(p[0], p[1], p[2]), o);
/** Ease that snaps to a pose and lingers: the drawing-on-twos feel, without the stutter. */
const punch = (k: number) => 1 - (1 - min(1, k)) ** 3;

const REGENCY = { skin: '#b9c2a0', hair: '#4c4258', style: 'helm', coat: '#64558c', trim: BRASS, eyes: '#ffb43a' } as const;
const soldier = (o: Partial<FigureLook>, winds: Partial<Record<Act, Anim>>): Body3 => {
  const f = new Figure3({ look: REGENCY, outfit: 'regency', arm: 'none', ...o });
  const duel=o.arm==='twin' ? new Duel() : undefined;
  const map: Record<Act, Anim> = { move: 'idle', wind: 'heavyWind', act: 'finish', rest: 'idle', stun: 'hurt', roar: 'cheer', dead: 'dead', ...winds };
  return {
    ...(f.muzzle ? { muzzle: f.muzzle.clone().multiplyScalar(o.size ?? 1) } : {}),
    root: f.root, skin: f.skin, dispose: () => f.dispose(),
    pose: (t, dt, s) => {
      const { combat, act, k } = s;
      if (o.look?.sculpt==='tessaly') {
        if (act==='dead') {
          f.play('brace',k,t,dt);
          f.speak('sad',0,k<.68 || t%4<.119);
          f.yieldBlades(k,t);
          return;
        }
        const feel=act==='stun'?'sad':act==='roar'?'shout':'stern';
        f.speak(feel,act==='roar' ? sin(PI*k)*.73 : 0, act==='stun' && k<.14 || act==='move' && t%3.91<.102);
      }
      const attack=duel?.sample(combat && (act==='wind'||act==='act'||act==='rest') ? { ...combat, act, k } : undefined);
      if (attack) {
        f.play('idle',k,t,dt,0,'stern',attack);
        return;
      }
      const swing = s.pose === 'challenge' ? 'challenge' : o.arm === 'twin' && s.pose === 'shoot' ? (s.act === 'act' ? 'command' : 'wind') : map[s.act];
      f.play(swing, s.k, t, dt, s.speed > 12 && (s.act === 'move' || s.act === 'rest') ? min(1, s.speed / 150) : 0);
    },
  };
};

/** Two-bone leg solved in the plane that holds hip, foot and a bend direction. */
class Strut {
  readonly root = G();
  private readonly upper: THREE.Group;
  private readonly lower: THREE.Group;
  private readonly len: number;
  constructor(skin: Skin, key: string, len: number, w: number, color: string, foot: 'claw' | 'pad' | 'spike' | 'talon') {
    this.len = len;
    const grown = foot === 'talon';
    this.upper = part(skin, `strutU:${key}`, (k) => {
      if (grown) {
        // A shell in two overlapping pieces, with a thorn over the knee
        k.loft([[0, w * 0.9, -w, w, 1.2], [len * 0.45, w * 1.35, -w * 1.2, w * 1.5, 1.2], [len * 0.56, w * 0.9, -w * 0.9, w, 1.2]], color, { n: 10 });
        k.loft([[len * 0.48, w * 0.8, -w * 0.8, w * 0.8, 1.2], [len * 0.85, w * 1.15, -w, w * 1.3, 1.2], [len * 1.04, w * 0.6, -w * 0.6, w * 0.7, 1.2]], shade(color, 0.12), { n: 10 });
        k.lock([[len * 0.8, w * 0.8, 0], [len, w * 1.9, 0], [len * 1.18, w * 2.9, 0]], w * 0.6, EDGE);
        return;
      }
      k.limb([0, 0, 0], [len, 0, 0], w * 0.72, w * 0.6, WORKS, { n: 8 });
      k.loft([[w * 0.6, w * 0.95, -w, w * 1.1, 2.4], [len * 0.34, w * 1.25, -w * 1.15, w * 1.4, 2.4], [len * 0.8, w * 0.85, -w * 0.8, w, 2.4]], color, { n: 12 });
      // Ram beside the bone, and a drum for a knee
      k.tube(w * 0.24, w * 0.24, len * 0.7, '#c9cede', { at: [len * 0.52, -w * 1.15, 0], rot: [0, 0, PI / 2], n: 8 });
      k.tube(w * 1.02, w * 1.02, w * 2.3, WORKS, { at: [len, 0, 0], rot: [PI / 2, 0, 0], n: 14 }).tube(w * 0.55, w * 0.55, w * 2.7, BRASS, { at: [len, 0, 0], rot: [PI / 2, 0, 0], n: 10 });
    });
    this.lower = part(skin, `strutL:${key}`, (k) => {
      if (grown) {
        k.loft([[-w * 0.4, w * 0.8, -w * 0.8, w * 0.8, 1.2], [len * 0.3, w * 1.05, -w * 0.9, w * 1.1, 1.2], [len * 0.72, w * 0.5, -w * 0.5, w * 0.55, 1.2], [len * 1.02, 0.4, -0.4, 0.4, 1.2]], shade(color, -0.12), { n: 10 });
        for (const q of [0.4, 0.58]) k.lock([[len * q, w * 0.5, 0], [len * (q + 0.08), w * 1.3, 0], [len * (q + 0.2), w * 1.7, 0]], w * 0.34, EDGE);
        return;
      }
      if (foot === 'spike') return void k.loft([[0, w * 0.8, -w * 0.8, w * 0.8, 2], [len * 0.35, w, -w * 0.7, w * 1.1, 2], [len, 0.3, -0.3, 0.3, 2]], shade(color, -0.1), { n: 8 });
      k.limb([0, 0, 0], [len - w, 0, 0], w * 0.6, w * 0.5, WORKS, { n: 8 });
      k.loft([[w * 0.9, w * 0.8, -w * 0.8, w, 2.4], [len * 0.42, w * 1.02, -w * 0.8, w * 1.25, 2.4], [len * 0.84, w * 0.62, -w * 0.6, w * 0.7, 2.4]], shade(color, 0.1), { n: 12 });
      if (foot === 'pad') {
        k.tube(w * 1.7, w * 1.05, w * 0.8, WORKS, { at: [len - w * 0.4, 0, 0], rot: [0, 0, PI / 2], n: 12 });
        for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; k.lock([[len - w * 1.4, cos(a) * w * 0.7, sin(a) * w * 0.7], [len - w * 0.5, cos(a) * w * 2, sin(a) * w * 2], [len + w * 0.15, cos(a) * w * 2.9, sin(a) * w * 2.9]], w * 0.66, color, { tip: 0.35 }); }
      } else for (const z of [-1, 0, 1]) k.lock([[len - w * 1.8, 0, z * w * 0.4], [len - w * 0.2, 0, z * w * 1.2], [len + w * 0.5, 0, z * w * 2.5]], w * 0.72, z ? BRASS : shade(BRASS, -0.2));
    });
    this.root.add(this.upper, this.lower);
  }
  private static x = new THREE.Vector3(1, 0, 0);
  reach(hip: THREE.Vector3, foot: THREE.Vector3, bend: THREE.Vector3): void {
    const d = foot.clone().sub(hip);
    const l = min(d.length(), this.len * 1.99);
    d.normalize();
    const side = bend.clone().addScaledVector(d, -bend.dot(d)).normalize();
    const h = Math.sqrt(max(0, this.len ** 2 - (l / 2) ** 2));
    const knee = hip.clone().addScaledVector(d, l / 2).addScaledVector(side, h);
    this.upper.position.copy(hip);
    this.upper.quaternion.setFromUnitVectors(Strut.x, knee.clone().sub(hip).normalize());
    this.lower.position.copy(knee);
    this.lower.quaternion.setFromUnitVectors(Strut.x, foot.clone().sub(knee).normalize());
  }
}
/** Legs that step: each foot plants, waits, then hurries to where it should be. */
function gait(legs: { strut: Strut; hip: V3; foot: V3; bend: V3; phase: number }[], t: number, speed: number, lift: number, stride: number, body: THREE.Vector3): void {
  const rate = 2.2 + abs(speed) / 55;
  const go = min(1, abs(speed) / 40);
  for (const l of legs) {
    const a = (t * rate + l.phase) % 1;
    const planted = a < 0.6;
    const u = planted ? 1 - a / 0.6 : (a - 0.6) / 0.4;
    const foot = new THREE.Vector3(l.foot[0] + (u - 0.5) * stride * go, l.foot[1] + (planted ? 0 : sin(u * PI) * lift * go), l.foot[2]);
    l.strut.reach(new THREE.Vector3(...l.hip).add(body), foot, new THREE.Vector3(...l.bend));
  }
}

/** An eye is a slot in the armour with something burning behind it. `lean` drops the inner end: it is never pleased to see you. */
const slit = (k: Kit, p: V3, w: number, h: number, lean = 0, color = AMBER, mirror = false) => k.box(h * 1.5, h * 2.3, w * 1.25, '#15101f', { at: p, rot: [lean, 0, 0], r: 0, mirror }).box(h * 1.5, h, w, color, { at: [p[0] + h * 0.35, p[1], p[2]], rot: [lean, 0, 0], r: 0, glow: 2.3, mirror });
/**
 * One shield of a carapace: domed, rounded in plan, darker where it slides under its neighbour and worn pale along
 * the front lip, with a keel down the middle.
 */
const shield = (k: Kit, x: number, y: number, half: number, long: number, high: number, color: string) => {
  const [root, lip] = [new THREE.Color(shade(color, -0.35)), new THREE.Color(EDGE)];
  const rows = [-1, -0.8, -0.45, 0, 0.45, 0.78, 0.94, 1];
  k.loft(rows.map((t) => { const w = Math.sqrt(max(0.05, 1 - (t * 0.86) ** 2)); return [x + t * long, half * w, y - high * 0.9, y + high * (0.35 + 0.65 * w) * (t > 0.96 ? 0.7 : 1), 1.15]; }), color, {
    n: 26, paint: (c, at) => { const t = (at.x - x) / long; const side = abs(at.z) / half; if (t > 0.86 || side > 0.93) c.copy(lip); else if (t < -0.35) c.lerp(root, min(1, (-0.35 - t) * 1.6)); },
  });
  for (let i = 0; i < 3; i++) k.lock([[x + long * (0.62 - i * 0.42), y + high * 0.8, 0], [x + long * (0.4 - i * 0.42), y + high * 1.3, 0], [x + long * (0.05 - i * 0.42), y + high * 1.55, 0]], high * 0.24, EDGE, { n: 5 });
};
/** A cluster of crystal: facets, one long shard and its smaller neighbours. */
const crystals = (k: Kit, p: V3, size: number, n: number, seed: number, back = 0.35) => {
  const d = dice(seed);
  for (let i = 0; i < n; i++) {
    const [a, q] = [d() * PI * 2, i ? 0.35 + d() * 0.4 : 1];
    const lean = i ? 0.3 + d() * 0.55 : 0.1;
    k.tube(size * 0.17 * (0.6 + q * 0.6), size * 0.02, size * q, i % 3 === 1 ? ROSE : GEM, { at: [p[0] + cos(a) * size * 0.2 * (i ? 1 : 0) - size * q * back * 0.4, p[1] + size * q * 0.38, p[2] + sin(a) * size * 0.2 * (i ? 1 : 0)], rot: [sin(a) * lean, 0, -cos(a) * lean + back], n: 5, gloss: 0.5 });
  }
};

function drone(): Body3 {
  const skin = new Skin(7);
  const root = G();
  const body = part(skin, 'drone', (k) => {
    k.loft([[-22, 5, -3, 4, 2], [-10, 11, -7, 8, 2.2], [6, 12, -8, 9, 2.2], [17, 8, -6, 5, 2], [25, 3, -3, 1, 2]], PLATE, { n: 14 });
    k.loft([[-14, 6, 6, 11, 2], [2, 7, 7, 13, 2], [13, 3, 5, 8, 2]], PALE, { n: 10 });
    slit(k, [22, 0.6, 3.4], 4.6, 2, 0.35, AMBER, true);
    // Two ducted fans on stub wings
    k.slab([[-9, 0], [7, 0], [4, 17], [-7, 17]], 3, WORKS, { rot: [PI / 2, 0, 0], at: [0, 2, 0], mirror: true });
    for (const z of [-26, 26]) k.lathe([[11, -5], [14.5, -4], [16, 1], [14.5, 5], [12, 5], [11, 1], [11, -5]], PALE, { at: [-2, 3, z], n: 20 }).tube(11, 11, 0.8, '#17131f', { at: [-2, 0, z], n: 18, bare: true }).tube(4, 3, 7, BRASS, { at: [-2, 4, z], n: 8 }).box(8, 5, 3, '#ff9a4a', { at: [-19, 3, z], r: 0, glow: 1.2 });
    // Grapples folded beneath, either side of the gun
    k.tube(1.8, 1.5, 22, WORKS, { at: [14, -9, 0], rot: [0, 0, -PI / 2], n: 8 });
    k.lock([[-2, -6, 6], [4, -17, 10], [15, -21, 7]], 2.2, BRASS, { mirror: true });
    k.slab([[-10, 0], [-24, 17], [-18, 17], [2, 0]], 2, PALE, { at: [0, 10, 0], bevel: 0 });
    k.lock([[-20, 0, 0], [-31, -3, 0], [-40, -11, 0]], 2.4, WORKS);
  });
  const fans = [-26, 26].map((z) => {
    const f = part(skin, 'fan', (k) => { for (const a of [0, PI / 2]) k.box(21, 0.6, 6, '#6f7590', { rot: [0.3, a, 0], r: 0, bare: true }); });
    body.add(at(f, [-2, 4, z]));
    return f;
  });
  root.add(body);
  body.scale.setScalar(1.2);
  const all = G();
  all.add(root);
  return { root: all, skin, pose: (t, _dt, s) => { root.position.y = 52 + sin(t * 4) * 4; fans.forEach((f, i) => (f.rotation.y = t * (i ? 34 : -34))); body.rotation.z = s.act === 'wind' ? 0.35 : -min(0.4, s.speed / 500) + (s.act === 'stun' ? sin(t * 20) * 0.4 : 0); } };
}

function hound(): Body3 {
  const skin = new Skin(8);
  const root = G();
  const body = G();
  root.add(body);
  body.add(part(skin, 'hound', (k) => {
    // Deep chest, starved waist: a machine bred from a greyhound
    k.loft([[-35, 5, 0, 8, 1.8], [-24, 10, -6, 12, 2], [-10, 6.5, -2, 10, 2], [2, 9, -8, 12, 2], [17, 13, -15, 16, 2.2], [30, 9, -8, 13, 2], [36, 6, -3, 10, 2]], PLATE, { n: 16 });
    for (const y of [-3, 1]) k.limb([-22, y, 6], [6, y - 3, 9], 1.3, 1.3, BRASS, { n: 6, mirror: true });
    // Plates riding over one another down the back
    for (let i = 0; i < 5; i++) k.slab([[-9, 0], [-15, 9 - i], [3, 5], [7, 0]], 11 - i * 1.4, i % 2 ? PALE : shade(PALE, -0.18), { at: [22 - i * 12.5, 14 - i * 1.5, 0], bevel: 0.8 });
    k.slab([[-10, 9], [8, 12], [14, 2], [4, -12], [-8, -8]], 3, PALE, { at: [21, 2, 13], rot: [0.12, 0, 0], mirror: true });
    k.slab([[-8, 8], [7, 9], [6, -7], [-6, -9]], 3, PALE, { at: [-24, 3, 10], mirror: true });
    for (let i = 0; i < 5; i++) k.box(8, 5 - i * 0.7, 5 - i * 0.7, i % 2 ? WORKS : PLATE, { at: [-39 - i * 6.5, 6 + i * 2.6 + i * i * 0.5, 0], rot: [0, 0, -0.4 - i * 0.09], r: 0 });
    k.lock([[-68, 24, 0], [-76, 33, 0], [-77, 46, 0]], 2.6, BRASS);
  }));
  const jaw = G();
  const skull = at(G(), [34, 10, 0]);
  skull.add(part(skin, 'houndhead', (k) => {
    k.loft([[-10, 7, -5, 8, 2], [2, 9, -4, 9, 2], [15, 6, -3, 6, 2], [31, 3.6, -2, 3, 2], [38, 1.6, -1.6, 1, 2]], PLATE, { n: 14 });
    k.loft([[-6, 6, 6, 12, 2], [8, 5, 5, 10, 2], [24, 2, 2.6, 4.6, 2]], PALE, { n: 10 });
    slit(k, [11, 4.6, 6.2], 5.5, 1.7, 0.5, AMBER, true);
    k.slab([[-5, 0], [-27, 13], [-31, 11], [-14, -3]], 2, BRASS, { at: [0, 7, 7], rot: [0.35, 0, 0], mirror: true, bevel: 0.4 });
    for (let i = 0; i < 5; i++) k.tube(1.2, 0, 5.5 - (i % 2) * 2, '#d9dcea', { at: [13 + i * 5, -4.4, 4.6 - i * 0.6], rot: [PI, 0, 0], mirror: true, n: 5 });
  }), jaw);
  jaw.add(part(skin, 'houndjaw', (k) => { k.loft([[-6, 6, -5, 0, 2], [8, 5, -5, -1, 2], [31, 2, -2.6, -0.4, 2]], WORKS, { n: 10 }); for (let i = 0; i < 4; i++) k.tube(1.1, 0, 4.5, '#d9dcea', { at: [10 + i * 5.4, 1, 3.6 - i * 0.5], mirror: true, n: 5 }); }));
  jaw.position.y = -4;
  body.add(skull);
  const legs = ([[22, 11, 0], [22, -11, 0.5], [-22, 9, 0.5], [-22, -9, 0]] as const).map(([x, z, phase]) => {
    const strut = new Strut(skin, 'hound', 21, 3.8, PALE, 'claw');
    root.add(strut.root);
    return { strut, hip: [x, 34, z] as V3, foot: [x + 2, 2, z * 1.25] as V3, bend: [x > 0 ? 1 : -1, 0.1, 0] as V3, phase };
  });
  return {
    root, skin,
    pose: (t, dt, s) => {
      const crouch = s.act === 'wind' ? punch(s.k) : 0;
      const fly = s.act === 'act' ? 1 : 0;
      const shift = new THREE.Vector3(-crouch * 14 + fly * 10, -crouch * 14 + fly * 8 + sin(t * 9) * min(2, s.speed / 80) - (s.act === 'rest' ? 5 : 0), 0);
      body.position.lerp(new THREE.Vector3(shift.x, 34 + shift.y, 0), 1 - Math.exp(-dt * 22));
      body.rotation.z = fly * 0.22 - crouch * 0.12 + (s.act === 'stun' ? sin(t * 18) * 0.15 : 0);
      jaw.rotation.z = s.act === 'wind' || fly ? -0.75 : s.act === 'rest' ? -0.3 - sin(t * 16) * 0.15 : -0.08;
      gait(legs, t, fly ? 0 : s.speed, 13, 34, body.position.clone().setY(body.position.y - 34));
    },
  };
}

const mortar = (): Body3 => {
  const skin = new Skin(9);
  const root = G();
  root.add(part(skin, 'mortarbase', (k) => {
    k.lathe([[25, 2], [27, 7], [22, 15], [14, 18], [0, 19]], PLATE, { n: 10 });
    k.torus(20, 2, BRASS, { at: [0, 16, 0], rot: [PI / 2, 0, 0], n: 24 });
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + (i * PI) / 2;
      const [c, z] = [cos(a), sin(a)];
      // Outriggers dug into the ground, each with its ram
      k.limb([c * 18, 11, z * 18], [c * 43, 15, z * 43], 5, 3.6, PALE, { n: 6 }).limb([c * 43, 15, z * 43], [c * 50, 1, z * 50], 3.4, 2.8, WORKS, { n: 6 });
      k.limb([c * 23, 5, z * 23], [c * 45, 9, z * 45], 1.4, 1.4, '#c9cede', { n: 6 });
      k.lathe([[8, 0], [7, 3], [0, 4]], BRASS, { at: [c * 50, 0, z * 50], n: 6 });
    }
    for (let i = 0; i < 4; i++) k.tube(3.4, 3.4, 13, i % 2 ? BRASS : '#8a5a3a', { at: [-24, 13, -10.5 + i * 7], n: 8 }).tube(3.4, 0.4, 5, WORKS, { at: [-24, 22, -10.5 + i * 7], n: 8 });
  }));
  const barrel = at(G(), [0, 18, 0]);
  barrel.add(part(skin, 'mortartube', (k) => {
    for (const z of [-1, 1]) k.slab([[-14, -4], [-10, 20], [6, 24], [13, 8], [10, -6]], 4, PLATE, { at: [0, 0, z * 17], bevel: 1 }).tube(6, 6, 5, BRASS, { at: [0, 6, z * 19], rot: [PI / 2, 0, 0], n: 12 });
    k.box(24, 14, 24, WORKS, { at: [0, 2, 0], r: 2 });
    k.tube(14, 12, 22, PLATE, { at: [0, 17, 0], n: 14 }).tube(11.4, 11.4, 22, PALE, { at: [0, 36, 0], n: 14 });
    for (const y of [27, 32]) k.torus(12.6, 1.5, BRASS, { at: [0, y, 0], rot: [PI / 2, 0, 0], n: 20 });
    // A wide mouth you can see down
    k.lathe([[11, 42], [16, 44], [16.6, 53], [13.4, 54], [12, 52], [11.4, 40], [0, 39]], PLATE, { n: 16 }).tube(10.6, 10.6, 1, '#ff6a2a', { at: [0, 41, 0], glow: 1.1, n: 14 });
    for (const z of [-1, 1]) k.tube(2, 2, 34, '#c9cede', { at: [-11, 24, z * 9], n: 8 });
    slit(k, [16, 14, 0], 9, 2);
  }));
  root.add(barrel);
  return { root, skin, pose: (t, _dt, s) => { barrel.rotation.z = -0.5; const q = s.act === 'wind' ? 1 - punch(s.k) * 0.25 : s.act === 'rest' ? 1 + max(0, 0.35 - s.k) : 1; barrel.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q)); barrel.rotation.x = s.act === 'stun' ? sin(t * 20) * 0.2 : 0; } };
};

const crawler = (): Body3 => {
  const skin = new Skin(7);
  const root = G();
  const body = G();
  body.add(part(skin, 'crawler', (k) => {
    // A charge with legs: six petals of armour closing round something that should not be shaken
    k.ball(13, 11, 13, '#ff5a2a', { at: [0, 3, 0], glow: 1.35, n: 16 });
    k.lathe([[0, -9], [13, -7], [17.5, -1], [15, 2], [0, 2]], WORKS, { n: 12 });
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * PI * 2;
      k.slab([[17, -3], [19, 5], [13, 14], [5, 18], [4, 14], [11, 10], [14, 3], [13, -3]], 13, i % 2 ? '#8c2f3a' : '#6d2433', { rot: [0, a, 0], bevel: 1.4 });
      k.box(1.4, 3, 7, '#e8c070', { at: [cos(a) * 19.2, 2, -sin(a) * 19.2], rot: [0, a, 0], r: 0 });
    }
    k.loft([[12, 8, -6, 4, 2], [20, 6, -5, 2, 2], [25, 3, -4, -1, 2]], WORKS, { n: 10 });
    slit(k, [21, 0, 3.4], 3.6, 1.4, 0.5, AMBER, true);
    k.lock([[20, -4, 4], [29, -7, 6], [34, -8, 1]], 1.9, BRASS, { mirror: true });
    k.limb([0, 14, 0], [2, 24, 0], 2.2, 1.4, WORKS, { n: 6 });
  }), at(part(skin, 'fuse', (k) => k.ball(3, 3, 3, '#ffd23a', { glow: 3, n: 8 })), [3, 27, 0]));
  root.add(body);
  const legs = Array.from({ length: 6 }, (_, i) => {
    const [x, z] = [(Math.floor(i / 2) - 1) * 11, i % 2 ? 1 : -1];
    const strut = new Strut(skin, 'crawler', 17, 2.1, PLATE, 'spike');
    root.add(strut.root);
    return { strut, hip: [x, 20, z * 12] as V3, foot: [x * 1.5, 1, z * 30] as V3, bend: [0, 1, z * 0.6] as V3, phase: (i % 2 ? 0.5 : 0) + (Math.floor(i / 2) % 2) * 0.5 };
  });
  return { root, skin, pose: (t, _dt, s) => { const hot = s.act === 'wind'; body.position.set(0, 20 + sin(t * 14) * 1.5, 0); body.scale.setScalar(hot ? 1 + sin(t * (20 + s.k * 40)) * 0.12 + s.k * 0.35 : 1); body.children[1]!.scale.setScalar(1 + sin(t * 30) * 0.4 + (hot ? 1 : 0)); gait(legs, t, s.speed || (hot ? 0 : 20), 8, 24, new THREE.Vector3()); } };
};

const crab = (): Body3 => {
  const skin = new Skin();
  const root = G();
  const body = G();
  body.add(part(skin, 'crab', (k) => {
    k.loft([[-32, 12, -3, 5, 1.4], [-18, 27, -9, 10, 1.5], [6, 32, -10, 11, 1.5], [26, 22, -7, 8, 1.4], [36, 9, -3, 4, 1.3]], shade(CHITIN, -0.2), { n: 20 });
    // Three shields, each tucked under the one in front, with a worn lip
    for (const [x, w, y] of [[-20, 27, 13], [-3, 35, 17], [16, 31, 15]] as const) {
      shield(k, x, y - 5, w, 17, 13, CHITIN);
      for (const z of [-1, 1]) k.lock([[x + 6, y - 5, z * w * 0.86], [x, y - 3, z * (w + 8)], [x - 9, y + 1, z * (w + 14)]], 4, EDGE);
    }
    crystals(k, [-14, 16, 0], 44, 7, 4);
    crystals(k, [4, 18, -17], 25, 4, 8, 0.2);
    crystals(k, [2, 18, 18], 29, 5, 12, 0.25);
    k.loft([[24, 13, -5, 8, 1.6], [35, 10, -4, 6, 1.6], [41, 5, -3, 2, 1.5]], CHITIN, { n: 12 });
    for (const [z, y, q] of [[4, 5, 1], [9, 6.5, 0.8], [13, 6, 0.6]] as const) k.ball(1.9 * q, 1.5 * q, 1.9 * q, '#c8fff2', { at: [38 - z * 0.7, y - 1, z], glow: 2.4, n: 8, mirror: true });
    k.lock([[36, -4, 5], [46, -9, 7], [51, -12, 1]], 2.6, EDGE, { mirror: true }).lock([[35, -5, 9], [42, -12, 11], [44, -17, 5]], 2, CHITIN, { mirror: true });
  }));
  const claws = [1, -1].map((z) => {
    const g = at(G(), [18, 2, z * 30]);
    g.add(part(skin, `crabclaw${z}`, (k) => {
      k.loft([[-4, 5, -5, 5, 1.4], [12, 7.5, -7, 8, 1.4], [24, 5, -5, 5, 1.4]], shade(CHITIN, 0.05), { n: 10, rot: [0, -z * 0.42, 0] });
      // The crusher: a heavy palm, a hooked finger over it, teeth on both
      k.loft([[18, 7, -8, 9, 1.5], [32, 12, -13, 14, 1.6], [46, 9, -12, 5, 1.5], [62, 3, -9, -3, 1.4], [70, 0.6, -6, -4.5, 1.4]], CHITIN, { at: [0, 0, z * 10], n: 14 });
      k.lock([[36, 10, z * 10], [52, 16, z * 10], [66, 9, z * 10], [71, -1, z * 10]], 7, EDGE, { tip: 0.05 });
      for (let i = 0; i < 4; i++) k.tube(1.8, 0, 6, '#f2e4ee', { at: [45 + i * 5.5, 3.5 - i * 2.4, z * 10], n: 5 });
      k.lock([[30, 13, z * 10], [24, 21, z * 12], [15, 26, z * 13]], 3.4, GEM, { gloss: 0.5 }).lock([[38, 12, z * 14], [34, 18, z * 20], [27, 22, z * 23]], 2.6, ROSE, { gloss: 0.5 });
    }));
    body.add(g);
    return g;
  });
  root.add(body);
  const legs = Array.from({ length: 6 }, (_, i) => {
    const [x, z] = [(Math.floor(i / 2) - 1) * 17 - 4, i % 2 ? 1 : -1];
    const strut = new Strut(skin, 'crab', 24, 4, CHITIN, 'talon');
    root.add(strut.root);
    return { strut, hip: [x, 24, z * 24] as V3, foot: [x * 1.35, 1, z * 52] as V3, bend: [0, 1, z * 0.3] as V3, phase: ((i % 2) + Math.floor(i / 2)) * 0.5 };
  });
  return { root, skin, pose: (t, dt, s) => { const w = s.act === 'wind' ? punch(s.k) : 0; const hit = s.act === 'act'; body.position.set(hit ? 12 : -w * 8, 26 + sin(t * 5) * 1.5 - (s.act === 'rest' ? 5 : 0), 0); body.rotation.z = w * 0.24 - (hit ? 0.2 : 0); claws.forEach((c, i) => { const z = i ? -1 : 1; const go = hit ? -z * 0.55 : w * z * -0.9; c.rotation.y += (go - c.rotation.y) * min(1, dt * 26); c.rotation.z += ((hit ? -0.1 : w * 0.7) - c.rotation.z) * min(1, dt * 26); }); gait(legs, t, s.speed, 10, 26, new THREE.Vector3()); } };
};

/** Lint bunny, straight out of the other game's sewing box. */
const lint = (): Body3 => {
  const skin = new Skin();
  const root = G();
  const body = part(skin, 'lint', (k) => {
    const r = dice(9);
    for (let i = 0; i < 22; i++) { const [a, b] = [r() * PI * 2, r() * 2 - 1]; const q = Math.sqrt(1 - b * b); k.ball(9 + r() * 4, 9 + r() * 4, 9 + r() * 4, i % 3 ? '#c4bccb' : '#aea4b8', { at: [cos(a) * q * 15, b * 13, sin(a) * q * 15], n: 10 }); }
    for (const z of [-7, 7]) { k.lock([[-3, 18, z], [-9, 36, z * 1.3], [-6, 56, z * 1.9]], 6.5, '#c4bccb', { flat: 0.6 }); k.ball(4.6, 7.4, 4.6, '#fffaf0', { at: [20, 5, z], n: 12 }); k.ball(2.5, 4, 2.6, '#1a1020', { at: [23.6, 4.4, z * 0.9], n: 10 }); }
    k.box(4, 5, 7, '#fffaf0', { at: [23, -8, 0], r: 1 });
  });
  root.add(body);
  return { root, skin, pose: (t, _dt, s) => { const hop = s.act === 'move' ? abs(sin(t * 7)) : 0; const q = s.act === 'wind' ? 0.65 : s.act === 'act' ? 1.2 : 0.86 + hop * 0.25; body.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q)); body.position.y = 20 * q + hop * 22; body.rotation.z = s.act === 'act' ? 0.3 : 0; } };
};

// ---------------------------------------------------------------- bosses

function walker(): Body3 {
  const skin = new Skin(18);
  const root = G();
  const hull = G();
  root.add(hull);
  hull.add(part(skin, 'walker', (k) => {
    k.loft([[-72, 24, -14, 16, 2.4], [-46, 44, -30, 28, 2.6], [10, 52, -34, 32, 2.8], [48, 44, -28, 26, 2.6], [78, 22, -16, 10, 2.4]], PLATE, { n: 22 });
    // A ram for a brow, and jaws under it
    k.loft([[44, 47, 4, 30, 2.4], [70, 34, 2, 24, 2.4], [96, 9, 0, 9, 2.2]], PALE, { n: 16 });
    slit(k, [79, 0, 13], 15, 4, 0.34, AMBER, true);
    for (let i = 0; i < 5; i++) k.lock([[66, -10, -24 + i * 12], [84, -21, -20 + i * 10], [82, -36, -17 + i * 8.5]], 5.4, BRASS);
    k.slab([[-54, 12], [40, 20], [56, 2], [38, -20], [-46, -16]], 7, PALE, { at: [-4, 4, 50], rot: [0.1, 0, 0], bevel: 1.6, mirror: true });
    k.box(86, 4, 3, BRASS, { at: [-6, 9, 56], r: 0, mirror: true });
    // The keep: three stepped decks, lit gun ports, and a mast. It was built to stand still.
    k.box(92, 22, 74, PLATE, { at: [-16, 40, 0], r: 3 }).box(66, 26, 56, PALE, { at: [-20, 62, 0], r: 3 }).box(40, 22, 38, PLATE, { at: [-22, 84, 0], r: 2 });
    k.slab([[-24, 0], [-20, 13], [16, 13], [26, 0]], 46, WORKS, { at: [-20, 94, 0], bevel: 1.5 });
    for (let i = 0; i < 6; i++) k.box(6, 4.4, 1.6, i % 4 === 2 ? '#4a2c30' : '#ffc878', { at: [-49 + i * 13, 42, 37.4], r: 0, glow: i % 4 === 2 ? 0.8 : 1.35, mirror: true });
    for (let i = 0; i < 4; i++) k.box(6, 4, 1.6, i === 1 ? '#4a2c30' : '#ffc878', { at: [-42 + i * 14, 65, 28.4], r: 0, glow: i === 1 ? 0.8 : 1.35, mirror: true });
    k.box(2, 5, 26, '#ffd9a0', { at: [-1.4, 87, 0], r: 0, glow: 1.6 });
    k.tube(6, 5, 38, WORKS, { at: [-52, 74, 15], n: 10, mirror: true }).torus(6, 1.8, BRASS, { at: [-52, 93, 15], rot: [PI / 2, 0, 0], n: 14, mirror: true });
    k.box(2.4, 42, 2.4, WORKS, { at: [-26, 126, 0], r: 0 }).box(2, 2, 30, WORKS, { at: [-26, 134, 0], r: 0 }).box(2, 2, 18, WORKS, { at: [-26, 142, 0], r: 0 });
    for (const [z, y] of [[-26, 58], [26, 58]] as const) { k.box(24, 13, 14, WORKS, { at: [22, y, z], rot: [0, 0, 0.24], r: 1 }); for (const q of [-3.4, 3.4]) k.tube(2.3, 2.3, 4, '#ff8a4a', { at: [34, y + 3, z + q], rot: [0, 0, -PI / 2 + 0.24], glow: 1.1, n: 8 }); }
    // A tail to balance it
    for (let i = 0; i < 5; i++) k.box(20 - i * 2, 22 - i * 3.6, 26 - i * 4.6, i % 2 ? WORKS : PLATE, { at: [-78 - i * 14, 2 + i * 4 - i * i, 0], rot: [0, 0, -0.1 + i * 0.12], r: 1.5 });
  }));
  const guns = at(G(), [44, -18, 0]);
  guns.add(part(skin, 'walkerguns', (k) => { k.loft([[-16, 14, -10, 10, 2.2], [8, 20, -13, 12, 2.4], [20, 14, -9, 8, 2.2]], WORKS, { n: 14 }); for (const z of [-9, 9]) k.tube(6.6, 6.2, 24, PALE, { at: [24, 0, z], rot: [0, 0, -PI / 2], n: 12 }).tube(4.4, 4, 34, BRASS, { at: [44, 0, z], rot: [0, 0, -PI / 2], n: 12 }).tube(6.4, 6.4, 9, WORKS, { at: [58, 0, z], rot: [0, 0, -PI / 2], n: 10 }); }));
  hull.add(guns);
  const legs = ([[34, 1, 0], [34, -1, 0.5], [-36, 1, 0.5], [-36, -1, 0]] as const).map(([x, z, phase]) => {
    const strut = new Strut(skin, 'walker', 74, 10.5, PLATE, 'pad');
    root.add(strut.root);
    return { strut, hip: [x, 96, z * 44] as V3, foot: [x * 1.9, 10, z * 92] as V3, bend: [x > 0 ? 0.4 : -0.4, 1, z * 0.7] as V3, phase };
  });
  return {
    root, skin,
    pose: (t, dt, s) => {
      const w = s.act === 'wind' ? punch(s.k) : 0;
      const hit = s.act === 'act';
      const y = 100 + sin(t * 2) * 3 + (s.pose === 'slam' ? w * -34 + (hit ? 20 : 0) : w * 8) - (s.act === 'stun' ? 38 : s.act === 'dead' ? 64 : 0);
      hull.position.lerp(new THREE.Vector3(s.pose === 'charge' ? -w * 26 : hit ? 16 : 0, y, 0), 1 - Math.exp(-dt * 13));
      hull.rotation.z += ((s.pose === 'swing' ? w * 0.22 - (hit ? 0.3 : 0) : s.act === 'stun' ? 0.16 : 0) - hull.rotation.z) * min(1, dt * 14);
      hull.rotation.x = s.act === 'stun' ? sin(t * 14) * 0.05 : sin(t * 3) * min(0.05, s.speed / 3000);
      guns.rotation.y = s.pose === 'shoot' ? sin(t * 30) * 0.03 : 0;
      guns.position.x = 44 - (s.pose === 'shoot' && hit ? abs(sin(t * 24)) * 12 : 0);
      const lift = hull.position.clone().setY(hull.position.y - 100);
      gait(legs, t, s.speed, 34, 74, lift);
      if (s.pose === 'swing' && (w || hit)) legs[0]!.strut.reach(new THREE.Vector3(34, 96, 44).add(lift), hit ? new THREE.Vector3(150, 24, -30) : new THREE.Vector3(40, 110 * w + 10, 130), new THREE.Vector3(0.4, 1, 0.6));
    },
  };
}

function burrower(): Body3 {
  const skin = new Skin();
  const root = G();
  const n = 9;
  const rings = Array.from({ length: n }, (_, i) => {
    const r = 46 * (0.62 + 0.38 * sin(((i + 1.4) / n) * PI)) * (1 - i * 0.02);
    const g = part(skin, `worm${i}`, (k) => {
      // One band of armour, flared at the back so the next slides under it
      k.loft([[-30, r * 1.04, -r * 0.9, r * 1.06, 1.3], [-25, r * 1.08, -r * 0.94, r * 1.12, 1.3], [-4, r * 0.98, -r * 0.9, r, 1.2], [20, r * 0.78, -r * 0.76, r * 0.8, 1.1]], i % 2 ? SAND : shade(SAND, -0.12), { n: 24 });
      k.torus(r * 1.03, 2.6, RUST, { at: [-27, r * 0.09, 0], rot: [0, PI / 2, 0], n: 30 });
      for (const a of [-0.62, 0, 0.62]) k.lock([[-6, cos(a) * r * 0.98, sin(a) * r * 0.98], [-22, cos(a) * r * 1.22, sin(a) * r * 1.22], [-44, cos(a) * r * 1.34, sin(a) * r * 1.34]], a ? 5 : 7.5, a ? RUST : EDGE);
      if (i % 2) crystals(k, [-8, r * 0.86, i % 4 === 1 ? r * 0.4 : -r * 0.4], r * 0.62, 4, i + 3, 0.6);
      // Digging legs, small and far too many
      for (const x of [-16, 2]) k.lock([[x, -r * 0.6, r * 0.7], [x + 5, -r * 0.92, r * 1.12], [x + 13, -r * 1.22, r * 0.98]], 3.6, RUST, { mirror: true });
    });
    root.add(g);
    return g;
  });
  const maw = G();
  maw.add(part(skin, 'maw', (k) => {
    k.loft([[-22, 40, -40, 42, 1.2], [4, 50, -48, 52, 1.2], [26, 50, -48, 50, 1.1], [37, 41, -41, 41, 1]], SAND, { n: 28 });
    k.loft([[-18, 34, 30, 50, 1.4], [14, 38, 34, 62, 1.5], [40, 22, 36, 52, 1.4]], shade(SAND, 0.1), { n: 16 });
    k.torus(41, 5, RUST, { at: [35, 0, 0], rot: [0, PI / 2, 0], n: 32 });
    k.tube(38, 38, 2, '#210c1c', { at: [35, 0, 0], rot: [0, 0, PI / 2] });
    for (let q = 0; q < 3; q++) for (let i = 0; i < 14 - q * 2; i++) { const a = (i / (14 - q * 2)) * PI * 2 + q * 0.26; const r = 38 - q * 10; k.lock([[34, cos(a) * r, sin(a) * r], [43 - q * 2, cos(a) * (r - 5), sin(a) * (r - 5)], [47 - q * 2, cos(a) * (r - 14), sin(a) * (r - 14)]], 3.2 - q * 0.5, '#e6d3b4', { n: 5 }); }
    k.ball(7, 7, 7, '#ff6ad0', { at: [35, 0, 0], glow: 1.5, n: 12 });
    for (const [z, y] of [[25, 45], [34, 36], [40, 26]] as const) k.ball(3, 2.4, 3, '#ffcf7a', { at: [30, y, z], glow: 2.2, n: 8, mirror: true });
  }));
  const jaws = [0, 1, 2].map((i) => {
    const g = G();
    g.rotation.x = (i / 3) * PI * 2;
    const j = at(G(), [28, 46, 0]);
    j.add(part(skin, 'wormjaw', (k) => {
      k.loft([[-10, 12, -6, 8, 1.5], [14, 19, -8, 14, 1.6], [42, 12, -10, 9, 1.5], [62, 5, -15, -3, 1.4]], shade(SAND, 0.06), { n: 14 });
      k.lock([[52, 0, 0], [72, -8, 0], [80, -30, 0]], 8, '#e6d3b4');
      for (const x of [16, 30, 44]) k.lock([[x, -6, 9], [x + 5, -13, 9], [x + 4, -22, 7]], 3, '#e6d3b4', { mirror: true, n: 5 });
      k.lock([[2, 11, 0], [18, 21, 0], [6, 34, 0]], 5, RUST);
    }));
    g.add(j);
    maw.add(g);
    return j;
  });
  root.add(maw);
  return {
    root, skin,
    pose: (t, dt, s) => {
      const w = s.act === 'wind' ? punch(s.k) : 0;
      const hit = s.act === 'act';
      const limp = s.act === 'stun' || s.act === 'dead';
      const reach = hit && s.pose !== 'shoot' ? 70 : -w * 46;
      for (let i = 0; i < n + 1; i++) {
        const u = i / n;
        const g = i ? rings[i - 1]! : maw;
        // Rises out of the sand like a question mark and strikes from the top of it
        const x = limp ? 70 - u * 230 : lerp3(60 + reach, 10 - w * 20, -130, u);
        const y = limp ? 38 - u * 20 : lerp3(118 + w * 46 - (hit ? 74 : 0), 62, -34, u);
        g.position.lerp(new THREE.Vector3(x, y, sin(t * 2.6 - i * 0.6) * 12 * (0.3 + u)), 1 - Math.exp(-dt * (hit ? 26 : 12)));
        g.rotation.z = -u * 1.1 + (hit ? -0.35 : w * 0.3);
      }
      jaws.forEach((j) => (j.rotation.z += ((hit || limp ? 0.1 : w * 0.95 + 0.3 + sin(t * 3) * 0.08) - j.rotation.z) * min(1, dt * 20)));
    },
  };
}
const HULL = '#b58a3c';
const lerp3 = (a: number, b: number, c: number, u: number) => (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u * u * c;

function loader(): Body3 {
  const skin = new Skin(16);
  const root = G();
  const body = G();
  root.add(body);
  body.add(part(skin, 'loader', (k) => {
    // A quarry machine: a frame with panels bolted on, a caged cab, and forty years of dents
    k.box(70, 78, 66, WORKS, { at: [-4, -2, 0], r: 4 });
    k.loft([[-46, 34, -8, 38, 2.8], [-8, 47, -10, 46, 3], [30, 42, -12, 40, 2.8], [46, 30, -8, 28, 2.6]], HULL, { n: 20 });
    k.loft([[-34, 30, -42, -14, 2.8], [10, 36, -44, -14, 3], [40, 26, -38, -16, 2.6]], shade(HULL, -0.2), { n: 16 });
    for (let i = 0; i < 6; i++) k.box(5, 13, 2, i % 2 ? HULL : WORKS, { at: [-24 + i * 9, -28, 35.4], rot: [0, 0, 0.6], r: 0, mirror: true });
    k.box(16, 30, 50, '#141826', { at: [40, 12, 0], r: 3, gloss: 0.4 });
    slit(k, [47.5, 15, 11], 15, 4.4, 0.3, '#6ff0ff', true);
    for (const z of [-24, -8, 8, 24]) k.box(4, 38, 3, PALE, { at: [51, 12, z], rot: [0, 0, 0.08], r: 0 });
    k.box(8, 5, 60, PALE, { at: [49, 32, 0], r: 1 }).box(8, 6, 60, PALE, { at: [51, -7, 0], r: 1 });
    // Lamps, stacks, a winch
    for (const z of [-21, 21]) k.tube(5, 6, 6, WORKS, { at: [40, 44, z], rot: [0, 0, -PI / 2], n: 12 }).tube(4, 4, 1.6, '#fff0c0', { at: [43.6, 44, z], rot: [0, 0, -PI / 2], glow: 2, n: 12 });
    for (const z of [-20, 20]) k.tube(6, 6, 40, '#4c4852', { at: [-36, 58, z], n: 10 }).tube(7.4, 7.4, 16, PALE, { at: [-36, 56, z], n: 10 }).tube(6.6, 4, 7, WORKS, { at: [-38, 80, z], rot: [0, 0, 0.4], n: 10 });
    k.tube(11, 11, 34, WORKS, { at: [-6, 50, 0], rot: [PI / 2, 0, 0], n: 14 }).torus(11, 2, BRASS, { at: [-6, 50, 17], n: 16 }).torus(11, 2, BRASS, { at: [-6, 50, -17], n: 16 });
    k.box(7, 7, 7, '#ff5a3a', { at: [14, 50, 0], glow: 1.8, r: 1 });
    k.box(16, 44, 46, shade(HULL, -0.3), { at: [-50, 8, 0], r: 2 });
    for (let i = 0; i < 5; i++) k.box(2, 3, 34, WORKS, { at: [-58.6, -6 + i * 7, 0], r: 0 });
    for (const y of [-30, -20]) k.limb([-30, y, 34], [22, y - 6, 36], 2, 2, BRASS, { n: 6, mirror: true });
  }));
  const arms = [1, -1].map((z) => {
    const shoulder = at(G(), [6, 22, z * 56]);
    const elbow = at(G(), [0, -56, 0]);
    shoulder.add(elbow, part(skin, 'loaderarm', (k) => {
      k.tube(17, 17, 24, WORKS, { rot: [PI / 2, 0, 0], n: 16 }).tube(8, 8, 28, BRASS, { rot: [PI / 2, 0, 0], n: 12 });
      k.slab([[-24, -10], [-21, 15], [-4, 25], [15, 20], [25, 0], [20, -14], [0, -6]], 30, HULL, { bevel: 2.4 });
      k.limb([0, 0, 0], [0, -56, 0], 9.5, 8.5, WORKS, { n: 10 }).box(19, 26, 21, shade(HULL, -0.12), { at: [-1, -30, 0], r: 2 });
      k.tube(3.4, 3.4, 40, '#c9cede', { at: [13, -32, 6], n: 8 }).tube(4.8, 4.8, 18, PALE, { at: [13, -21, 6], n: 8 });
    }));
    elbow.add(part(skin, 'loaderfore', (k) => {
      k.tube(12, 12, 26, WORKS, { rot: [PI / 2, 0, 0], n: 14 }).tube(6, 6, 30, BRASS, { rot: [PI / 2, 0, 0], n: 10 });
      k.box(31, 40, 30, HULL, { at: [0, -29, 0], r: 3 }).box(35, 8, 34, PALE, { at: [0, -14, 0], r: 1.5 }).box(35, 7, 34, WORKS, { at: [0, -46, 0], r: 1.5 });
      for (const y of [-24, -34]) k.box(20, 2.4, 1.4, WORKS, { at: [0, y, 15.6], r: 0, mirror: true });
      // Three-fingered rock grab, each finger in two hinged pieces
      for (const a of [0, 2.1, 4.2]) {
        const [c, z] = [cos(a), sin(a)];
        k.limb([c * 11, -50, z * 11], [c * 27, -66, z * 27], 6, 5, WORKS, { n: 8 });
        k.lock([[c * 26, -62, z * 26], [c * 27, -80, z * 27], [c * 9, -98, z * 9]], 8, PALE, { tip: 0.12 });
      }
    }));
    body.add(shoulder);
    return { shoulder, elbow };
  });
  const legs = ([[0, 1, 0], [0, -1, 0.5]] as const).map(([x, z, phase]) => {
    const strut = new Strut(skin, 'loader', 44, 12, HULL, 'pad');
    root.add(strut.root);
    return { strut, hip: [x - 6, 74, z * 30] as V3, foot: [x, 10, z * 42] as V3, bend: [-1, 0.1, 0] as V3, phase };
  });
  return {
    root, skin,
    pose: (t, dt, s) => {
      const f = min(1, dt * (s.act === 'act' ? 28 : 11));
      const w = s.act === 'wind' ? punch(s.k) : 0;
      const hit = s.act === 'act';
      const limp = s.act === 'stun' || s.act === 'dead';
      body.position.lerp(new THREE.Vector3(hit ? 18 : -w * 14, 112 + sin(t * 4) * 2 - (limp ? 40 : 0) - (s.pose === 'slam' ? w * 26 : 0), 0), f);
      const [tw, ln] = [s.pose === 'swing' ? -w * 0.8 + (hit ? 0.95 : 0) : 0, limp ? 0.3 : hit ? 0.24 : -w * 0.14];
      body.rotation.y += (tw - body.rotation.y) * f;
      body.rotation.z += (-ln - body.rotation.z) * f;
      arms.forEach(({ shoulder, elbow }, i) => {
        const lead = i === 0;
        const up = s.pose === 'swing' ? (lead ? (hit ? 1.4 : w * 1.5) : 0.2) : s.pose === 'cast' || s.pose === 'slam' ? (hit ? 1 : w * 2.8) : s.pose === 'charge' ? w * 1.2 + (hit ? 1.4 : 0) : 0;
        shoulder.rotation.z += ((up || sin(t * 3 + i * PI) * min(0.4, s.speed / 160) + 0.1) - shoulder.rotation.z) * f;
        shoulder.rotation.x += ((i ? 1 : -1) * (s.pose === 'swing' && lead ? w * 0.9 : 0.12) - shoulder.rotation.x) * f;
        elbow.rotation.z += ((hit ? 0.15 : w ? 1 : 0.5) - elbow.rotation.z) * f;
      });
      gait(legs, t, s.speed, 20, 46, body.position.clone().setY(body.position.y - 112).multiplyScalar(0.8));
    },
  };
}

function sovereign(): Body3 {
  const skin = new Skin();
  const root = G();
  const body = G();
  root.add(body);
  const [deep, pale, gold, skinOf] = ['#613a80', '#d9b4da', '#d9ae62', '#e2d2e6'];
  body.add(part(skin, 'sovereign', (k) => {
    // Below, a beast: a low hull of overlapping shields
    k.loft([[-88, 26, -8, 14, 1.4], [-54, 62, -22, 22, 1.5], [10, 74, -26, 24, 1.5], [58, 52, -18, 18, 1.4], [84, 18, -8, 8, 1.3]], shade(deep, -0.25), { n: 26 });
    for (const [x, w, y] of [[-56, 54, 24], [-26, 72, 32], [8, 80, 34], [40, 66, 28]] as const) {
      shield(k, x, y - 14, w, 30, 26, deep);
      for (const z of [-1, 1]) k.lock([[x + 8, y - 12, z * w * 0.9], [x - 4, y - 8, z * (w + 18)], [x - 26, y + 4, z * (w + 32)]], 8, EDGE);
    }
    for (const z of [-1, 1]) { crystals(k, [-46, 26, z * 38], 72, 6, 5 + z, 0.5); crystals(k, [-10, 36, z * 56], 50, 5, 21 + z, 0.25); crystals(k, [28, 32, z * 50], 32, 4, 41 + z, 0.05); }
    k.lock([[72, -4, 12], [96, -12, 20], [106, -20, 4]], 7, EDGE, { mirror: true }).lock([[64, -8, 24], [84, -24, 32], [90, -34, 16]], 5, deep, { mirror: true });
    for (const [z, x] of [[7, 80], [16, 75], [25, 67]] as const) k.ball(3, 2.4, 3, '#c8fff2', { at: [x, 8, z], glow: 2.3, n: 8, mirror: true });
    // Above, a queen: tall, narrow, armoured like an insect in court dress
    k.stack([[38, 26, 24, 24], [54, 17, 17, 16], [74, 11, 11, 10], [84, 10.5, 11, 9], [104, 17, 17, 13], [120, 20, 16, 14], [132, 12, 9, 10], [140, 6, 6, 6]], '#6a3d80', { n: 22 });
    for (let i = 0; i < 4; i++) k.slab([[-15 + i * 1.6, 0], [0, -11], [15 - i * 1.6, 0], [0, 6]], 4, i % 2 ? gold : pale, { at: [17 - i * 2.2 + (i === 3 ? 3 : 0), 114 - i * 13, 0], rot: [0, PI / 2, 0.1], bevel: 0.8 });
    k.tube(3.6, 1, 11, GEM, { at: [19, 121, 0], rot: [0, 0, 0.2], n: 5, glow: 1.7 });
    k.lock([[2, 128, 14], [-4, 142, 30], [-18, 160, 44]], 6, gold, { mirror: true }).lock([[0, 124, 18], [-8, 130, 40], [-26, 140, 58]], 5, deep, { mirror: true });
    k.stack([[136, 4.6, 5, 5], [150, 4.2, 4.6, 5]], skinOf, { n: 12 });
    // The mask: long, pale, split down the middle, and nobody behind it
    k.stack([[147, 3, 11, 2], [154, 8, 15, 8], [166, 12.5, 17, 14], [178, 13, 15, 16], [190, 9, 9, 13], [196, 3, 3, 6]], skinOf, { n: 20, at: [3, 0, 0] });
    k.box(1.2, 30, 0.9, deep, { at: [19.2, 170, 0], rot: [0, 0, -0.03], r: 0 });
    slit(k, [18.3, 170, 6], 7, 1.9, 0.42, GEM, true);
    k.lock([[17, 160, 5], [15, 152, 7], [12, 143, 6]], 1.3, gold, { mirror: true });
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.33; const h = 74 - abs(i - 4) * 11; k.tube(i % 2 ? 3 : 4.6, 0.3, h, i % 2 ? gold : i % 4 ? ROSE : GEM, { at: [-6, 180 + cos(a) * (10 + h * 0.5), sin(a) * (10 + h * 0.5)], rot: [a, 0, 0.16], n: 5, gloss: 0.5 }); }
    for (let i = 0; i < 9; i++) { const z = (i - 4) * 5; k.lock([[-8, 184, z * 0.8], [-26, 156, z * 1.4], [-32, 100, z * 2.2], [-58, 46, z * 2.9]], 7.5, i % 2 ? pale : '#a56aa6', { flat: 0.45 }); }
  }));
  const arms = [1, -1].map((z) => {
    const g = at(G(), [6, 122, z * 25]);
    g.add(part(skin, `queenarm${z}`, (k) => {
      k.loft([[-10, 6, -5, 8, 1.6], [2, 11, -8, 12, 1.6], [13, 6, -7, 5, 1.6]], gold, { n: 12 });
      k.limb([0, 0, 0], [10, -40, z * 12], 4.6, 3.6, skinOf, { n: 10 }).limb([10, -40, z * 12], [48, -34, z * 8], 4.4, 3.2, '#6a3d80', { n: 10 });
      k.lock([[8, -36, z * 12], [0, -46, z * 17], [-14, -50, z * 19]], 3.6, EDGE);
      // Instead of a hand, a blade of glass with a hook at its root
      k.lock([[42, -34, z * 8], [80, -20, z * 10], [138, -42, z * 2]], 9, GEM, { flat: 0.28, gloss: 0.5 }).lock([[46, -36, z * 8], [62, -46, z * 9], [78, -46, z * 6]], 4, ROSE, { flat: 0.5, gloss: 0.5 });
    }));
    body.add(g);
    return g;
  });
  const legs = Array.from({ length: 6 }, (_, i) => {
    const [x, z] = [(Math.floor(i / 2) - 1) * 44, i % 2 ? 1 : -1];
    const strut = new Strut(skin, 'sovereign', 68, 9.5, deep, 'talon');
    root.add(strut.root);
    return { strut, hip: [x, 54, z * 60] as V3, foot: [x * 1.7, 2, z * 134] as V3, bend: [x * 0.004, 1, z * 0.35] as V3, phase: ((i % 2) + Math.floor(i / 2)) * 0.5 };
  });
  return {
    root, skin,
    pose: (t, dt, s) => {
      const f = min(1, dt * (s.act === 'act' ? 26 : 10));
      const w = s.act === 'wind' ? punch(s.k) : 0;
      const hit = s.act === 'act';
      const limp = s.act === 'stun' || s.act === 'dead';
      body.position.lerp(new THREE.Vector3(hit && s.pose !== 'cast' ? 22 : -w * 14, 56 + sin(t * 1.8) * 4 - (limp ? 28 : 0) + (s.pose === 'slam' ? w * 30 : 0), 0), f);
      body.rotation.z += ((limp ? -0.2 : hit ? -0.16 : w * 0.14) - body.rotation.z) * f;
      arms.forEach((a, i) => {
        const z = i ? -1 : 1;
        const cast = s.pose === 'cast' || s.pose === 'shoot';
        a.rotation.z += ((cast ? (w || hit ? 1.5 : 0) : w * 1.7 - (hit ? 0.5 : 0)) + sin(t * 2 + i) * 0.08 - a.rotation.z) * f;
        a.rotation.y += ((hit && !cast ? z * 0.9 : -z * w * 0.8) - a.rotation.y) * f;
      });
      gait(legs, t, s.speed, 26, 58, body.position.clone().setY(body.position.y - 56));
    },
  };
}

/** The Baron: a pincushion with opinions, visiting from the other game. */
function baron(): Body3 {
  const skin = new Skin();
  const root = G();
  const body = G();
  root.add(body);
  const cloth = '#d2384a';
  body.add(part(skin, 'baron', (k) => {
    k.lathe([[0, -70], [48, -64], [84, -30], [90, 6], [74, 42], [40, 62], [0, 66]], cloth, { n: 40, gloss: 0.25 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; k.lock([[cos(a) * 6, 68, sin(a) * 6], [cos(a) * 66, 50, sin(a) * 66], [cos(a) * 92, 4, sin(a) * 92], [cos(a) * 58, -58, sin(a) * 58]], 4, '#8a1f34', { tip: 0.8 }); }
    k.lathe([[0, 60], [30, 62], [36, 68], [20, 74], [0, 84]], '#3f8a6a');
    const r = dice(2);
    for (let i = 0; i < 13; i++) { const [a, q] = [r() * PI * 2, 14 + r() * 44]; const [x, z] = [cos(a) * q, sin(a) * q]; const tip: V3 = [x * 1.7, 116 + r() * 26, z * 1.7]; k.limb([x, 52, z], tip, 1.5, 1.5, '#e4e8f4', { gloss: 1 }); k.ball(7, 7, 7, ['#ffd23a', '#5fd0f0', '#ffffff', '#8aff9a'][i % 4]!, { at: tip, gloss: 1, n: 12 }); }
    for (const z of [-24, 24]) { k.ball(8, 21, 15, '#fffaf0', { at: [79, 14, z], n: 20 }); k.ball(5, 11, 8, '#1a0f20', { at: [86, 11, z * 0.86], n: 14 }); k.box(9, 8, 32, '#5a1524', { at: [84, 39, z], rot: [z > 0 ? 0.42 : -0.42, 0, 0] }); }
    k.torus(27, 5, '#5a1524', { at: [81, -14, 0], rot: [0.2, PI / 2, 0], arc: PI, n: 20 }).box(5, 11, 44, '#fffaf0', { at: [83, -22, 0], r: 2 });
    k.lock([[86, -4, 4], [96, -12, 20], [90, 4, 42]], 6, '#2a1420', { mirror: true });
  }));
  const hands = [1, -1].map((z) => {
    const g = G();
    g.add(part(skin, `baronhand${z}`, (k) => { k.ball(22, 21, 22, '#fffaf0', { gloss: 0.3 }); for (const y of [-9, 1, 11]) k.ball(10, 6, 6, '#fffaf0', { at: [17, y, -z * 5], n: 10 }); k.torus(17, 6, '#fffaf0', { at: [-13, 0, 0], rot: [0, PI / 2, 0], n: 20 }); if (z > 0) { k.lock([[-60, 0, 0], [30, 0, 0], [210, 0, 0]], 8.5, '#e4e8f4', { gloss: 1, tip: 0 }); k.torus(12, 4, '#ffd23a', { at: [-66, 0, 0], n: 20 }); } }));
    root.add(g);
    return g;
  });
  const legs = ([1, -1] as const).map((z) => {
    const strut = new Strut(skin, 'baron', 34, 7, '#2a1a2c', 'pad');
    root.add(strut.root);
    return { strut, hip: [0, 46, z * 34] as V3, foot: [6, 10, z * 44] as V3, bend: [1, 0, z * 0.4] as V3, phase: z > 0 ? 0 : 0.5 };
  });
  return {
    root, skin,
    pose: (t, dt, s) => {
      const f = min(1, dt * (s.act === 'act' ? 28 : 12));
      const w = s.act === 'wind' ? punch(s.k) : 0;
      const hit = s.act === 'act';
      const roll = s.pose === 'charge' && hit;
      const bob = abs(sin(t * 5)) * min(1, s.speed / 90);
      const q = 1 + sin(t * 3) * 0.025 + bob * 0.07 - w * 0.14 + (hit ? 0.1 : 0) - (s.act === 'stun' ? 0.2 : 0);
      body.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
      body.position.set(hit ? 14 : -w * 16, 100 * q + bob * 10, 0);
      if (roll) body.rotation.z = -t * 13;
      else body.rotation.z += ((hit ? -0.24 : w * 0.18) - (Math.abs(body.rotation.z) > PI ? 0 : body.rotation.z)) * f;
      if (!roll && Math.abs(body.rotation.z) > PI) body.rotation.z = 0;
      body.rotation.y = s.act === 'stun' ? sin(t * 6) * 0.35 : 0;
      const [a, b] = hands as [THREE.Group, THREE.Group];
      const rest = (z: number) => new THREE.Vector3(54, 82 + sin(t * 3 + z) * 7, z * 108);
      const goal = s.pose === 'swing' ? (hit ? new THREE.Vector3(150, 62, -36) : new THREE.Vector3(-10, 150, 130)) : s.pose === 'thrust' ? (hit ? new THREE.Vector3(170, 70, 10) : new THREE.Vector3(-46, 96, 84)) : new THREE.Vector3(24, 190, 84);
      a.position.lerp(w || hit ? rest(1).lerp(goal, hit ? 1 : w) : rest(1), f);
      a.rotation.y += ((s.pose === 'swing' ? (hit ? 0.9 : -w * 1.3) : 0) - a.rotation.y) * f;
      a.rotation.z += ((w || hit ? (s.pose === 'thrust' || s.pose === 'swing' ? 0 : 1.4) : 1) - a.rotation.z) * f;
      b.position.lerp(rest(-1).add(new THREE.Vector3(w * 30, w * 60, 0)), f);
      hands.forEach((h) => (h.visible = !roll));
      legs.forEach((l) => (l.strut.root.visible = !roll));
      gait(legs, t, s.speed, 24, 46, new THREE.Vector3(0, body.position.y - 100, 0));
    },
  };
}

const GROUND: Partial<Record<EnemyKind, () => Body3>> = {
  trooper: () => soldier({ arm: 'rifle' }, { wind: 'aim', act: 'aim', rest: 'aim' }),
  lancer: () => soldier({ arm: 'lance', cape: '#b03a5a', look: { ...REGENCY, coat: '#8a4470' } }, {}),
  shield: () => soldier({ arm: 'shield', size: 1.16, look: { ...REGENCY, coat: '#4c5a9c' } }, { wind: 'wind', act: 'finish' }),
  wraith: () => soldier({ outfit: 'hollow', arm: 'claws', look: { ...REGENCY, style: 'bald', trim: '#6fe8ff' } }, { move: 'thread', wind: 'heavyWind', act: 'heavy' }),
  warden: () => soldier({ arm: 'twin', cape: '#c8483a', size: 1.42, look: { ...REGENCY, coat: '#a8483c', trim: '#ffd060' } }, { act: 'finish' }),
  tessaly: () => soldier({ outfit: 'coat', arm: 'twin', cape: '#d8406e', size: 1.1, soft: true, look: CAST.tessaly.look }, { roar: 'command' }),
  drone, hound, mortar, crawler, crab, lint, walker, burrower, loader, sovereign, baron,
};

/** Any enemy, on foot or in space. */
export function enemyBody(kind: EnemyKind): Body3 {
  const ground = GROUND[kind];
  if (ground) return ground();
  const v = VESSELS[kind]!();
  return {
    root: v.root, skin: v.skin,
    pose: (t, _dt, s) => v.pose(t, { thrust: min(1, s.speed / 120), power: s.act === 'wind' ? 0.3 + s.k * 0.7 : s.act === 'act' ? 0.6 : 0, aim: s.aim, limp: s.act === 'stun' || s.act === 'dead' }),
  };
}
