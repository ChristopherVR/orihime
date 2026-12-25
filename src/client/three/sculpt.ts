import * as THREE from 'three';
import type { Skin, V3 } from './toon.ts';

const { PI, sin, cos, abs, sign, min, max } = Math;

/** One cross-section of a body: [height, reach forward, reach back, half width, squareness]. Squareness 2 is an ellipse. */
export type Ring = readonly [number, number, number, number, number?];
export interface Shell {
  /** How far off the body it sits, and how thick it is. */
  out?: number;
  thick?: number;
  nu?: number;
  nv?: number;
}

/**
 * A body part drawn as cross-sections up the y axis. Clothes, armour, piping and the painted face are cut from
 * the same surface (`shell`, `seam`), so they always lie on the body whatever its build.
 */
export class Form {
  readonly rings: readonly Ring[];
  constructor(rings: readonly Ring[]) {
    this.rings = rings;
  }
  get low(): number { return this.rings[0]![0]; }
  get high(): number { return this.rings.at(-1)![0]; }

  /** Cross-section at a height, eased between the given ones. */
  private ring(y: number): [number, number, number, number] {
    const r = this.rings;
    let i = 0;
    while (i < r.length - 2 && y > r[i + 1]![0]) i++;
    const [a, b] = [r[i]!, r[i + 1]!];
    const [p, q] = [r[i - 1] ?? a, r[i + 2] ?? b];
    const gap = b[0] - a[0];
    const t = min(1, max(0, (y - a[0]) / gap));
    const mix = (k: 1 | 2 | 3) => {
      const m0 = i ? ((b[k] - p[k]) / (b[0] - p[0])) * gap : b[k] - a[k];
      const m1 = i < r.length - 2 ? ((q[k] - a[k]) / (q[0] - a[0])) * gap : b[k] - a[k];
      return (2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * b[k] + (t ** 3 - t * t) * m1;
    };
    return [mix(1), mix(2), mix(3), (a[4] ?? 2) + ((b[4] ?? 2) - (a[4] ?? 2)) * t];
  }
  /** A point on the surface. Angle 0 faces forward, a quarter turn is +z. */
  at(y: number, a: number, out = 0): THREE.Vector3 {
    const [f, b, w, sq] = this.ring(y);
    const [c, s] = [cos(a), sin(a)];
    const p = new THREE.Vector3((f - b) / 2 + (sign(c) * abs(c) ** (2 / sq) * (f + b)) / 2, y, sign(s) * abs(s) ** (2 / sq) * w);
    return out ? p.addScaledVector(this.normal(y, a), out) : p;
  }
  normal(y: number, a: number): THREE.Vector3 {
    const e = 0.02;
    const du = this.at(y, a + e).sub(this.at(y, a - e));
    const [lo, hi] = [max(this.low, y - 0.1), min(this.high, y + 0.1)];
    const dv = this.at(hi, a).sub(this.at(lo, a));
    return dv.cross(du).normalize();
  }
  /** The whole part, closed at both ends. */
  solid(n = 18, rows = 0): THREE.BufferGeometry {
    const count = rows || (this.rings.length - 1) * 2;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= count; i++) {
      // Rows follow the given sections, which are closer together where the shape turns.
      const at = (i / count) * (this.rings.length - 1);
      const k = min(this.rings.length - 2, Math.floor(at));
      const y = this.rings[k]![0] + (this.rings[k + 1]![0] - this.rings[k]![0]) * (at - k);
      for (let j = 0; j < n; j++) {
        pos.push(...this.at(y, (j / n) * PI * 2).toArray());
        if (i < count) {
          const [q, e] = [i * n + j, i * n + ((j + 1) % n)];
          idx.push(q, q + n, e, e, q + n, e + n);
        }
      }
    }
    for (const [row, up] of [[0, false], [count, true]] as const) {
      const r = this.rings[up ? this.rings.length - 1 : 0]!;
      const mid = pos.length / 3;
      pos.push((r[1] - r[2]) / 2, r[0], 0);
      for (let j = 0; j < n; j++) {
        const [q, e] = [row * n + j, row * n + ((j + 1) % n)];
        idx.push(...(up ? [mid, e, q] : [mid, q, e]));
      }
    }
    return mesh(pos, idx);
  }
  /** A plate or piece of cloth lying on the surface; `cut` maps the unit square to [height, angle]. */
  shell(cut: (u: number, v: number) => [number, number], o: Shell = {}): THREE.BufferGeometry {
    const { out = 0.7, thick = 1.2, nu = 10, nv = 6 } = o;
    const top: THREE.Vector3[] = [];
    const under: THREE.Vector3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [y, a] = cut(i / nu, j / nv);
      top.push(this.at(y, a, out));
      under.push(this.at(y, a, out - thick));
    }
    const w = nu + 1;
    const id = (i: number, j: number) => j * w + i;
    const pos: number[] = [];
    const idx: number[] = [];
    // Which way round the sheet was cut decides which side is out.
    const mid = id(nu >> 1, nv >> 1);
    const [y, a] = cut((nu >> 1) / nu, (nv >> 1) / nv);
    const face = top[mid + 1]!.clone().sub(top[mid]!).cross(top[mid + w]!.clone().sub(top[mid]!));
    const flip = face.dot(this.normal(y, a)) < 0;
    const quad = (p: number, q: number, r: number, s: number, turn: boolean) => idx.push(...(turn ? [p, r, q, q, r, s] : [p, q, r, q, s, r]));
    for (const p of top) pos.push(p.x, p.y, p.z);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) quad(id(i, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1), flip);
    // Sleeves and cuffs go all the way round: no edge down the join, and no crease either.
    const round = top[0]!.distanceTo(top[nu]!) < 0.01 && top[id(0, nv)]!.distanceTo(top[id(nu, nv)]!) < 0.01;
    if (thick > 0) {
      const edges: number[][] = [Array.from({ length: w }, (_, i) => id(i, 0)), Array.from({ length: w }, (_, i) => id(nu - i, nv))];
      if (!round) edges.push(Array.from({ length: nv + 1 }, (_, j) => id(nu, j)), Array.from({ length: nv + 1 }, (_, j) => id(0, nv - j)));
      for (const edge of edges) {
        const base = pos.length / 3;
        for (const r of edge) pos.push(...top[r]!.toArray(), ...under[r]!.toArray());
        for (let i = 0; i < edge.length - 1; i++) quad(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 3, flip);
      }
    }
    const g = mesh(pos, idx);
    if (round) {
      const n = g.getAttribute('normal');
      for (let j = 0; j <= nv; j++) {
        const [p, q] = [id(0, j), id(nu, j)];
        const m = new THREE.Vector3().fromBufferAttribute(n, p).add(new THREE.Vector3().fromBufferAttribute(n, q)).normalize();
        for (const i of [p, q]) n.setXYZ(i, m.x, m.y, m.z);
      }
    }
    return g;
  }
  /** A cord sewn along the surface. */
  seam(path: (t: number) => [number, number], r = 0.5, out = 0.9, n = 14): THREE.BufferGeometry {
    const pts = Array.from({ length: n + 1 }, (_, i) => this.at(...path(i / n), out));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 5);
  }
}

