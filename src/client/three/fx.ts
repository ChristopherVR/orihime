import * as THREE from 'three';
import { fireball } from './ground.ts';
import { glowTexture } from './toon.ts';

const KIND = { fan: 0, ring: 1, pool: 2, lane: 3, marker: 4, slash: 5, dial: 6 } as const;
export type DecalKind = keyof typeof KIND;
export interface DecalOpts {
  x: number;
  z: number;
  y?: number;
  /** Heading in sim radians. */
  a?: number;
  /** Radius, or half-width for a lane. */
  r: number;
  half?: number;
  len?: number;
  /** Progress 0..1. */
  k?: number;
  alpha?: number;
  color: string;
  /** Brightness; above 1 blooms. */
  glow?: number;
  /** Draw through walls and bodies. */
  over?: boolean;
}

/** Everything painted on the floor, in one shader, so warnings are crisp at any zoom. */
const FRAG = /* glsl */ `
  uniform int uKind; uniform float uR, uHalf, uLen, uK, uT, uA; uniform vec3 uColor; varying vec2 vP;
  float band(float d, float w) { return 1.0 - smoothstep(w - 1.5, w + 1.5, abs(d)); }
  void main() {
    float r = length(vP), a = atan(vP.y, vP.x), alpha = 0.0;
    vec3 col = uColor;
    if (uKind == 0) {
      float side = uHalf > 3.0 ? 1e4 : r * sin(clamp(uHalf - abs(a), -1.5, 1.5));
      float in1 = step(r, uR) * step(0.0, side);
      float stripe = step(0.55, fract((vP.x + vP.y) / 26.0 - uT * 0.8));
      alpha = in1 * (0.13 + 0.10 * stripe + 0.30 * step(r, uR * uK));
      alpha = max(alpha, in1 * 0.9 * max(band(r - uR + 3.0, 3.0), max(band(side - 2.0, 2.5), band(r - uR * uK, 3.0))));
    } else if (uKind == 1) {
      float d = r - uR;
      alpha = max(band(d, 9.0), 0.55 * smoothstep(-70.0, 0.0, d) * step(d, 0.0));
      col = mix(uColor, vec3(1.6), band(d, 3.5));
    } else if (uKind == 2) {
      float e = uR + sin(a * 5.0 + uT * 2.0) * uR * 0.035 + sin(a * 9.0 - uT * 3.0) * uR * 0.025;
      float wave = fract(r / 46.0 - uT * 0.7);
      alpha = step(r, e) * (0.24 + 0.16 * step(0.72, wave));
      alpha = max(alpha, 0.85 * band(r - e + 3.0, 3.0));
    } else if (uKind == 3) {
      float in1 = step(0.0, vP.x) * step(vP.x, uLen) * step(abs(vP.y), uR);
      float chev = step(0.5, fract((vP.x - abs(vP.y)) / 90.0 - uT * 2.2));
      alpha = in1 * (0.14 + 0.16 * chev + 0.25 * step(abs(vP.y), uR * uK));
      alpha = max(alpha, in1 * 0.9 * band(abs(vP.y) - uR + 2.0, 2.5));
    } else if (uKind == 4) {
      float arrow = step(uR + 6.0, vP.x) * step(abs(vP.y) * 1.25, uR + 23.0 - vP.x);
      alpha = max(band(r - uR, 2.6), arrow);
    } else if (uKind == 5) {
      // A crescent that chases itself round: bright leading edge, torn tail.
      float head = mix(-uHalf, uHalf, min(1.0, uK * 1.9)), tail = mix(-uHalf, uHalf, clamp(uK * 1.9 - 0.75, 0.0, 1.0));
      float u = clamp((a - tail) / max(0.01, head - tail), 0.0, 1.0);
      float on = step(tail, a) * step(a, head);
      float inner = uR * (1.0 - 0.42 * u * sin(u * 2.6) * (1.0 - uK * 0.6));
      float tear = 0.5 + 0.5 * sin(r * 0.21 + u * 4.0);
      alpha = on * step(inner, r) * step(r, uR) * step(tear * 0.5 * (1.0 - u) + uK * 0.35, u + 0.08);
      col = mix(uColor, vec3(2.2), smoothstep(0.35, 0.95, (r - inner) / max(1.0, uR - inner)));
    } else {
      float turn = fract(0.25 - a / 6.2831853);
      alpha = max(0.25, step(turn, uK)) * band(r - uR, 6.0);
    }
    if (alpha * uA < 0.01) discard;
    gl_FragColor = vec4(col, alpha * uA);
  }`;

