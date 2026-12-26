import * as THREE from 'three';
import type { Effects } from './fx.ts';
import { asteroid, chunk, type Stone } from './stone.ts';
import { glowTexture } from './toon.ts';

const { PI, random, min, max, exp, cos, sin } = Math;
interface Bit { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: number; s: number; t: number; life: number }
interface Slab { m: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; t: number; life: number; size: number }
interface Scar { i: number; soot: THREE.Mesh; ember: THREE.Mesh; t: number }

const BITS = 150;
const SCARS = 26;

/** What happens to asteroids when they are shot: burns that stay, splinters, a knock you can see, and in the end the whole thing in pieces. */
export class Rubble {
  readonly root = new THREE.Group();
  private readonly fx: Effects;
  private readonly bits: Bit[] = [];
  private readonly mesh: THREE.InstancedMesh;
  private readonly slabs: Slab[] = [];
  private readonly scars: Scar[] = [];
  private readonly knocks = new Map<THREE.Object3D, { x: number; z: number; k: number }>();
  private readonly disc = new THREE.PlaneGeometry(1, 1);

  constructor(fx: Effects) {
    this.fx = fx;
    this.mesh = new THREE.InstancedMesh(chunk(3, 1), new THREE.MeshLambertMaterial({ color: '#8d867e', flatShading: true }), BITS);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.root.add(this.mesh);
  }

  /** `home` is the asteroid's own node, so that marks stay on it as it rocks. */
  chip(home: THREE.Object3D, i: number, r: number, x: number, z: number, n: number, stone: Stone): void {
    const { fx } = this;
    const a = Math.atan2(z - home.position.z, x - home.position.x);
    const out = new THREE.Vector3(cos(a), 0.35 + random() * 0.4, sin(a)).normalize();
    const at = home.position.clone().addScaledVector(out, r * 0.92);
    const big = min(1.6, 0.5 + n / 40);
    fx.spark('dot', at.x, at.y, at.z, { size: 70 * big, to: 0.3, life: 0.12, color: '#ffe0b0', glow: 1.8 });
    fx.spark('smoke', at.x, at.y, at.z, { n: 3, size: 26 * big, to: 2.6, life: 0.9, speed: 120, dir: a, cone: 1.3, color: stone.dust, alpha: 0.6, drag: 2 });
    fx.spark('dot', at.x, at.y, at.z, { n: 4, size: 8, life: 0.7, speed: 260, dir: a, cone: 1.6, color: '#ffb066', glow: 2, drag: 1.4 });
    this.splinter(at, out, Math.round(2 + n / 9), 230, 2.4 + r * 0.03 * big);
    this.scar(home, i, at, out, 16 + 20 * big);
    const k = this.knocks.get(home) ?? { x: 0, z: 0, k: 0 };
    this.knocks.set(home, { x: -cos(a), z: -sin(a), k: min(9, k.k + 2.4 * big) });
  }

  shatter(x: number, z: number, r: number, stone: Stone, sun: [number, number, number]): void {
    const { fx } = this;
    const c = new THREE.Vector3(x, 0, z);
    fx.spark('dot', x, 10, z, { size: r * 3.2, to: 0.4, life: 0.2, color: '#ffe6c0', glow: 1.7 });
    fx.shock(x, 4, z, r * 1.7, stone.body, 0.3);
    fx.spark('smoke', x, 0, z, { n: 12, size: r * 0.5, to: 2.2, life: 1.2, speed: r * 2.6, color: stone.body, alpha: 0.85, drag: 2.2, jitter: r });
    fx.spark('dot', x, 0, z, { n: 12, size: 9, life: 1.1, speed: r * 4, color: '#ffb066', glow: 1.9, drag: 1.2 });
    // The big pieces keep the turn and the light of the rock they came from
    const n = 9;
    for (let i = 0; i < n; i++) {
      const [a, up] = [(i / n) * PI * 2 + random() * 0.5, (random() - 0.5) * 1.3];
      const d = new THREE.Vector3(cos(a), up, sin(a)).normalize();
      const size = r * (0.22 + random() * 0.26);
      const m = asteroid(31 + i * 7, size, { stone, sun });
      const q = new THREE.Group();
      q.position.copy(c).addScaledVector(d, r * 0.45);
      q.add(m);
      this.root.add(q);
      this.slabs.push({ m: q, v: d.multiplyScalar(r * (0.7 + random() * 0.9)), w: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(2.6), t: 0, life: 3.2 + random() * 1.6, size });
    }
    for (let i = 0; i < 5; i++) this.splinter(c, new THREE.Vector3(random() - 0.5, random() - 0.3, random() - 0.5).normalize(), 9, r * 4, 3 + r * 0.05);
  }

