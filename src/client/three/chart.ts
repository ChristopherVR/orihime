import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { MISSIONS, STAGES, unlocked, type StageId } from '../../sim/stages.ts';
import type { Campaign } from '../../sim/types.ts';
import { WORLDS } from '../art/sky.ts';
import { world, type World } from '../art/worlds.ts';
import { touchy } from '../touch.ts';
import type { Screen } from './screen.ts';
import { VESSELS, orihime, rock, wreck, type Craft3 } from './ships.ts';
import { dice, glowSprite } from './toon.ts';

const { PI, sin, cos, hypot, min, max, atan2 } = Math;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * The plotting table: the voyage at three sizes, each with its own scene, and a camera that flies
 * between them. Planets are the painted spheres of `art/worlds.ts` on cards that always face you,
 * turned so their bright side is toward the sun. Nothing here runs unless `draw` is called.
 */
export type Scale = 'sol' | 'near' | 'galaxy';
export const SCALES: Scale[] = ['sol', 'near', 'galaxy'];

interface Place {
  scale: Scale;
  at: THREE.Vector3;
  /** Size of the thing itself, which decides how close the camera comes. */
  r: number;
  /** Where the camera stands when it looks: turn around the thing, and height. */
  yaw?: number;
  pitch?: number;
}
const polar = (r: number, a: number, y = 0) => V(cos(a) * r, y, sin(a) * r);
const EARTH = polar(205, 2.25);
const MARS = polar(318, 0.72);
const JUPITER = polar(470, 3.62);
const SATURN = polar(660, 5.35);
const PLUTO = polar(900, 2.86, 90);

const PLACES: Record<StageId, Place> = {
  orihime: { scale: 'sol', at: EARTH, r: 21 },
  harbor: { scale: 'sol', at: EARTH, r: 21 },
  moon: { scale: 'sol', at: EARTH.clone().add(V(-52, 9, -8)), r: 7.5 },
  mars: { scale: 'sol', at: MARS, r: 15 },
  box: { scale: 'sol', at: MARS.clone().add(V(20, 7, 8)), r: 3, yaw: 0.75, pitch: 0.1 },
  jupiter: { scale: 'sol', at: JUPITER, r: 54 },
  penelope: { scale: 'sol', at: JUPITER.clone().add(V(-14, -14, 66)), r: 8, yaw: -0.12, pitch: 0.02 },
  saturn: { scale: 'sol', at: SATURN, r: 43 },
  nightforge: { scale: 'sol', at: PLUTO, r: 13 },
  reef: { scale: 'near', at: V(-120, 40, 40), r: 42, yaw: 0.35, pitch: 0.2 },
  kharis: { scale: 'near', at: V(360, -36, -120), r: 30 },
  choir: { scale: 'galaxy', at: V(-60, 14, 500), r: 62, yaw: -0.3, pitch: 0.22 },
  vault: { scale: 'galaxy', at: V(210, 50, 560), r: 11, yaw: 0.5, pitch: 0.12 },
  gate: { scale: 'galaxy', at: V(690, 60, 560), r: 46, yaw: 0.72, pitch: 0.1 },
};
/** Where Earth's sun is on the two wider charts, and where the road leaves this one. */
const SOL: Record<Scale, THREE.Vector3> = { sol: V(0, 0, 0), near: V(-460, 0, 150), galaxy: V(-270, 6, 400) };
const EXIT: Record<Scale, THREE.Vector3> = { sol: V(-1500, 330, 160), near: V(980, 210, -330), galaxy: V(1190, 470, -900) };
const ANDROMEDA = EXIT.galaxy;
/** Each chart whole: what the camera looks at, from where. */
const WHOLE: Record<Scale, { at: THREE.Vector3; dist: number; yaw: number; pitch: number }> = {
  sol: { at: V(-60, 0, -40), dist: 2500, yaw: 0.12, pitch: 0.5 },
  near: { at: V(-10, 0, 0), dist: 1950, yaw: 0.1, pitch: 0.42 },
  galaxy: { at: V(170, 70, 0), dist: 3650, yaw: 0.02, pitch: 0.6 },
};

const placeAt = (id: StageId, s: Scale): THREE.Vector3 => {
  const p = PLACES[id];
  if (p.scale === s) return p.at;
  return SCALES.indexOf(p.scale) > SCALES.indexOf(s) ? EXIT[s] : SOL[s];
};

// ---------------------------------------------------------------- parts

/** Light angle painted into every planet, so its card can be turned to agree with the sun. */
const PAINTED = -2.75;
const painted = new Map<string, THREE.CanvasTexture>();
function planetTexture(name: keyof typeof WORLDS, size: number): THREE.CanvasTexture {
  const key = `${name}:${size}`;
  let t = painted.get(key);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    world(c.getContext('2d')!, size / 2, size / 2, size * 0.4, { ...(WORLDS[name] as World), light: PAINTED, full: 0.5, dim: 0.96 });
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    painted.set(key, t);
  }
  return t;
}
interface Globe { name: keyof typeof WORLDS; at: THREE.Vector3; sun: THREE.Vector3; card: THREE.Sprite; stand: THREE.Mesh; size: number }

const NOISE = /* glsl */ `
float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return vn(p) * .5 + vn(p * 2.03 + 7.) * .27 + vn(p * 4.1 + 3.) * .15 + vn(p * 8.3 + 1.) * .08; }`;

