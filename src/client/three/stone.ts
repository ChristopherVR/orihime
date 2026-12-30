import * as THREE from 'three';
import { dice, type V3 } from './toon.ts';

/**
 * Asteroids and ring ice. These are painted like the planets behind them, not inked like the ships in front: broken
 * shapes, worn craters, fine relief lit pixel by pixel, and a dark side that is properly dark.
 */

const { acos, exp, min, max, floor, sin, abs } = Math;
const fract = (x: number) => x - floor(x);
const hash = (x: number, y: number, z: number) => fract(sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [floor(x), floor(y), floor(z)];
  const [u, v, w] = [x - i, y - j, z - k].map((q) => q * q * (3 - 2 * q)) as [number, number, number];
  const at = (a: number, b: number, c: number) => hash(i + a, j + b, k + c);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}
/** Sharp-crested noise: where two worn faces meet there is a ridge. */
const ridge = (x: number, y: number, z: number) => 1 - abs(noise(x, y, z) * 2 - 1);

const cache = new Map<string, THREE.BufferGeometry>();
/** A broken lump about one unit across its middle. `fine` is how many times each face is cut. */
function lump(seed: number, fine: number, pitted: boolean): THREE.BufferGeometry {
  const work = carve(seed, fine, pitted);
  let result = work.next();
  while (!result.done) result = work.next();
  return result.value;
}

/** A level may need a rock immediately. The title can spread the same work over several frames. */
function* carve(seed: number, fine: number, pitted: boolean): Generator<void, THREE.BufferGeometry> {
  const key = `${seed}:${fine}:${pitted}`;
  const had = cache.get(key);
  if (had) return had;
  const d = dice(seed * 13 + 5);
  const dir = () => new THREE.Vector3(d() - 0.5, d() - 0.5, d() - 0.5).normalize();
  const long = dir().setY(d() * 0.3).normalize();
  const stretch = 0.3 + d() * 0.55;
  // Old collisions took slabs off it; the breaks have worn soft at the edges
  const breaks = Array.from({ length: 5 + floor(d() * 4) }, () => ({ n: dir(), at: 0.62 + d() * 0.3, soft: 0.08 + d() * 0.25 }));
  // Few big craters, many small: each is older or fresher than the last
  const pits = pitted ? Array.from({ length: fine > 15 ? 40 : 8 }, (_, i) => {
    const n = dir(), w = .05 + .5 * (d() * .6 + .4) / (1 + i * .45);
    return { n, w, age: d(), edge: Math.cos(2 * w) };
  }) : [];
  const o = d() * 40;
  const shape = (q: THREE.Vector3): [number, number] => {
    const along = q.dot(long);
    let f = 0.86 + stretch * along * along * (along > 0 ? 1 : 0.6);
    f += (noise(q.x * 1.5 + o, q.y * 1.5, q.z * 1.5) - 0.5) * 0.62;
    f += (ridge(q.x * 2.6 + o, q.y * 2.6 + 4, q.z * 2.6) - 0.62) * 0.2;
    for (const c of breaks) { const t = q.dot(c.n); if (t > 0.15) { const over = f * t - c.at; if (over > 0) f -= (over / t) * (1 - c.soft); } }
    let dust = 0;
    for (const p of pits) {
      const projection = q.dot(p.n);
      if (projection < p.edge) continue;
      const a = acos(min(1, projection)) / p.w;
      const deep = (1 - p.age * 0.65) * p.w;
      // Flat floor, steep wall, raised lip that feathers out
      f += (a < 1 ? -0.2 * (1 - max(0, (a - 0.45) / 0.55) ** 2) + 0.06 * max(0, (a - 0.8) / 0.2) : 0.06 * exp(-(a - 1) * 4.5)) * deep * 1.5;
      dust += a < 0.7 ? 0.5 * (1 - p.age) : a < 1.25 ? -0.3 * (1 - p.age) : 0;
    }
    f += (ridge(q.x * 6 + o, q.y * 6, q.z * 6) - 0.6) * 0.07 + (noise(q.x * 14, q.y * 14 + o, q.z * 14) - 0.5) * 0.045;
    return [f * 0.86, max(-1, min(1, dust))];
  };
  const g = new THREE.IcosahedronGeometry(1, fine);
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  const dust = new Float32Array(p.count);
  const seen = new Map<number, [THREE.Vector3, THREE.Vector3, number]>();
  const step = fine > 15 ? 0.035 : 0.12;
  for (let i = 0; i < p.count; i++) {
    if (i % 1536 === 0) {
      yield;
      const built = cache.get(key);
      if (built) return built;
    }
    const q = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
    const id = (Math.round(q.x * 4e3) + 5e3) * 1e8 + (Math.round(q.y * 4e3) + 5e3) * 1e4 + Math.round(q.z * 4e3) + 5e3;
    let hit = seen.get(id);
    if (!hit) {
      const [f, k] = shape(q);
      const at = q.clone().multiplyScalar(f);
      const u = new THREE.Vector3(0.31, 0.9, 0.2).cross(q).normalize();
      const w = q.clone().cross(u);
      const near = (t: THREE.Vector3) => { const m = q.clone().addScaledVector(t, step).normalize(); return m.multiplyScalar(shape(m)[0]).sub(at); };
      hit = [at, near(u).cross(near(w)).normalize(), k];
      seen.set(id, hit);
    }
    p.setXYZ(i, hit[0].x, hit[0].y, hit[0].z);
    n.setXYZ(i, hit[1].x, hit[1].y, hit[1].z);
    dust[i] = hit[2];
  }
  g.setAttribute('dust', new THREE.BufferAttribute(dust, 1));
  cache.set(key, g);
  return g;
}