  private splinter(at: THREE.Vector3, out: THREE.Vector3, n: number, speed: number, size: number): void {
    for (let i = 0; i < n && this.bits.length < BITS; i++) {
      const v = out.clone().add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.3)).normalize().multiplyScalar(speed * (0.25 + random()));
      this.bits.push({ p: at.clone(), v, r: new THREE.Euler(random() * 6, random() * 6, 0), w: (random() - 0.5) * 12, s: size * (0.4 + random()), t: 0, life: 1.1 + random() * 1.6 });
    }
  }

  /** A burn with a hot middle that cools. */
  private scar(home: THREE.Object3D, i: number, at: THREE.Vector3, out: THREE.Vector3, size: number): void {
    const make = (color: string, glow: number, blending: THREE.Blending, s: number) => {
      const m = new THREE.Mesh(this.disc, new THREE.MeshBasicMaterial({ map: glowTexture('dot'), color: new THREE.Color(color).multiplyScalar(glow), transparent: true, depthWrite: false, blending, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
      m.position.copy(at).sub(home.position).addScaledVector(out, 1.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out);
      m.scale.setScalar(s);
      home.add(m);
      return m;
    };
    const s: Scar = { i, soot: make('#0a0608', 1, THREE.NormalBlending, size * 2), ember: make('#ff8a3a', 1.8, THREE.AdditiveBlending, size), t: 0 };
    this.scars.push(s);
    if (this.scars.length > SCARS) this.unmark(this.scars.shift()!);
  }
  private unmark(s: Scar): void {
    for (const m of [s.soot, s.ember]) {
      m.removeFromParent();
      (m.material as THREE.Material).dispose();
    }
  }

  update(dt: number): void {
    for (const [home, k] of this.knocks) {
      k.k *= exp(-dt * 7);
      home.children[0]?.position.set(k.x * k.k, 0, k.z * k.k);
      if (k.k < 0.05) this.knocks.delete(home);
    }
    for (const s of this.scars) {
      s.t += dt;
      (s.ember.material as THREE.MeshBasicMaterial).opacity = max(0, 1 - s.t / 2.6);
    }
    for (let i = this.slabs.length - 1; i >= 0; i--) {
      const s = this.slabs[i]!;
      s.t += dt;
      s.v.multiplyScalar(exp(-dt * 0.5));
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.w.x * dt;
      s.m.rotation.y += s.w.y * dt;
      s.m.rotation.z += s.w.z * dt;
      s.m.scale.setScalar(max(0.001, min(1, (s.life - s.t) * 1.2)));
      if (s.t < 1 && random() < dt * 14) this.fx.spark('smoke', s.m.position.x, s.m.position.y, s.m.position.z, { size: s.size * 0.7, to: 2, life: 0.8, color: '#b8aea2', alpha: 0.35 });
      if (s.t < s.life) continue;
      s.m.removeFromParent();
      this.slabs.splice(i, 1);
    }
    const [m4, q, v3] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
    let n = 0;
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      if ((b.t += dt) > b.life) {
        this.bits.splice(i, 1);
        continue;
      }
      b.v.multiplyScalar(exp(-dt * 0.8));
      b.p.addScaledVector(b.v, dt);
      b.r.x += b.w * dt;
      b.r.z += b.w * 0.6 * dt;
      this.mesh.setMatrixAt(n++, m4.compose(b.p, q.setFromEuler(b.r), v3.setScalar(b.s * min(1, (b.life - b.t) * 3))));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    for (const s of this.slabs) s.m.removeFromParent();
    for (const s of this.scars) this.unmark(s);
    this.slabs.length = this.scars.length = this.bits.length = this.mesh.count = 0;
    this.knocks.clear();
  }
}
