import * as THREE from 'three';
import { fleetLeft, STAGES, type StageId } from '../../sim/stages.ts';
import { Armada, type Rank } from './armada.ts';
import { scatter, span, type Blasts } from './blasts.ts';
import type { Effects } from './fx.ts';
import { VESSELS, earthship } from './ships.ts';
import { courier } from './lys.ts';
import type { View } from '../session.ts';
import { DANGER } from '../colors.ts';
import { glowSprite, type Skin } from './toon.ts';

const { PI, sin, random, min } = Math;
type Hull = 'cruiser' | 'escort' | 'destroyer' | 'picket' | 'carrier';

/** Who else is out there. Purely scenery: it all happens far below the plane anybody flies in. */
const LINES: Partial<Record<StageId, { ours: Hull[]; theirs: Hull[]; haze: string; high?: boolean }>> = {
  saturn: { ours: ['cruiser', 'escort', 'cruiser', 'escort', 'cruiser', 'escort'], theirs: ['destroyer', 'picket', 'carrier', 'destroyer'], haze: '#0c1024', high: true },
  moon: { ours: ['escort', 'cruiser', 'escort'], theirs: ['destroyer', 'picket', 'destroyer'], haze: '#101a3c' },
  jupiter: { ours: [], theirs: ['destroyer', 'carrier', 'destroyer'], haze: '#36202a' },
  gate: { ours: [], theirs: ['picket', 'destroyer', 'carrier', 'destroyer'], haze: '#0a0a1e' },
};
/** Behind those, far below, the rest of both navies: [ours, theirs] as cruisers, escorts, fighters and raiders, heavies, fighters. */
const HOSTS: Partial<Record<StageId, [[number, number, number], [number, number, number]]>> = {
  saturn: [[6, 13, 8], [38, 15, 14]],
  moon: [[2, 5, 4], [13, 4, 6]],
  jupiter: [[0, 0, 0], [22, 9, 8]],
  gate: [[0, 0, 0], [40, 18, 14]],
};
/** Ours hold the left of the picture and theirs the right; with none of ours there, theirs fill it. */
function ranks([ours, theirs]: [[number, number, number], [number, number, number]]): Rank[] {
  const alone = !ours[0];
  const left: Omit<Rank, 'rate' | 'n'> = { box: [2100, 500, 1300], at: [-1700, -2700, -4500], s: 1.15 };
  const right: Omit<Rank, 'rate' | 'n'> = { box: [alone ? 5600 : 3000, 600, 1500], at: [alone ? 500 : 1500, -2700, -4500], s: 1.15 };
  return [
    { rate: 'cruiser', n: ours[0], ...left }, { rate: 'escort', n: ours[1], ...left, s: 1.5 }, { rate: 'wing', n: ours[2], ...left, box: [1800, 400, 1100], at: [-900, -2300, -4000], s: 1.3 },
    { rate: 'raider', n: theirs[0], ...right }, { rate: 'heavy', n: theirs[1], ...right, at: [right.at[0] + 250, -2900, -4900], s: 1.2 }, { rate: 'dart', n: theirs[2], ...right, box: [alone ? 4600 : 2400, 400, 1100], at: [alone ? 200 : 900, -2300, -4000], s: 1.3 },
  ];
}
/** The formation repeats every this many units, so a few ships fill the whole length of a mission. */
const WIDE = 5400;

interface Far { root: THREE.Group; skin: Skin; ours: boolean; x: number; y: number; z: number; drift: number; half: number; hits: number; sink: number; away: number; lost: boolean }
interface Volley { a: THREE.Vector3; b: THREE.Vector3; t: number; len: number; ours: boolean; to: Far | null }

export class Fleet {
  readonly root = new THREE.Group();
  private ships: Far[] = [];
  private shots: Volley[] = [];
  private next = 1;
  private host: Armada | null = null;
  private inbound: ReturnType<typeof courier> | null = null;
  private mid = 0;
  private hunter: { root: THREE.Group; eye: THREE.Object3D; pose: (t: number, power: number) => void; skin: Skin; lead: number; z: number } | null = null;

