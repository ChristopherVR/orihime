import * as THREE from 'three';
import { Kit, Skin, dice, type V3 } from './toon.ts';

/**
 * Whole navies, seen from far enough away that a ship is a shape and a light. Every hull of a kind is one draw call,
 * and so is all the gunfire, so a hundred ships cost about as much as two of the ones you fight.
 */

const { PI, sin, cos, floor, max, min, hypot } = Math;
export type Rate = 'raider' | 'heavy' | 'dart' | 'cruiser' | 'escort' | 'wing';
const OURS: Rate[] = ['cruiser', 'escort', 'wing'];
const SMALL: Rate[] = ['dart', 'wing'];

const BUILD: Record<Rate, (k: Kit) => void> = {
  // The Regency: pincers ahead, a stepped back of gun houses, hangars or tubes along the flank, a comb of fins
  raider: (k) => {
    const [HULL, DARK, BRASS] = ['#5c3a60', '#33203f', '#a8783a'];
    k.loft([[-112, 7, -6, 7, 2.2], [-84, 14, -12, 12, 2.4], [-20, 17, -13, 14, 2.6], [40, 13, -9, 11, 2.4], [78, 7, -4, 7, 2]], HULL, { n: 14 });
    k.loft([[-78, 8, -22, -10, 1.8], [-10, 9, -24, -10, 1.8], [48, 4, -13, -7, 1.6]], DARK, { n: 8 });
    for (const z of [-1, 1]) {
      k.slab([[66, 3], [96, 7], [122, 3], [136, -4], [116, 0], [92, 1], [70, -4]], 3.4, BRASS, { at: [0, 0, z * 7], rot: [0, z * -0.16, 0], bevel: 0 });
      k.slab([[-96, 0], [-134, 17], [-120, 18], [-66, 3]], 2, DARK, { at: [0, 6, z * 10], rot: [z * 0.75, 0, 0], bevel: 0 });
      k.slab([[-92, 0], [-124, -14], [-110, -15], [-60, -2]], 2, DARK, { at: [0, -8, z * 9], rot: [z * -0.8, 0, 0], bevel: 0 });
      k.box(112, 2.2, 1.6, BRASS, { at: [-20, 1, z * 16.8], r: 0 });
      for (let i = 0; i < 9; i++) k.box(3.4, 1.5, 0.8, i % 4 ? '#ffb84a' : '#ff7a4a', { at: [-66 + i * 11.4, 5, z * 16.4], r: 0, glow: 1.25 });
      for (let i = 0; i < 4; i++) k.box(9, 5, 3, DARK, { at: [-54 + i * 21, -6, z * 16.4], r: 0 });
      k.box(5, 6, 6, '#ff8ae0', { at: [-112, 0, z * 5], r: 0, glow: 1.9 });
    }
    for (const [x, y] of [[44, 12], [20, 14.6], [-74, 13]] as const) { k.box(14, 5, 11, DARK, { at: [x, y, 0], r: 0 }); for (const z of [-3, 0, 3]) k.box(17, 1.1, 1.1, BRASS, { at: [x + 14, y + 0.6, z], r: 0 }); }
    k.slab([[-34, 0], [-30, 11], [-6, 11], [4, 0]], 13, HULL, { at: [0, 13, 0], bevel: 0 });
    k.slab([[-30, 0], [-33, 13], [-17, 13], [-11, 0]], 7, DARK, { at: [0, 23, 0], bevel: 0 });
    k.box(1.4, 1.6, 6, '#ffd070', { at: [-14.6, 31, 0], r: 0, glow: 1.5 }).box(1, 24, 1, BRASS, { at: [-27, 45, 0], r: 0 }).box(1, 1, 15, BRASS, { at: [-27, 47, 0], r: 0 });
    for (let i = 0; i < 4; i++) k.slab([[0, 0], [-9, 9 - i], [-5, 9 - i], [6, 0]], 2, BRASS, { at: [-48 - i * 11, 12 - i, 0], bevel: 0 });
  },
  heavy: (k) => {
    const [HULL, DARK, BRASS] = ['#4c3768', '#2a1c3c', '#a8783a'];
    k.loft([[-152, 11, -10, 11, 2.4], [-116, 25, -20, 20, 2.8], [-10, 29, -22, 24, 3], [70, 22, -15, 17, 2.6], [112, 11, -7, 10, 2.2]], HULL, { n: 16 });
    k.loft([[-110, 15, -36, -18, 2], [-10, 17, -40, -18, 2], [66, 8, -22, -12, 1.8]], DARK, { n: 10 });
    for (const z of [-1, 1]) {
      k.slab([[96, 4], [138, 10], [176, 4], [194, -6], [166, 0], [134, 2], [100, -6]], 5, BRASS, { at: [0, 0, z * 11], rot: [0, z * -0.18, 0], bevel: 0 });
      // Hangar decks slung outboard
      k.box(150, 10, 12, DARK, { at: [-28, -10, z * 32], r: 0 }).box(154, 2, 13.4, BRASS, { at: [-28, -4, z * 32], r: 0 });
      for (let i = 0; i < 6; i++) k.box(13, 4.6, 1, i % 3 ? '#ffb45a' : '#ffe0a0', { at: [-88 + i * 23, -10.6, z * 38.4], r: 0, glow: 1.2 });
      for (let i = 0; i < 12; i++) k.box(3, 1.6, 0.8, '#ffb84a', { at: [-92 + i * 13, 6 + (i % 2) * 5, z * 28.4], r: 0, glow: 1.1 });
      k.slab([[-134, 0], [-186, 30], [-166, 31], [-84, 4]], 3, DARK, { at: [0, 10, z * 17], rot: [z * 0.65, 0, 0], bevel: 0 });
      k.box(6, 10, 10, '#ff8ae0', { at: [-153, 1, z * 8], r: 0, glow: 1.9 });
    }
    for (const [x, y] of [[74, 19], [44, 22.6], [-100, 21]] as const) { k.box(20, 7, 17, DARK, { at: [x, y, 0], r: 0 }); for (const z of [-5, 0, 5]) k.box(25, 1.6, 1.6, BRASS, { at: [x + 20, y + 1, z], r: 0 }); }
    k.slab([[-60, 0], [-54, 14], [-8, 14], [10, 0]], 24, HULL, { at: [0, 22, 0], bevel: 0 });
    k.slab([[-50, 0], [-56, 22], [-28, 22], [-16, 0]], 12, DARK, { at: [0, 35, 0], bevel: 0 });
    k.box(1.6, 2.2, 10, '#ffd070', { at: [-23.6, 50, 0], r: 0, glow: 1.5 }).box(1.4, 34, 1.4, BRASS, { at: [-44, 70, 0], r: 0 }).box(1.4, 1.4, 24, BRASS, { at: [-44, 76, 0], r: 0 });
  },
  dart: (k) => {
    k.loft([[-20, 3, -2, 3, 1.8], [-4, 4.4, -3, 4, 1.8], [30, 0.6, -0.4, 1, 1.5]], '#6a4468', { n: 8 });
    for (const z of [-1, 1]) k.slab([[10, 2], [-6, 12], [-26, 23], [-20, 11], [-16, 2]], 1.2, '#4a2c4e', { rot: [z * PI / 2 - z * 0.25, 0, 0], bevel: 0 }).box(20, 1, 1, '#a8783a', { at: [4, 0, z * 9], r: 0 });
    k.box(3, 4, 6, '#ff8ae0', { at: [-20, 1, 0], r: 0, glow: 2.4 });
  },
  // Ours: slate spindles with a white band
  cruiser: (k) => {
    k.loft([[-92, 7, -6, 8, 1.8], [-70, 11, -9, 11, 2.2], [-10, 12, -9, 11, 2.4], [40, 10, -7, 10, 2.2], [78, 6, -4, 8, 1.8], [104, 1.4, 0, 4, 1.4]], '#8792a2', { n: 10 });
    k.loft([[42, 10.6, -7.4, 10.6, 2.2], [54, 9.3, -6.4, 10, 2.1]], '#e4e4dc', { n: 10 });
    k.slab([[-34, 0], [-40, 22], [-18, 22], [4, 0]], 8, '#9aa4b2', { at: [0, 9, 0], bevel: 0 });
    for (const x of [22, 44, -54]) { k.box(12, 4.4, 10, '#5a6474', { at: [x, x > 30 ? 11 : 12.6, 0], r: 0 }); for (const z of [-2.6, 0, 2.6]) k.box(15, 0.9, 0.9, '#3a4252', { at: [x + (x > 0 ? 12 : -12), x > 30 ? 11.6 : 13.2, z], r: 0 }); }
    k.box(1.2, 1.4, 6, '#ffe0a0', { at: [-14, 27, 0], r: 0, glow: 1.4 }).box(0.8, 20, 0.8, '#9aa4b2', { at: [-30, 40, 0], r: 0 }).box(0.8, 0.8, 11, '#9aa4b2', { at: [-30, 42, 0], r: 0 });
    k.slab([[-90, 0], [-108, -16], [-96, -16], [-56, 0]], 2, '#4a5466', { at: [0, -5, 0], bevel: 0 });
    k.slab([[-90, 0], [-112, 24], [-98, 24], [-60, 0]], 2, '#4a5466', { at: [0, 6, 0], bevel: 0 });
    for (const z of [-1, 1]) k.box(90, 1.4, 0.8, '#ffe0a0', { at: [-20, 2, z * 12], r: 0, glow: 1.1 });
    k.box(4, 9, 11, '#ffae5a', { at: [-93, 1, 0], r: 0, glow: 2.1 });
  },
  escort: (k) => {
    k.loft([[-58, 5, -5, 6, 1.8], [-30, 8.6, -7, 8, 2.2], [20, 7, -5, 7, 2], [64, 0.8, 0, 2, 1.4]], '#8792a2', { n: 8 });
    k.slab([[-22, 0], [-28, 13], [-12, 13], [6, 0]], 5, '#9aa4b2', { at: [0, 7, 0], bevel: 0 });
    for (const z of [-1, 1]) k.slab([[-30, 0], [-62, 20], [-50, 20], [-8, 0]], 2, '#4a5466', { at: [0, 0, z * 6], rot: [z * 1.2, 0, 0], bevel: 0 });
    k.box(3, 7, 8, '#ffae5a', { at: [-59, 0, 0], r: 0, glow: 2.1 });
  },
  wing: (k) => {
    k.loft([[-18, 2.8, -2, 3, 1.8], [-2, 4, -2.6, 4, 1.8], [30, 0.6, -0.2, 0.8, 1.5]], '#a4aebc', { n: 8 });
    for (const z of [-1, 1]) k.slab([[8, 2], [-14, 19], [-22, 19], [-16, 2]], 1.2, '#6a7688', { rot: [z * PI / 2, 0, 0], bevel: 0 }).slab([[-8, 2], [-20, 9], [-22, 9], [-17, 2]], 1, '#6a7688', { at: [0, 0, z * 3], bevel: 0 });
    k.box(3, 4, 5, '#9fdcff', { at: [-18, 1, 0], r: 0, glow: 2.4 });
  },
};
const baked = new Map<Rate, ReturnType<Kit['bake']>>();
const hull = (r: Rate) => { let b = baked.get(r); if (!b) { const k = new Kit(); BUILD[r](k); baked.set(r, (b = k.bake())); } return b; };