/** Objects asked for afresh each frame and recycled between frames. */
class Pool<T extends THREE.Object3D> {
  readonly root = new THREE.Group();
  private n = 0;
  private readonly all: T[] = [];
  private readonly make: () => T;
  constructor(make: () => T) {
    this.make = make;
  }
  begin(): void {
    this.n = 0;
  }
  next(): T {
    let o = this.all[this.n];
    if (!o) {
      o = this.make();
      o.frustumCulled = false;
      this.all.push(o);
      this.root.add(o);
    }
    this.n++;
    o.visible = true;
    return o;
  }
  end(): void {
    for (let i = this.n; i < this.all.length; i++) this.all[i]!.visible = false;
  }
}

const flatPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const card = new THREE.PlaneGeometry(1, 1);
const upright = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0).rotateZ(-Math.PI / 2);

interface Spark {
  sprite: THREE.Sprite;
  v: THREE.Vector3;
  t: number;
  life: number;
  from: number;
  to: number;
  wide: number;
  pull: number;
  drag: number;
  alpha: number;
  delay: number;
}
export interface SparkOpts {
  color?: string;
  glow?: number;
  n?: number;
  /** Starting speed, spread over a sphere (or a disc if `flat`). */
  speed?: number;
  flat?: boolean;
  dir?: number;
  cone?: number;
  life?: number;
  size?: number;
  to?: number;
  pull?: number;
  drag?: number;
  alpha?: number;
  jitter?: number;
  up?: number;
  delay?: number;
}