  muster(stage: StageId | null): void {
    for (const s of this.ships) s.skin.dispose();
    this.root.clear();
    [this.ships, this.shots] = [[], []];
    this.hunter?.skin.dispose();
    this.hunter = null;
    this.inbound?.skin.dispose();
    this.inbound = null;
    this.next0 = false;
    this.host?.dispose();
    this.host = null;
    const l = stage && LINES[stage];
    if (!l) return;
    const h = HOSTS[stage];
    if (h) {
      this.host = new Armada(ranks(h), { haze: l.haze, k: 0.18, fire: h[0][0] ? 20 : 0, bore: 3, heat: 0.4 });
      this.root.add(this.host.root);
      this.mid = STAGES[stage].start.x + 1900;
    }
    const r = scatter(41);
    const add = (kind: Hull, ours: boolean, i: number, n: number) => {
      const c = kind === 'cruiser' || kind === 'escort' ? earthship(kind) : VESSELS[kind]!();
      const root = new THREE.Group();
      // The hull alone: at this range nobody can count the guns, and it keeps the whole fleet cheap to draw.
      const hull = c.root.children[0]!;
      const half = { cruiser: 104, escort: 62, destroyer: 100, picket: 146, carrier: 128 }[kind];
      const jet = glowSprite(ours ? '#ff9a4a' : '#ff6ad0', half * 0.7, 0.4);
      jet.position.x = -half * 1.12;
      jet.scale.y *= 0.55;
      root.add(hull, jet);
      root.traverse((o) => void (o.castShadow = o.receiveShadow = false));
      root.scale.setScalar(ours ? 1.15 : 0.95);
      // Distance: everything lifts toward the colour of the sky behind it.
      c.skin.flash.value.set(l.haze).multiplyScalar(2);
      c.skin.solid.color.setScalar(0.13);
      c.skin.light.color.setScalar(0.3);
      root.rotation.y = ours ? 0 : PI;
      this.root.add(root);
      this.ships.push({ root, skin: c.skin, ours, x: ((i + r(0.1, 0.8)) / n) * WIDE, y: l.high ? r(-1700, -1400) : r(-1900, -1600), z: ours ? r(-3300, -2500) : r(-3500, -2600), drift: ours ? 16 : -20, half, hits: 0, sink: 0, away: 0, lost: false });
    };
    l.ours.forEach((k, i) => add(k, true, i, l.ours.length));
    l.theirs.forEach((k, i) => add(k, false, i, l.theirs.length));
  }

  /** Saturn keeps count: hulls go down as the number on the plot does, and nobody jumps in to replace them. */
  private toll(view: View): void {
    const left = fleetLeft(view);
    if (left === null) return;
    const ours = this.ships.filter((s) => s.ours);
    this.host?.hold(Math.round((Math.max(0, left - 2) / STAGES[view.stage].fleet![0]!) * 19), !this.next0);
    const want = Math.ceil((Math.max(0, left - 2) / STAGES[view.stage].fleet![0]!) * ours.length);
    const up = ours.filter((s) => !s.lost);
    const first = !this.next0;
    this.next0 = true;
    for (let i = up.length; i > want; i--) {
      const s = up[i - 1]!;
      s.lost = true;
      if (first) s.away = Infinity;
      else s.sink = 0.01 + random() * 0.8;
    }
  }
  private next0 = false;