function mesh(pos: number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A clump of hair: broad across the head, thin away from it, with a ridge down the middle and a sharp tip.
 * `about` is the middle of the head, which decides what "across" means.
 */
export function clump(pts: V3[], wide: number, deep: number, about: V3, rows = 10): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const mid = new THREE.Vector3(...about);
  const pos: number[] = [];
  const idx: number[] = [];
  const section = [[-1, 0], [-0.5, 0.62], [0, 1], [0.5, 0.62], [1, 0], [0, -0.55]] as const;
  const n = section.length;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const c = curve.getPointAt(t);
    const along = curve.getTangentAt(t);
    const across = along.clone().cross(c.clone().sub(mid)).normalize();
    const away = across.clone().cross(along).normalize();
    const w = i === rows ? 0.01 : sin(min(1, 0.42 + t * 1.5) * PI * 0.5) * (1 - t ** 2.1) ** 0.85;
    for (const [s, h] of section) pos.push(...c.clone().addScaledVector(across, s * w * wide).addScaledVector(away, h * w * deep).toArray());
    if (i < rows) for (let k = 0; k < n; k++) {
      const [q, e] = [i * n + k, i * n + ((k + 1) % n)];
      idx.push(q, e, q + n, e, e + n, q + n);
    }
  }
  return mesh(pos, idx);
}

export interface RibbonCut {
  /** Links and the length of each. */
  n: number;
  len: number;
  /** Half width along its length, t from 0 at the root to 1. */
  wide: (t: number) => number;
  /** Depth of the folds, and how many. */
  fold?: number;
  folds?: number;
  /** Wraps round the body this much, as a radius. */
  wrap?: number;
  thick?: number;
  color: string;
  tip?: string;
  gloss?: number;
  /** Notch in the hem: above 0 the middle hangs lower, below 0 the corners do. */
  hem?: number;
}