export class Effects {
  readonly root = new THREE.Group();
  private readonly decals = new Pool<THREE.Mesh>(() => new THREE.Mesh(flatPlane, new THREE.ShaderMaterial({
    uniforms: { uKind: { value: 0 }, uR: { value: 1 }, uHalf: { value: 1 }, uLen: { value: 0 }, uK: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uColor: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vP; void main() { vP = (vec4(position, 0.0).xz * vec2(length(modelMatrix[0].xyz), length(modelMatrix[2].xyz))); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })));
  private readonly rods = new Pool<THREE.Mesh>(() => new THREE.Mesh(upright, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false })));
  private readonly beams = new Pool<THREE.Mesh>(() => new THREE.Mesh(flatPlane, new THREE.MeshBasicMaterial({ map: glowTexture('beam'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })));
  private readonly bars = new Pool<THREE.Sprite>(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, fog: false }));
    s.center.set(0, 0.5);
    s.renderOrder = 20;
    return s;
  });
  private readonly labels = new Pool<THREE.Sprite>(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, transparent: true, fog: false }));
    s.renderOrder = 21;
    return s;
  });
  private readonly texts = new Map<string, THREE.CanvasTexture>();
  private readonly fires = new Pool<THREE.Mesh>(() => new THREE.Mesh(card, fireball()));
  private readonly blasts: { x: number; y: number; z: number; r: number; t: number; life: number; seed: number; color: string }[] = [];
  private readonly sparks: Spark[] = [];
  private readonly idle = new Map<string, THREE.Sprite[]>();
  private readonly numbers: { text: string; color: string; x: number; y: number; z: number; t: number; size: number; vx: number }[] = [];
  private readonly slashes: (DecalOpts & { t: number; life: number; tilt: number })[] = [];
  private readonly shocks: { x: number; y: number; z: number; r: number; t: number; life: number; color: string }[] = [];
  readonly flash = new THREE.PointLight('#ffd8a0', 0, 1400, 1.1);
  private time = 0;

  constructor() {
    this.root.add(this.decals.root, this.rods.root, this.beams.root, this.bars.root, this.labels.root, this.fires.root, this.flash);
  }

  begin(t: number): void {
    this.time = t;
    for (const p of [this.decals, this.rods, this.beams, this.bars, this.labels, this.fires]) p.begin();
  }

  decal(kind: DecalKind, o: DecalOpts): THREE.Mesh {
    const m = this.decals.next();
    const size = kind === 'lane' ? (o.len ?? 0) * 2 : (o.r + (kind === 'marker' ? 30 : kind === 'ring' || kind === 'dial' ? 12 : o.r * 0.12)) * 2;
    m.position.set(o.x, o.y ?? 1.5, o.z);
    m.rotation.set(0, -(o.a ?? 0), 0);
    m.scale.set(size, 1, kind === 'lane' ? o.r * 2.1 : size);
    const mat = m.material as THREE.ShaderMaterial;
    const u = mat.uniforms;
    u.uKind!.value = KIND[kind];
    u.uR!.value = o.r;
    u.uHalf!.value = o.half ?? 4;
    u.uLen!.value = o.len ?? 0;
    u.uK!.value = o.k ?? 0;
    u.uT!.value = this.time;
    u.uA!.value = o.alpha ?? 1;
    (u.uColor!.value as THREE.Color).set(o.color).multiplyScalar(o.glow ?? 1);
    mat.depthTest = !o.over;
    return m;
  }

  /** A straight glowing cord between two points. */
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, color: string, glow = 1, alpha = 1): void {
    const m = this.rods.next();
    const d = b.clone().sub(a);
    const len = d.length();
    m.position.copy(a);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.divideScalar(len || 1));
    m.scale.set(len, r, r);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.color.set(color).multiplyScalar(glow);
    mat.opacity = alpha;
  }

  beam(x: number, y: number, z: number, a: number, len: number, wide: number, color: string, k = 1): void {
    for (const [turn, w, c, g] of [[0, 2.6, color, 0.9], [Math.PI / 2, 2.2, color, 0.8], [0, 1.1, '#ffffff', 1.9], [Math.PI / 2, 0.9, '#ffffff', 1.6]] as const) {
      const m = this.beams.next();
      m.position.set(x + (Math.cos(a) * len) / 2, y, z + (Math.sin(a) * len) / 2);
      m.rotation.set(0, -a, 0);
      m.rotateX(turn);
      m.scale.set(len, 1, wide * w * k * (1 + Math.sin(this.time * 60 + turn) * 0.07));
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.set(c).multiplyScalar(g);
      mat.opacity = Math.min(1, k);
    }
  }

  /** Small bar floating over someone's head. */
  bar(x: number, y: number, z: number, w: number, k: number, color: string, h = 7): void {
    for (const [ww, hh, c] of [[w + 4, h + 4, '#0c0a1a'], [w * Math.max(0.001, k), h, color]] as const) {
      const s = this.bars.next();
      s.position.set(x - w / 2 - (c === color ? 0 : 2), y, z);
      s.scale.set(ww, hh, 1);
      (s.material as THREE.SpriteMaterial).color.set(c);
    }
  }

  private text(text: string, color: string): THREE.CanvasTexture {
    const key = `${color}|${text}`;
    let t = this.texts.get(key);
    if (t) return t;
    if (this.texts.size > 300) {
      for (const old of this.texts.values()) old.dispose();
      this.texts.clear();
    }
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    const font = '700 72px Oswald, sans-serif';
    g.font = font;
    c.width = Math.ceil(g.measureText(text).width) + 32;
    c.height = 104;
    g.font = font;
    g.lineJoin = 'round';
    g.lineWidth = 16;
    g.strokeStyle = '#120c22';
    g.strokeText(text, 16, 78);
    g.fillStyle = color;
    g.fillText(text, 16, 78);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.texts.set(key, t);
    return t;
  }
  label(text: string, x: number, y: number, z: number, size: number, color: string, alpha = 1): void {
    if (!text) return;
    const map = this.text(text, color);
    const s = this.labels.next();
    const mat = s.material as THREE.SpriteMaterial;
    if (mat.map !== map) {
      mat.map = map;
      mat.needsUpdate = true;
    }
    mat.opacity = alpha;
    const img = map.image as HTMLCanvasElement;
    s.position.set(x, y, z);
    s.scale.set((size * img.width) / img.height, size, 1);
  }

  // ---- things that live for a moment

  number(text: string, x: number, y: number, z: number, color: string, size: number): void {
    if (this.numbers.length > 60) this.numbers.shift();
    this.numbers.push({ text, color, x: x + (Math.random() - 0.5) * 34, y, z, t: 0, size, vx: (Math.random() - 0.5) * 60 });
  }
  slash(o: DecalOpts, life: number, tilt: number): void {
    this.slashes.push({ ...o, t: 0, life, tilt });
  }
  shock(x: number, y: number, z: number, r: number, color: string, life = 0.32): void {
    this.shocks.push({ x, y, z, r, t: 0, life, color });
  }
  light(x: number, y: number, z: number, color: string, k: number): void {
    if (k * 900 < this.flash.intensity) return;
    this.flash.position.set(x, y + 90, z);
    this.flash.color.set(color);
    this.flash.intensity = k * 900;
  }
  spark(kind: 'dot' | 'star' | 'smoke' | 'streak' | 'ring', x: number, y: number, z: number, o: SparkOpts = {}): void {
    const n = o.n ?? 1;
    for (let i = 0; i < n; i++) {
      if (this.sparks.length > 420) return;
      const add = kind !== 'smoke';
      const sprite = this.idle.get(kind)?.pop() ?? new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(kind === 'streak' ? 'beam' : kind), transparent: true, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      }));
      sprite.userData.kind = kind;
      const m = sprite.material as THREE.SpriteMaterial;
      m.color.set(o.color ?? '#ffffff').multiplyScalar(o.glow ?? 1);
      m.rotation = kind === 'smoke' || kind === 'star' ? Math.random() * 6.28 : 0;
      const a = o.dir === undefined ? Math.random() * Math.PI * 2 : o.dir + (Math.random() - 0.5) * (o.cone ?? 1);
      const lift = o.flat ? 0 : Math.random() * 1.7 - 0.5;
      const v = new THREE.Vector3(Math.cos(a), lift, Math.sin(a)).normalize().multiplyScalar((o.speed ?? 0) * (0.45 + Math.random() * 0.75));
      v.y += o.up ?? 0;
      if (kind === 'streak') m.rotation = Math.atan2(v.y * 0.64 - v.z * 0.77, v.x);
      const j = o.jitter ?? 0;
      sprite.position.set(x + (Math.random() - 0.5) * j, y + (Math.random() - 0.5) * j, z + (Math.random() - 0.5) * j);
      sprite.visible = false;
      this.root.add(sprite);
      const from = (o.size ?? 20) * (n > 1 ? 0.6 + Math.random() * 0.7 : 1);
      this.sparks.push({ sprite, v, t: 0, life: (o.life ?? 0.3) * (n > 1 ? 0.7 + Math.random() * 0.6 : 1), from, to: from * (o.to ?? 0.2), wide: kind === 'streak' ? 0.1 : 1, pull: o.pull ?? 0, drag: o.drag ?? 3, alpha: o.alpha ?? 1, delay: (o.delay ?? 0) * Math.random() });
    }
  }

  /** The classic: white flash, ring, a cel fireball that cools to smoke, flying embers. */
  boom(x: number, y: number, z: number, r: number, color = '#ff9a3a'): void {
    this.spark('dot', x, y, z, { size: r * 3.6, to: 0.5, life: 0.2, color: '#fff2d0', glow: 2.4 });
    this.spark('star', x, y, z, { size: r * 2.6, to: 0.8, life: 0.12, glow: 2 });
    this.shock(x, Math.max(2, y - 20), z, r * 1.25, color, 0.34);
    const n = Math.min(12, 5 + Math.round(r / 24));
    if (this.blasts.length > 24) this.blasts.shift();
    this.blasts.push({ x, y, z, r, t: 0, life: 0.5 + Math.min(0.55, r / 260), seed: Math.random() * 50, color });
    // Big ones throw off smaller ones.
    if (r > 70) for (let i = 0; i < 3; i++) this.blasts.push({ x: x + (Math.random() - 0.5) * r * 1.5, y: y + Math.random() * r * 0.5, z: z + (Math.random() - 0.5) * r * 1.2, r: r * (0.35 + Math.random() * 0.25), t: -0.05 - Math.random() * 0.16, life: 0.55 + Math.random() * 0.25, seed: Math.random() * 50, color });
    this.spark('streak', x, y, z, { n: n + 3, size: r * 0.8, to: 0.4, life: 0.3, speed: r * 9, color, glow: 2, drag: 4 });
    this.spark('dot', x, y, z, { n: n + 4, size: 15, life: 0.75, speed: r * 5, color, glow: 2.4, pull: 420, drag: 1.6 });
    this.light(x, y, z, color, Math.min(3, r / 60));
  }

  end(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      if (s.delay > 0) {
        s.delay -= dt;
        continue;
      }
      s.t += dt;
      if (s.t >= s.life) {
        s.sprite.removeFromParent();
        const kind = s.sprite.userData.kind as string;
        const pool = this.idle.get(kind);
        if (pool) pool.push(s.sprite);
        else this.idle.set(kind, [s.sprite]);
        this.sparks.splice(i, 1);
        continue;
      }
      const k = s.t / s.life;
      s.v.multiplyScalar(Math.exp(-dt * s.drag));
      s.v.y -= s.pull * dt;
      s.sprite.position.addScaledVector(s.v, dt);
      if (s.sprite.position.y < 4 && s.pull) {
        s.sprite.position.y = 4;
        s.v.y *= -0.35;
      }
      const size = s.from + (s.to - s.from) * (1 - (1 - k) ** 2);
      s.sprite.visible = true;
      s.sprite.scale.set(size, size * s.wide, 1);
      s.sprite.material.opacity = s.alpha * Math.min(1, (1 - k) * 2.2);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i]!;
      s.t += dt;
      if (s.t > s.life) this.slashes.splice(i, 1);
      else this.decal('slash', { ...s, k: s.t / s.life }).rotateX(s.tilt);
    }
    for (let i = this.shocks.length - 1; i >= 0; i--) {
      const s = this.shocks[i]!;
      s.t += dt;
      const k = s.t / s.life;
      if (k > 1) this.shocks.splice(i, 1);
      else this.decal('ring', { x: s.x, y: s.y, z: s.z, r: s.r * (1 - (1 - k) ** 3), color: s.color, glow: 1.8, alpha: 1 - k });
    }
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const s = this.blasts[i]!;
      s.t += dt;
      if (s.t < 0) continue;
      // Drawn on twos, like everything else that moves.
      const k = Math.floor(s.t * 24) / 24 / s.life;
      if (k >= 1) { this.blasts.splice(i, 1); continue; }
      const m = this.fires.next();
      m.position.set(s.x, s.y + k * s.r * 0.35, s.z);
      m.scale.setScalar(s.r * 3.1);
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      u.uK!.value = k;
      u.uSeed!.value = s.seed;
      (u.uHot!.value as THREE.Color).set(s.color);
    }
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i]!;
      n.t += dt;
      if (n.t > 0.75) {
        this.numbers.splice(i, 1);
        continue;
      }
      const pop = n.t < 0.08 ? 0.6 + (n.t / 0.08) * 0.75 : 1 + Math.max(0, 0.35 - (n.t - 0.08) * 3);
      this.label(n.text, n.x + n.vx * n.t, n.y + 70 * (1 - (1 - Math.min(1, n.t * 2)) ** 2), n.z, n.size * pop, n.color, Math.min(1, (0.75 - n.t) * 5));
    }
    this.flash.intensity *= Math.exp(-dt * 13);
    if (this.flash.intensity < 1) this.flash.intensity = 0;
    for (const p of [this.decals, this.rods, this.beams, this.bars, this.labels, this.fires]) p.end();
  }
  clear(): void {
    this.numbers.length = this.slashes.length = this.shocks.length = this.blasts.length = 0;
    for (const s of this.sparks) s.life = 0;
  }
}