  /** Draw the barrage together with the pursuing ship. Return the hazard handled here. */
  chase(view: View, t: number, dt: number, cam: { x: number; z: number; h: number }, camera: THREE.PerspectiveCamera, fx: Effects) {
    const b = STAGES[view.stage].barrage;
    const on = !!b && !!(view.done & (1 << b.after));
    if (this.hunter) this.hunter.root.visible = on;
    if (!on) return;
    if (!this.hunter) {
      const c = VESSELS.carrion!();
      c.root.scale.multiplyScalar(2.1);
      c.root.rotation.y = PI;
      c.spinal!.name = 'Pursuit gun';
      const root = new THREE.Group();
      root.add(c.root);
      c.skin.solid.color.setScalar(0.42);
      c.skin.flash.value.set('#0c1024');
      this.root.add(root);
      this.hunter = { root, skin: c.skin, eye: c.spinal!, lead: 1.65, z: cam.z - 240, pose: (q, power) => c.pose(q, { thrust: 1, power, aim: 0, limp: false }) };
    }
    const h = this.hunter;
    const aim = view.hazards.find((q) => q.kind === 'beam' && !q.owner && !q.from);
    h.lead += ((view.active === 3 ? 1.07 : .72) + .105 * sin(t * .73) - h.lead) * min(1, dt * 1.65);
    // Acquire the marked lane during the first half-second. Once locked, recoil and camera motion
    // must never separate the muzzle from the collision line, even in a wide co-op shot.
    const lockIn = aim ? (aim.delay - aim.warn + 30) / 60 : 1;
    h.z += ((aim?.y ?? cam.z - 115) - h.z) * (lockIn <= 0 ? 1 : min(1, dt / lockIn));
    const aft = view.players.reduce((x, p) => p.state !== 'dead' ? Math.max(x, p.x + 275) : x, cam.x);
    const x = min(aim?.x ?? Infinity, Math.max(aft, cam.x + h.lead * cam.h * camera.aspect / 2));
    const power = aim ? min(1, 1 - aim.delay / aim.warn, aim.life / 8) : .09;
    h.pose(t, power);
    // The pursuer flies below the playable plane. Project the entire beam down the same
    // camera rays, including its width and far end, so its footprint stays true to the warning.
    const depth = -430 + sin(t * .6) * 12;
    const scale = (camera.position.y - depth) / (camera.position.y - 4);
    const muzzle = camera.position.clone().lerp(new THREE.Vector3(x, 4, h.z), scale);
    h.root.position.set(0, 0, 0);
    const bow = h.eye.getWorldPosition(new THREE.Vector3());
    h.root.position.copy(muzzle).sub(bow);
    if (!aim) return;
    const len = aim.len - (aim.x - x);
    if (aim.delay > 0) {
      fx.decal('lane', { x, z: aim.y, y: 4, a: aim.a, r: aim.r, len, k: power, color: DANGER });
    } else {
      fx.beam(muzzle.x, muzzle.y, muzzle.z, aim.a, len * scale, aim.r * scale, '#ff4528', power, .55);
      fx.light(x - 260, 4, aim.y, '#ff7a4a', 1.6 * power);
    }
    return aim;
  }

