import * as THREE from 'three';
import { fleetLeft, STAGES, type StageId } from '../../sim/stages.ts';
import { Armada, type Rank } from './armada.ts';
import { scatter, span, type Blasts } from './blasts.ts';
import type { Effects } from './fx.ts';
import { VESSELS, earthship } from './ships.ts';
import type { View } from '../session.ts';
import { glowSprite, type Skin } from './toon.ts';

const { PI, sin, random, min } = Math;
type Hull = 'cruiser' | 'escort' | 'destroyer' | 'picket' | 'carrier';

/** Who else is out there. Purely scenery: it all happens far below the plane anybody flies in. */
const LINES: Partial<Record<StageId, { ours: Hull[]; theirs: Hull[]; haze: string; high?: boolean }>> = {
  saturn: { ours: ['cruiser', 'escort', 'cruiser', 'escort', 'escort', 'cruiser', 'escort', 'cruiser', 'escort', 'cruiser', 'escort', 'escort'], theirs: ['destroyer', 'picket', 'destroyer', 'carrier', 'destroyer', 'destroyer', 'picket'], haze: '#0c1024', high: true },
  moon: { ours: ['escort', 'cruiser', 'escort', 'escort', 'cruiser'], theirs: ['destroyer', 'picket', 'destroyer', 'destroyer', 'carrier'], haze: '#101a3c' },
  jupiter: { ours: [], theirs: ['destroyer', 'carrier', 'destroyer', 'picket', 'destroyer', 'destroyer'], haze: '#36202a' },
  gate: { ours: [], theirs: ['picket', 'destroyer', 'carrier', 'destroyer', 'picket', 'destroyer', 'destroyer', 'carrier', 'destroyer'], haze: '#0a0a1e' },
};
/** Behind those, far below, the rest of both navies: [ours, theirs] as cruisers, escorts, fighters and raiders, heavies, fighters. */
const HOSTS: Partial<Record<StageId, [[number, number, number], [number, number, number]]>> = {
  saturn: [[6, 13, 18], [38, 15, 44]],
  moon: [[3, 8, 12], [24, 8, 26]],
  jupiter: [[0, 0, 0], [22, 9, 24]],
  gate: [[0, 0, 0], [40, 18, 40]],
};
/** Ours hold the left of the picture and theirs the right; with none of ours there, theirs fill it. */
function ranks([ours, theirs]: [[number, number, number], [number, number, number]]): Rank[] {
  const alone = !ours[0];
  const left: Omit<Rank, 'rate' | 'n'> = { box: [2400, 500, 3500], at: [-1850, -1650, -1900], s: 1.3 };
  const right: Omit<Rank, 'rate' | 'n'> = { box: [alone ? 5800 : 3700, 600, 3600], at: [alone ? 500 : 1500, -1650, -1950], s: 1.3 };
  return [
    { rate: 'cruiser', n: ours[0], ...left }, { rate: 'escort', n: ours[1], ...left, s: 1.5 }, { rate: 'wing', n: ours[2], ...left, box: [2400, 500, 2400], at: [-600, -950, -1300], s: 1.5 },
    { rate: 'raider', n: theirs[0], ...right }, { rate: 'heavy', n: theirs[1], ...right, at: [right.at[0] + 250, -1900, -2100], s: 1.35 }, { rate: 'dart', n: theirs[2], ...right, box: [alone ? 4800 : 3000, 500, 2400], at: [alone ? 200 : 500, -950, -1300], s: 1.5 },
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
  private mid = 0;
  private hunter: { root: THREE.Group; pose: (t: number, power: number) => void; skin: Skin; x: number } | null = null;

  muster(stage: StageId | null): void {
    for (const s of this.ships) s.skin.dispose();
    this.root.clear();
    [this.ships, this.shots] = [[], []];
    this.hunter?.skin.dispose();
    this.hunter = null;
    this.next0 = false;
    this.host?.dispose();
    this.host = null;
    const l = stage && LINES[stage];
    if (!l) return;
    const h = HOSTS[stage];
    if (h) {
      this.host = new Armada(ranks(h), { haze: l.haze, k: 0.36, fire: h[0][0] ? 46 : 0, bore: 3, heat: 0.62 });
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
      const jet = glowSprite(ours ? '#ff9a4a' : '#ff6ad0', half * 0.8, 0.7);
      jet.position.x = -half * 1.12;
      jet.scale.y *= 0.55;
      root.add(hull, jet);
      root.traverse((o) => void (o.castShadow = o.receiveShadow = false));
      root.scale.setScalar(ours ? 1.15 : 0.95);
      // Distance: everything lifts toward the colour of the sky behind it.
      c.skin.flash.value.set(l.haze).multiplyScalar(2);
      c.skin.solid.color.setScalar(0.2);
      c.skin.light.color.setScalar(0.3);
      root.rotation.y = ours ? 0 : PI;
      this.root.add(root);
      this.ships.push({ root, skin: c.skin, ours, x: ((i + r(0.1, 0.8)) / n) * WIDE, y: l.high ? r(-640, -240) : r(-1050, -620), z: l.high ? (ours ? r(-1500, 900) : r(-1700, -200)) : ours ? r(-420, 420) : r(-1500, -350), drift: ours ? 16 : -20, half, hits: 0, sink: 0, away: 0, lost: false });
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

  /** The Carrion, coming after you down the ice. */
  private chase(view: View, t: number, dt: number, cx: number, cz: number): void {
    const b = STAGES[view.stage].barrage;
    const on = !!b && !!(view.done & 2);
    if (on && !this.hunter) {
      const c = VESSELS.carrion!();
      c.root.scale.multiplyScalar(2.1);
      c.root.rotation.y = PI;
      const root = new THREE.Group();
      root.add(c.root);
      c.skin.solid.color.setScalar(0.42);
      c.skin.flash.value.set('#0c1024');
      this.root.add(root);
      this.hunter = { root, skin: c.skin, x: cx + 3200, pose: (q, power) => c.pose(q, { thrust: 1, power, aim: 0, limp: false }) };
    }
    const h = this.hunter;
    if (!h) return;
    h.root.visible = on;
    h.x += (Math.max(cx + 1050, -6600) - h.x) * min(1, dt * 0.5);
    h.root.position.set(h.x, -430 + sin(t * 0.6) * 12, cz - 420);
    const aim = view.hazards.find((q) => q.kind === 'beam' && !q.owner && q.warn > 60);
    h.pose(t, aim ? min(1, 1 - aim.delay / aim.warn) : 0.15);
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
    this.chase(view, t, dt, cx, cz);
    for (const s of this.ships) {
      const at = s.x + s.drift * t - cx;
      s.root.position.set(cx + ((((at + WIDE / 2) % WIDE) + WIDE) % WIDE) - WIDE / 2, s.y + sin(t * 0.5 + s.x) * 9 - s.sink * s.sink * 26, s.z);
      s.root.rotation.z = (s.ours ? -1 : 1) * min(0.5, s.sink * 0.09);
      s.root.visible = s.away <= 0;
      if (s.away > 0 && (s.away -= dt) <= 0) {
        // Another takes its place in the line, straight out of a jump.
        [s.sink, s.hits] = [0, 0];
        fx.spark('lens', s.root.position.x, s.y, s.z, { size: 900, to: 0.3, life: 0.4, color: '#c8d8ff', glow: 1.6 });
        fx.spark('dot', s.root.position.x, s.y, s.z, { size: 300, to: 0.2, life: 0.4, color: '#a8b8ff', glow: 1.6 });
      } else if (s.sink > 0) {
        s.sink += dt;
        if (random() < dt * 5) blasts.ball(s.root.position.x + (random() - 0.5) * s.half * 2.4, s.root.position.y + 20, s.z, 34 + random() * 40, 0.8, { haze: 0.35 });
        if (s.sink > 3.4) {
          for (let i = 0; i < 4; i++) blasts.ball(s.root.position.x + (random() - 0.5) * s.half * 2, s.root.position.y, s.z, s.half * (0.6 + random() * 0.5), 1.4, { haze: 0.3, delay: i * 0.07 });
          fx.spark('lens', s.root.position.x, s.root.position.y, s.z, { size: s.half * 13, to: 0.5, life: 0.5, color: '#ffc890', glow: 1.7 });
          s.away = s.lost ? Infinity : 9 + random() * 8;
        }
      }
    }
    if ((this.next -= dt) < 0) {
      this.next = 0.12 + random() * 0.6;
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
      for (const o of [-6, 6]) fx.rod(v.a.clone().lerp(v.b, tail).add(new THREE.Vector3(0, 0, o)), v.a.clone().lerp(v.b, min(1, head)).add(new THREE.Vector3(0, 0, o)), 1.7, v.ours ? '#7ad4ff' : '#ff7a52', 1, 0.5);
      if (head < 1 || !v.to) continue;
      const s = v.to;
      v.to = null;
      fx.spark('streak', v.b.x, v.b.y, v.b.z, { n: 5, size: 90, life: 0.3, speed: 700, color: '#ffd0a0', glow: 1.6 });
      blasts.ball(v.b.x, v.b.y, v.b.z, 26 + random() * 26, 0.6, { haze: 0.25 });
      if (++s.hits > 6 + random() * 8 && !s.sink && !(s.ours && this.next0)) s.sink = 0.01;
    }
  }
}