/** The dark all round: painted cloud, and nothing in it that could be mistaken for a place. */
function dome(a: string, b: string, base: string): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(base) } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); gl_Position = p; }',
    fragmentShader: `varying vec3 vP; uniform vec3 uA, uB, uC; ${NOISE}
      void main() { vec3 q = normalize(vP); float n = fbm(q * 2.2 + fbm(q * 3.1) * 1.6), m = fbm(q * 3.4 + 11.);
        vec3 c = uC + uA * smoothstep(.42, .8, n) + uB * smoothstep(.5, .85, m) * .8;
        c *= 1. - .55 * smoothstep(.5, .72, fbm(q * 5. + 4.));
        gl_FragColor = vec4(c, 1.); }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = -20;
  return m;
}

/** Points that keep their size in the world, up to a limit, and thin out before they fill the screen. */
function dust(n: number, put: (i: number) => { at: [number, number, number]; size: number; color: THREE.Color; a: number }, o: { soft?: number; dark?: boolean; least?: number; most?: number; order?: number } = {}): THREE.Points {
  const [p, s, c] = [new Float32Array(n * 3), new Float32Array(n), new Float32Array(n * 4)];
  for (let i = 0; i < n; i++) {
    const d = put(i);
    p.set(d.at, i * 3);
    s[i] = d.size;
    c.set([d.color.r, d.color.g, d.color.b, d.a], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(s, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(c, 4));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: o.dark ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uPx: PX, uLeast: { value: o.least ?? 0 }, uMost: { value: o.most ?? 200 }, uSoft: { value: o.soft ?? 1.6 } },
    vertexShader: `attribute float aSize; attribute vec4 aColor; varying vec4 vC; uniform float uPx, uLeast, uMost;
      void main() { vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; float s = aSize * uPx / max(1., -m.z);
        vC = aColor; vC.a *= smoothstep(uMost, uMost * .45, s) * min(1., s / max(uLeast, .01) + .35);
        gl_PointSize = clamp(s, uLeast, uMost); }`,
    fragmentShader: `varying vec4 vC; uniform float uSoft;
      void main() { float d = length(gl_PointCoord - .5) * 2.; float k = pow(max(0., 1. - d), uSoft); if (k * vC.a < .003) discard; gl_FragColor = vec4(vC.rgb, k * vC.a); }`,
  }));
  pts.frustumCulled = false;
  pts.renderOrder = o.order ?? 0;
  return pts;
}
/** Screen pixels per unit at a distance of one, shared by all points. */
const PX = { value: 1000 };

/** Far stars, the same all round. */
function heavens(seed: number, n: number): THREE.Points {
  const d = dice(seed);
  const tint = ['#ffffff', '#cfe0ff', '#ffe2bc', '#ffc9a8', '#b8ccff'].map((c) => new THREE.Color(c));
  return dust(n, () => {
    const [u, a] = [d() * 2 - 1, d() * PI * 2];
    const q = Math.sqrt(1 - u * u);
    const big = d() ** 9;
    return { at: [q * cos(a) * 26000, u * 26000, q * sin(a) * 26000], size: 30 + big * 120, color: tint[Math.floor(d() * 5)]!, a: 0.4 + d() * 0.5 + big * 0.3 };
  }, { least: 2, most: 22, soft: 1.1, order: -10 });
}

/** The table itself: rings and spokes that light up near what matters and fade before the edge. */
function table(r: number, ring: number, centre: THREE.Vector3, tint: string): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uR: { value: r }, uRing: { value: ring }, uC: { value: new THREE.Color(tint) }, uSpin: SPIN, uK: TABLE },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uR, uRing, uSpin, uK; uniform vec3 uC;
      float line(float x, float w) { float f = fwidth(x); return (1. - smoothstep(0., f * w + 1e-4, abs(fract(x - .5) - .5))) * smoothstep(.5, .16, f); }
      void main() { float l = length(vP), a = atan(vP.y, vP.x) / 6.2831853;
        float k = line(l / uRing, 1.1) * .5 + line(l / uRing / 5., 1.6) * .6 + line(a * 24., 1.1) * .32 * smoothstep(uRing * .4, uRing, l);
        float tick = line(a * 180., 1.2) * step(abs(l / uRing / 5. - floor(l / uRing / 5. + .5)), .008) * .9;
        float f = fract(a - uSpin), sweep = pow(f, 9.) * smoothstep(1., .985, f) * .1;
        float fade = smoothstep(uR, uR * .3, l);
        gl_FragColor = vec4(uC, ((k + tick) * fade * .3 + sweep * fade * .5) * uK); }`,
  }));
  m.position.copy(centre);
  m.renderOrder = -5;
  return m;
}
const SPIN = { value: 0 };
/** How strongly the table shows: it steps back when you are looking at one world. */
const TABLE = { value: 1 };

function ink(points: THREE.Vector3[], color: string, k: number, width: number, dashed = false, a = 1): Line2 {
  const g = new LineGeometry();
  g.setPositions(points.flatMap((p) => [p.x, p.y, p.z]));
  const l = new Line2(g, new LineMaterial({ color: new THREE.Color(color).multiplyScalar(k), linewidth: width, dashed, transparent: true, opacity: a, depthWrite: false, dashSize: 10, gapSize: 6 }));
  l.computeLineDistances();
  l.frustumCulled = false;
  l.renderOrder = 6;
  return l;
}
const circle = (r: number, y = 0, n = 160) => Array.from({ length: n + 1 }, (_, i) => polar(r, (i / n) * PI * 2, y));
/** One stitch of the voyage: up off the cloth and down again, clear of the worlds at each end. */
function arc(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number): THREE.Vector3[] {
  const len = a.distanceTo(b);
  const mid = a.clone().add(b).multiplyScalar(0.5).add(V(0, len * 0.3, 0));
  const all = Array.from({ length: 65 }, (_, i) => new THREE.QuadraticBezierCurve3(a, mid, b).getPoint(i / 64));
  const cut = all.filter((p) => p.distanceTo(a) > ra * 1.25 && p.distanceTo(b) > rb * 1.25);
  return cut.length > 2 ? cut : all;
}

let puffs: THREE.CanvasTexture | null = null;
/** A torn scrap of nebula. */
function puff(): THREE.CanvasTexture {
  if (puffs) return puffs;
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const g = c.getContext('2d')!;
  const im = g.createImageData(192, 192);
  const d = dice(4);
  const grid = Array.from({ length: 5 }, (_, o) => Array.from({ length: (4 << o) ** 2 + 1 }, () => d()));
  const at = (o: number, x: number, y: number) => { const n = 4 << o; return grid[o]![(((y % n) + n) % n) * n + (((x % n) + n) % n)]!; };
  const n2 = (o: number, x: number, y: number) => {
    const n = 4 << o; const [X, Y] = [x * n, y * n]; const [i, j] = [Math.floor(X), Math.floor(Y)];
    const s = (t: number) => t * t * (3 - 2 * t); const [u, v] = [s(X - i), s(Y - j)];
    return (at(o, i, j) * (1 - u) + at(o, i + 1, j) * u) * (1 - v) + (at(o, i, j + 1) * (1 - u) + at(o, i + 1, j + 1) * u) * v;
  };
  for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) {
    const [u, v] = [x / 192, y / 192];
    let n = 0;
    for (let o = 0; o < 5; o++) n += n2(o, u, v) / 2 ** (o + 1);
    const l = hypot(u - 0.5, v - 0.5) * 2;
    const k = max(0, 1 - l) ** 1.1 * max(0, min(1, (n - 0.3) * 3.4));
    const i = (y * 192 + x) * 4;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
    im.data[i + 3] = k * 255;
  }
  g.putImageData(im, 0, 0);
  return (puffs = new THREE.CanvasTexture(c));
}
function scrap(color: string, k: number, size: number, at: THREE.Vector3, a: number, turn: number, dark = false): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: new THREE.Color(color).multiplyScalar(k), opacity: a, rotation: turn, transparent: true, depthWrite: false, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  s.position.copy(at);
  s.renderOrder = dark ? 4 : 3;
  return s;
}