/** Cloth or hair as one smooth sheet, bent every frame by a chain of angles. */
export class Ribbon {
  readonly root = new THREE.Group();
  readonly bend: Float32Array;
  readonly sway: Float32Array;
  private readonly cut: RibbonCut;
  private readonly pos: THREE.BufferAttribute;
  private readonly geo = new THREE.BufferGeometry();
  private readonly cols: number;

  constructor(skin: Skin, cut: RibbonCut) {
    this.cut = cut;
    this.bend = new Float32Array(cut.n);
    this.sway = new Float32Array(cut.n);
    const cols = (this.cols = cut.folds ? cut.folds * 3 + 1 : 4);
    const [ring, rows] = [(cols + 1) * 2, cut.n * 2 + 1];
    const count = ring * rows;
    this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const col = new Float32Array(count * 3);
    const [a, b, c] = [new THREE.Color(cut.color), new THREE.Color(cut.tip ?? cut.color), new THREE.Color()];
    const idx: number[] = [];
    for (let i = 0; i < rows; i++) for (let k = 0; k < ring; k++) {
      c.copy(a).lerp(b, (i / (rows - 1)) ** 1.5).toArray(col, (i * ring + k) * 3);
      if (i === rows - 1) continue;
      const [q, e] = [i * ring + k, i * ring + ((k + 1) % ring)];
      idx.push(q, e, q + ring, e, e + ring, q + ring);
    }
    // Closed at the hem, or the outline would show through it.
    for (let k = 0; k < cols; k++) {
      const end = (rows - 1) * ring;
      const [p, q, r, s] = [end + k, end + k + 1, end + ring - 1 - k, end + ring - 2 - k];
      idx.push(p, q, r, q, s, r);
    }
    this.geo.setAttribute('position', this.pos);
    this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geo.setAttribute('gloss', new THREE.BufferAttribute(new Float32Array(count).fill(cut.gloss ?? -1), 1));
    this.geo.setIndex(idx);
    this.geo.computeVertexNormals();
    this.geo.setAttribute('onorm', this.geo.getAttribute('normal'));
    const solid = new THREE.Mesh(this.geo, skin.solid);
    solid.castShadow = solid.receiveShadow = true;
    this.root.add(solid, new THREE.Mesh(this.geo, skin.ink));
    for (const m of this.root.children) m.frustumCulled = false;
  }

  /** Lay the sheet along the current angles. */
  settle(): void {
    const { n, len, wide, fold = 0, folds = 1, wrap = 0, thick = 1, hem = 0 } = this.cut;
    const { cols, pos } = this;
    const rows = n * 2 + 1;
    const ring = (cols + 1) * 2;
    let [x, y, z, turn, tilt] = [0, 0, 0, 0, 0];
    for (let i = 0; i < rows; i++) {
      const at = min(n - 1, i >> 1);
      // Ease from link to link so the sheet curves instead of hinging.
      const step = i / 2;
      const near = min(n - 1, Math.floor(step));
      if (i % 2 === 0 && i / 2 < n) { turn += this.bend[at]!; tilt += this.sway[at]!; }
      const ahead = i % 2 && near + 1 < n ? 0.5 : 0;
      const a = turn + ahead * (this.bend[near + 1] ?? 0);
      const [s, c] = [sin(a), cos(a)];
      const t = i / (rows - 1);
      const w = wide(t);
      for (let k = 0; k <= cols; k++) {
        const u = (k / cols) * 2 - 1;
        const wave = cos(u * PI * folds) * fold * (0.35 + t * 0.65);
        const round = wrap ? wrap * (1 - cos((u * w) / wrap)) : 0;
        const zz = wrap ? wrap * sin((u * w) / wrap) : u * w;
        const low = i === rows - 1 ? hem * (1 - abs(u)) : 0;
        const edge = thick * (1 - abs(u) ** 4 * 0.7) * 0.5;
        // Forward of the sheet is (c, s) turned a quarter from the way it hangs, (s, -c).
        for (const [side, slot] of [[1, k], [-1, ring - 1 - k]] as const) {
          const off = wave + round + side * edge;
          pos.setXYZ(i * ring + slot, x + c * off + s * low, y + s * off - c * low, z + zz);
        }
      }
      x += s * len * 0.5;
      y -= c * len * 0.5;
      z += sin(tilt) * len * 0.5;
    }
    pos.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
  dispose(): void {
    this.geo.dispose();
  }
}
