import * as THREE from 'three';
import type { Effects } from './fx.ts';
import { drawn, type Card } from './cel.ts';
import { dice } from './toon.ts';

const { PI, random, hypot, min, max } = Math;

interface Ball { m: Card; t: number; life: number; size: number; v: THREE.Vector3 }
interface Chunk { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: number; s: number; t: number; life: number }

const CHUNKS = 90;

/** Explosions in space: fire, wreckage, and the smear a very bright light leaves across a lens. */
export class Blasts {
  readonly root = new THREE.Group();
  private readonly fx: Effects;
  private readonly live: Ball[] = [];
  private readonly spare: Ball['m'][] = [];
  private readonly chunks: Chunk[] = [];
  private readonly bits: THREE.InstancedMesh;
  private readonly later: { t: number; go: () => void }[] = [];
  private readonly mat4 = new THREE.Matrix4();

  constructor(fx: Effects) {
    this.fx = fx;
    const g = new THREE.TetrahedronGeometry(1).scale(1.7, 0.5, 1);
    this.bits = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#0d0a14', fog: false }), CHUNKS);
    this.bits.frustumCulled = false;
    this.bits.count = 0;
    this.root.add(this.bits);
  }

  /** `haze` 0..1 sinks it into the distance. */
  ball(x: number, y: number, z: number, size: number, life: number, o: { v?: THREE.Vector3; haze?: number; tint?: string; delay?: number } = {}): void {
    if (o.delay) return void this.after(o.delay, () => this.ball(x, y, z, size, life, { ...o, delay: 0 }));
    if (this.live.length > 70) return;
    const m = this.spare.pop() ?? drawn('fire', 0);
    m.position.set(x, y, z);
    const u = m.material.uniforms;
    u.uSeed!.value = random() * 40;
    u.uHaze!.value = o.haze ?? 0;
    (u.uTint!.value as THREE.Color).set(o.tint ?? '#ffffff');
    this.root.add(m);
    this.live.push({ m, t: 0, life, size, v: o.v ?? new THREE.Vector3() });
    this.shape(this.live.at(-1)!);
  }
  private shape(b: Ball): void {
    const k = b.t / b.life;
    const u = b.m.material.uniforms;
    u.uK!.value = k;
    // Nearly full size at once, then a slow swell
    u.uSize!.value = b.size * (0.45 + 0.55 * (1 - (1 - min(1, k * 5)) ** 3) + k * 0.28);
  }

  after(t: number, go: () => void): void {
    this.later.push({ t, go });
  }
  /** Torn plating, black against its own fire. */
  scrap(x: number, y: number, z: number, n: number, speed: number, size: number): void {
    for (let i = 0; i < n && this.chunks.length < CHUNKS; i++) {
      const v = new THREE.Vector3(random() - 0.5, random() * 0.8 - 0.3, random() - 0.5).normalize().multiplyScalar(speed * (0.3 + random()));
      this.chunks.push({ p: new THREE.Vector3(x, y, z).addScaledVector(v, 0.05), v, r: new THREE.Euler(random() * 6, random() * 6, random() * 6), w: (random() - 0.5) * 9, s: size * (0.35 + random()), t: 0, life: 1 + random() * 1.3 });
    }
  }

  /** Something the size `r` goes up. */
  burst(x: number, y: number, z: number, r: number): void {
    const { fx } = this;
    fx.spark('dot', x, y, z, { size: r * 4.6, to: 0.5, life: 0.16, color: '#fff2d0', glow: 2.2 });
    fx.spark('lens', x, y, z, { size: r * 9, to: 0.4, life: 0.26, color: '#ffd8a0', glow: 1.8 });
    const n = min(6, 2 + Math.round(r / 45));
    for (let i = 0; i < n; i++) {
      const a = random() * PI * 2;
      const d = i ? r * (0.3 + random() * 0.45) : 0;
      this.ball(x + Math.cos(a) * d, y + (random() - 0.5) * r * 0.5, z + Math.sin(a) * d, r * (i ? 0.4 + random() * 0.35 : 0.85), 0.55 + random() * 0.35 + r * 0.0016, { delay: i * 0.035, v: new THREE.Vector3(Math.cos(a) * r * 0.5, r * 0.2, Math.sin(a) * r * 0.5) });
    }
    fx.spark('streak', x, y, z, { n: 5 + n, size: r * 1.1, to: 0.3, life: 0.36, speed: r * 9, color: '#ffc07a', glow: 2.2, drag: 3.4 });
    fx.spark('dot', x, y, z, { n: 5 + n * 2, size: 11, life: 1, speed: r * 5, color: '#ff9a4a', glow: 2.6, drag: 1.7 });
    this.scrap(x, y, z, min(14, 3 + Math.round(r / 12)), r * 4, max(3, r * 0.075));
    fx.light(x, y, z, '#ffb060', min(3.4, r / 50));
  }