export interface Unit { rate: Rate; ours: boolean; at: THREE.Vector3; s: number; turn: number; off: number; /** Seconds since it was hit for the last time; below 0 it is still in the line. */ dead: number }
/** `n` ships in loose ranks through a box. */
export interface Rank { rate: Rate; n: number; box: V3; at: V3; s?: number; turn?: number }
export interface Look { /** The colour distance lifts them toward. */ haze?: string; /** How much of their own colour is left. */ k?: number; seed?: number; /** Shots in the air. */ fire?: number; /** Width of a shot, and how bright. */ bore?: number; heat?: number }

const rnd = (a: number, b: number) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5453; return x - floor(x); };

export class Armada {
  readonly root = new THREE.Group();
  readonly units: Unit[] = [];
  private readonly skin = new Skin(7);
  private readonly sets: { rate: Rate; who: Unit[]; meshes: THREE.InstancedMesh[] }[] = [];
  private readonly bolts: THREE.InstancedMesh | null = null;
  private readonly hits: THREE.InstancedMesh;
  private readonly spare = new THREE.Object3D();
  private readonly big: { ours: Unit[]; theirs: Unit[] };
  private readonly bore: number;
  private readonly heat: number;
  /** Where the two sides have got to, added to every ship on that side. */
  readonly shift = { ours: new THREE.Vector3(), theirs: new THREE.Vector3() };

