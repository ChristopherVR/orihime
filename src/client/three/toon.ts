import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Anime cel shading for models built in code. A model is a tree of rigid parts; each part is one merged
 * mesh with vertex colours, one outline (the same mesh pushed out and turned inside out) and, if it has
 * lights on it, one glowing mesh that the bloom pass picks up.
 */
export type V3 = readonly [number, number, number];
export interface Put {
  at?: V3;
  rot?: V3;
  s?: number | V3;
  /** 0 matt .. 1 polished: size of the hard highlight. -1 also leaves out the rim light. */
  gloss?: number;
  /** Self-lit; the number is brightness, and above 1 it blooms. */
  glow?: number;
  /** Also add a copy mirrored across the model's centre line. */
  mirror?: boolean;
  /** Leave this piece out of the ink outline. */
  bare?: boolean;
  /** Bend the normal used for light and shadow (never the outline), so a face or a head of hair shades as one clean shape. */
  light?: (n: THREE.Vector3, p: THREE.Vector3) => void;
  /** Tint each corner, for painted gradients. */
  paint?: (c: THREE.Color, p: THREE.Vector3) => void;
}

const ramp = new THREE.DataTexture(new Uint8Array([0, 0, 0, 90, 255, 255, 255, 255]), 8, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const rimLight = { value: new THREE.Color('#9fc4ff').multiplyScalar(0.55) };

/** Materials for one actor, so it can flash or fade without touching its neighbours. */
export class Skin {
  readonly flash = { value: new THREE.Color(0, 0, 0) };
  readonly solid = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  readonly light = new THREE.MeshBasicMaterial({ vertexColors: true });
  readonly ink = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  readonly width = { value: 0.0014 };
  private readonly extra: THREE.Material[] = [];

  /** The same cel shading over a painted picture, for faces. */
  painted(map: THREE.Texture): THREE.MeshToonMaterial {
    const m = this.cel(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, map }));
    this.extra.push(m);
    return m;
  }
  private cel(m: THREE.MeshToonMaterial): THREE.MeshToonMaterial {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uFlash: this.flash, uRim: rimLight });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float gloss;\nvarying float vGloss;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGloss = gloss;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uFlash;\nuniform vec3 uRim;\nvarying float vGloss;')
        .replace('#include <opaque_fragment>', /* glsl */ `
          vec3 eye = normalize(vViewPosition);
          float edge = 1.0 - saturate(dot(normal, eye));
          outgoingLight += uRim * smoothstep(0.66, 0.74, edge) * smoothstep(-0.2, 0.35, normal.y) * step(-0.5, vGloss);
          #if NUM_DIR_LIGHTS > 0
            vec3 halfway = normalize(directionalLights[0].direction + eye);
            float spec = pow(saturate(dot(normal, halfway)), 48.0);
            outgoingLight += (diffuseColor.rgb * 0.5 + 0.35) * step(1.0 - vGloss * 0.9, spec) * step(0.02, vGloss);
          #endif
          outgoingLight = outgoingLight + uFlash;
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'toon';
    return m;
  }

  constructor() {
    this.cel(this.solid);
    this.ink.onBeforeCompile = (s) => {
      s.uniforms.uWidth = this.width;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 onorm;\nuniform float uWidth;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position;\nfloat depth = -(modelViewMatrix * vec4(position, 1.0)).z;\ntransformed += onorm * uWidth * depth;');
      // Coloured line art: every line is a very dark version of what it surrounds.
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * 0.13 + vec3(0.008, 0.004, 0.016);');
    };
    this.ink.customProgramCacheKey = () => 'ink';
  }
  fade(a: number): void {
    for (const m of [this.solid, this.light, this.ink, ...this.extra]) {
      const see = a < 0.995;
      if (m.transparent !== see) {
        m.transparent = see;
        m.needsUpdate = true;
      }
      m.opacity = a;
    }
  }
  dispose(): void {
    this.solid.dispose();
    this.light.dispose();
    this.ink.dispose();
    for (const m of this.extra) m.dispose();
  }
}

interface Baked {
  solid: THREE.BufferGeometry | null;
  ink: THREE.BufferGeometry | null;
  light: THREE.BufferGeometry | null;
}
const baked = new Map<string, Baked>();

const matrix = new THREE.Matrix4();
const colorOf = new THREE.Color();
const v = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);

/** Collects shapes. Everything is in model space: +x forward, +y up, +z toward the camera. */
export class Kit {
  private solids: THREE.BufferGeometry[] = [];
  private inks: THREE.BufferGeometry[] = [];
  private lights: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: string, o: Put = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const s = o.s ?? 1;
    matrix.compose(v(o.at ?? [0, 0, 0]), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : v(s));
    g.applyMatrix4(matrix);
    this.push(g, color, o);
    if (o.mirror) {
      const m = g.clone();
      m.scale(1, 1, -1);
      // Mirroring turns triangles inside out; swap two corners to put them right.
      for (const name of ['position', 'normal']) {
        const a = m.getAttribute(name) as THREE.BufferAttribute;
        for (let i = 0; i < a.count; i += 3) {
          const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
          a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1));
          a.setXYZ(i + 1, x, y, z);
        }
      }
      this.push(m, color, o);
    }
    return this;
  }

  private push(g: THREE.BufferGeometry, color: string, o: Put): void {
    const n = g.getAttribute('position').count;
    colorOf.set(color);
    const k = o.glow ?? 1;
    const col = new Float32Array(n * 3);
    const [at, bent] = [new THREE.Vector3(), new THREE.Vector3()];
    const spot = g.getAttribute('position');
    for (let i = 0; i < n; i++) {
      if (o.paint) o.paint(colorOf.set(color), at.fromBufferAttribute(spot, i));
      col.set([colorOf.r * k, colorOf.g * k, colorOf.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (o.glow) return void this.lights.push(g);
    g.setAttribute('gloss', new THREE.BufferAttribute(new Float32Array(n).fill(o.gloss ?? 0), 1));
    this.solids.push(g);
    const nor = g.getAttribute('normal');
    const { light } = o;
    const bend = () => {
      if (!light) return;
      const soft = nor.clone();
      for (let i = 0; i < n; i++) {
        light(bent.fromBufferAttribute(nor, i), at.fromBufferAttribute(spot, i));
        bent.normalize();
        soft.setXYZ(i, bent.x, bent.y, bent.z);
      }
      g.setAttribute('normal', soft);
    };
    if (o.bare) return bend();
    // Outline normals are averaged where corners meet, or hard edges would tear open.
    const pos = spot;
    const sum = new Map<string, THREE.Vector3>();
    const keys: string[] = [];
    for (let i = 0; i < n; i++) {
      const key = `${Math.round(pos.getX(i) * 20)},${Math.round(pos.getY(i) * 20)},${Math.round(pos.getZ(i) * 20)}`;
      keys.push(key);
      const add = new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i));
      const had = sum.get(key);
      if (had) had.add(add);
      else sum.set(key, add);
    }
    for (const q of sum.values()) q.normalize();
    const out = new Float32Array(n * 3);
    keys.forEach((key, i) => sum.get(key)!.toArray(out, i * 3));
    const line = new THREE.BufferGeometry();
    line.setAttribute('position', pos.clone());
    line.setAttribute('color', g.getAttribute('color').clone());
    line.setAttribute('onorm', new THREE.BufferAttribute(out, 3));
    this.inks.push(line);
    bend();
  }

  // ---- shapes

  box(w: number, h: number, d: number, color: string, o: Put & { r?: number } = {}): this {
    const r = Math.min(o.r ?? Math.min(w, h, d) * 0.14, Math.min(w, h, d) / 2.01);
    return this.add(r > 0.2 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), color, o);
  }
  ball(rx: number, ry: number, rz: number, color: string, o: Put & { n?: number } = {}): this {
    return this.add(new THREE.SphereGeometry(1, o.n ?? 20, Math.round((o.n ?? 20) * 0.7)).scale(rx, ry, rz), color, o);
  }
  /** Upright by default; use `rot` to lay it down. */
  tube(r0: number, r1: number, h: number, color: string, o: Put & { n?: number } = {}): this {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, o.n ?? 16), color, o);
  }
  torus(r: number, t: number, color: string, o: Put & { arc?: number; n?: number } = {}): this {
    return this.add(new THREE.TorusGeometry(r, t, 8, o.n ?? 40, o.arc ?? Math.PI * 2), color, o);
  }
  /** Spun outline: [radius, height] pairs from bottom to top. */
  lathe(pts: [number, number][], color: string, o: Put & { n?: number } = {}): this {
    return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), o.n ?? 24), color, o);
  }
  /** Rounded bone from a to b. */
  limb(a: V3, b: V3, r0: number, r1: number, color: string, o: Put & { n?: number } = {}): this {
    const [p, q] = [v(a), v(b)];
    const d = q.clone().sub(p);
    const len = d.length();
    const g = new THREE.LatheGeometry([
      ...[0, 0.35, 0.7, 1].map((t) => new THREE.Vector2(Math.sin((t * Math.PI) / 2) * r0, -Math.cos((t * Math.PI) / 2) * r0)),
      ...[0, 0.3, 0.65, 1].map((t) => new THREE.Vector2(Math.cos((t * Math.PI) / 2) * r1 + 0.001, len + Math.sin((t * Math.PI) / 2) * r1)),
    ], o.n ?? 14);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate(...a as [number, number, number]);
    return this.add(g, color, o);
  }
  /** A lock of hair, a horn, a tentacle: tapers to a point along a curve. `flat` squashes its section. */
  lock(pts: V3[], r: number, color: string, o: Put & { flat?: number; tip?: number; n?: number } = {}): this {
    const curve = new THREE.CatmullRomCurve3(pts.map(v));
    const [rows, n] = [o.n ?? 9, 7];
    const frames = curve.computeFrenetFrames(rows, false);
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const c = curve.getPointAt(t);
      const w = r * (Math.sin(Math.min(1, 0.55 + t * 1.6) * Math.PI * 0.5) * (1 - t) ** 0.72 + (o.tip ?? 0.02) * t);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const p = c.clone().addScaledVector(frames.normals[i]!, Math.cos(a) * w).addScaledVector(frames.binormals[i]!, Math.sin(a) * w * (o.flat ?? 1));
        pos.push(p.x, p.y, p.z);
        if (i < rows) {
          const [q, e] = [i * n + k, i * n + ((k + 1) % n)];
          idx.push(q, e, q + n, e, e + n, q + n);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.add(g, color, o);
  }
  /** Flat outline in the x/y plane given thickness, centred on z = 0. */
  slab(pts: [number, number][], depth: number, color: string, o: Put & { bevel?: number } = {}): this {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const b = o.bevel ?? Math.min(1.2, depth * 0.25);
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.1, depth - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -depth / 2 + b);
    return this.add(g, color, o);
  }
  /**
   * Ship's hull: a skin stretched over cross-sections along x. Each is [x, half-width, bottom, top, squareness]
   * where squareness 1 is an ellipse and higher is boxier.
   */
  loft(sections: [number, number, number, number, number?][], color: string, o: Put & { n?: number } = {}): this {
    const n = o.n ?? 20;
    const pos: number[] = [];
    const idx: number[] = [];
    sections.forEach(([x, w, y0, y1, sq = 1.6], i) => {
      const [cy, h] = [(y0 + y1) / 2, (y1 - y0) / 2];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        pos.push(x, cy + Math.sign(s) * Math.abs(s) ** (1 / sq) * h, Math.sign(c) * Math.abs(c) ** (1 / sq) * w);
        if (i < sections.length - 1) {
          const [q, e] = [i * n + k, i * n + ((k + 1) % n)];
          idx.push(q, q + n, e, e, q + n, e + n);
        }
      }
    });
    for (const [ring, flip] of [[0, false], [sections.length - 1, true]] as const) {
      const [x, , y0, y1] = sections[ring]!;
      const mid = pos.length / 3;
      pos.push(x, (y0 + y1) / 2, 0);
      for (let k = 0; k < n; k++) {
        const [q, e] = [ring * n + k, ring * n + ((k + 1) % n)];
        idx.push(...(flip ? [mid, e, q] : [mid, q, e]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    // Creases between plates look built; perfectly smooth hulls look like soap.
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    return this.add(softened(flat, 0.72), color, o);
  }

  bake(): Baked {
    const join = (g: THREE.BufferGeometry[]) => (g.length ? mergeGeometries(g) : null);
    return { solid: join(this.solids), ink: join(this.inks), light: join(this.lights) };
  }
}

/** Smooth normals only across edges gentler than the crease (given as a cosine). */
function softened(g: THREE.BufferGeometry, crease: number): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const at = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(2)},${pos.getY(i).toFixed(2)},${pos.getZ(i).toFixed(2)}`;
    const l = at.get(key);
    if (l) l.push(i);
    else at.set(key, [i]);
  }
  const face = nor.clone();
  const [a, b, s] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const l of at.values()) {
    for (const i of l) {
      a.fromBufferAttribute(face, i);
      s.set(0, 0, 0);
      for (const j of l) if (b.fromBufferAttribute(face, j).dot(a) > crease) s.add(b);
      s.normalize();
      nor.setXYZ(i, s.x, s.y, s.z);
    }
  }
  return g;
}

