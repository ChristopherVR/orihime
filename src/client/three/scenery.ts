import * as THREE from 'three';
import { alpha, pen, type Ctx } from '../art/ink.ts';
import { stars, wash } from '../art/sky.ts';
import type { FilmSet } from './stages.ts';
import { Kit, Skin, cel, dice, shade, type V3 } from './toon.ts';

/** The parts places are dressed with: painted surfaces, light you can see, haze, crowds and furniture. */
const { PI, sin, cos, min, max } = Math;
type N3 = [number, number, number];

// ---------------------------------------------------------------- painted surfaces

const painted = new Map<string, THREE.CanvasTexture>();
/** A painting, made once and kept. */
export function paint(key: string, w: number, h: number, draw: (c: Ctx, w: number, h: number) => void, tile = false): THREE.CanvasTexture {
  const had = painted.get(key);
  if (had) return had;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  draw(canvas.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  painted.set(key, t);
  return t;
}
export interface SheetOpts { lit?: boolean; k?: number; opacity?: number; add?: boolean; fog?: boolean; tint?: string; repeat?: [number, number]; double?: boolean; order?: number }
/** A flat piece of painted scenery. `lit` ones take light and shadow; the rest are exactly the colour they were painted. */
export function sheet(s: FilmSet, map: THREE.Texture | null, w: number, h: number, at: V3, rot: V3 = [0, 0, 0], o: SheetOpts = {}): THREE.Mesh {
  if (map && o.repeat) { map = map.clone(); map.needsUpdate = true; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(...o.repeat); }
  const color = new THREE.Color(o.tint ?? '#ffffff').multiplyScalar(o.k ?? 1);
  const clear = o.add || (o.opacity ?? 1) < 1;
  const look = { map, color, side: o.double ? THREE.DoubleSide : THREE.FrontSide, fog: o.fog ?? true, transparent: clear, opacity: o.opacity ?? 1, depthWrite: !clear, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.lit ? new THREE.MeshToonMaterial({ ...look, gradientMap: cel }) : new THREE.MeshBasicMaterial(look));
  m.receiveShadow = !!o.lit;
  m.name = `sheet at ${at.map(Math.round)}`;
  m.position.set(...(at as N3));
  m.rotation.set(...(rot as N3));
  if (o.order) m.renderOrder = o.order;
  s.scene.add(m);
  return m;
}

/** Bulkhead: plates of slightly different age, seams, rivets, vents, conduit and the odd stencil. */
export const bulkhead = (base: string, seed: number, o: { rows?: number; lamp?: string; stripe?: string } = {}) => paint(`bulk:${base}:${seed}:${o.rows}:${o.lamp}:${o.stripe}`, 1024, 512, (c, w, h) => {
  const r = pen(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  const rows = o.rows ?? 4;
  for (let j = 0; j < rows; j++) {
    const [y, t] = [(j * h) / rows, h / rows];
    let x = -r() * 60;
    while (x < w) {
      const q = 70 + r() * 190;
      c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.07})` : `rgba(0,0,10,${r() * 0.16})`;
      c.fillRect(x, y, q, t);
      c.fillStyle = 'rgba(4,6,18,.55)';
      c.fillRect(x, y, 2.4, t);
      c.fillStyle = 'rgba(255,255,255,.1)';
      c.fillRect(x + 2.4, y, 1.4, t);
      const kind = r();
      if (kind < 0.18) for (let i = 0; i < 7; i++) { c.fillStyle = 'rgba(3,4,14,.62)'; c.fillRect(x + 14, y + t * 0.24 + i * t * 0.075, q - 30, t * 0.04); }
      else if (kind < 0.3) { c.strokeStyle = 'rgba(4,6,18,.5)'; c.lineWidth = 2.4; c.strokeRect(x + 12, y + 10, q - 26, t - 22); for (const [a, b] of [[17, 16], [q - 20, 16], [17, t - 18], [q - 20, t - 18]] as const) { c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x + a, y + b, 3, 3); } }
      else if (kind < 0.38 && o.stripe) for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#14121c' : o.stripe; c.beginPath(); c.moveTo(x + 12 + i * 12, y + t - 12); c.lineTo(x + 24 + i * 12, y + t - 12); c.lineTo(x + 32 + i * 12, y + t - 24); c.lineTo(x + 20 + i * 12, y + t - 24); c.fill(); }
      else if (kind < 0.5) { c.fillStyle = 'rgba(255,255,255,.2)'; for (let i = 0; i < 3; i++) c.fillRect(x + 14, y + 14 + i * 7, 14 + r() * 32, 3); }
      else if (kind < 0.58 && o.lamp) { c.fillStyle = o.lamp; c.fillRect(x + 14, y + t * 0.4, 9, 5); c.fillRect(x + 28, y + t * 0.4, 9, 5); }
      x += q;
    }
    c.fillStyle = 'rgba(4,6,18,.6)';
    c.fillRect(0, y, w, 2.6);
    c.fillStyle = 'rgba(255,255,255,.08)';
    c.fillRect(0, y + 2.6, w, 1.5);
  }
  // Run of conduit along one seam, and grime gathering below
  const y = (h / rows) * (1 + Math.floor(r() * (rows - 1)));
  for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(4,6,18,.55)'; c.fillRect(0, y - 18 + i * 9, w, 7); c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect(0, y - 17 + i * 9, w, 2); }
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(0,0,12,.2)'); g.addColorStop(0.3, 'rgba(0,0,12,0)'); g.addColorStop(0.72, 'rgba(0,0,12,.02)'); g.addColorStop(1, 'rgba(0,0,12,.46)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}, true);

/** Deck: grating between solid plates, worn along the middle. */
export const decking = (base: string, seed = 1, grate = true) => paint(`deck:${base}:${seed}:${grate}`, 512, 512, (c, w, h) => {
  const r = pen(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const [x, y, q] = [i * 256, j * 256, 256];
    c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,16'},${0.03 + r() * 0.06})`;
    c.fillRect(x, y, q, q);
    if (grate && (i + j) % 2) {
      c.fillStyle = 'rgba(2,3,12,.62)';
      for (let a = 0; a < 15; a++) for (let b = 0; b < 5; b++) c.fillRect(x + 14 + b * 46, y + 14 + a * 15.4, 38, 8);
    } else { c.fillStyle = 'rgba(255,255,255,.05)'; for (let a = 0; a < 40; a++) { const [px, py] = [x + r() * 240, y + r() * 240]; c.fillRect(px, py, 8 + r() * 30, 1.4); } }
    c.strokeStyle = 'rgba(2,4,14,.7)'; c.lineWidth = 4; c.strokeRect(x + 1, y + 1, q - 2, q - 2);
    c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1.5; c.strokeRect(x + 5, y + 5, q - 10, q - 10);
  }
}, true);
/** A deck you can stand on, `size` units to a pair of plates. */
export function deck(s: FilmSet, map: THREE.Texture, x0: number, z0: number, x1: number, z1: number, y = 0, size = 90): THREE.Mesh {
  return sheet(s, map, x1 - x0, z1 - z0, [(x0 + x1) / 2, y, (z0 + z1) / 2], [-PI / 2, 0, 0], { lit: true, repeat: [(x1 - x0) / size, (z1 - z0) / size] });
}

// ---------------------------------------------------------------- light you can see

const NOISE = 'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }';
const airy = (color: string, k: number, body: string) => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uK: { value: k }, uC: { value: new THREE.Color(color) } },
  vertexShader: 'varying vec2 vP; varying vec3 vN, vE; void main() { vP = uv; vec4 at = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-at.xyz); gl_Position = projectionMatrix * at; }',
  fragmentShader: `uniform float uT, uK; uniform vec3 uC; varying vec2 vP; varying vec3 vN, vE; ${NOISE} void main() { float a; ${body} gl_FragColor = vec4(uC * max(0.0, a) * uK, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
/** A shaft of light from a lamp: a cone of lit dust, brightest at the lamp and down the middle. */
export function shaft(s: FilmSet, from: V3, to: V3, r0: number, r1: number, color: string, k = 0.5): THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial> {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 36, 1, true).translate(0, -len / 2, 0), airy(color, k, 'a = pow(abs(dot(normalize(vN), normalize(vE))), 2.2) * pow(vP.y, 1.5) * (0.72 + 0.4 * n(vec2(vP.x * 14.0, vP.y * 3.0 - uT * 0.12)));'));
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.sub(a).normalize());
  s.scene.add(m);
  s.tick((q) => void (m.material.uniforms.uT!.value = q.t));
  return m;
}
/** Daylight falling in through an opening: the edge a-b swept along `dir`. */
export function daylight(s: FilmSet, a: V3, b: V3, dir: V3, color: string, k = 0.3): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.BufferGeometry();
  const far = (p: V3) => [p[0] + dir[0], p[1] + dir[1], p[2] + dir[2]];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...far(a), ...far(b)], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, airy(color, k, 'a = pow(vP.y, 1.3) * smoothstep(0.0, 0.16, vP.x) * smoothstep(1.0, 0.84, vP.x) * (0.6 + 0.6 * n(vec2(vP.x * 7.0 + uT * 0.05, vP.y * 1.4 - uT * 0.09)));'));
  m.frustumCulled = false;
  s.scene.add(m);
  s.tick((q) => void (m.material.uniforms.uT!.value = q.t));
  return m;
}
/** Rays spreading from something bright, standing across the view. */
export function godrays(s: FilmSet, at: V3, size: number, color: string, k = 0.6, seed = 1, inner = 0.16): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), airy(color, k, `vec2 q = vP * 2.0 - 1.0; float r = length(q), e = atan(q.y, q.x); float w = n(vec2(e * 5.0 + ${seed.toFixed(1)}, uT * 0.12)) * 0.6 + n(vec2(e * 17.0, uT * 0.2 + ${seed.toFixed(1)})) * 0.5; a = pow(max(0.0, 1.0 - r), 1.6) * smoothstep(0.32, 0.86, w) * smoothstep(${(inner * 0.5).toFixed(3)}, ${inner.toFixed(3)}, r);`));
  m.position.set(...(at as N3));
  s.scene.add(m);
  s.tick((q) => { m.material.uniforms.uT!.value = q.t; m.quaternion.copy(s.camera.quaternion); });
  return m;
}
const fogPuff = () => paint('fogpuff', 512, 256, (c, w, h) => {
  const r = pen(9);
  for (let i = 0; i < 46; i++) {
    const [x, y, q] = [w * (0.2 + r() * 0.6), h * (0.36 + r() * 0.3), 30 + r() * 80];
    const g = c.createRadialGradient(x, y, 0, x, y, q);
    g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - q, y - q, q * 2, q * 2);
  }
});
/** Banks of haze standing in the set at different depths, sliding slowly. Never lit, never in the way of a face. */
export function haze(s: FilmSet, color: string, opacity: number, banks: [number, number, number, number, number][]): void {
  for (const [x, y, z, w, h] of banks) {
    const m = sheet(s, fogPuff(), w, h, [x, y, z], [0, 0, 0], { tint: color, opacity, fog: false });
    s.tick((b) => { m.position.x = x + sin(b.t * 0.13 + z) * w * 0.05 + b.t * 3; m.quaternion.copy(s.camera.quaternion); });
  }
}
/** A practical lamp: light that falls off, for the pools between the big lights. */
export function lamp(s: FilmSet, color: string, k: number, reach: number, x: number, y: number, z: number, flicker = 0): THREE.PointLight {
  const l = new THREE.PointLight(color, k, reach, 0.9);
  s.add(l, x, y, z);
  if (flicker) s.tick((b) => void (l.intensity = k * (1 - flicker * (sin(b.t * 31 + x) * sin(b.t * 17) > 0.45 ? 1 : 0))));
  return l;
}
/** A pool of reflected light lying on a polished floor. */
export const gleam = (s: FilmSet, color: string, k: number, x: number, z: number, w: number, d: number, y = 0.4, turn = 0) => {
  const m = sheet(s, paint('gleam', 128, 256, (c, a, b) => { const g = c.createRadialGradient(64, 128, 0, 64, 128, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.4, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.scale(1, 2); c.translate(0, -64); c.fillStyle = g; c.fillRect(0, 0, a, b); c.restore(); }), w, d, [x, y, z], [-PI / 2, 0, turn], { tint: color, k, add: true, fog: false });
  return m;
};
/** Soft dark where things meet, so walls sit on floors. */
export const dusk = (s: FilmSet, w: number, h: number, at: V3, rot: V3, opacity = 0.7, color = '#04050f') => sheet(s, paint('dusk', 4, 128, (c, a, b) => { const g = c.createLinearGradient(0, 0, 0, b); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, a, b); }), w, h, at, rot, { tint: color, opacity });

// ---------------------------------------------------------------- numbers of things

const skins = new Map<string, Skin>();
/** Many copies of one small model in a couple of draw calls. */
export function many(s: FilmSet, key: string, build: (k: Kit) => void, at: { p: V3; r?: V3; s?: number }[], ink = true): THREE.InstancedMesh[] {
  let skin = skins.get('many');
  if (!skin) { skin = new Skin(); skins.set('many', skin); }
  const kit = new Kit();
  build(kit);
  const b = kit.bake();
  const m4 = new THREE.Matrix4();
  const out: THREE.InstancedMesh[] = [];
  for (const [geo, mat] of [[b.solid, skin.solid], [b.light, skin.light], ...(ink ? [[b.ink, skin.ink]] : [])] as [THREE.BufferGeometry | null, THREE.Material][]) {
    if (!geo) continue;
    const m = new THREE.InstancedMesh(geo, mat, at.length);
    at.forEach((q, i) => m.setMatrixAt(i, m4.compose(new THREE.Vector3(...q.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...((q.r ?? [0, 0, 0]) as N3))), new THREE.Vector3().setScalar(q.s ?? 1))));
    m.castShadow = m.receiveShadow = mat === skin.solid;
    m.name = `many:${key}`;
    s.scene.add(m);
    out.push(m);
  }
  return out;
}
/** Somebody far off: a coat, a hood, two legs. Faces +x, feet at 0, 120 tall. */
export const bystander = (coat: string, lampOn = false) => (k: Kit): void => {
  for (const z of [-5, 5]) k.limb([0, 4, z], [0, 56, z * 0.8], 5, 6, '#23263a');
  k.stack([[46, 12, 9, 10], [66, 11, 8, 8.6], [88, 13.5, 8.6, 9], [98, 8, 6, 7]], coat, { n: 10 });
  for (const z of [-1, 1]) k.limb([0, 90, z * 13], [4, 58, z * 16], 4.4, 3.4, coat);
  k.ball(8.4, 10, 8, coat, { at: [0, 108, 0], n: 10 }).ball(6.4, 7.6, 6, '#d9a987', { at: [3.4, 107.4, 0], n: 10 });
  if (lampOn) k.ball(3, 3, 3, '#ffe0a0', { at: [9, 114, 0], glow: 2.4, n: 6 });
};

// ---------------------------------------------------------------- furniture. All of it faces +x and is built round somebody at 0,0

/** The seat a sitting figure fits: cushion top 29.5, back behind the shoulder blades. */
export function seat(k: Kit, color: string, metal: string, high = false, low = false): void {
  k.lathe([[15, 0], [14, 2.4], [6, 4], [5, 22], [0, 23]], metal, { n: 14, gloss: 0.4 });
  k.box(25, 5.4, 22, color, { at: [3.5, 26.2, 0], r: 2.4 }).box(27, 2, 24, metal, { at: [3, 22.6, 0], r: 0.6 });
  const h = high ? 62 : low ? 11 : 40;
  k.slab([[-13.6, 27], [-14.6, 27 + h], [-18.6, 27 + h - 2], [-18, 27]], 21, color, { bevel: 1.6 });
  k.slab([[-18, 24], [-19.4, 24 + h], [-21.4, 24 + h - 6], [-20, 24]], 13, metal, { bevel: 0.8, gloss: 0.4 });
  if (high) for (const z of [-1, 1]) k.slab([[-15, 70], [-15, 90], [-18, 88], [-18.4, 72]], 4, metal, { at: [0, 0, z * 13], rot: [0, 0, 0], bevel: 0.8 });
}
/** A desk that clears a sitter's knees, with keys where the hands fall. `w` across. */
export function station(k: Kit, w: number, body: string, metal: string, lights: [string, string, string]): void {
  k.slab([[23, 45], [23, 48], [43, 50.6], [57, 60], [63, 60], [63, 45]], w, body, { bevel: 1, gloss: 0.3 });
  k.slab([[62, 0], [62, 46], [66, 46], [68, 0]], w, body, { bevel: 0.6 });
  for (const z of [-1, 1]) k.slab([[36, 0], [66, 0], [66, 46], [28, 46], [44, 26]], 3.4, metal, { at: [0, 0, z * (w / 2 - 1.8)], bevel: 0.6 });
  k.box(1, 3, w - 6, lights[1], { at: [23.2, 46.4, 0], glow: 0.9, r: 0 });
  const n = Math.floor(w / 5);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) if ((i * 7 + j * 3) % 5) k.box(2.6, 1, 3, lights[(i * 5 + j) % 3]!, { at: [45 + j * 4.4, 52.6 + j * 2.96, (i - (n - 1) / 2) * 4.9], rot: [0, 0, 0.59], glow: (i + j) % 4 ? 0.55 : 1.5, r: 0 });
  for (const z of [-1, 1]) k.box(12, 0.8, w * 0.28, metal, { at: [33, 49.9, z * w * 0.24], rot: [0, 0, 0.13], r: 0.3, bare: true });
}
/** Where a station's upright screens go, for `screens`. */
export const rack = (k: Kit, w: number, metal: string, n = 2): void => {
  for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * (w / n); const q = w / n - 3;
    k.box(2.4, 16, q, metal, { at: [66, 67.4, z], r: 1.2 }).box(3, 8, 4, metal, { at: [64, 58, z], r: 0.6 });
    // The back of it: a cowl, vents, a lead going down
    k.slab([[0, -5.4], [3.6, -4], [3.6, 3.4], [0, 5.4]], q * 0.62, shade(metal, -0.25), { at: [67, 67.4, z], bevel: 0.7 });
    for (let j = 0; j < 4; j++) k.box(0.6, 0.8, q * 0.46, '#0c1018', { at: [70.8, 65 + j * 1.7, z], r: 0, bare: true });
    k.box(0.6, 1.2, 1.6, '#ffb45a', { at: [70.9, 71, z + q * 0.2], glow: 1.4, r: 0 }).limb([68, 62, z + 3], [66, 50, z + 5], 0.7, 0.7, '#12141f', { bare: true }); }
};
export function rail(k: Kit, pts: [number, number][], h: number, color: string, y = 0, gap = 44): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [[x0, z0], [x1, z1]] = [pts[i]!, pts[i + 1]!];
    const n = max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / gap));
    for (const q of [h, h * 0.55]) k.limb([x0, y + q, z0], [x1, y + q, z1], q === h ? 2.2 : 1, q === h ? 2.2 : 1, color, { gloss: 0.6 });
    for (let j = 0; j <= n; j++) k.limb([x0 + ((x1 - x0) * j) / n, y, z0 + ((z1 - z0) * j) / n], [x0 + ((x1 - x0) * j) / n, y + h, z0 + ((z1 - z0) * j) / n], 1.4, 1.2, color);
  }
}
/** Cable hanging between two points. */
export const cable = (k: Kit, a: V3, b: V3, sag: number, r = 1.6, color = '#12141f') => {
  const at = (u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sin(u * PI) * sag, a[2] + (b[2] - a[2]) * u];
  for (let i = 0; i < 7; i++) k.limb(at(i / 7), at((i + 1) / 7), r, r, color, { bare: true });
};
/** Snow or ash or sparks that somebody could walk through. */
export const dust = (s: FilmSet, n: number, color: string, y = 110, box: V3 = [700, 220, 500], size = 2.6) => s.drift(n, box, size, color, [5, 2.4, 1], y);

export const starfield = (c: Ctx, w: number, h: number, seed: number, tones = ['#04050d', '#0b0f22', '#050610']) => { wash(c, w, h, tones); stars(c, w, h, 420, seed, 0.9); };
export const veil = (c: Ctx, w: number, h: number, stops: [number, string, number][]) => { const g = c.createLinearGradient(0, 0, 0, h); for (const [t, col, a] of stops) g.addColorStop(t, alpha(col, a)); c.fillStyle = g; c.fillRect(0, 0, w, h); };
export const roll = dice;
export const clampy = (x: number, a: number, b: number) => min(b, max(a, x));
export const turn = (a: number, r: number): [number, number] => [cos(a) * r, sin(a) * r];