  constructor(ranks: Rank[], o: Look = {}) {
    const d = dice(o.seed ?? 77);
    for (const r of ranks) {
      const rows = max(1, Math.round(Math.sqrt((r.n * r.box[2]) / max(1, r.box[0]))));
      for (let i = 0; i < r.n; i++) {
        // A line of battle, dressed but not ruled
        const [row, col] = [i % rows, floor(i / rows)];
        const cols = Math.ceil(r.n / rows);
        this.units.push({
          rate: r.rate, ours: OURS.includes(r.rate), s: (r.s ?? 1) * (0.92 + d() * 0.16), turn: r.turn ?? (OURS.includes(r.rate) ? 0 : PI), off: d() * 50, dead: -1,
          at: new THREE.Vector3(r.at[0] + ((col + 0.5 + (row % 2) * 0.5 + (d() - 0.5) * 0.5) / (cols + 0.5) - 0.5) * r.box[0], r.at[1] + (d() - 0.5) * r.box[1], r.at[2] + ((row + 0.5 + (d() - 0.5) * 0.5) / rows - 0.5) * r.box[2]),
        });
      }
    }
    this.skin.solid.color.setScalar(o.k ?? 0.75);
    this.skin.light.color.setScalar(0.3 + (o.k ?? 0.75) * 0.7);
    if (o.haze) this.skin.flash.value.set(o.haze).multiplyScalar(1.5);
    for (const rate of Object.keys(BUILD) as Rate[]) {
      const who = this.units.filter((u) => u.rate === rate);
      if (!who.length) continue;
      const b = hull(rate);
      const meshes = ([[b.solid, this.skin.solid], [b.light, this.skin.light]] as const).filter(([g]) => g).map(([g, m]) => new THREE.InstancedMesh(g!, m, who.length));
      this.sets.push({ rate, who, meshes });
      this.root.add(...meshes);
    }
    const line = this.units.filter((u) => !SMALL.includes(u.rate));
    this.big = { ours: line.filter((u) => u.ours), theirs: line.filter((u) => !u.ours) };
    this.bore = o.bore ?? 3;
    this.heat = o.heat ?? 1.6;
    const glow = () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const fire = o.fire ?? 40;
    if (fire && this.big.ours.length && this.big.theirs.length) {
      this.bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(-0.5, 0, 0), glow(), fire);
      this.root.add(this.bolts);
    }
    this.hits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), glow(), max(1, fire) + this.units.length);
    this.root.add(this.hits);
    this.root.traverse((m) => void (m.frustumCulled = false));
  }

  private where(u: Unit, t: number, out: THREE.Vector3): THREE.Vector3 {
    const shift = u.ours ? this.shift.ours : this.shift.theirs;
    out.copy(u.at).add(shift);
    if (SMALL.includes(u.rate)) {
      // Fighters never fly straight for long
      const q = t * (0.32 + (u.off % 1) * 0.16) + u.off;
      return out.add(this.dodge.set(sin(q) * 420, sin(q * 1.7 + u.off) * 70, cos(q * 0.8 + u.off) * 260));
    }
    return out.add(this.dodge.set((u.ours ? 1 : -1) * sin(t * 0.05 + u.off) * 60, sin(t * 0.5 + u.off) * 7, 0));
  }
  private readonly dodge = new THREE.Vector3();

  tick(t: number, dt: number): void {
    const [o, a, b] = [this.spare, new THREE.Vector3(), new THREE.Vector3()];
    let n = 0;
    const flash = (at: THREE.Vector3, r: number, color: number, k: number) => {
      o.position.copy(at); o.rotation.set(0, 0, 0); o.scale.setScalar(max(0.001, r)); o.updateMatrix();
      this.hits.setMatrixAt(n, o.matrix);
      this.hits.setColorAt(n++, this.tint.setHex(color).multiplyScalar(k));
    };
    for (const s of this.sets) s.who.forEach((u, i) => {
      this.where(u, t, o.position);
      const small = SMALL.includes(u.rate);
      if (u.dead >= 0) u.dead += dt;
      if (small) {
        this.where(u, t + 0.05, a).sub(o.position);
        o.rotation.set(sin(t * 0.8 + u.off) * 0.7, Math.atan2(-a.z, a.x), min(0.6, max(-0.6, a.y / max(1, hypot(a.x, a.z)))), 'YZX');
      } else {
        const f = max(0, u.dead);
        o.position.y -= f * f * 14;
        o.rotation.set(f * 0.1, u.turn, (u.ours ? -1 : 1) * f * 0.12, 'XYZ');
        if (u.dead >= 0 && u.dead < 3.6) {
          const l = u.dead < 2.8 ? 34 * u.s * rnd(floor(u.dead * 9), u.off) : 330 * u.s * max(0, 1 - (u.dead - 2.8) / 0.8);
          a.copy(o.position).add(b.set((rnd(floor(u.dead * 9), u.off + 3) - 0.5) * 150 * u.s * (u.dead < 2.8 ? 1 : 0), 8, 0));
          flash(a, l, 0xffa860, 1.6);
        }
      }
      o.scale.setScalar(u.dead > 3 || (small && u.dead >= 0) ? 0.0001 : u.s);
      o.updateMatrix();
      for (const m of s.meshes) m.setMatrixAt(i, o.matrix);
    });
    if (this.bolts) for (let i = 0; i < this.bolts.count; i++) {
      // Each gun crew works to its own clock: who fires at whom follows from the time alone
      const span = 1.1 + rnd(i, 1) * 1.7;
      const at = t / span + rnd(i, 2);
      const [turn, k] = [floor(at), (at - floor(at)) * span];
      const mine = rnd(i, turn) < 0.42;
      const [from, to] = mine ? [this.big.ours, this.big.theirs] : [this.big.theirs, this.big.ours];
      const p = from[floor(rnd(i + 5, turn) * from.length)]!;
      const q = to[floor(rnd(i + 9, turn) * to.length)]!;
      const fly = 0.42;
      const on = p.dead < 0 && q.dead < 2.8 && k < fly + 0.5;
      this.where(p, t, a).y += 14 * p.s;
      this.where(q, t, b).add(this.dodge.set((rnd(i, turn + 7) - 0.5) * 130 * q.s, 6, (rnd(i, turn + 8) - 0.5) * 20));
      const head = min(1, k / fly);
      const tail = max(0, head - 0.34);
      const len = a.distanceTo(b);
      if (on && k >= fly) flash(b, (0.5 - (k - fly)) * 30 * q.s, 0xffb870, this.heat * 0.8);
      o.position.lerpVectors(a, b, head);
      o.scale.set(max(0.001, len * (head - tail)), this.bore, this.bore);
      o.quaternion.setFromUnitVectors(this.ahead, b.sub(a).normalize());
      if (!on || k >= fly) o.scale.setScalar(0.0001);
      o.updateMatrix();
      this.bolts.setMatrixAt(i, o.matrix);
      this.bolts.setColorAt(i, this.tint.setHex(mine ? 0x6fc4ff : 0xff5a4a).multiplyScalar(this.heat));
    }
    this.hits.count = n;
    for (const m of [this.hits, this.bolts, ...this.sets.flatMap((s) => s.meshes)]) if (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  private readonly tint = new THREE.Color();
  private readonly ahead = new THREE.Vector3(1, 0, 0);

  /** Lose ships of ours until `n` are left. `now`: they were gone before anybody looked. */
  hold(n: number, now: boolean): void {
    const up = this.big.ours.filter((u) => u.dead < 0);
    for (let i = up.length; i > n; i--) up[i - 1]!.dead = now ? 9 : 0;
    const all = this.units.filter((u) => u.rate === 'wing');
    const keep = Math.round((all.length * n) / max(1, this.big.ours.length));
    all.forEach((u, i) => { if (i >= keep && u.dead < 0) u.dead = 9; });
  }
  dispose(): void {
    this.skin.dispose();
    this.bolts?.geometry.dispose();
    this.hits.geometry.dispose();
    this.root.traverse((m) => { if (m instanceof THREE.InstancedMesh) { m.dispose(); if (m.material instanceof THREE.MeshBasicMaterial && m.material !== this.skin.light) m.material.dispose(); } });
  }
}