/** Build a rigid part once per key and hang it in the given skin. */
export function part(skin: Skin, key: string, build: (k: Kit) => void): THREE.Group {
  let b = baked.get(key);
  if (!b) {
    const kit = new Kit();
    build(kit);
    b = kit.bake();
    baked.set(key, b);
  }
  const g = new THREE.Group();
  if (b.solid) {
    const m = new THREE.Mesh(b.solid, skin.solid);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  if (b.ink) g.add(new THREE.Mesh(b.ink, skin.ink));
  if (b.light) g.add(new THREE.Mesh(b.light, skin.light));
  return g;
}

/** Mix toward white (k > 0) or black (k < 0). */
export function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  return `#${c.lerp(new THREE.Color(k > 0 ? '#ffffff' : '#0a0618'), Math.abs(k)).getHexString()}`;
}
/** Repeatable random numbers for scenery. */
export function dice(seed: number): () => number {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- soft light sprites

const sprites = new Map<string, THREE.Texture>();
/** Painted once: a soft round glow, or an engine flame that fades along its length. */
export function glowTexture(kind: 'dot' | 'flame' | 'ring' | 'slash' | 'beam' | 'star' | 'smoke'): THREE.Texture {
  const had = sprites.get(kind);
  if (had) return had;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const radial = (stops: [number, number][]) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [t, a] of stops) r.addColorStop(t, `rgba(255,255,255,${a})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  };
  if (kind === 'dot') radial([[0, 1], [0.12, 0.75], [0.35, 0.26], [0.7, 0.05], [1, 0]]);
  if (kind === 'ring') radial([[0, 0], [0.7, 0.02], [0.86, 0.35], [0.93, 1], [0.97, 0.4], [1, 0]]);
  if (kind === 'flame' || kind === 'beam' || kind === 'slash') {
    const d = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const u = x / 255;
        const e = Math.abs(y / 127.5 - 1);
        const a = kind === 'beam' ? (1 - e) ** 0.8 : kind === 'flame' ? Math.max(0, 1 - e / Math.max(0.02, (1 - u) ** 0.6)) * (1 - u) ** 0.8 : u ** 2.2 * Math.max(0, 1 - Math.max(0, y / 255 - 0.12) * 1.15) ** 1.6 * Math.min(1, y / 10);
        d.data.set([255, 255, 255, Math.round(255 * Math.min(1, a))], (y * 256 + x) * 4);
      }
    }
    g.putImageData(d, 0, 0);
  }
  if (kind === 'star') {
    g.translate(128, 128);
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const [a, r] = [(i / 8) * Math.PI * 2, i % 2 ? 13 : i % 4 ? 70 : 126];
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  }
  if (kind === 'smoke') {
    // Hard-edged anime cloud with one shadow tone.
    for (const [col, dx, dy] of [['#b9b4d4', 0, 0], ['#ffffff', -9, -12]] as const) {
      g.fillStyle = col;
      for (const [x, y, r] of [[128, 128, 78], [70, 140, 48], [186, 136, 52], [100, 84, 46], [160, 88, 44], [120, 186, 46]] as const) {
        g.beginPath();
        g.arc(x + dx, y + dy, r * (dx ? 0.86 : 1), 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  sprites.set(kind, t);
  return t;
}
export function glowSprite(color: string, size: number, k = 1): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('dot'), color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size);
  return s;
}

/** Engine plume: two crossed cards plus a hot core. Points along -x from its origin. */
export class Plume {
  readonly root = new THREE.Group();
  private readonly seed = Math.random() * 9;
  private readonly len: number;
  private readonly wide: number;
  constructor(len: number, wide: number, color: string) {
    [this.len, this.wide] = [len, wide];
    const card = new THREE.PlaneGeometry(1, 1);
    card.translate(0.5, 0, 0);
    card.rotateY(Math.PI);
    const mat = (k: number) => new THREE.MeshBasicMaterial({ map: glowTexture('flame'), color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide });
    const [outer, core] = [mat(1.5), new THREE.MeshBasicMaterial({ map: glowTexture('flame'), color: new THREE.Color(2.4, 2.4, 2.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide })];
    for (const a of [0, Math.PI / 2]) {
      const m = new THREE.Mesh(card, outer);
      m.rotation.x = a;
      const n = new THREE.Mesh(card, core);
      n.rotation.x = a;
      n.scale.set(0.55, 0.45, 1);
      this.root.add(m, n);
    }
    const halo = glowSprite(color, 1, 0.8);
    halo.scale.set(0.9 * (wide / len) * 3, 3, 1);
    this.root.add(halo);
    this.set(1, 0);
  }
  set(power: number, t: number): void {
    const f = 0.86 + Math.sin((t + this.seed) * 47) * 0.08 + Math.sin((t + this.seed) * 83) * 0.06;
    this.root.visible = power > 0.02;
    this.root.scale.set(this.len * power * f, this.wide * (0.75 + power * 0.25), this.wide * (0.75 + power * 0.25));
  }
}