/** A spiral galaxy: old gold middle, young blue arms, rose knots of new stars, and dust along the inside of each arm. */
function spiral(R: number, n: number, seed: number, warm = 1): THREE.Group {
  const g = new THREE.Group();
  const d = dice(seed);
  const bell = () => (d() + d() + d() + d() - 2) / 1.15;
  const along = (r: number, arm: number) => Math.log(max(r, R * 0.07) / (R * 0.07)) * 2.15 + arm * PI;
  const [core, mid, young, rose, pale] = ['#ffd9a0', '#ffc9a4', '#8fb4ff', '#ff6f9c', '#dfe9ff'].map((c) => new THREE.Color(c));
  const place = (spread: number, r = R * (0.06 + 0.94 * d() ** 0.75)) => {
    const arm = Math.floor(d() * 2) + (d() < 0.28 ? 0.5 : 0);
    const a = along(r, arm) + bell() * spread * (0.55 + (0.35 * R) / (r + R * 0.12));
    return { r, a, y: bell() * R * 0.018 * (1 + 2 * Math.exp(-r / (R * 0.12))) };
  };
  const tone = (r: number) => { const k = min(1, r / R); return k < 0.3 ? core!.clone().lerp(mid!, k / 0.3) : mid!.clone().lerp(young!, min(1, (k - 0.3) / 0.35)); };
  // Haze first, then stars, then dust over both
  g.add(dust(Math.round(n * 0.05), () => { const p = place(0.27); return { at: [cos(p.a) * p.r, p.y, sin(p.a) * p.r], size: R * (0.06 + d() ** 2 * 0.2), color: (d() < 0.12 ? rose!.clone() : tone(p.r)).multiplyScalar(0.8 * warm), a: (0.025 + 0.05 * d() ** 2) * smooth(R * 1.05, R * 0.55, p.r) }; }, { soft: 1.5, most: touchy ? 260 : 520, order: 1 }));
  g.add(dust(n, (i) => {
    if (i < n * 0.2) { const [r, a, u] = [R * 0.16 * Math.abs(bell()) + 1, d() * PI * 2, bell()]; return { at: [cos(a) * r, u * R * 0.045 * Math.exp(-r / (R * 0.15)), sin(a) * r], size: R * 0.0035, color: core!, a: 0.5 }; }
    const loose = d() < 0.3;
    const p = loose ? { r: R * Math.sqrt(d()), a: d() * 7, y: bell() * R * 0.02 } : place(0.17);
    const birth = !loose && p.r > R * 0.25 && d() < 0.05;
    const bright = d() ** 10;
    return { at: [cos(p.a) * p.r, p.y, sin(p.a) * p.r], size: R * (birth ? 0.01 : 0.0032 + bright * 0.009), color: birth ? rose! : d() < 0.2 ? pale! : tone(p.r), a: (loose ? 0.3 : 0.55) * (birth ? 0.75 : 1) * (0.5 + 0.5 * d() + bright) * smooth(R * 1.02, R * 0.7, p.r) };
  }, { least: 1.1, most: 34, soft: 1.5, order: 2 }));
  g.add(dust(Math.round(n * 0.07), () => {
    const r = R * (0.1 + d() * 0.72);
    const arm = Math.floor(d() * 2);
    const spur = d() < 0.3 ? d() * 0.5 : 0;
    const a = along(r + spur * R * 0.1, arm) - 0.17 + bell() * 0.12 + spur;
    return { at: [cos(a) * r, bell() * R * 0.008 + R * 0.006, sin(a) * r], size: R * (0.018 + d() ** 2 * 0.055), color: new THREE.Color('#150a12'), a: (0.12 + d() * 0.3) * smooth(R, R * 0.45, r) };
  }, { dark: true, soft: 1.3, most: touchy ? 220 : 420, order: 3 }));
  const [heart, halo] = [glowSprite('#ffe2b0', R * 0.42, 1.25), glowSprite('#ffb27a', R * 1.25, 0.3)];
  heart.renderOrder = halo.renderOrder = 1;
  g.add(halo, heart);
  return g;
}
const smooth = (a: number, b: number, x: number) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The sun with the Pall wound round it: light only through the gaps in the weave. */
function sun(r: number): { root: THREE.Group; turn: (t: number) => void } {
  const root = new THREE.Group();
  const halo = glowSprite('#ff8a4a', r * 7.5, 0.5);
  const heart = glowSprite('#ffd9a0', r * 3.4, 1.5);
  halo.renderOrder = heart.renderOrder = -2;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf90').multiplyScalar(1.7) }));
  const mats = [1, 1.13, 1.3].map((s, i) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uS: { value: i * 5.3 }, uFar: { value: s } },
    vertexShader: 'varying vec3 vP; varying float vE; void main() { vP = normalize(position); vec3 n = normalize(normalMatrix * normal); vE = abs(n.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; varying float vE; uniform float uT, uS, uFar; ${NOISE}
      void main() { vec3 q = vP; float lean = q.y * 1.7 + q.x * .5; float w = vn(vec3(q.xz * 1.7, lean + uS) + uT * .03) + vn(q * 4. + uS) * .22;
        float th = abs(fract(lean * 2.1 + w * 1.7 + uS + uT * .02) - .5) * 2., f = fwidth(lean) * 5.;
        float a = smoothstep(.34 - f, .5 + f, th) * smoothstep(.0, .3, vE);
        vec3 c = mix(vec3(.02, .008, .05), vec3(.62, .16, .05), smoothstep(.62, .36, th) * .9);
        gl_FragColor = vec4(c, a * (1.18 - (uFar - 1.) * 1.4)); }`,
  }));
  const shells = mats.map((m, i) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r * [1, 1.13, 1.3][i]!, 48, 32), m); s.renderOrder = 1 + i * 0.1; s.rotation.z = i * 0.7; return s; });
  root.add(halo, heart, ball, ...shells);
  return { root, turn: (t) => shells.forEach((s, i) => { s.rotation.y = t * 0.05 * (i % 2 ? -1 : 1); mats[i]!.uniforms.uT!.value = t; }) };
}

// ---------------------------------------------------------------- the chart

export interface Pin { id: StageId | 'sol' | 'andromeda' | 'pall'; x: number; y: number; r: number; on: boolean }
interface Eye { at: THREE.Vector3; dist: number; yaw: number; pitch: number }
interface Flight { from: Eye; to: Eye; k: number; len: number; next?: { scale: Scale; from: Eye; to: Eye } }
interface Layer { scene: THREE.Scene; key: THREE.DirectionalLight; road: THREE.Group; things: Map<StageId, THREE.Object3D>; tick: (t: number) => void }

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const near = (a: number, b: number) => a + Math.atan2(sin(b - a), cos(b - a));

export class Chart {
  scale: Scale = 'sol';
  /** Screen edges covered by panels, so the subject sits in the middle of what is left. */
  inset = { left: 0, right: 0, top: 0, bottom: 0 };
  readonly pins: Pin[] = [];
  /** No long flights and no idle drift. */
  calm = false;
  private readonly screen: Screen;
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 1, 60000);
  private readonly layers = {} as Record<Scale, Layer>;
  private globes: Globe[] = [];
  private ship: Craft3 | null = null;
  private here: StageId = 'harbor';
  private picked: StageId | null = null;
  private eye: Eye = { ...WHOLE.sol, at: WHOLE.sol.at.clone() };
  private flight: Flight | null = null;
  private drift = 0;
  private shift = new THREE.Vector2();
  private t = 0;
  private wide = true;
  private roadSign = '';
  /** The scale changed by itself: somebody zoomed through the edge of a chart. */
  onScale: (s: Scale) => void = () => {};

  constructor(screen: Screen) {
    this.screen = screen;
  }

  private layer(s: Scale): Layer {
    return (this.layers[s] ??= { sol: () => this.buildSol(), near: () => this.buildNear(), galaxy: () => this.buildGalaxy() }[s]());
  }
  private blank(a: string, b: string, base: string, seed: number): Layer {
    const scene = new THREE.Scene();
    const key = new THREE.DirectionalLight('#fff0dc', 2.4);
    const road = new THREE.Group();
    scene.add(dome(a, b, base), heavens(seed, touchy ? 1600 : 4200), key, key.target, new THREE.HemisphereLight('#90a8ff', '#3a2450', 0.95), road);
    return { scene, key, road, things: new Map(), tick: () => {} };
  }
  private globe(l: Layer, name: keyof typeof WORLDS, at: THREE.Vector3, r: number, lit: THREE.Vector3): void {
    const card = new THREE.Sprite(new THREE.SpriteMaterial({ map: planetTexture(name, 384), transparent: true, depthWrite: false, toneMapped: false }));
    card.position.copy(at);
    card.scale.setScalar(r * 2.5);
    card.renderOrder = 4;
    // An unseen disc just behind the card, so rings and threads pass in front of a world on one side and behind it on the other
    const stand = new THREE.Mesh(new THREE.CircleGeometry(r * 0.99, 48), new THREE.MeshBasicMaterial({ colorWrite: false }));
    stand.position.copy(at);
    stand.renderOrder = -4;
    l.scene.add(stand, card);
    this.globes.push({ name, at, sun: lit, card, stand, size: 384 });
  }

  private buildSol(): Layer {
    const l = this.blank('#10244e', '#2a1440', '#02040c', 3);
    const star = sun(44);
    l.scene.add(star.root, table(1500, 100, V(0, 0, 0), '#7fc8ff'));
    const none = V(0, 0, 0);
    const orbit = (r: number, a = 0.3) => ink(circle(r), '#8fd0ff', 1, 1.3, false, a);
    for (const r of [96, 146]) l.scene.add(orbit(r, 0.16));
    for (const p of [EARTH, MARS, JUPITER, SATURN]) l.scene.add(orbit(hypot(p.x, p.z)));
    const far = ink(circle(hypot(PLUTO.x, PLUTO.z)), '#b79aff', 1, 1.3, false, 0.3);
    // The outermost road leans, so it passes through its world
    const flat = hypot(PLUTO.x, PLUTO.z);
    (far.geometry as LineGeometry).setPositions(circle(flat).flatMap((p) => [p.x, (90 * (p.x * PLUTO.x + p.z * PLUTO.z)) / (flat * flat), p.z]));
    l.scene.add(far);
    this.globe(l, 'mars', polar(96, 4.4), 5, none);
    this.globe(l, 'kharis', polar(146, 5.6), 9, none);
    this.globe(l, 'earth', EARTH, 21, none);
    this.globe(l, 'moon', PLACES.moon.at, 7.5, none);
    this.globe(l, 'mars', MARS, 15, none);
    this.globe(l, 'jupiter', JUPITER, 54, none);
    this.globe(l, 'saturn', SATURN, 43, none);
    this.globe(l, 'forge', PLUTO, 13, none);
    l.scene.add(ink(circle(58).map((p) => p.add(EARTH)), '#cfe6ff', 1, 1, false, 0.22));
    // Saturn's rings, with their gaps, and the planet's shadow lying across them
    const ring = new THREE.Mesh(new THREE.RingGeometry(54, 106, 160, 1), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uSun: { value: V(0, 0, 0) } },
      vertexShader: 'varying float vR; varying vec3 vQ; void main() { vR = length(position.xy); vQ = mat3(modelMatrix) * position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float vR; varying vec3 vQ; uniform vec3 uSun; ${NOISE}
        void main() { float k = (vR - 54.) / 52.; float b = vn(vec3(k * 34., 1., 2.)) * .6 + vn(vec3(k * 90., 4., 2.)) * .4;
          float a = smoothstep(0., .06, k) * smoothstep(1., .95, k) * (.35 + b * .75); a *= 1. - .9 * smoothstep(.028, .012, abs(k - .66)); a *= k < .2 ? .5 : 1.;
          vec3 s = normalize(uSun); float back = -dot(vQ, s); float off = length(vQ + s * back); float sh = back > 0. ? smoothstep(41., 44.5, off) : 1.;
          vec3 c = mix(vec3(.55, .36, .24), vec3(1., .84, .62), smoothstep(.25, .75, b)); gl_FragColor = vec4(c * mix(.12, 1., sh), a); }`,
    }));
    (ring.material as THREE.ShaderMaterial).uniforms.uSun!.value.copy(SATURN).negate();
    ring.position.copy(SATURN);
    ring.rotation.set(-PI / 2 + 0.42, 0.2, 0);
    ring.renderOrder = 5;
    l.scene.add(ring);
    // The belt
    const d = dice(8);
    l.scene.add(dust(touchy ? 900 : 1900, () => { const [r, a] = [388 + (d() + d() - 1) * 34, d() * PI * 2]; return { at: [cos(a) * r, (d() - 0.5) * 16, sin(a) * r], size: 1.2 + d() * 2.6, color: new THREE.Color(['#d8b896', '#9aa6c4', '#c8c4d4'][Math.floor(d() * 3)]!), a: 0.5 * d() + 0.12 }; }, { least: 1, most: 20, soft: 0.8, order: 2 }));
    // The Sewing Box, small and gold beside Mars; the liner in Jupiter's storm
    const box = new THREE.Group();
    const part = (to: THREE.Object3D, g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color, emissive: color, emissiveIntensity: 0.16 }));
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 35), new THREE.LineBasicMaterial({ color: '#1a0c08' })));
      m.position.set(x, y, z);
      to.add(m);
      return m;
    };
    const slab = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    part(box, slab(3.4, 1.3, 2.3), '#a83a2c', 0, -0.4, 0);
    for (const y of [-1.02, 0.22]) part(box, slab(3.56, 0.16, 2.46), '#ffc46a', 0, y, 0);
    for (const x of [-1.62, 1.62]) for (const z of [-1.07, 1.07]) { part(box, slab(0.3, 1.2, 0.3), '#e09a3e', x, -0.4, z); part(box, new THREE.SphereGeometry(0.2, 10, 8), '#ffc46a', x, -1.24, z); }
    for (const z of [-1.17, 1.17]) part(box, new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16).rotateX(PI / 2), '#ffc46a', 0, -0.4, z);
    // Lid thrown open, and the drum turning inside
    const lid = new THREE.Group();
    part(lid, slab(3.4, 0.3, 2.3), '#a83a2c', 0, 0.2, 1.15);
    part(lid, slab(3.0, 0.06, 1.9), '#f4d9a0', 0, 0.03, 1.15);
    part(lid, slab(3.56, 0.12, 2.46), '#ffc46a', 0, 0.38, 1.15);
    lid.position.set(0, 0.32, -1.15);
    lid.rotation.x = -1.9;
    const drum = part(box, new THREE.CylinderGeometry(0.42, 0.42, 2.5, 14).rotateZ(PI / 2), '#ffd88a', 0, 0.42, 0.1);
    for (let i = 0; i < 22; i++) { const a = i * 2.4; part(drum, slab(0.08, 0.1, 0.08), '#8a4a20', -1.1 + i * 0.1, cos(a) * 0.44, sin(a) * 0.44); }
    part(box, new THREE.CylinderGeometry(0.06, 0.06, 0.7, 8).rotateZ(PI / 2), '#e6e0d0', 2.05, -0.3, 0);
    part(box, slab(0.12, 0.8, 0.12), '#e6e0d0', 2.36, -0.62, 0);
    part(box, new THREE.SphereGeometry(0.17, 10, 8), '#ff5238', 2.5, -1, 0);
    box.add(lid, glowSprite('#ffc46a', 8, 0.35));
    box.position.copy(PLACES.box.at);
    const liner = wreck(3);
    liner.scale.setScalar(0.075);
    const lamp = new THREE.Group();
    lamp.add(liner, glowSprite('#ffe0a0', 5, 1.4));
    lamp.position.copy(PLACES.penelope.at);
    // Where the last fleet fell
    const fallen = new THREE.Group();
    for (let i = 0; i < 6; i++) { const w = wreck(i); w.scale.setScalar(0.045 + (i % 3) * 0.012); w.position.set(66 + i * 7, 14 + sin(i * 2) * 7, 34 - i * 11); w.rotation.set(i, i * 2, 0); fallen.add(w); }
    fallen.position.copy(SATURN);
    l.scene.add(box, lamp, fallen);
    l.things.set('box', box).set('penelope', lamp);
    l.tick = (t) => { star.turn(t); box.rotation.y = 0.75 + sin(t * 0.5) * 0.5; box.rotation.x = 0.28; drum.rotation.x = t * 1.4; lamp.rotation.y = 0.5 + t * 0.06; };
    return l;
  }

  private buildNear(): Layer {
    const l = this.blank('#0c2a4c', '#301634', '#02040b', 21);
    const [sol, d] = [SOL.near, dice(31)];
    l.scene.add(table(1500, 100, sol, '#7fc8ff'));
    const star = sun(9);
    star.root.position.copy(sol);
    l.scene.add(star.root);
    // Neighbours, each hung from the table by a thread so its height can be read
    const tints = ['#ffd9b0', '#bcd2ff', '#fff1dc', '#ff9c70', '#9fc0ff'];
    const stars = Array.from({ length: 120 }, () => { const r = 120 + d() ** 0.7 * 1050; return { p: polar(r, d() * PI * 2, (d() - 0.5) * 300 * (0.4 + r / 1400)).add(sol), c: tints[Math.floor(d() * 5)]!, s: d() }; })
      .filter((s) => s.p.distanceTo(PLACES.reef.at) > 90 && s.p.distanceTo(PLACES.kharis.at) > 110);
    for (const s of stars.slice(0, 46)) l.scene.add(ink([s.p, V(s.p.x, 0, s.p.z)], '#8fd0ff', 1, 1, false, 0.13));
    l.scene.add(dust(stars.length * 2, (i) => { const s = stars[i >> 1]!; return { at: [s.p.x, s.p.y, s.p.z], size: (i % 2 ? 5 : 26) * (0.5 + s.s), color: new THREE.Color(s.c).multiplyScalar(i % 2 ? 2.4 : 1), a: i % 2 ? 1 : 0.34 }; }, { least: 1.6, most: 90, soft: 1.5, order: 2 }));
    for (const id of ['reef', 'kharis'] as const) { const p = PLACES[id].at; l.scene.add(ink([p, V(p.x, 0, p.z)], '#ffb454', 1, 1.4, false, 0.5), ink(circle(13, 0, 40).map((q) => q.add(V(p.x, 0, p.z))), '#ffb454', 1, 1.4, false, 0.5)); }
    for (let i = 0; i < 26; i++) l.scene.add(scrap(['#234a86', '#5a2a6a', '#1a5668'][i % 3]!, 0.7, 300 + d() * 420, V(-900 + d() * 1900, -140 + d() * 200, -760 + d() * 900), 0.16, d() * 6));
    // The Reef: hulls of forty wars caught in one eddy
    const reef = new THREE.Group();
    for (let i = 0; i < 17; i++) {
      const [a, r] = [i * 2.4, 9 + (i / 17) ** 0.7 * 40];
      const w = i % 4 === 3 ? rock(i, 40) : wreck(i);
      w.scale.setScalar((i % 4 === 3 ? 0.13 : 0.125) * (1.45 - i * 0.04));
      w.position.set(cos(a) * r, sin(i * 1.7) * 12, sin(a) * r * 0.8);
      w.rotation.set(sin(i) * 0.8, i, cos(i * 3) * 0.9);
      reef.add(w);
    }
    for (let i = 0; i < 12; i++) reef.add(scrap(['#1f7a80', '#1c4f86', '#8a4030'][i % 3]!, 0.8, 44 + d() * 48, V((d() - 0.5) * 80, (d() - 0.5) * 24, (d() - 0.5) * 60), 0.24, d() * 6));
    reef.add(glowSprite('#5fe0d8', 90, 0.16));
    reef.position.copy(PLACES.reef.at);
    // Kharis and its old white sun
    const hot = PLACES.kharis.at.clone().add(V(-160, 50, -40));
    const kharis = new THREE.Group();
    const [g1, g2] = [glowSprite('#fff0d0', 70, 2), glowSprite('#ffb870', 260, 0.4)];
    g1.position.copy(hot); g2.position.copy(hot);
    kharis.add(g1, g2);
    l.scene.add(reef, kharis);
    this.globe(l, 'kharis', PLACES.kharis.at, 30, hot);
    l.things.set('reef', reef).set('kharis', kharis);
    l.tick = (t) => { star.turn(t); reef.rotation.y = t * 0.012; };
    return l;
  }

  private buildGalaxy(): Layer {
    const l = this.blank('#0c1a3a', '#22102e', '#01030a', 44);
    const home = spiral(1000, touchy ? 18000 : 52000, 7);
    l.scene.add(home, table(1700, 100, V(0, -6, 0), '#6fb4ff'));
    const next = spiral(430, touchy ? 5000 : 12000, 19);
    next.position.copy(ANDROMEDA);
    next.rotation.set(0.7, 0.4, 0.5);
    l.scene.add(next);
    const here = glowSprite('#ffd9a0', 26, 1.6);
    here.position.copy(SOL.galaxy);
    l.scene.add(here);
    for (const id of ['choir', 'gate', 'vault'] as const) { const p = PLACES[id].at; l.scene.add(ink([p, V(p.x, -6, p.z)], '#ffb454', 1, 1.4, false, 0.4)); }
    const d = dice(12);
    // The Choir: a cloud with a hollow in it, and something lit inside
    const choir = new THREE.Group();
    for (let i = 0; i < (touchy ? 26 : 44); i++) {
      const [a, u, r] = [d() * PI * 2, d() * 2 - 1, 22 + d() * 34];
      choir.add(scrap(['#c04aff', '#ff4a9a', '#3a78ff', '#38d0e0', '#7a34d8'][i % 5]!, 0.95, 34 + d() * 48, V(cos(a) * r, u * 26, sin(a) * r * 0.8), 0.3, d() * 6));
    }
    for (let i = 0; i < 12; i++) { const a = d() * PI * 2; choir.add(scrap('#12061c', 1, 26 + d() * 26, V(cos(a) * 36, (d() - 0.5) * 44, sin(a) * 36), 0.6, d() * 6, true)); }
    const voices = Array.from({ length: 9 }, (_, i) => { const s = glowSprite(['#ffe6ff', '#bff4ff'][i % 2]!, 7, 1.8); s.position.set(cos(i * 2.4) * (6 + i * 3), sin(i * 1.3) * 15, sin(i * 2.4) * (6 + i * 3)); choir.add(s); return s; });
    choir.position.copy(PLACES.choir.at);
    // The Gate: a needle's eye big enough to thread a fleet through, and who is waiting in front of it
    const gate = new THREE.Group();
    const steel = new THREE.MeshToonMaterial({ color: '#4a5070' });
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(38, 2.6, 10, 90), steel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(35.2, 0.5, 8, 90), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb454').multiplyScalar(1.7) }));
    gate.add(hoop, rim);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2; const b = new THREE.Mesh(new THREE.BoxGeometry(i % 3 ? 5 : 11, 3.4, 7), steel); b.position.set(cos(a) * (i % 3 ? 40 : 42), sin(a) * (i % 3 ? 40 : 42), 0); b.rotation.z = a; gate.add(b); }
    const veil = new THREE.Mesh(new THREE.CircleGeometry(35, 64), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: SPIN },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy / 35.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uT; ${NOISE} void main() { float l = length(vP), a = atan(vP.y, vP.x); float n = fbm(vec3(cos(a + l * 3. ) * 2., sin(a + l * 3.) * 2., l * 3. - uT * 26.));
        vec3 c = mix(vec3(.1, .16, .5), vec3(.9, .5, .95), smoothstep(.4, .7, n)); gl_FragColor = vec4(c, (.2 + .7 * smoothstep(.42, .75, n)) * smoothstep(1., .8, l) + .5 * smoothstep(.2, 0., l)); }`,
    }));
    veil.renderOrder = 4;
    const guard = VESSELS.noctuary!();
    guard.root.scale.setScalar(0.085);
    guard.root.position.set(-6, -10, 30);
    guard.root.rotation.y = 0.5;
    gate.add(veil, guard.root, glowSprite('#b06aff', 150, 0.3));
    gate.position.copy(PLACES.gate.at);
    gate.rotation.y = 0.35;
    // The Lit Comet
    const comet = new THREE.Group();
    const lump = rock(5, 80);
    lump.scale.setScalar(0.085);
    const tail = new THREE.Group();
    for (let i = 0; i < 14; i++) tail.add(scrap(i % 2 ? '#8fe0ff' : '#ffd890', 0.9, 10 + i * 3.4, V(5 + i * 6.5, i * 1.6, -i * 2), 0.34 - i * 0.02, i * 2));
    const lit = [glowSprite('#ffd070', 6, 2), glowSprite('#ffe8b0', 4, 2), glowSprite('#8fe0ff', 46, 0.5)];
    lit[0]!.position.set(-3, 2.4, 6.6);
    lit[1]!.position.set(2.8, -1.6, 7.2);
    comet.add(lump, tail, ...lit);
    comet.position.copy(PLACES.vault.at);
    l.scene.add(choir, gate, comet);
    l.things.set('choir', choir).set('gate', gate).set('vault', comet);
    l.tick = (t) => {
      guard.pose(t, { thrust: 0.5, power: 0.3, aim: 0, limp: false });
      lump.rotation.y = t * 0.2;
      voices.forEach((s, i) => s.scale.setScalar(5 + 4 * max(0, sin(t * 1.1 + i * 1.9))));
    };
    return l;
  }

  // ---- what the crew has done

  /** Show the voyage as it stands: which worlds are known, the thread behind, and the stitch ahead. */
  set(c: Campaign, from: StageId, to: StageId | null): void {
    const sign = JSON.stringify([c.done, c.found, from, to]);
    if (sign === this.roadSign) return;
    this.roadSign = sign;
    this.here = from;
    const main = MISSIONS.filter((id) => !STAGES[id].hidden);
    for (const s of SCALES) {
      const l = this.layer(s);
      for (const o of [...l.road.children] as Line2[]) { o.geometry.dispose(); o.material.dispose(); l.road.remove(o); }
      const leg = (a: StageId, b: StageId, kind: 'sewn' | 'hole' | 'next') => {
        const [p, q] = [placeAt(a, s), placeAt(b, s)];
        if (p.distanceTo(q) < 1) return;
        const size = (id: StageId, at: THREE.Vector3) => (PLACES[id].scale === s && at === PLACES[id].at ? PLACES[id].r : 0);
        const line = kind === 'sewn' ? ink(arc(p, q, size(a, p), size(b, q)), '#ffb454', 1.25, 3.4, true) : kind === 'next' ? ink(arc(p, q, size(a, p), size(b, q)), '#fff4dc', 1.35, 3.8, true) : ink(arc(p, q, size(a, p), size(b, q)), '#9fdcff', 1, 2.2, true, 0.45);
        line.userData.kind = kind;
        l.road.add(line);
      };
      main.slice(1).forEach((id, i) => { if (!(from === main[i] && to === id)) leg(main[i]!, id, c.done.includes(id) ? 'sewn' : 'hole'); });
      if (s === 'galaxy') { const end = ink(arc(PLACES.gate.at, ANDROMEDA, 46, 200), '#9fdcff', 1, 2.2, true, 0.45); end.userData.kind = 'hole'; l.road.add(end); }
      if (to && to !== from && unlocked(c, to)) leg(from, to, 'next');
      for (const [id, o] of l.things) o.visible = unlocked(c, id) || c.done.includes(id);
    }
    for (const g of this.globes) if (g.name === 'kharis' && g.at === PLACES.kharis.at) g.card.visible = g.stand.visible = unlocked(c, 'kharis');
    this.berth();
  }
  /** The Orihime, lying off wherever she last put in. */
  private berth(): void {
    if (!this.ship) {
      this.ship = orihime();
      const long = new THREE.Box3().setFromObject(this.ship.root).getSize(V(0, 0, 0)).x;
      this.ship.root.userData.long = long;
    }
    const p = PLACES[this.here];
    const e = this.close(this.here);
    const [ahead, right] = [V(sin(e.yaw) * cos(e.pitch), sin(e.pitch), cos(e.yaw) * cos(e.pitch)), V(cos(e.yaw), 0, -sin(e.yaw))];
    const r = min(p.r, 46);
    const root = this.ship.root;
    root.scale.setScalar((r * 1.15) / root.userData.long);
    root.position.copy(p.at).addScaledVector(ahead, p.r * 1.45).addScaledVector(right, -r * 0.62).add(V(0, -r * 0.62, 0));
    root.rotation.set(0.1, e.yaw + 0.42, 0);
    this.layer(p.scale).scene.add(root);
  }

  // ---- the camera

  /** Close enough to fill the space between the panels. */
  private close(id: StageId): Eye {
    const p = PLACES[id];
    const lit = this.globes.find((g) => g.at === p.at)?.sun ?? SOL[p.scale];
    // Stand so the sun is off to the left and a little behind you
    const yaw = p.yaw ?? atan2(lit.x - p.at.x, lit.z - p.at.z) + 1.25;
    const [w, h] = [innerWidth, innerHeight];
    const free = min(max(200, w - this.inset.left - this.inset.right), max(140, h - this.inset.top - this.inset.bottom)) / h;
    const fill = id === 'saturn' ? 0.42 : p.r < 6 ? 0.4 : 0.72;
    return { at: p.at, dist: p.r / (Math.tan((14 * PI) / 180) * free * fill), yaw, pitch: p.pitch ?? 0.16 };
  }
  private whole(s: Scale): Eye {
    const w = WHOLE[s];
    // Tall screens see less sideways, so stand further off
    const [fw, fh] = [max(200, innerWidth - this.inset.left - this.inset.right), max(140, innerHeight - this.inset.top - this.inset.bottom)];
    const k = max(1.5 / (fw / innerHeight), 0.92 / (fh / innerHeight)) / 1.1;
    return { at: w.at, dist: w.dist * max(0.8, k), yaw: w.yaw, pitch: w.pitch };
  }

  /** Back to the whole of one chart. */
  overview(s: Scale): void {
    this.wide = true;
    this.picked = null;
    this.fly(s, this.whole(s));
  }
  focus(id: StageId, known: boolean): void {
    this.wide = !known;
    this.picked = id;
    const p = PLACES[id];
    // Somewhere nobody has charted yet is only looked toward
    const e = known ? this.close(id) : { ...this.whole(p.scale), at: this.whole(p.scale).at.clone().lerp(p.at, 0.55) };
    if (!known) e.dist *= 0.72;
    this.fly(p.scale, e);
  }
  private fly(s: Scale, to: Eye): void {
    const from = { ...this.eye, at: this.eye.at.clone(), yaw: this.eye.yaw + this.drift };
    this.drift = 0;
    if (s === this.scale) {
      const far = from.at.distanceTo(to.at) / max(60, min(from.dist, to.dist)) + Math.abs(Math.log(to.dist / from.dist));
      this.flight = { from, to: { ...to, yaw: near(from.yaw, to.yaw) }, k: 0, len: this.calm ? 0.01 : min(2.1, 0.75 + far * 0.24) };
      return;
    }
    const up = SCALES.indexOf(s) > SCALES.indexOf(this.scale);
    // Out until this chart is a point of light, then out of that point of light in the next; the other way round going in
    const leave = up ? { ...from, at: SOL[this.scale].clone(), dist: max(from.dist, this.whole(this.scale).dist) * 7, pitch: to.pitch } : { ...from, at: SOL[this.scale].clone(), dist: 26, pitch: to.pitch };
    const enter = up ? { ...to, at: SOL[s].clone(), dist: 40, yaw: leave.yaw } : { ...to, at: SOL[s].clone(), dist: this.whole(s).dist * 7, yaw: leave.yaw };
    this.flight = { from, to: leave, k: 0, len: this.calm ? 0.01 : 0.85, next: { scale: s, from: enter, to: { ...to, yaw: near(enter.yaw, to.yaw) } } };
  }
  /** Put the camera straight where it is going. */
  settle(): void {
    while (this.flight) this.step(9);
  }
  reset(s: Scale): void {
    this.flight = null;
    this.scale = s;
    this.eye = this.whole(s);
    this.eye.at = this.eye.at.clone();
    this.wide = true;
  }

  drag(dx: number, dy: number): void {
    if (this.flight) return;
    this.eye.yaw += this.drift - dx * 0.0042;
    this.drift = 0;
    this.eye.pitch = min(1.35, max(-0.25, this.eye.pitch + dy * 0.0036));
  }
  /** k > 1 moves away. Going past the edge of a chart opens the next one. */
  zoom(k: number): void {
    if (this.flight) return;
    const all = this.whole(this.scale).dist;
    const least = this.picked && !this.wide ? this.close(this.picked).dist * 0.55 : all * 0.22;
    const next = this.eye.dist * k;
    const n = SCALES.indexOf(this.scale);
    if (next > all * 1.35 && SCALES[n + 1]) return (this.overview(SCALES[n + 1]!), this.onScale(SCALES[n + 1]!));
    if (next < least && this.wide && SCALES[n - 1]) return (this.overview(SCALES[n - 1]!), this.onScale(SCALES[n - 1]!));
    this.eye.dist = min(all * 1.4, max(least, next));
    // Pulling back from one world drifts toward the middle of the chart
    if (k > 1 && !this.wide) this.eye.at.lerp(WHOLE[this.scale].at, 0.1 * min(1, this.eye.dist / all));
  }

  private step(dt: number): void {
    const f = this.flight;
    if (!f) return;
    f.k = min(1, f.k + dt / f.len);
    const k = f.next ? f.k ** 2.2 : f.from.dist > f.to.dist * 5 && this.inbound ? 1 - (1 - f.k) ** 2.6 : ease(f.k);
    const hop = f.next || this.inbound ? 0 : min(1.6, f.from.at.distanceTo(f.to.at) / max(f.from.dist, f.to.dist) * 0.32);
    this.eye = {
      at: f.from.at.clone().lerp(f.to.at, f.next ? min(1, k * 2.5) : k), dist: Math.exp(Math.log(f.from.dist) + (Math.log(f.to.dist) - Math.log(f.from.dist)) * k) * (1 + sin(k * PI) * hop),
      yaw: f.from.yaw + (f.to.yaw - f.from.yaw) * k, pitch: f.from.pitch + (f.to.pitch - f.from.pitch) * k,
    };
    if (f.k < 1) return;
    this.inbound = !!f.next;
    if (f.next) {
      this.scale = f.next.scale;
      this.flight = { from: f.next.from, to: f.next.to, k: 0, len: this.calm ? 0.01 : 1.25 };
    } else this.flight = null;
  }
  private inbound = false;

  /** One frame. Only called while the chart is on screen. */
  draw(dt: number): void {
    this.t += dt;
    SPIN.value = (this.t * 0.03) % 1;
    TABLE.value += ((this.wide || this.flight?.next ? 1 : 0.22) - TABLE.value) * (this.calm ? 1 : min(1, dt * 3));
    this.step(dt);
    if (!this.flight && !this.calm) this.drift += dt * (this.wide ? 0.012 : 0.02);
    const l = this.layer(this.scale);
    const [w, h] = [innerWidth, innerHeight];
    const yaw = this.eye.yaw + (this.calm ? 0 : sin(this.drift) * (this.wide ? 0.4 : 0.22));
    const { at, dist, pitch } = this.eye;
    const c = this.camera;
    c.position.set(at.x + sin(yaw) * cos(pitch) * dist, at.y + sin(pitch) * dist, at.z + cos(yaw) * cos(pitch) * dist);
    c.lookAt(at);
    c.near = max(0.5, dist * 0.02);
    const [cx, cy] = [(this.inset.left + w - this.inset.right) / 2, (this.inset.top + h - this.inset.bottom) / 2];
    this.shift.lerp(new THREE.Vector2(w / 2 - cx, h / 2 - cy), this.shift.lengthSq() ? min(1, dt * 7) : 1);
    c.setViewOffset(w, h, this.shift.x, this.shift.y, w, h);
    c.aspect = w / h;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    PX.value = (h * this.screen.gl.getPixelRatio()) / (2 * Math.tan((14 * PI) / 180));

    // Turn each planet's painted light toward its sun
    const [a, b] = [V(0, 0, 0), V(0, 0, 0)];
    for (const g of this.globes) {
      g.stand.quaternion.copy(c.quaternion);
      g.stand.position.copy(g.at).addScaledVector(b.set(0, 0, -1).applyQuaternion(c.quaternion), g.card.scale.x * 0.02);
      a.copy(g.at).applyMatrix4(c.matrixWorldInverse);
      b.copy(g.sun).applyMatrix4(c.matrixWorldInverse).sub(a);
      (g.card.material as THREE.SpriteMaterial).rotation = atan2(b.y, b.x) - -PAINTED;
      // The one you are looking at is worth a finer painting
      if (this.picked && !this.wide && g.at === PLACES[this.picked === 'penelope' ? 'jupiter' : this.picked === 'box' ? 'mars' : this.picked].at && g.size < 1024 && (!this.flight || this.flight.k > 0.3)) {
        g.size = touchy ? 1024 : 1536;
        (g.card.material as THREE.SpriteMaterial).map = planetTexture(g.name, g.size);
      }
    }
    const sunAt = this.globes.find((g) => g.at === (this.picked ? PLACES[this.picked].at : null))?.sun ?? SOL[this.scale];
    l.key.position.copy(sunAt).sub(at).normalize().multiplyScalar(500).add(V(0, 160, 0)).add(at).addScaledVector(V(sin(yaw), 0.3, cos(yaw)), 260);
    l.key.target.position.copy(at);
    for (const o of l.road.children as Line2[]) {
      const m = o.material;
      [m.dashSize, m.gapSize] = o.userData.kind === 'hole' ? [dist * 0.002, dist * 0.009] : [dist * 0.0125, dist * 0.0065];
      if (o.userData.kind === 'next' && !this.calm) m.dashOffset = -this.t * dist * 0.012;
    }
    this.ship?.pose(this.t, { thrust: 0.5, power: 0, aim: 0, limp: false, loom: 0.15 });
    l.tick(this.t);

    const s = this.screen;
    s.plain();
    const u = s.finish.uniforms;
    (u.uShade!.value as THREE.Color).set('#1c2a5a');
    (u.uSun!.value as THREE.Color).set('#ffdcb0');
    [u.uFade!.value, u.uPunch!.value, u.uGrade!.value] = [0, 0, 0.06];
    // A blink of dark where one chart becomes the next
    u.uBlack!.value = this.calm ? 0 : this.flight?.next ? smooth(0.72, 1, this.flight.k) : this.inbound && this.flight ? smooth(0.22, 0, this.flight.k) : 0;
    s.glow(0.9);
    s.render(l.scene, c, this.t);
    this.mark();
  }

  private mark(): void {
    const set = (id: Pin['id'], p: THREE.Vector3, r = 0) => {
      const far = p.distanceTo(this.camera.position);
      const v = p.clone().project(this.camera);
      let pin = this.pins.find((o) => o.id === id);
      if (!pin) this.pins.push((pin = { id, x: 0, y: 0, r: 0, on: false }));
      [pin.x, pin.y] = [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
      pin.r = (r * innerHeight) / (2 * Math.tan((14 * PI) / 180) * far);
      pin.on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && !(this.flight && (this.flight.next || this.inbound));
    };
    for (const id of MISSIONS) if (PLACES[id].scale === this.scale) set(id, PLACES[id].at, PLACES[id].r * (id === 'saturn' ? 1.5 : 1)); else this.off(id);
    for (const id of ['sol', 'pall', 'andromeda'] as const) this.off(id);
    if (this.scale === 'sol') set('pall', SOL.sol, 58);
    else set('sol', SOL[this.scale], 10);
    if (this.scale === 'galaxy') set('andromeda', ANDROMEDA, 60);
  }
  private off(id: Pin['id']): void {
    const p = this.pins.find((o) => o.id === id);
    if (p) p.on = false;
  }
  /** The chart being shown, or the one being flown to. */
  get goal(): Scale {
    return this.flight?.next?.scale ?? this.scale;
  }
  /** The place filling the view, if one is. */
  get subject(): StageId | null {
    return this.wide ? null : this.picked;
  }
}
export const scaleOf = (id: StageId): Scale => PLACES[id].scale;