  update(view: View, t: number, dt: number, cx: number, cz: number, fx: Effects, blasts: Blasts): void {
    if (!this.ships.length) return;
    this.toll(view);
    if (this.host) {
      // So far off that they barely move as you do. Once you run, theirs come after you.
      const run = !!STAGES[view.stage].barrage && !!(view.done & 2);
      const slip = run ? 500 : (this.mid - cx) * 0.22;
      const to = this.host.shift.theirs;
      to.set(cx + slip, 0, cz);
      this.host.shift.ours.copy(to);
      this.host.tick(t, dt);
    }
    const incoming = view.stage === 'saturn' && view.siege > 0 && view.siege <= 9 * 60;
    if (incoming && !this.inbound) {
      this.inbound = courier();
      this.inbound.root.scale.setScalar(1.6);
      this.root.add(this.inbound.root);
    }
    if (this.inbound) {
      const k = 1 - view.siege / (9 * 60);
      const g = this.inbound.root;
      g.visible = incoming;
      g.position.set(cx - 1640 + k * 1960, -620, cz - 1040 + 160 * k);
      g.rotation.set(0.37 * t, -0.12, -0.075);
      this.inbound.pose(t, { thrust: 1.15, power: 0, aim: 0, limp: false });
    }
    for (const s of this.ships) {
      const at = s.x + s.drift * t - cx;
      s.root.position.set(cx + ((((at + WIDE / 2) % WIDE) + WIDE) % WIDE) - WIDE / 2, s.y + sin(t * 0.5 + s.x) * 9 - s.sink * s.sink * 26, s.z);
      s.root.rotation.z = (s.ours ? -1 : 1) * min(0.5, s.sink * 0.09);
      s.root.visible = s.away <= 0;
      if (s.away > 0 && (s.away -= dt) <= 0) {
        // Another takes its place in the line, straight out of a jump.
        [s.sink, s.hits] = [0, 0];
        fx.spark('lens', s.root.position.x, s.y, s.z, { size: 420, to: 0.3, life: 0.4, color: '#c8d8ff', glow: 1 });
        fx.spark('dot', s.root.position.x, s.y, s.z, { size: 300, to: 0.2, life: 0.4, color: '#a8b8ff', glow: 1.6 });
      } else if (s.sink > 0) {
        s.sink += dt;
        if (random() < dt * 5) blasts.ball(s.root.position.x + (random() - 0.5) * s.half * 2.4, s.root.position.y + 20, s.z, 34 + random() * 40, 0.8, { haze: 0.6 });
        if (s.sink > 3.4) {
          for (let i = 0; i < 4; i++) blasts.ball(s.root.position.x + (random() - 0.5) * s.half * 2, s.root.position.y, s.z, s.half * (0.6 + random() * 0.5), 1.4, { haze: 0.55, delay: i * 0.07 });
          fx.spark('lens', s.root.position.x, s.root.position.y, s.z, { size: s.half * 6, to: 0.5, life: 0.5, color: '#ffc890', glow: 1 });
          s.away = s.lost ? Infinity : 9 + random() * 8;
        }
      }
    }
    if ((this.next -= dt) < 0) {
      this.next = 1 + random() * 1.7;
      const up = this.ships.filter((s) => s.away <= 0 && !s.sink);
      const from = up[Math.floor(random() * up.length)];
      if (from) {
        const foes = up.filter((s) => s.ours !== from.ours && Math.abs(s.root.position.x - from.root.position.x) < 1900);
        const to = foes[Math.floor(random() * foes.length)] ?? null;
        const a = from.root.position.clone().add(new THREE.Vector3((from.ours ? 1 : -1) * from.half * 0.7, 30, 0));
        // With nobody to shoot at down there, they are ranging on you, and falling well short.
        const b = to ? to.root.position.clone().add(new THREE.Vector3((random() - 0.5) * to.half * 1.6, 10, 0)) : a.clone().add(new THREE.Vector3(-2600, 120, 500 + random() * 900));
        for (let i = 0; i < 2; i++) this.shots.push({ a: a.clone().add(new THREE.Vector3(i * 46, 0, 0)), b: b.clone().add(new THREE.Vector3(i * 30, 0, 0)), t: -i * 0.07, len: span(a, b), ours: from.ours, to: i ? null : to });
        fx.spark('dot', a.x, a.y, a.z, { size: 130, to: 0.3, life: 0.14, color: from.ours ? '#9fdcff' : '#ffb08a', glow: 1.6 });
      }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const v = this.shots[i]!;
      v.t += dt;
      const head = (v.t * 3000) / v.len;
      if (head < 0) continue;
      const tail = Math.max(0, head - 620 / v.len);
      if (tail >= 1) {
        this.shots.splice(i, 1);
        continue;
      }
      for (const o of [-6, 6]) fx.rod(v.a.clone().lerp(v.b, tail).add(new THREE.Vector3(0, 0, o)), v.a.clone().lerp(v.b, min(1, head)).add(new THREE.Vector3(0, 0, o)), 1.6, v.ours ? '#7ad4ff' : '#ff7a52', 0.8, 0.32);
      if (head < 1 || !v.to) continue;
      const s = v.to;
      v.to = null;
      fx.spark('streak', v.b.x, v.b.y, v.b.z, { n: 5, size: 90, life: 0.3, speed: 700, color: '#ffd0a0', glow: 1.6 });
      blasts.ball(v.b.x, v.b.y, v.b.z, 26 + random() * 26, 0.6, { haze: 0.6 });
      if (++s.hits > 6 + random() * 8 && !s.sink && !(s.ours && this.next0)) s.sink = 0.01;
    }
  }
}