/** Shimmering curtain round an encounter: nobody leaves until it is over. */
export function curtain(outline: [number, number][], h: number, color: string): THREE.Mesh {
  const pos: number[] = [];
  const uv: number[] = [];
  let run = 0;
  outline.forEach(([x0, z0], i) => {
    const [x1, z1] = outline[(i + 1) % outline.length]!;
    const d = Math.hypot(x1 - x0, z1 - z0);
    const quad: [number, number, number, number, number][] = [[x0, 0, z0, run, 0], [x1, 0, z1, run + d, 0], [x1, h, z1, run + d, 1], [x0, 0, z0, run, 0], [x1, h, z1, run + d, 1], [x0, h, z0, run, 1]];
    for (const [x, y, z, u, w] of quad) {
      pos.push(x, y, z);
      uv.push(u, w);
    }
    run += d;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uColor: { value: new THREE.Color(color).multiplyScalar(1.5) }, uA: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `uniform float uT, uA; uniform vec3 uColor; varying vec2 vUv;
      void main() {
        float threads = smoothstep(0.86, 1.0, abs(sin(vUv.x * 0.09 + sin(vUv.y * 5.0 + uT * 2.0) * 0.35)));
        float a = (1.0 - vUv.y) * (1.0 - vUv.y) * (0.22 + 0.7 * threads) + smoothstep(0.05, 0.0, vUv.y) * 0.8;
        gl_FragColor = vec4(uColor, a * uA);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  m.frustumCulled = false;
  return m;
}