/** A broken block of ice to be inked and lit like the things around it, about `r` across. */
export function chunk(seed: number, r: number): THREE.BufferGeometry {
  const g = lump(200 + seed, 9, false).clone();
  g.deleteAttribute('dust');
  return g.scale(r * 1.25, r * 0.75, r);
}

export interface Stone { dark: string; body: string; dust: string; /** Light thrown back from whatever is near: a planet, a nebula. */ bounce: string }
/** What the rocks are made of in each part of the sky. */
export const STONE = {
  ice: { dark: '#4b4a50', body: '#8d877f', dust: '#e6dac6', bounce: '#3a3350' },
  luna: { dark: '#3d3b40', body: '#75716f', dust: '#b9b3aa', bounce: '#1d2a4c' },
  storm: { dark: '#3a2a26', body: '#77584a', dust: '#c09a78', bounce: '#5a2a30' },
  rim: { dark: '#26262e', body: '#55545f', dust: '#9a98a2', bounce: '#14183a' },
  reef: { dark: '#223033', body: '#566461', dust: '#9fb0a0', bounce: '#0e4a4a' },
} satisfies Record<string, Stone>;

const NOISE = /* glsl */ `
  float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

function material(o: { fine: number; stone: Stone; sun: V3; many: boolean; haze: string; far: [number, number]; time: { value: number } }): THREE.ShaderMaterial {
  const c = (x: string) => ({ value: new THREE.Color(x) });
  return new THREE.ShaderMaterial({
    defines: { OCT: o.many ? 3 : 5, DEEP: o.many ? '0.5' : '0.5', ...(o.many ? { MANY: 1 } : {}) },
    uniforms: { uT: o.time, uDark: c(o.stone.dark), uBody: c(o.stone.body), uDust: c(o.stone.dust), uBounce: c(o.stone.bounce), uHaze: c(o.haze), uFar: { value: new THREE.Vector2(...o.far) }, uSun: { value: new THREE.Vector3(...o.sun).normalize() }, uFine: { value: o.fine } },
    vertexShader: /* glsl */ `
      attribute float dust; uniform float uT; uniform vec3 uSun; varying vec3 vP, vN, vSun, vEye; varying float vDust, vSeed, vDeep, vFine;
      void main() {
        vP = position; vN = normal; vDust = dust; vSeed = 0.5;
        vec3 p = position;
        mat4 at = modelMatrix;
        #ifdef MANY
          vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
          float a = vSeed * 6.28 + uT * (vSeed - 0.5) * 0.7; mat4 r = mat4(cos(a), 0, -sin(a), 0, 0, 1, 0, 0, sin(a), 0, cos(a), 0, 0, 0, 0, 1);
          at = modelMatrix * instanceMatrix * r;
        #endif
        vec4 w = at * vec4(p, 1.0);
        // Light it in the rock's own frame, where the relief lives
        float size = length(at[0].xyz);
        vSun = normalize(uSun * mat3(at));
        vEye = (cameraPosition - w.xyz) * mat3(at) / (size * size);
        vFine = clamp(size / 26.0, 0.8, 4.0);
        vec4 m = viewMatrix * w;
        vDeep = -m.z;
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uDark, uBody, uDust, uBounce, uHaze; uniform vec2 uFar; uniform float uFine;
      varying vec3 vP, vN, vSun, vEye; varying float vDust, vSeed, vDeep, vFine;
      ${NOISE}
      float relief(vec3 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < OCT; i++) { float v = n3(p); s += a * (i == 1 ? 1.0 - abs(v * 2.0 - 1.0) : v); p = p * 2.3 + 7.1; a *= 0.52; }
        return s;
      }
      void main() {
        float fine = uFine${o.many ? ' * vFine' : ''};
        vec3 q = vP * fine + vSeed * 31.0, up = normalize(vN);
        float h = relief(q);
        const float E = 0.09;
        vec3 slope = vec3(relief(q + vec3(E, 0, 0)), relief(q + vec3(0, E, 0)), relief(q + vec3(0, 0, E))) - h;
        slope = (slope - up * dot(slope, up)) / E;
        vec3 n = normalize(up - slope * DEEP);
        float l = dot(n, vSun), broad = dot(up, vSun);
        // Sunlight in vacuum: full almost at once, then gone, with only the grazing edge in between
        float sun = smoothstep(-0.02, 0.62, l) * smoothstep(-0.16, 0.1, broad);
        float grime = n3(vP * 2.1 + vSeed * 17.0) * 0.6 + n3(vP * 5.3) * 0.4;
        vec3 c = mix(uDark, uBody, smoothstep(0.25, 0.7, h * 0.55 + grime * 0.6));
        c = mix(c, uDust, clamp(smoothstep(0.52, 0.8, grime) * 0.5 + vDust * 0.45 + smoothstep(0.6, 0.85, h) * 0.3, 0.0, 0.85));
        c *= 0.82 + vSeed * 0.36;
        float hollow = 0.55 + 0.45 * smoothstep(0.2, 0.6, h);
        vec3 eye = normalize(vEye);
        float back = max(0.0, dot(n, -vSun)) * 0.55 + 0.25;
        vec3 lit = c * (vec3(1.55, 1.36, 1.12) * sun + uBounce * back * 0.9 * hollow + vec3(0.012, 0.013, 0.022));
        // The sun catching the far edge
        lit += c * vec3(1.0, 0.85, 0.65) * pow(1.0 - max(0.0, dot(up, eye)), 4.0) * smoothstep(0.0, 0.5, broad) * 0.7;
        gl_FragColor = vec4(mix(lit, uHaze, smoothstep(uFar.x, uFar.y, vDeep) * 0.8), 1.0);
      }`,
  });
}

const still = { value: 0 };
/** Shaping a big rock takes a moment, so there are four, turned to show different faces. */
const BIG = 4;
const shapeOf = (seed: number, r: number) => (r > 70 ? lump(seed % BIG, 20, true) : lump(10 + (seed % 5), 9, true));
/** Use short slices of spare time to get the ice and asteroids ready before Saturn. */
export function warmStone(compile: (all: THREE.Object3D[]) => void): void {
  function* shapes() {
    for (let i = 0; i < BIG; i++) yield* carve(i, 20, true);
    for (let i = 0; i < 5; i++) yield* carve(10 + i, 9, true);
    for (let i = 1; i <= 8; i++) yield* carve(100 + i, i > 4 ? 9 : 2, i > 4);
  }
  const work = shapes();
  const schedule = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 500 });
    else setTimeout(go, 20);
  };
  function go(deadline?: IdleDeadline) {
    const until = performance.now() + min(5, deadline ? deadline.timeRemaining() : 4);
    do {
      if (work.next().done) return compile([asteroid(0, 100), iceField(8, [9, 9, 9], [0, 0, 0], 1).root]);
    } while (performance.now() + 1.5 < until);
    schedule();
  }
  schedule();
}
/** One asteroid of radius `r`. */
export function asteroid(seed: number, r: number, o: { stone?: Stone; sun?: V3 } = {}): THREE.Mesh {
  const m = new THREE.Mesh(shapeOf(seed, r), material({ fine: 5 + r * 0.02, stone: o.stone ?? STONE.luna, sun: o.sun ?? [-0.74, 0.34, -0.5], many: false, haze: '#000000', far: [1e6, 2e6], time: still }));
  m.scale.setScalar(r);
  m.rotation.set((seed * 0.7) % 0.6 - 0.3, seed * 2.4, 0);
  m.castShadow = true;
  return m;
}

export interface IceField { root: THREE.Group; tick: (t: number) => void; dispose: () => void }
export interface Drift { seed?: number; big?: number; keep?: (x: number, y: number, z: number, r: number) => boolean; stone?: Stone; haze?: string; far?: [number, number]; sun?: V3 }
/**
 * `n` pieces scattered through a box centred on `at`. `size` is the common size; a few are far larger.
 * `keep` can refuse a spot, to leave a lane clear.
 */
export function iceField(n: number, box: V3, at: V3, size: number, o: Drift = {}): IceField {
  const root = new THREE.Group();
  const d = dice(o.seed ?? 5);
  const time = { value: 0 };
  const mat = material({ fine: 3.4, stone: o.stone ?? STONE.ice, sun: o.sun ?? [-0.72, 0.5, -0.48], many: true, haze: o.haze ?? '#0c1024', far: o.far ?? [1500, 2600], time });
  // Crumbs are cut coarsely; anything big enough to look at gets a proper shape
  const kinds = [1, 2, 3, 4].map((k) => lump(100 + k, 2, false)).concat([5, 6, 7, 8].map((k) => lump(100 + k, 9, true)));
  const spots: THREE.Matrix4[][] = kinds.map(() => []);
  for (let i = 0, tries = 0; i < n && tries < n * 4; tries++) {
    const r = size * (d() ** 3 * 2.4 + 0.25) * (d() < (o.big ?? 0.02) ? 2.5 + d() * 2.5 : 1);
    const [x, y, z] = [at[0] + (d() - 0.5) * box[0], at[1] + (d() - 0.5) * box[1], at[2] + (d() - 0.5) * box[2]];
    if (o.keep && !o.keep(x, y, z, r)) continue;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((d() - 0.5) * 1.2, d() * 6, (d() - 0.5) * 1.2)), new THREE.Vector3(r, r, r));
    spots[(i % 4) + (r > size * 1.7 ? 4 : 0)]!.push(m);
    i++;
  }
  kinds.forEach((g, i) => {
    const m = new THREE.InstancedMesh(g, mat, spots[i]!.length);
    spots[i]!.forEach((q, j) => m.setMatrixAt(j, q));
    m.frustumCulled = false;
    root.add(m);
  });
  return { root, tick: (t) => void (time.value = t), dispose: () => { mat.dispose(); root.children.forEach((c) => (c as THREE.InstancedMesh).dispose()); } };
}