  /** A capital ship's reactor: the frame goes white, then a ring, then the long fire. */
  nova(x: number, y: number, z: number, r: number): void {
    const { fx } = this;
    fx.spark('dot', x, y, z, { size: r * 7, to: 0.3, life: 0.42, color: '#fff4dc', glow: 2.8 });
    fx.spark('lens', x, y, z, { size: r * 17, to: 0.7, life: 0.6, color: '#ffe0b0', glow: 2.6 });
    fx.shock(x, y, z, r * 2.7, '#ffd8a0', 0.7);
    this.after(0.07, () => fx.shock(x, y, z, r * 1.9, '#ff8a4a', 0.55));
    for (let i = 0; i < 11; i++) {
      const u = (i / 10 - 0.5) * 2;
      this.ball(x + u * r * 0.95, y + (random() - 0.4) * r * 0.45, z + (random() - 0.5) * r * 0.5, r * (0.62 - Math.abs(u) * 0.24), 1.1 + random() * 0.6, { delay: 0.04 + Math.abs(u) * 0.12, v: new THREE.Vector3(u * r * 0.5, r * 0.12, (random() - 0.5) * r * 0.4) });
    }
    fx.spark('streak', x, y, z, { n: 22, size: r * 1.3, to: 0.3, life: 0.6, speed: r * 7, color: '#ffc88a', glow: 2.4, drag: 2.4 });
    fx.spark('dot', x, y, z, { n: 26, size: 13, life: 1.7, speed: r * 4, color: '#ff9a4a', glow: 2.6, drag: 1.1 });
    this.scrap(x, y, z, 34, r * 3, r * 0.085);
    fx.light(x, y, z, '#ffd0a0', 4);
  }

  update(dt: number): void {
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i]!;
      if ((l.t -= dt) > 0) continue;
      this.later.splice(i, 1);
      l.go();
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i]!;
      b.t += dt;
      if (b.t >= b.life) {
        b.m.removeFromParent();
        this.spare.push(b.m);
        this.live.splice(i, 1);
        continue;
      }
      b.v.multiplyScalar(Math.exp(-dt * 2.2));
      b.m.position.addScaledVector(b.v, dt);
      this.shape(b);
    }
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    let n = 0;
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i]!;
      c.t += dt;
      if (c.t > c.life) {
        this.chunks.splice(i, 1);
        continue;
      }
      c.v.multiplyScalar(Math.exp(-dt * 0.7));
      c.p.addScaledVector(c.v, dt);
      c.r.x += c.w * dt;
      c.r.y += c.w * 0.7 * dt;
      this.bits.setMatrixAt(n++, this.mat4.compose(c.p, q.setFromEuler(c.r), s.setScalar(c.s * min(1, (c.life - c.t) * 3))));
      if (c.s > 5 && random() < dt * 9) this.fx.spark('smoke', c.p.x, c.p.y, c.p.z, { size: c.s * 1.3, to: 2, life: 0.5, color: '#57405e', alpha: 0.7 });
    }
    this.bits.count = n;
    this.bits.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    for (const b of this.live) { b.m.removeFromParent(); this.spare.push(b.m); }
    this.live.length = this.chunks.length = this.later.length = 0;
    this.bits.count = 0;
  }
}

// ---------------------------------------------------------------- gunfire

const cores = new Map<string, THREE.BufferGeometry>();
const paints = new Map<string, THREE.MeshBasicMaterial>();
const paint = (color: string, k: number, map?: THREE.Texture) => {
  const key = `${color}:${k}:${!!map}`;
  let m = paints.get(key);
  if (!m) paints.set(key, (m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false, ...(map ? { map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } : {}) })));
  return m;
};
/** A straight thread of light, head at the origin, running back along -x. `n` of them side by side for a triple turret. */
export function tracer(len: number, w: number, color: string, flame: THREE.Texture, n = 1): THREE.Group {
  const g = new THREE.Group();
  const key = `${len}:${w}:${n}`;
  let core = cores.get(key);
  let halo = cores.get(`${key}h`);
  if (!core || !halo) {
    const one = (z: number) => new THREE.CylinderGeometry(w, w * 0.22, len, 6, 1).rotateZ(-PI / 2).translate(-len / 2, 0, z).toNonIndexed();
    const flat = (z: number) => new THREE.PlaneGeometry(len * 1.05, w * 9).rotateX(-PI / 2).rotateY(PI).translate(-len / 2 + w * 3, 0, z).toNonIndexed();
    const join = (all: THREE.BufferGeometry[]) => {
      const out = new THREE.BufferGeometry();
      for (const name of ['position', 'uv']) out.setAttribute(name, new THREE.Float32BufferAttribute(all.flatMap((a) => [...(a.getAttribute(name).array as Float32Array)]), name === 'uv' ? 2 : 3));
      return out;
    };
    const rows = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * w * 3.6);
    cores.set(key, (core = join(rows.map(one))));
    cores.set(`${key}h`, (halo = join([...rows.map(flat), ...rows.map((z) => flat(0).rotateX(PI / 2).translate(0, 0, z))])));
  }
  g.add(new THREE.Mesh(core, paint('#ffffff', 1.5)), new THREE.Mesh(halo, paint(color, 0.85, flame)));
  return g;
}

/** Repeatable scatter for things that should sit in the same place every visit. */
export const scatter = (seed: number) => {
  const d = dice(seed);
  return (a: number, b: number) => a + d() * (b - a);
};
export const span = (a: THREE.Vector3, b: THREE.Vector3) => hypot(a.x - b.x, a.y - b.y, a.z - b.z);
