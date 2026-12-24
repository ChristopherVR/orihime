import * as THREE from 'three';
import type { EnemyKind } from '../../sim/types.ts';
import { CAST } from '../../story/cast.ts';
import { Figure3, type Anim, type FigureLook } from './people.ts';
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
  /** Where the guns point relative to the body, radians. */
  aim: number;
}
export interface Body3 {
  root: THREE.Object3D;
  skin: Skin;
  pose: (t: number, dt: number, s: BodyState) => void;
}

const VIOLET = '#5b4c86';
const IRON = '#6d6a90';
const BRASS = '#e0a53c';
const RED = '#c8435a';
const AMBER = '#ffb43a';
const G = () => new THREE.Group();
const at = (o: THREE.Object3D, p: V3) => (o.position.set(p[0], p[1], p[2]), o);
/** Ease that snaps to a pose and lingers: the drawing-on-twos feel, without the stutter. */
const punch = (k: number) => 1 - (1 - min(1, k)) ** 3;

const REGENCY = { skin: '#b9c2a0', hair: '#4c4258', style: 'helm', coat: '#64558c', trim: BRASS, eyes: '#ffb43a' } as const;
const soldier = (o: Partial<FigureLook>, winds: Partial<Record<Act, Anim>>): Body3 => {
  const f = new Figure3({ look: REGENCY, outfit: 'regency', arm: 'none', ...o });
  const map: Record<Act, Anim> = { move: 'idle', wind: 'heavyWind', act: 'finish', rest: 'idle', stun: 'hurt', roar: 'cheer', dead: 'dead', ...winds };
  return {
    root: f.root, skin: f.skin,
    pose: (t, dt, s) => {
      const swing = o.arm === 'twin' && s.pose === 'shoot' ? (s.act === 'act' ? 'command' : 'wind') : map[s.act];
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
  constructor(skin: Skin, key: string, len: number, w: number, color: string, foot: 'claw' | 'pad' | 'spike') {
    this.len = len;
    this.upper = part(skin, `strutU:${key}`, (k) => {
      k.limb([0, 0, 0], [len, 0, 0], w * 1.25, w * 0.9, color, { gloss: 0.3 });
      k.ball(w * 1.35, w * 1.35, w * 1.35, shade(color, 0.12), { at: [len, 0, 0], gloss: 0.6, n: 14 });
    });
    this.lower = part(skin, `strutL:${key}`, (k) => {
      if (foot === 'spike') k.limb([0, 0, 0], [len, 0, 0], w, w * 0.2, shade(color, -0.12), { gloss: 0.3 });
      else {
        k.limb([0, 0, 0], [len - w, 0, 0], w, w * 0.75, shade(color, -0.12));
        if (foot === 'pad') k.tube(w * 2.1, w * 1.2, w * 1.3, shade(color, -0.3), { at: [len - w * 0.65, 0, 0], rot: [0, 0, PI / 2] });
        else k.lock([[len - w * 2, 0, 0], [len, 0, w], [len + w * 0.4, 0, w * 2.6]], w, BRASS).lock([[len - w * 2, 0, 0], [len, 0, -w], [len + w * 0.4, 0, -w * 2.6]], w, BRASS);
      }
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

const eye = (k: Kit, p: V3, r: number, color = AMBER) => k.ball(r * 1.5, r * 1.5, r * 1.1, '#221838', { at: p, gloss: 1 }).ball(r, r, r * 0.95, color, { at: [p[0] + r * 0.75, p[1], p[2]], glow: 2.3, n: 14 });

function drone(): Body3 {
  const skin = new Skin();
  const root = G();
  const body = part(skin, 'drone', (k) => {
    k.ball(17, 14, 17, IRON, { gloss: 0.7 });
    k.torus(17.4, 2.6, BRASS, { rot: [PI / 2, 0, 0], gloss: 0.9 });
    eye(k, [13, 1, 0], 6);
    k.lock([[-6, 11, 0], [-16, 21, 0], [-30, 24, 0]], 3.4, BRASS);
    for (const z of [-6, 6]) k.lock([[4, -11, z], [8, -22, z], [15, -27, z * 0.6]], 2.6, VIOLET);
  });
  const rotor = part(skin, 'rotor', (k) => { for (const a of [0, PI / 2]) k.box(52, 1.2, 5, '#c8cbe8', { rot: [0, a, 0] }); });
  rotor.position.y = 17;
  root.add(at(body, [0, 0, 0]), rotor);
  const all = G();
  all.add(root);
  return { root: all, skin, pose: (t, _dt, s) => { root.position.y = 52 + sin(t * 4) * 4; rotor.rotation.y = t * 34; body.rotation.z = s.act === 'wind' ? 0.35 : -min(0.4, s.speed / 500) + (s.act === 'stun' ? sin(t * 20) * 0.4 : 0); } };
}

function hound(): Body3 {
  const skin = new Skin();
  const root = G();
  const body = G();
  root.add(body);
  body.add(part(skin, 'hound', (k) => {
    k.loft([[-32, 7, -7, 8], [-12, 12, -10, 12], [16, 14, -12, 14], [30, 8, -6, 10]], IRON, { gloss: 0.5, n: 16 });
    for (let i = 0; i < 4; i++) k.slab([[-6, 0], [-12, 12 - i], [7, 0]], 5, BRASS, { at: [18 - i * 13, 12 - i * 1.5, 0], gloss: 0.8 });
    k.lock([[-30, 2, 0], [-46, 12, 0], [-56, 26, 0]], 4.6, VIOLET);
  }));
  const jaw = G();
  const skull = at(G(), [34, 10, 0]);
  skull.add(part(skin, 'houndhead', (k) => {
    k.loft([[-8, 9, -7, 9], [6, 9, -4, 9], [30, 4, -2, 4]], shade(IRON, 0.08), { gloss: 0.5, n: 14 });
    k.ball(2.6, 2.2, 2, AMBER, { at: [12, 6, 6.6], glow: 2.6, mirror: true, n: 10 });
    k.slab([[-8, 5], [-14, 24], [1, 9]], 3, BRASS, { at: [0, 0, 6.4], mirror: true });
    for (let i = 0; i < 4; i++) k.tube(1.6, 0, 6, '#fff4dc', { at: [12 + i * 5, -4, 4.6 - i * 0.6], rot: [PI, 0, 0], mirror: true, n: 6 });
  }), jaw);
  jaw.add(part(skin, 'houndjaw', (k) => { k.loft([[-4, 6, -5, 0], [24, 3, -3, 0]], VIOLET, { n: 12 }); for (let i = 0; i < 3; i++) k.tube(1.5, 0, 5, '#fff4dc', { at: [12 + i * 5, 2, 3.4], mirror: true, n: 6 }); }));
  jaw.position.y = -4;
  body.add(skull);
  const legs = ([[22, 11, 0], [22, -11, 0.5], [-22, 9, 0.5], [-22, -9, 0]] as const).map(([x, z, phase]) => {
    const strut = new Strut(skin, 'hound', 21, 4.4, VIOLET, 'claw');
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
  const skin = new Skin();
  const root = G();
  root.add(part(skin, 'mortarbase', (k) => {
    k.lathe([[36, 0], [34, 9], [24, 15], [0, 17]], VIOLET, { gloss: 0.4 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; k.lock([[cos(a) * 26, 12, sin(a) * 26], [cos(a) * 44, 14, sin(a) * 44], [cos(a) * 52, 0, sin(a) * 52]], 6, BRASS, { gloss: 0.7 }); }
  }));
  const barrel = at(G(), [0, 18, 0]);
  barrel.add(part(skin, 'mortartube', (k) => {
    k.ball(19, 16, 19, IRON, { gloss: 0.6 });
    k.tube(13, 16, 44, IRON, { at: [0, 28, 0], gloss: 0.6 });
    k.torus(16, 3.4, BRASS, { at: [0, 48, 0], rot: [PI / 2, 0, 0], gloss: 0.9 });
    k.tube(12, 12, 1, '#ff7a3a', { at: [0, 49.4, 0], glow: 1.4 });
    k.ball(4, 4, 4, AMBER, { at: [17, 10, 0], glow: 2.2, n: 12 });
  }));
  root.add(barrel);
  return { root, skin, pose: (t, _dt, s) => { barrel.rotation.z = -0.5; const q = s.act === 'wind' ? 1 - punch(s.k) * 0.25 : s.act === 'rest' ? 1 + max(0, 0.35 - s.k) : 1; barrel.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q)); barrel.rotation.x = s.act === 'stun' ? sin(t * 20) * 0.2 : 0; } };
};

const crawler = (): Body3 => {
  const skin = new Skin();
  const root = G();
  const body = G();
  body.add(part(skin, 'crawler', (k) => {
    k.ball(17, 15, 17, RED, { gloss: 0.8 });
    k.torus(17, 2.4, '#2c2038', { rot: [PI / 2, 0, 0] });
    k.limb([0, 14, 0], [3, 25, 0], 1.6, 1.2, '#d8c8a0');
    for (const z of [-5.5, 5.5]) k.ball(3.4, 4.6, 3.4, '#ffffff', { at: [14.6, 4, z], glow: 1.3, n: 10 });
  }), at(part(skin, 'fuse', (k) => k.ball(4, 4, 4, '#ffd23a', { glow: 3, n: 8 })), [3, 28, 0]));
  root.add(body);
  const legs = Array.from({ length: 6 }, (_, i) => {
    const [x, z] = [(Math.floor(i / 2) - 1) * 11, i % 2 ? 1 : -1];
    const strut = new Strut(skin, 'crawler', 17, 2.4, '#4a3a5c', 'spike');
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
    k.lathe([[0, -10], [28, -6], [35, 2], [27, 14], [12, 21], [0, 22]], '#e58fc0', { s: [0.82, 1, 1.12], gloss: 0.8 });
    const r = dice(4);
    for (let i = 0; i < 9; i++) { const a = r() * PI * 2; const q = r() * 20; k.tube(5 + r() * 4, 0, 20 + r() * 26, i % 3 ? '#9ff0e4' : '#ffc4ee', { at: [cos(a) * q - 5, 24, sin(a) * q], rot: [sin(a) * 0.5, 0, -cos(a) * 0.5 + 0.2], n: 6, gloss: 1 }); }
    for (const z of [-8, 8]) { k.limb([22, 8, z], [31, 22, z * 1.3], 2.4, 2, '#b85a94'); k.ball(5, 5, 5, '#ffffff', { at: [32, 25, z * 1.35], glow: 1.2, n: 12 }); k.ball(2.6, 3.4, 2.6, '#2a1040', { at: [36, 25, z * 1.35], n: 10 }); }
  }));
  const claws = [1, -1].map((z) => {
    const g = at(G(), [18, 2, z * 30]);
    g.add(part(skin, `crabclaw${z}`, (k) => { k.limb([0, 0, 0], [22, 2, z * 10], 5, 7, '#c86aa4'); k.loft([[18, 6, -9, 9], [34, 11, -12, 13], [58, 2, 3, 7]], '#ff9fd4', { at: [0, 0, z * 10], gloss: 0.9, n: 14 }); k.lock([[30, -8, z * 10], [46, -13, z * 10], [60, -3, z * 10]], 6, '#c86aa4'); }));
    body.add(g);
    return g;
  });
  root.add(body);
  const legs = Array.from({ length: 6 }, (_, i) => {
    const [x, z] = [(Math.floor(i / 2) - 1) * 17 - 4, i % 2 ? 1 : -1];
    const strut = new Strut(skin, 'crab', 24, 3.8, '#c86aa4', 'spike');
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
  const skin = new Skin();
  const root = G();
  const hull = G();
  root.add(hull);
  hull.add(part(skin, 'walker', (k) => {
    k.loft([[-62, 36, -26, 22, 2], [-20, 50, -34, 34, 2.4], [30, 48, -32, 32, 2.4], [66, 26, -20, 16, 2]], IRON, { gloss: 0.4 });
    k.loft([[52, 34, -12, 20, 2], [78, 20, -8, 12, 2]], BRASS, { gloss: 0.8 });
    // Half a building it walked through and kept
    k.box(66, 58, 74, '#a8a4b8', { at: [-14, 60, 0], rot: [0, 0.12, 0.05], r: 2 });
    k.box(72, 8, 80, '#7f7a94', { at: [-14, 90, 0], rot: [0, 0.12, 0.05] });
    k.slab([[-30, 0], [-26, 34], [-6, 20], [10, 40], [26, 12], [32, 0]], 60, '#8f8aa4', { at: [-14, 92, 0], rot: [0, 0.12, 0.05] });
    for (const [x, y, lit] of [[-34, 70, 1], [-14, 70, 0], [6, 70, 1], [-34, 48, 0], [-14, 48, 1], [6, 48, 0]] as const) k.box(11, 14, 77, lit ? '#ffd98a' : '#2a2440', { at: [x, y, 0], rot: [0, 0.12, 0.05], r: 0, ...(lit ? { glow: 1.3 } : {}) });
    k.ball(9, 9, 7, AMBER, { at: [70, 4, 15], glow: 2.4, mirror: true });
    k.lock([[-58, 6, 0], [-96, 26, 0], [-122, 4, 0]], 13, VIOLET);
  }));
  const guns = at(G(), [44, -18, 0]);
  guns.add(part(skin, 'walkerguns', (k) => { k.ball(17, 15, 24, VIOLET); for (const z of [-9, 9]) k.tube(6, 5, 50, BRASS, { at: [28, 0, z], rot: [0, 0, -PI / 2], gloss: 0.8 }).tube(7, 7, 7, '#2c2440', { at: [54, 0, z], rot: [0, 0, -PI / 2] }); }));
  hull.add(guns);
  const legs = ([[34, 1, 0], [34, -1, 0.5], [-36, 1, 0.5], [-36, -1, 0]] as const).map(([x, z, phase]) => {
    const strut = new Strut(skin, 'walker', 74, 11, VIOLET, 'pad');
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
      k.ball(r, r * 0.94, r, i % 2 ? '#d8986a' : '#c47f58', { gloss: 0.5, n: 24 });
      k.torus(r * 0.98, 5, '#8a4a50', { rot: [0, PI / 2, 0], n: 36 });
      for (const a of [-0.9, 0, 0.9]) k.tube(8, 0, 30, '#9ff0e4', { at: [0, cos(a) * r, sin(a) * r], rot: [a, 0, 0.35], n: 6, gloss: 1 });
    });
    root.add(g);
    return g;
  });
  const maw = G();
  maw.add(part(skin, 'maw', (k) => {
    k.loft([[-10, 46, -46, 46, 1], [28, 50, -50, 50, 1], [36, 44, -44, 44, 1]], '#c47f58', { gloss: 0.5, n: 30 });
    k.tube(40, 40, 2, '#3a1030', { at: [35, 0, 0], rot: [0, 0, PI / 2] });
    for (let q = 0; q < 2; q++) for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2 + q * 0.26; const r = 40 - q * 14; k.tube(5.5 - q, 0, 24 - q * 6, '#fff2d8', { at: [38, cos(a) * r, sin(a) * r], rot: [a + PI, 0, -0.75], n: 6 }); }
    k.ball(9, 9, 9, '#ff6ad0', { at: [36, 0, 0], glow: 1.8 });
  }));
  const jaws = [0, 1, 2].map((i) => {
    const g = G();
    g.rotation.x = (i / 3) * PI * 2;
    const j = at(G(), [28, 46, 0]);
    j.add(part(skin, 'wormjaw', (k) => k.slab([[-6, -4], [20, 12], [66, -6], [30, -10]], 30, '#b06a50', { bevel: 5, gloss: 0.6 }).tube(6, 0, 26, '#fff2d8', { at: [58, -14, 0], rot: [PI, 0, 0.5], n: 6 })));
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
const lerp3 = (a: number, b: number, c: number, u: number) => (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u * u * c;

function loader(): Body3 {
  const skin = new Skin();
  const root = G();
  const body = G();
  root.add(body);
  body.add(part(skin, 'loader', (k) => {
    k.box(88, 84, 96, '#e0a83a', { at: [0, 0, 0], r: 12, gloss: 0.4 });
    for (let i = 0; i < 4; i++) k.box(8, 16, 98, i % 2 ? '#2a2438' : '#e0a83a', { at: [-30 + i * 20, -34, 0], rot: [0, 0, 0.6] });
    k.box(20, 40, 62, '#22304a', { at: [38, 10, 0], r: 6, gloss: 1 });
    k.ball(8, 13, 9, '#6ff0ff', { at: [47, 12, 14], glow: 2.2, mirror: true, n: 14 });
    k.tube(7, 6, 46, '#5a5674', { at: [-34, 58, 28], mirror: true });
    k.torus(8, 3, '#2a2438', { at: [-34, 80, 28], rot: [PI / 2, 0, 0], mirror: true, n: 18 });
    k.box(26, 16, 26, '#c8435a', { at: [10, 48, 0], r: 4 });
    k.ball(6, 6, 6, '#ff5a4a', { at: [10, 60, 0], glow: 2.6, n: 12 });
    k.box(6, 26, 60, '#8f6a2a', { at: [-44, -6, 0] });
  }));
  const arms = [1, -1].map((z) => {
    const shoulder = at(G(), [6, 22, z * 56]);
    const elbow = at(G(), [0, -56, 0]);
    shoulder.add(elbow, part(skin, 'loaderarm', (k) => { k.ball(22, 22, 20, '#c88f2c', { gloss: 0.5 }); k.limb([0, 0, 0], [0, -56, 0], 11, 10, '#5a5674'); k.tube(6, 6, 44, '#d8dcec', { at: [12, -30, 0], gloss: 1 }); }));
    elbow.add(part(skin, 'loaderfore', (k) => {
      k.ball(14, 14, 14, '#c88f2c', { gloss: 0.5 });
      k.box(36, 44, 34, '#e0a83a', { at: [0, -30, 0], r: 7, gloss: 0.4 });
      for (const a of [0, 2.1, 4.2]) k.lock([[cos(a) * 12, -50, sin(a) * 12], [cos(a) * 28, -68, sin(a) * 28], [cos(a) * 10, -92, sin(a) * 10]], 9, '#5a5674', { gloss: 0.6 });
    }));
    body.add(shoulder);
    return { shoulder, elbow };
  });
  const legs = ([[0, 1, 0], [0, -1, 0.5]] as const).map(([x, z, phase]) => {
    const strut = new Strut(skin, 'loader', 44, 13, '#5a5674', 'pad');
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
  const [deep, pale, gem, gold] = ['#8a4aa8', '#ffb0e0', '#9ff4ea', '#ffd98a'];
  body.add(part(skin, 'sovereign', (k) => {
    // Crab below
    k.lathe([[0, -26], [62, -18], [84, 4], [70, 28], [36, 44], [0, 46]], deep, { s: [0.92, 1, 1.12], gloss: 0.8, n: 36 });
    for (let i = 0; i < 15; i++) { const a = (i / 15) * PI * 2 + 0.2; const q = i % 2 ? 1 : 0.7; k.tube(11 * q, 0, 74 * q, i % 2 ? gem : pale, { at: [cos(a) * 60 - 8, 38, sin(a) * 72], rot: [sin(a) * 0.8, 0, -cos(a) * 0.8], n: 6, gloss: 1 }); }
    // Queen above
    k.lathe([[26, 40], [17, 62], [13, 84], [21, 108], [23, 124], [12, 136], [0, 138]], '#6a3490', { s: [0.8, 1, 1.05], gloss: 0.6 });
    k.slab([[-24, 134], [24, 134], [19, 108], [0, 84], [-19, 108]], 6, gold, { at: [15, 0, 0], rot: [0, PI / 2, 0], gloss: 0.9 });
    k.ball(8, 10, 6, gem, { at: [20, 116, 0], glow: 1.9 });
    k.tube(7, 6, 16, '#f4d0e8', { at: [2, 143, 0] });
    k.ball(23, 26, 21, '#f8dcee', { at: [6, 170, 0], n: 26 });
    k.box(8, 5, 30, gem, { at: [23, 172, 0], glow: 2, r: 2 });
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; k.tube(6, 0, 62 - abs(i - 4) * 8, i % 2 ? gold : gem, { at: [-3, 186 + cos(a) * 28, sin(a) * 32], rot: [a, 0, 0.12], n: 6, gloss: 1 }); }
    for (let i = 0; i < 7; i++) { const z = (i - 3) * 8; k.lock([[-10, 184, z * 0.7], [-34, 150, z * 1.4], [-40, 90, z * 2.4], [-62, 48, z * 3]], 12, i % 2 ? pale : '#e889cc', { flat: 0.55, gloss: 0.7 }); }
  }));
  const arms = [1, -1].map((z) => {
    const g = at(G(), [6, 122, z * 25]);
    g.add(part(skin, `queenarm${z}`, (k) => { k.ball(12, 11, 11, gold, { gloss: 0.9 }); k.limb([0, 0, 0], [10, -40, z * 12], 6, 5, '#f4d0e8'); k.limb([10, -40, z * 12], [50, -34, z * 8], 5, 4, '#6a3490'); k.lock([[46, -34, z * 8], [80, -22, z * 10], [128, -40, z * 2]], 11, gem, { flat: 0.4, gloss: 1 }); }));
    body.add(g);
    return g;
  });
  const legs = Array.from({ length: 6 }, (_, i) => {
    const [x, z] = [(Math.floor(i / 2) - 1) * 44, i % 2 ? 1 : -1];
    const strut = new Strut(skin, 'sovereign', 68, 9, deep, 'spike');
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
  tessaly: () => soldier({ outfit: 'coat', arm: 'twin', cape: '#d8406e', size: 1.3, soft: true, look: CAST.tessaly.look }, { roar: 'command' }),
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
