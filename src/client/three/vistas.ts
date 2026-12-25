import * as THREE from 'three';
import type { Ctx } from '../art/ink.ts';
import { WORLDS, clouds, stars, wash } from '../art/sky.ts';
import { world } from '../art/worlds.ts';
import { bulkhead, bystander, cable, deck, decking, dusk, dust, gleam, godrays, haze, lamp, many, paint, rail, seat, shaft, sheet } from './scenery.ts';
import { VESSELS, earthship, orihime, rock, wing, wreck } from './ships.ts';
import type { FigureLook } from './people.ts';
import type { FilmSet } from './stages.ts';
import { dice, shade, type Kit, type V3 } from './toon.ts';
import { screens } from './war.ts';
import { chunk } from './stone.ts';

/** The big pictures: the dying sun, the frozen world, the ship under the ice. Everything here is about size. */
const { PI, sin, cos, min, max, abs, floor } = Math;
const FRONT = -PI / 2;

// ---------------------------------------------------------------- the sun and the Pall

const FIELD = 'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } float fbm(vec2 p) { return n(p) * 0.5 + n(p * 2.1 + 7.0) * 0.27 + n(p * 4.3 + 3.0) * 0.15 + n(p * 8.9) * 0.08; }';
const ON = 'varying vec3 vP, vN, vE; void main() { vP = normalize(position); vec4 at = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-at.xyz); gl_Position = projectionMatrix * at; }';
/** A star's face, drawn in flat tones that crawl. */
const starFace = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 } }, vertexShader: ON,
  fragmentShader: `uniform float uT; varying vec3 vP, vN, vE; ${FIELD} void main() { vec2 q = vec2(atan(vP.z, vP.x) * 5.0, vP.y * 7.0); float w = fbm(q + fbm(q * 1.7 + uT * 0.05) * 1.8 + uT * 0.03); float e = dot(normalize(vN), normalize(vE)); vec3 c = mix(vec3(0.92, 0.3, 0.06), vec3(1.02, 0.52, 0.13), step(0.42, w)); c = mix(c, vec3(1.12, 0.78, 0.32), step(0.56, w)); c = mix(vec3(1.0, 0.26, 0.05), c, smoothstep(0.02, 0.36, e)); gl_FragColor = vec4(c, 1.0); }`,
});
/** The shroud: two families of thread, over and under, each strand reaching as far as it has been laid. */
const pallFace = (grown: number) => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uGrown: { value: grown } }, vertexShader: ON, transparent: true, depthWrite: false,
  fragmentShader: `uniform float uT, uGrown; varying vec3 vP, vN, vE; ${FIELD}
    // One family of strands across a, running along b: x cover, y how round it looks
    vec2 strand(float a, float b, float count, float reach, float seed) { float i = floor(a * count); float f = fract(a * count) - 0.5; float w = fwidth(a * count); float end = reach + (h(vec2(i, seed)) - 0.5) * 0.34 + (h(vec2(floor(i / 7.0), seed + 3.0)) - 0.5) * 0.5; float wide = 0.34 + 0.13 * h(vec2(i, seed + 8.0)); float laid = 1.0 - smoothstep(end - 0.02, end, b); wide *= 1.0 - 0.75 * smoothstep(end - 0.4, end, b); return vec2((1.0 - smoothstep(wide - w, wide + w * 0.6, abs(f))) * laid, 1.0 - abs(f) * 2.0); }
    void main() {
      vec2 q = vec2(atan(vP.x, vP.z), asin(clamp(vP.y, -1.0, 1.0)));
      float bow = 0.09 * sin(q.y * 3.0);
      vec2 a = strand(q.y + 0.08 * sin(q.x * 2.0), q.x, 34.0, uGrown + 0.12, 1.0), b = strand(q.x + bow, -q.y * 0.6 + q.x * 1.0, 30.0, uGrown - 0.1, 5.0);
      vec2 fa = strand(q.y + 0.08 * sin(q.x * 2.0), q.x, 170.0, uGrown - 0.25, 11.0);
      float over = step(0.5, fract((floor((q.y + 0.08 * sin(q.x * 2.0)) * 34.0) + floor((q.x + bow) * 30.0)) * 0.5));
      float cover = max(max(a.x, b.x), fa.x * 0.94);
      float top = mix(a.x > 0.5 ? a.y : b.y, b.x > 0.5 ? b.y : a.y, over);
      float e = dot(normalize(vN), normalize(vE));
      float deep = smoothstep(uGrown - 0.2, uGrown - 1.1, q.x);
      vec3 c = mix(vec3(0.03, 0.01, 0.03), vec3(0.095, 0.03, 0.05), step(0.42, top));
      c = mix(c, vec3(0.34, 0.11, 0.05), step(0.78, top) * (1.0 - deep) * 0.7);
      c += vec3(1.3, 0.5, 0.14) * pow(1.0 - max(e, 0.0), 5.0) * 0.6;
      c *= 0.75 + 0.5 * n(q * 9.0);
      if (cover < 0.02) discard;
      gl_FragColor = vec4(c, cover);
    }`,
});
/** The loom ships of the Pall: a dark shuttle with a burning eye and a thread behind it. */
const shuttle = (k: Kit) => {
  k.loft([[-26, 1.4, -1, 1], [-14, 6, -3.4, 3.6], [6, 7.4, -4, 4.6], [22, 3.4, -2, 2.4], [38, 0.5, -0.4, 0.5]], '#3a2434', { gloss: 0.6, n: 14 });
  k.tube(6.4, 6.4, 15, '#7a3a30', { at: [-3, 1, 0], rot: [PI / 2, 0, 0], n: 16, gloss: 0.5 }).tube(3, 3, 16.4, '#ffc070', { at: [-3, 1, 0], rot: [PI / 2, 0, 0], glow: 1.6, n: 12 });
  k.lock([[0, 4, 0], [-14, 13, 0], [-30, 15, 0]], 2, '#54303e', { flat: 0.4 }).ball(1.5, 1.2, 1.5, '#ffe0a0', { at: [25, 2.2, 0], glow: 2.6, n: 8 });
};
export function sunDim(s: FilmSet): void {
  s.backdrop((c, w, h) => { wash(c, w, h, ['#07040f', '#1c0a1a', '#0a0512']); clouds(c, w, h, ['#5a1e24', '#2a1030'], 40, 5, 0.2, 0.3); stars(c, w, h, 520, 3); });
  s.light('#ffb060', 2.2, '#7a3a5a', '#180818', 0.62, [0.75, 0.16, -0.62], { rim: '#ffa050', shade: '#2a0822', warm: '#ffc070', reach: 900 });
  const [R, X, Y, Z] = [1500, 1050, 250, -3300];
  const sun = s.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), starFace()), X, Y, Z);
  const pall = s.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 128, 96), pallFace(0.5)), X, Y, Z);
  // Tipped, so the hem of the cloth crosses the face on a slant
  pall.rotation.set(0.12, -0.36, -0.34);
  s.tick((b) => { sun.material.uniforms.uT!.value = b.t; sun.rotation.y = b.t * 0.006; pall.material.uniforms.uT!.value = b.t; pall.material.uniforms.uGrown!.value = 0.26 + b.t * 0.022; });
  s.glow('#ff6a24', R * 3.3, 0.5, X + 150, Y, Z - 300, 0.01);
  godrays(s, [X + 380, Y + 60, Z + 1700], R * 3.7, '#ff8030', 0.42, 4, 0.5);
  // Shuttles at work along the hem: hundreds of sparks, each drawing its own strand
  const d = dice(17);
  const N = 260;
  const pos = new Float32Array(N * 6);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: new THREE.Color('#ffb060').multiplyScalar(1.3), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  lines.frustumCulled = false;
  s.scene.add(lines);
  const heads = new Float32Array(N * 3);
  const dots = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(heads, 3)), new THREE.PointsMaterial({ size: 26, map: paintDot(), color: new THREE.Color('#ffe8b8').multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  dots.frustumCulled = false;
  s.scene.add(dots);
  const crew = Array.from({ length: N }, () => ({ lat: (d() - 0.5) * 2.1, lon: -0.2 + d() * 0.8, v: 0.02 + d() * 0.035, up: 1.075 + d() * 0.05, len: 0.05 + d() * 0.13 }));
  const v = new THREE.Vector3();
  const put = (lat: number, lon: number, r: number, to: Float32Array, i: number) => { v.set(sin(lon) * cos(lat), sin(lat), cos(lon) * cos(lat)).multiplyScalar(R * r).applyEuler(pall.rotation).add(pall.position).toArray(to, i); };
  s.tick((b) => { crew.forEach((q, i) => { const lon = -0.2 + ((q.lon + 0.2 + b.t * q.v) % 0.95); put(q.lat, lon, q.up, heads, i * 3); put(q.lat, lon, q.up, pos, i * 6); put(q.lat + 0.004, lon - q.len, q.up - 0.012, pos, i * 6 + 3); }); dots.geometry.getAttribute('position').needsUpdate = lines.geometry.getAttribute('position').needsUpdate = true; });
  // Three of them close by, hauling strands as thick as towers
  for (const [i, [x, y, z, k]] of ([[-150, -30, -60, 2.5], [-560, 170, -620, 2.1], [150, -190, -420, 1.7]] as const).entries()) {
    const g = s.make('shuttle', shuttle, x, y, z, 0.14, k);
    const cord = s.make('cord', (q) => { q.limb([0, 0, 0], [-2600, -170, 130], 1.3, 5, '#6a2c2c', { gloss: 0.6 }); }, x, y, z);
    s.tick((b) => { for (const o of [g, cord]) o.position.set(x + b.t * (15 - i * 3), y + sin(b.t * 0.5 + i) * 2 + b.t * 1.4, z); cord.position.x -= 22 * k; });
  }
  // A world crossing in front, for a ruler
  s.make('inner', (k) => k.ball(30, 30, 30, '#1c0c18', { n: 30 }), 620, 60, -1100);
  s.cam([-330, -20, 860], [-250, 10, 700], [210, 60, -900], [270, 80, -900], 36);
}
const paintDot = () => paint('dot', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });

// ---------------------------------------------------------------- the frozen world

/** What is left of the sun from the ground: a sickle of light in a net. */
function sickle(c: Ctx, x: number, y: number, r: number, open: number): void {
  c.save();
  const halo = c.createRadialGradient(x, y, r * 0.5, x, y, r * 7);
  halo.addColorStop(0, 'rgba(255,176,96,.62)'); halo.addColorStop(0.25, 'rgba(255,130,80,.24)'); halo.addColorStop(1, 'rgba(255,110,90,0)');
  c.fillStyle = halo;
  c.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
  c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.clip();
  c.fillStyle = '#ffe2a8'; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.fillStyle = '#5a2430'; c.beginPath(); c.arc(x - r * open, y - r * open * 0.35, r, 0, PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,170,100,.45)'; c.lineWidth = max(1, r * 0.02);
  for (let i = -14; i < 15; i++) { c.beginPath(); c.moveTo(x - r, y + i * r * 0.075 - r * 0.2); c.lineTo(x + r, y + i * r * 0.075 + r * 0.2); c.moveTo(x + i * r * 0.075 - r * 0.2, y + r); c.lineTo(x + i * r * 0.075 + r * 0.2, y - r); c.stroke(); }
  c.restore();
}
/** Far ranges of ice, one behind another, each a step paler. */
function ranges(c: Ctx, w: number, y: number, rise: number, tones: string[], seed: number): void {
  tones.forEach((t, j) => {
    const d = dice(seed + j * 13);
    const base = y + j * rise * 0.26;
    c.fillStyle = t;
    c.beginPath(); c.moveTo(0, base + rise * 2);
    let up = d() * rise;
    for (let x = 0; x <= w + 30; x += 12 + d() * 34) { up = max(0, min(rise, up + (d() - 0.5) * rise * 0.55)); c.lineTo(x, base - up * (1 - j * 0.2)); }
    c.lineTo(w, base + rise * 2); c.fill();
  });
}
/** Dead towers: floors of dark glass, snow on every ledge, ice climbing the walls. */
const tower = (seed: number, lit = 0) => (k: Kit): void => {
  const d = dice(seed);
  const base = ['#56678c', '#4a5a80', '#62708e', '#505f7a'][seed % 4]!;
  let [w, q, y] = [78 + d() * 50, 70 + d() * 40, 0];
  const tiers = 2 + floor(d() * 2);
  for (let i = 0; i < tiers; i++) {
    const h = (i ? 110 : 190) + d() * 170;
    k.box(w, h, q, base, { at: [0, y + h / 2, 0], r: 0 });
    for (let f = 1; f < h / 15 - 0.6; f++) k.box(w + 0.8, 6.6, q + 0.8, d() < 0.5 ? '#1c2748' : '#22305a', { at: [0, y + f * 15, 0], r: 0, bare: true });
    for (let c = 0; c < 5; c++) for (const z of [-1, 1]) k.box(3, h, 1.6, shade(base, 0.08), { at: [(c - 2) * w * 0.236, y + h / 2, (z * q) / 2 + z * 0.4], r: 0, bare: true });
    for (let c = 0; c < lit * 9; c++) k.box(6 + d() * 9, 4.6, 1, '#ffcf7a', { at: [(d() - 0.5) * w * 0.86, y + 15 * (1 + floor(d() * (h / 15 - 2))), q / 2 + 1], glow: 1.4, r: 0 });
    k.box(w + 7, 6, q + 7, '#eaf3ff', { at: [0, y + h + 2, 0], r: 2.6, bare: true });
    // Ice in tongues from the ledge
    for (let c = 0; c < 6; c++) k.tube(0, 3 + d() * 4, 18 + d() * 52, '#c4dcf6', { at: [(c - 2.5) * w * 0.17, y + h - 16 - d() * 16, q / 2 + 2.4], rot: [PI, 0, 0], n: 5, bare: true });
    y += h; w *= 0.55 + d() * 0.25; q *= 0.6 + d() * 0.25;
  }
  k.limb([0, y, 0], [2, y + 70 + d() * 60, 0], 2.4, 0.8, '#3a4766');
  // Drift banked against the foot
  for (let i = 0; i < 5; i++) { const a = d() * PI * 2; k.ball(60 + d() * 30, 26 + d() * 26, 50, '#d4e4f8', { at: [cos(a) * 58, 0, sin(a) * 50], n: 12, bare: true }); }
};
const icefield = () => paint('icefield', 1024, 1024, (c, w, h) => {
  const d = dice(5);
  c.fillStyle = '#c3d6ee'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { c.fillStyle = d() < 0.5 ? 'rgba(255,255,255,.17)' : 'rgba(90,130,190,.13)'; c.beginPath(); c.ellipse(d() * w, d() * h, 40 + d() * 150, 10 + d() * 26, 0, 0, PI * 2); c.fill(); }
  for (let i = 0; i < 26; i++) { let [x, y, a] = [d() * w, d() * h, d() * PI * 2]; for (const [col, t] of [['rgba(60,100,170,.5)', 5], ['rgba(255,255,255,.7)', 1.6]] as const) { const g = dice(i * 7 + 1); c.strokeStyle = col; c.lineWidth = t; c.beginPath(); let [px, py, pa] = [x, y, a]; c.moveTo(px, py); for (let j = 0; j < 9; j++) { pa += (g() - 0.5) * 1.1; px += cos(pa) * 44; py += sin(pa) * 44; c.lineTo(px, py); } c.stroke(); } a = x = y = 0; }
}, true);
/** Blocks of tower standing in rows with streets between them. `gap` keeps a lane clear down the middle. */
function city(s: FilmSet, o: { x: [number, number]; z: [number, number]; n: number; seed: number; lit?: number; gap?: number; lean?: number; k?: number; y?: number }): void {
  const d = dice(o.seed);
  const lots: { p: V3; r: V3; s: number }[][] = [[], [], [], []];
  for (let i = 0; i < o.n; i++) {
    let x = o.x[0] + d() * (o.x[1] - o.x[0]);
    const z = o.z[0] + d() * (o.z[1] - o.z[0]);
    if (abs(x) < (o.gap ?? 0)) x = (o.gap ?? 0) * (x < 0 ? -1 : 1) + x;
    lots[i % 4]!.push({ p: [x, (o.y ?? 0) - 6, z], r: [(d() - 0.5) * (o.lean ?? 0.05), floor(d() * 4) * (PI / 2) + (d() - 0.5) * 0.2, (d() - 0.5) * (o.lean ?? 0.05)], s: (0.7 + d() * 0.75) * (o.k ?? 1) });
  }
  lots.forEach((at, i) => at.length && many(s, `tower${i}`, tower(i * 3 + 2, o.lit ?? 0), at));
}
/** Snow in three depths: a haze of specks far off, flakes near the glass. */
const snow = (s: FilmSet, k = 1, y = 160): void => { s.drift(420 * k, [2600, 1100, 1500], 7, '#dfeaff', [38, -62, 10], y).drift(150 * k, [900, 520, 420], 6, '#ffffff', [70, -88, 20], y * 0.7); };

/** A harbor city, a year after the sea stopped. The last convoy goes down into the hill. */
export function earthIce(s: FilmSet): void {
  s.light('#ffb98a', 1.75, '#5f84c8', '#1c2a5c', 0.95, [0.8, 0.34, -0.3], { rim: '#ffb488', shade: '#0c1c58', warm: '#ffd0a0', reach: 1500 });
  s.backdrop((c, w, h) => {
    wash(c, w, h, ['#0c1434', '#26386e', '#7a5a86', '#d98a72', '#8a6a92']);
    stars(c, w, h * 0.4, 160, 8);
    clouds(c, w, h, ['#e89a7a', '#4a4a86', '#a86a7e'], 56, 6, 0.24, 0.14, 0.05, 0.6);
    sickle(c, w * 0.69, h * 0.3, h * 0.074, 0.4);
    ranges(c, w, h * 0.6, h * 0.12, ['#8f7a9e', '#6a6c9e', '#4f5f98'], 4);
  });
  s.scene.fog = new THREE.Fog('#7b78a8', 900, 5200);
  sheet(s, icefield(), 9000, 9000, [0, 0, -2500], [-PI / 2, 0, 0], { lit: true, repeat: [9, 9] });
  city(s, { x: [-2300, 2300], z: [-3300, -1150], n: 74, seed: 12, gap: 160, lean: 0.07, k: 1.25 });
  city(s, { x: [-1500, -560], z: [-1100, -420], n: 7, seed: 4, lean: 0.14, k: 1.15 });
  // A freighter where the sea left her
  const ship = s.make('freighter', (k) => {
    k.loft([[-330, 44, 0, 84, 3], [-300, 54, -26, 84, 3], [240, 54, -26, 84, 3], [320, 26, -10, 96, 2.4], [372, 3, 40, 106, 2]], '#7a3a3c', { n: 20 });
    k.loft([[-331, 45, 62, 86, 3], [240, 55, 62, 86, 3], [321, 27, 72, 98, 2.4], [373, 3.6, 92, 107, 2]], '#d8dfe8', { n: 20, bare: true });
    k.box(70, 96, 88, '#c8d2e0', { at: [-262, 130, 0], r: 3 }).box(58, 26, 96, '#1c2748', { at: [-254, 158, 0], r: 2 }).box(80, 8, 104, '#eef5ff', { at: [-262, 180, 0], r: 3 }).tube(14, 16, 52, '#b0483e', { at: [-292, 206, 0], n: 14 });
    for (let i = 0; i < 24; i++) k.box(56, 24, 27, ['#a8583e', '#3f6a86', '#b08a3e', '#5a6a80'][(i * 7) % 4]!, { at: [-180 + (i % 6) * 62, 98 + floor(i / 12) * 25, (floor(i / 6) % 2 ? 1 : -1) * 18], r: 1 });
    for (let i = 0; i < 3; i++) k.limb([-150 + i * 150, 84, 0], [-150 + i * 150, 230, 0], 4, 3, '#d8a03a').limb([-150 + i * 150, 226, 0], [-80 + i * 150, 176, 0], 2.4, 1.6, '#d8a03a');
    for (let i = 0; i < 20; i++) k.tube(0, 6 + (i % 3) * 3, 40 + (i % 4) * 22, '#c4dcf6', { at: [-300 + i * 31, 60 - (i % 4) * 9, 56], rot: [PI, 0, 0], n: 5, bare: true });
  }, 430, -14, -640, 0.34);
  ship.rotation.z = 0.075; ship.rotation.x = 0.15;
  s.make('floes', (k) => { const d = dice(8); for (let i = 0; i < 46; i++) { const a = d() * PI * 2; const r = 0.86 + d() * 0.4; k.slab([[-34, 0], [-20, 30 + d() * 26], [14, 38 + d() * 20], [40, 0]], 34, d() < 0.4 ? '#8fb4e0' : '#dcebfb', { at: [430 + cos(a) * 400 * r, -8, -640 + sin(a) * 170 * r], rot: [(d() - 0.5) * 0.9, d() * 6, (d() - 0.5) * 0.8], bevel: 4 }); } });
  // The convoy, lamps lit, nose to tail toward the one warm door in the picture
  const crawler = (k: Kit) => { k.box(62, 20, 26, '#c87f3a', { at: [0, 24, 0], r: 3 }).box(20, 13, 24, '#2a3458', { at: [22, 38, 0], r: 3, gloss: 0.8 }).box(36, 17, 25, '#8a94a8', { at: [-10, 40, 0], r: 2 }).box(38, 3, 27, '#f0f6ff', { at: [-10, 50, 0], r: 1.4, bare: true }); for (const z of [-1, 1]) k.box(64, 14, 7, '#1c2036', { at: [0, 8, z * 13], r: 6 }).ball(3, 3, 3, '#fff0c0', { at: [33, 24, z * 8], glow: 2.6, n: 8 }); };
  const road = (u: number): V3 => [-330 + u * 640 - sin(u * 3) * 60, 0, 130 - u * 860 + sin(u * 4) * 60];
  for (let i = 0; i < 9; i++) {
    const g = s.make('crawler', crawler, 0, 0, 0, 0, 0.92);
    const beam = sheet(s, paint('headlamp', 128, 64, (c, w, h) => { const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(0, h * 0.4); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(0, h * 0.6); c.fill(); }), 190, 90, [0, 2, 0], [-PI / 2, 0, 0], { tint: '#ffd898', k: 0.8, add: true, fog: false });
    const at = i / 9.6;
    s.tick((b) => { const u = (at + b.t * 0.006) % 1; const [p, q] = [road(u), road(u + 0.01)]; const a = Math.atan2(-(q[2] - p[2]), q[0] - p[0]); g.position.set(...(p as [number, number, number])); g.rotation.y = a; beam.position.set(p[0] + cos(a) * 118, 1.4, p[2] - sin(a) * 118); beam.rotation.z = a; });
  }
  // Tracks behind them
  s.make('ruts', (k) => { for (let i = -6; i < 30; i++) { const [a, c] = [road(i / 30), road((i + 1) / 30)]; for (const z of [-11, 11]) { const [mx, mz] = [c[0] - a[0], c[2] - a[2]]; k.box(Math.hypot(mx, mz) + 3, 0.6, 6, '#7f93c4', { at: [(a[0] + c[0]) / 2, 0.3, (a[2] + c[2]) / 2 + z], rot: [0, Math.atan2(-mz, mx), 0], r: 0, bare: true }); }; } });
  for (const [c, o] of [['#8a3a3a', 0], ['#3a4a6a', 1], ['#a87a3a', 2]] as const) { const d = dice(3 + o); many(s, `walker${o}`, bystander(c, o === 1), Array.from({ length: 5 }, (_, i) => ({ p: [-300 + i * 70 + o * 24 + d() * 16, 0, 190 + d() * 46] as V3, r: [0, 0.9 + d() * 0.4, 0] as V3, s: 0.3 + d() * 0.05 }))); }
  haze(s, '#e8b0a8', 0.3, [[-300, 110, -900, 2200, 340], [700, 90, -1300, 2400, 420], [0, 180, -2300, 4200, 620]]);
  haze(s, '#a8c0f0', 0.2, [[-200, 30, -60, 1300, 150]]);
  godrays(s, [1270, 1000, -4200], 5200, '#ff9a6a', 0.24, 2, 0.05);
  snow(s);
  s.cam([-560, 120, 640], [-480, 150, 610], [120, 138, -700], [140, 160, -700], 40);
}

/** The Regency comes down through the snow. */
export function raid(s: FilmSet): void {
  s.light('#bcd2ff', 1.5, '#4a68b8', '#141a44', 0.85, [-0.55, 0.62, 0.5], { rim: '#9fc4ff', shade: '#060e3c', warm: '#ffc890', reach: 1500 });
  s.backdrop((c, w, h) => { wash(c, w, h, ['#060a1e', '#142250', '#3a3a6c', '#6a4a62']); clouds(c, w, h, ['#4a5a9a', '#1c2650', '#8a5a6a'], 90, 11, 0.3, 0.22, 0, 0.75); ranges(c, w, h * 0.7, h * 0.1, ['#2c386c', '#222c5a'], 9); });
  s.scene.fog = new THREE.Fog('#2c3868', 700, 4600);
  sheet(s, icefield(), 9000, 9000, [0, -260, -2500], [-PI / 2, 0, 0], { lit: true, repeat: [9, 9], tint: '#8fa4d0' });
  city(s, { x: [-2100, 2100], z: [-2900, -560], n: 64, seed: 31, lean: 0.06, k: 0.95, y: -260 });
  // Troopships: one nearly overhead with its ramp lamps on, the rest coming out of the cloud
  const D = dice(4);
  for (const [i, [x, y, z, k]] of ([[130, 330, -520, 2.5], [-520, 470, -1250, 2.2], [840, 520, -1500, 2.3], [-1150, 610, -2200, 2.4], [260, 640, -2500, 2.4], [1500, 700, -2700, 2.5]] as const).entries()) {
    const g = s.craft((i % 2 ? VESSELS.destroyer : VESSELS.carrier)!(), x, y, z, PI + 0.5 - i * 0.12, k, { thrust: 0.5 });
    const jets = [-1, 1].map((q) => shaft(s, [x + q * 60, y - 20, z], [x + q * 80, y - 420, z + 30], 14, 80, '#ff8a5a', 0.3));
    s.tick((b) => { const down = b.t * (26 - i * 2); g.position.set(x - b.t * 7, y - down, z + b.t * 5); g.rotation.z = 0.05 + sin(b.t * 0.7 + i) * 0.02; jets.forEach((q, j) => q.position.set(x - b.t * 7 + (j ? 60 : -60), y - down - 14, z + b.t * 5)); });
  }
  // Soldiers on lines
  const drop = many(s, 'dropper', (k) => { k.limb([0, 0, 0], [0, 16, 0], 3, 4, '#5a2438').ball(3.6, 4.4, 3.6, '#7a3448', { at: [0, 21, 0], n: 8 }).ball(1.4, 1, 2.6, '#ffb43a', { at: [2.6, 21.4, 0], glow: 2.2, n: 6 }).limb([0, 24, 0], [0, 1400, 0], 0.5, 0.5, '#ffb48a', { bare: true, glow: 0.5 }); }, Array.from({ length: 22 }, () => ({ p: [0, 0, 0] as V3 })));
  const men = Array.from({ length: 22 }, (_, i) => ({ x: (i % 2 ? 130 : -520) + (D() - 0.5) * 260, z: (i % 2 ? -470 : -1180) + (D() - 0.5) * 110, v: 58 + D() * 50, off: D() * 400 }));
  const m4 = new THREE.Matrix4();
  s.tick((b) => { men.forEach((q, i) => { const y = 250 - ((q.off + b.t * q.v) % 480); m4.makeTranslation(q.x - b.t * 7, y, q.z + b.t * 5); for (const o of drop) o.setMatrixAt(i, m4); }); for (const o of drop) o.instanceMatrix.needsUpdate = true; });
  // Searchlights from the roofs, sweeping
  for (const [i, [x, z]] of ([[-760, -700], [-240, -1500], [520, -900], [1080, -1700]] as const).entries()) {
    const m = shaft(s, [x, -200, z], [x, 1500, z], 10, 150, '#cfe4ff', 0.75);
    m.material.uniforms.uK!.value = 0.62;
    s.tick((b) => void m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(sin(b.t * 0.6 + i * 2) * 0.45, 1, 0.1 * cos(b.t * 0.5 + i)).normalize()));
    s.glow('#dff0ff', 150, 1, x, -196, z + 10);
  }
  // Guns that are still working
  for (let i = 0; i < 9; i++) { const x = -700 + i * 190; s.beam([x, -160, -800 - (i % 3) * 300], [x + (D() - 0.5) * 800, 900, -1300 - (i % 3) * 200], i % 2 ? '#ffd08a' : '#8fe0ff', 5, 0.3 + i * 0.42, 0.2); }
  for (const [x, y, z, k, at] of [[-300, -140, -1000, 130, 0.7], [560, -170, -760, 150, 1.8], [-820, -60, -1500, 190, 2.9], [120, -120, -1400, 170, 4], [760, -100, -1300, 190, 5.2]] as const) { s.blast(x, y, z, k, at); }
  s.puffs(12, (q) => [(q() - 0.5) * 2200, -200, -900 - q() * 1200], 420, '#4a4468', 260, 4.5);
  for (const [x, z] of [[-420, -1050], [640, -1200], [60, -1750]] as const) { s.glow('#ff7a3a', 700, 0.55, x, -190, z, 0.08); lamp(s, '#ff8a4a', 3, 700, x, -150, z, 0.2); }
  // The near roof: harbor wall, a gun crew, a warning lamp turning
  s.make('parapet', (k) => {
    k.box(1500, 60, 170, '#3a4670', { at: [0, -100, 190], r: 3 }).box(1520, 12, 40, '#dfeaff', { at: [0, -66, 116], r: 5, bare: true }).box(1500, 26, 22, '#46548a', { at: [0, -62, 112], r: 2 });
    for (let i = 0; i < 9; i++) k.box(12, 34, 26, '#323d68', { at: [-640 + i * 160, -66, 110], r: 2 });
    k.tube(3, 3, 74, '#2a3154', { at: [-236, -34, 150], n: 8 }).box(16, 12, 16, '#ff5a3a', { at: [-236, 8, 150], glow: 1.8, r: 3 });
    k.box(60, 18, 44, '#2c3560', { at: [196, -62, 186], r: 3 }).limb([180, -46, 186], [280, 20, 150], 6, 3.4, '#4a5a86', { gloss: 0.5 }).limb([184, -40, 196], [284, 26, 160], 6, 3.4, '#4a5a86', { gloss: 0.5 }).box(30, 26, 34, '#3a4670', { at: [176, -40, 190], r: 5 });
  });
  s.glow('#ff5a3a', 170, 0.8, -236, 8, 156, 0.3);
  const guard = { look: { skin: '#c89a7a', hair: '#2a2430', style: 'crop', coat: '#4a5a86', trim: '#d8a03a', eyes: '#3a2a2a', age: 0.3 }, outfit: 'coat', arm: 'rifle', gun: 'none', scarf: '#c8483a' } as unknown as FigureLook;
  s.extra(guard, -146, 170, PI / 2 + 0.3, 'idle', -70);
  s.actor('kaito', -40, 176, PI / 2 - 1.05, 'idle', { scarf: '#c23b32' }, -70);
  s.actor('maro', 46, 172, PI / 2 + 0.3, 'idle', {}, -70);
  s.extra({ ...guard, scarf: undefined } as FigureLook, 128, 224, PI / 2 - 0.5, 'idle', -70);
  haze(s, '#7f98d8', 0.26, [[-200, -120, -700, 2200, 300], [500, -90, -1500, 3000, 480]]);
  snow(s, 1.3, 120);
  s.jolt(0.72, 0.5).jolt(1.82, 0.6).jolt(2.95, 0.4);
  s.cam([-40, 62, 560], [30, 40, 520], [40, 96, -300], [60, 66, -300], 42);
}

// ---------------------------------------------------------------- the long way home

/** The old cruiser with one engine left: dark, scorched, bleeding air. */
function lame(s: FilmSet, k: number, turn: number, at: (t: number) => V3): void {
  const g = s.craft(earthship('cruiser'), 0, 0, 0, turn, k, { limp: true, thrust: 0 });
  // The one that still burns
  const flame = s.make('oneflame', (q) => { q.tube(0.2, 5, 62, '#8fe0ff', { at: [-31, 0, 0], rot: [0, 0, PI / 2], glow: 1.9, n: 12 }).tube(0.2, 2.8, 38, '#ffffff', { at: [-19, 0, 0], rot: [0, 0, PI / 2], glow: 2.4, n: 10 }); });
  g.add(flame);
  flame.position.set(-105, 0, 21);
  const lit = s.glow('#7fd8ff', 46, 1, 0, 0, 0);
  g.add(lit);
  lit.position.set(-108, 0, 21);
  s.tick((b) => { g.position.set(...(at(b.t) as [number, number, number])); g.rotation.z = -0.05 + sin(b.t * 0.6) * 0.012; const u = 0.86 + 0.14 * sin(b.t * 43) - (sin(b.t * 2.7) > 0.93 ? 0.6 : 0); flame.scale.set(u, 1, 1); lit.scale.setScalar(46 * u); });
  // Wounds: glowing edges, and frozen air streaming off them
  g.add(s.make('wounds', (q) => {
    const d = dice(9);
    // Plates torn open: a ragged black hole with hot edges, soot dragged aft of it
    for (const [x, y, z, k] of [[-34, 3, 26.4, 1], [24, 4, 26, 0.8], [66, 2, 12, 0.9], [2, 19, 12, 0.7]] as const) {
      const hole = Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * PI * 2; const r = (3.6 + d() * 3.2) * k; return [cos(a) * r * 1.5, sin(a) * r * 0.62] as [number, number]; });
      q.slab(hole.map(([a, b]) => [a * 1.14, b * 1.16] as [number, number]), 1, '#c84a20', { at: [x, y, z], glow: 0.6, bevel: 0.1 }).slab(hole, 1.6, '#0c080e', { at: [x, y, z], bevel: 0.1, bare: true });
      q.slab([[0, 3.4 * k], [0, -3.4 * k], [-42 * k, -1], [-46 * k, 2]], 0.7, '#2a2a34', { at: [x - 6, y, z - 0.2], bevel: 0.05, bare: true });
    }
  }));
  const trail = Array.from({ length: 12 }, () => s.glow('#a8c0e8', 20, 0.16, 0, 0, 0));
  s.tick((b) => trail.forEach((q, i) => { const u = ((b.t * 0.22 + i / 12) % 1); const p = at(b.t); const w = [-40, 18, 58][i % 3]!; const [c, z] = [cos(turn), -sin(turn)]; q.position.set(p[0] + c * (w - u * 260) * k, p[1] + (12 + u * 34) * k, p[2] + z * (w - u * 260) * k + 14 * k); q.scale.setScalar((10 + u * 80) * k); q.material.opacity = (1 - u) * min(1, u * 8); }));
  const d = dice(6);
  for (let i = 0; i < 7; i++) { const w = s.add(wreck(i + 2), 0, 0, 0, i, 0.05 * k); const o: V3 = [-120 - d() * 260, (d() - 0.5) * 90, (d() - 0.5) * 120]; s.tick((b) => { const p = at(b.t); w.position.set(p[0] + o[0] * k * 0.6 - b.t * 9, p[1] + o[1] * k * 0.6, p[2] + o[2] * k * 0.6); w.rotation.set(b.t * 0.4 + i, b.t * 0.3, 0); }); }
}
export function marsOrbit(s: FilmSet): void {
  s.light('#ffe6c8', 2.5, '#c87a5a', '#3a1626', 0.72, [0.72, 0.6, 0.42], { rim: '#ffb890', shade: '#2a0a2c', warm: '#ffd8b0', reach: 900 });
  s.backdrop((c, w, h) => {
    wash(c, w, h, ['#04040d', '#0c0a1c', '#160c18']); stars(c, w, h, 620, 12);
    clouds(c, w, h, ['#3a1c30', '#1a1a40'], 30, 7, 0.16, 0.3, 0, 0.5);
    world(c, w * 0.42, h * 1.94, h * 1.62, { ...WORLDS.mars, light: -0.72, full: 0.62, detail: 3.2, seed: 8 });
    // A rift the length of a continent, with its walls catching the sun
    const d = dice(21);
    c.save(); c.beginPath(); c.arc(w * 0.42, h * 1.94, h * 1.62, 0, PI * 2); c.clip();
    const run = (off: number, wide: number) => { const e = dice(33); const up: [number, number][] = []; const lo: [number, number][] = []; for (let i = 0; i <= 60; i++) { const u = i / 60; const x = w * (0.1 + u * 0.72) + off * 1.5; const y = h * (0.69 - 0.13 * sin(u * PI * 0.92) + 0.03 * sin(u * 9)) + off; const q = wide * sin(u * PI) ** 0.6 * (0.55 + e() * 0.75); up.push([x, y - q * 0.5]); lo.push([x, y + q * 0.5]); } c.beginPath(); up.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); lo.reverse().forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
    // Main trench, then two shorter ones beside it, each a dark floor under a lit far wall
    for (const [off, wide, a] of [[0, 0.058, 1]] as const) {
      c.globalAlpha = a;
      run(off * h, h * wide * 1.5); c.fillStyle = 'rgba(120,48,34,.55)'; c.fill();
      run(off * h, h * wide); c.fillStyle = '#6e2a26'; c.fill();
      run(off * h - h * wide * 0.16, h * wide * 0.62); c.fillStyle = '#3c1420'; c.fill();
      run(off * h + h * wide * 0.36, h * wide * 0.16); c.fillStyle = '#dc8e60'; c.fill();
    }
    c.globalAlpha = 1;
    // Side valleys cut back into the plateau, wedge shaped
    for (let i = 0; i < 22; i++) { const u = 0.12 + d() * 0.76; const x = w * (0.1 + u * 0.72); const y = h * (0.69 - 0.13 * sin(u * PI * 0.92) + 0.03 * sin(u * 9)); const dir = d() < 0.5 ? -1 : 1; const [q, l, k] = [7 + d() * 12, h * (0.02 + d() * 0.022), (d() - 0.5) * 54]; c.fillStyle = d() < 0.5 ? '#6e2a26' : '#54201f'; c.beginPath(); c.moveTo(x - q, y); c.lineTo(x + k * 0.5 - 2, y + dir * l * 0.6); c.lineTo(x + k, y + dir * l); c.lineTo(x + k * 0.5 + 3, y + dir * l * 0.55); c.lineTo(x + q, y); c.fill(); }
    c.restore();
    // Air: a thin bright line along the limb
    c.save(); c.strokeStyle = 'rgba(255,190,150,.8)'; c.lineWidth = 3; c.shadowColor = '#ff9a6a'; c.shadowBlur = 40; c.beginPath(); c.arc(w * 0.42, h * 1.94, h * 1.622, -PI * 0.94, -PI * 0.06); c.stroke(); c.stroke(); c.restore();
  });
  s.aboard('magpieAfter', ['reyes', 'mira', 'maro', 'kaito']);
  lame(s, 1.75, 0.3, (t) => [-120 + t * 13, 34 - t * 2.6, 0]);
  s.add(rock(4, 60), 560, 250, -900);
  const sun = s.flare('#ffd0a0', 150, 1050, 400, -1300);
  s.tick((b) => sun(0.95 + sin(b.t * 2) * 0.03));
  s.drift(90, [1700, 800, 800], 4, '#ffd8c0', [-30, 6, 0]);
  s.cam([-250, 96, 640], [-150, 70, 600], [10, 6, 0], [30, -2, 0], 36);
}
export function homeward(s: FilmSet): void {
  s.light('#ffd8b0', 2.2, '#5f8ad8', '#141a44', 0.8, [0.75, 0.42, -0.2], { rim: '#a8d0ff', shade: '#06103c', warm: '#ffd8b0', reach: 900 });
  s.backdrop((c, w, h) => {
    wash(c, w, h, ['#03040d', '#0a1230', '#050818']); stars(c, w, h, 640, 29);
    clouds(c, w, h, ['#1c2a66', '#3a2a5a'], 30, 9, 0.16, 0.3);
    sickle(c, w * 0.14, h * 0.2, h * 0.05, 0.42);
    world(c, w * 0.73, h * 0.78, h * 0.72, { ...WORLDS.earth, light: -2.5, full: 0.7, detail: 2.2 });
    c.save(); c.strokeStyle = 'rgba(190,226,255,.85)'; c.lineWidth = 3; c.shadowColor = '#8fc8ff'; c.shadowBlur = 44; c.beginPath(); c.arc(w * 0.73, h * 0.78, h * 0.722, PI * 0.95, PI * 1.72); c.stroke(); c.stroke(); c.restore();
  });
  s.aboard('magpieAfter', ['reyes', 'mira', 'maro', 'kaito']);
  lame(s, 1.35, 0.42, (t) => [-210 + t * 17, -20 + t * 2.4, 60 - t * 9]);
  // What used to be the shipyards: a broken ring, two lamps still blinking
  s.make('yardring', (k) => { const d = dice(4); for (let i = 0; i < 30; i++) { const a = -0.5 + (i / 30) * 3.7; const at: V3 = [cos(a) * 330, sin(a) * 330, 0]; if (d() < 0.14) continue; k.box(66, 26, 44, i % 3 ? '#5a688c' : '#75839f', { at, rot: [0, 0, a + PI / 2], r: 3 }).box(40, 8, 60, '#2c3760', { at, rot: [0, 0, a + PI / 2], r: 1 }); if (i % 4 === 0) k.box(12, 90, 14, '#46547c', { at: [cos(a) * 376, sin(a) * 376, 0], rot: [0, 0, a - PI / 2], r: 2 }); } for (const a of [-0.5, 3.2]) k.limb([cos(a) * 330, sin(a) * 330, 0], [cos(a + 0.12) * 350, sin(a + 0.12) * 340, 20], 5, 1, '#38446c'); }, 560, 90, -900, -0.7, 1.05).rotation.x = 0.5;
  for (const [i, p] of ([[400, 330, -860], [800, -80, -1000]] as V3[]).entries()) { const g = s.glow('#ff5a4a', 46, 1.6, ...(p as [number, number, number])); s.tick((b) => void (g.visible = (b.t + i * 0.6) % 1.5 < 0.5)); }
  for (let i = 0; i < 9; i++) { const w = s.add(wreck(i), 200 + (i * 173) % 900 - 300, ((i * 97) % 420) - 220, -420 - (i % 4) * 130, i, 0.35); s.tick((b) => void w.rotation.set(b.t * 0.05 + i, b.t * 0.07, 0)); }
  s.drift(90, [1700, 800, 800], 4, '#dfeaff', [-24, 0, 0]);
  s.cam([-420, 110, 660], [-350, 86, 600], [60, 26, -40], [80, 24, -40], 38);
}

// ---------------------------------------------------------------- under the ice

/** The other half of a letter from another star, in the best room Earth still has. */
export function capsule(s: FilmSet): void {
  s.light('#d8ecff', 1.7, '#5f86d8', '#141a40', 0.85, [0.4, 0.95, 0.75], { rim: '#a8f0ff', shade: '#060f3a', warm: '#dff4ff', reach: 300 });
  s.scene.background = new THREE.Color('#070b1c');
  deck(s, decking('#3c4868', 12, false), -500, -420, 500, 420, 0, 110);
  sheet(s, bulkhead('#3a4874', 41, { rows: 3, lamp: '#8fe0ff' }), 1100, 380, [0, 190, -330], [0, 0, 0], { lit: true, repeat: [2, 1] });
  dusk(s, 1100, 110, [0, 55, -329], [0, 0, 0], 0.6);
  s.make('labribs', (k) => { for (const x of [-420, -210, 210, 420]) k.slab([[0, 0], [0, 380], [70, 380], [34, 300], [22, 0]], 26, '#2c3860', { at: [x, 0, -318], rot: [0, -PI / 2, 0], bevel: 2 }).box(3, 210, 4, '#8fe0ff', { at: [x + 15, 150, -290], glow: 0.9, r: 0 }); });
  // The cradle, and what lies in it: half a seed of some pale stuff, broken clean across
  s.make('cradle', (k) => {
    k.lathe([[96, 0], [92, 8], [60, 13], [48, 22], [44, 44], [60, 54], [62, 58], [0, 58]], '#2f3c68', { gloss: 0.5, n: 10 }).torus(61, 1.1, '#8fe6ff', { at: [0, 57, 0], rot: [PI / 2, 0, 0], glow: 1.4, n: 40 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.3; k.lock([[cos(a) * 52, 56, sin(a) * 34], [cos(a) * 50, 74, sin(a) * 32], [cos(a) * 34, 84, sin(a) * 20]], 3, '#8a96b4', { gloss: 0.8, tip: 0.6 }); }
  });
  const pod = s.make('halfpod', (k) => {
    k.add(new THREE.SphereGeometry(1, 40, 24, 0, PI).scale(1, 1, 1).rotateY(-PI / 2).scale(62, 19, 20), '#e6dcc6', { gloss: 1 });
    // Inside the break: cells like a cut fruit, still lit
    k.add(new THREE.CircleGeometry(1, 36).rotateY(PI / 2).scale(1, 18.4, 19.4), '#4a3a5c', { at: [0.4, 0, 0] });
    for (let i = 0; i < 26; i++) { const [a, r] = [i * 2.4, Math.sqrt(i / 26) * 16]; k.ball(1.1, 2 + (i % 3) * 0.5, 2 + (i % 3) * 0.5, i % 4 ? '#4ac8e8' : '#ffc870', { at: [1.4, sin(a) * r, cos(a) * r], glow: i % 4 ? 0.7 : 1.1, n: 8 }); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; k.lock([[0.6, sin(a) * 18.6, cos(a) * 19.6], [5 + (i % 3) * 3, sin(a) * 18, cos(a) * 19]], 2.4, '#d8ccb4', { tip: 0.1 }); }
    for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.5; k.lock([[-3, sin(a) * 19.3, cos(a) * 20.3], [-34, sin(a) * 16.4, cos(a) * 17.2], [-59, sin(a) * 4.6, cos(a) * 4.6]], 1.1, '#e8a84a', { glow: 0.9, tip: 0.5 }); }
  }, 18, 88, 0, -0.62);
  pod.rotation.z = 0.05;
  s.tick((b) => void (pod.position.y = 88 + sin(b.t * 1.2) * 0.8));
  s.glow('#8fe8ff', 120, 0.24, 34, 90, 14, 0.1);
  lamp(s, '#8fe8ff', 1.3, 260, 90, 120, 90);
  // Half a drawing, thrown up in the air over it: the half they have, and the outline of the half they do not
  const plan = sheet(s, paint('halfplan', 1024, 1024, (c, w) => {
    const m = w / 2;
    c.translate(m, m);
    const half = (from: number, to: number, col: string, dash: number[]) => {
      c.strokeStyle = col; c.setLineDash(dash);
      for (const [r, t] of [[470, 5], [452, 2], [390, 3], [300, 6], [286, 2], [210, 3], [120, 5], [60, 3]] as const) { c.lineWidth = t; c.beginPath(); c.arc(0, 0, r, from, to); c.stroke(); }
      for (let i = 0; i <= 18; i++) { const a = from + ((to - from) * i) / 18; c.lineWidth = i % 3 ? 1.4 : 4; c.beginPath(); c.moveTo(cos(a) * (i % 3 ? 300 : 120), sin(a) * (i % 3 ? 300 : 120)); c.lineTo(cos(a) * 452, sin(a) * 452); c.stroke(); }
    };
    half(PI * 0.5, PI * 1.5, '#ffffff', []);
    half(-PI * 0.5, PI * 0.5, 'rgba(255,255,255,.2)', [5, 22]);
    c.setLineDash([]); c.fillStyle = '#fff';
    const d = dice(3);
    for (let i = 0; i < 15; i++) { const a = PI * 0.55 + (i / 15) * PI * 0.9; c.save(); c.translate(cos(a) * 420, sin(a) * 420); c.rotate(a + PI / 2); for (let j = 0; j < 4; j++) c.fillRect(-20 + j * 10, -8, 3 + d() * 5, 4 + d() * 14); c.restore(); }
    c.fillRect(-2, -500, 4, 1000);
  }), 214, 214, [10, 208, -96], [0, 0, 0], { tint: '#8fe8ff', k: 1.15, add: true, double: true, fog: false });
  s.tick((b) => void (plan.rotation.y = sin(b.t * 0.3) * 0.14));
  shaft(s, [10, 62, -40], [10, 300, -110], 26, 124, '#6fd0ff', 0.2);
  shaft(s, [0, 372, 10], [6, 60, 4], 26, 96, '#dff2ff', 0.32);
  const coat = (i: number): FigureLook => ({ look: { skin: ['#c89a7a', '#7c4a34', '#eec3a4'][i % 3]!, hair: ['#2a2430', '#1f1a22', '#8a4a2e'][i % 3]!, style: (['crop', 'curls', 'bun'] as const)[i % 3]!, coat: '#dfe4ee', trim: '#5a86c8', eyes: '#3a2a2a', age: 0.4 }, outfit: 'coat', arm: 'none', soft: i % 3 > 0 }) as FigureLook;
  // The surgeon who has listened to it for two years, and the people who cannot open it
  s.actor('reyes', -112, 30, -0.1, 'idle', { outfit: 'coat' });
  s.extra(coat(1), 136, 6, PI + 0.3, 'ease');
  s.extra(coat(2), 60, -112, FRONT, 'idle');
  s.extra({ ...coat(0), look: { ...coat(0).look, style: 'swept' } } as FigureLook, -250, -190, FRONT + 0.6, 'work');
  s.make('chair:lab', (k) => seat(k, '#3c4a78', '#26304e', false, true), -250, 0, -190, FRONT + 0.6);
  s.make('labdesk', (k) => { k.box(38, 4, 120, '#8a96b4', { at: [44, 47, 0], r: 1.4 }).box(3, 46, 110, '#4a5880', { at: [60, 23, 0] }).box(3, 30, 48, '#26304e', { at: [58, 72, 20], r: 2 }); }, -250, 0, -190, FRONT + 0.6);
  s.make('labbits', (k) => {
    for (const [x, z, t] of [[300, -210, -0.3], [-420, -120, 0.4]] as const) k.box(110, 130, 50, '#34416c', { at: [x, 65, z], rot: [0, t, 0], r: 4 }).box(96, 3, 52, '#8fe0ff', { at: [x, 120, z], rot: [0, t, 0], glow: 0.8, r: 0 });
    // Probe arms bent over the cradle
    for (const q of [-1, 1]) k.limb([q * 130, 0, -80], [q * 130, 170, -80], 6, 5, '#46547c').limb([q * 130, 170, -80], [q * 62, 156, -30], 4.4, 3, '#5a6a96').limb([q * 62, 156, -30], [q * 40, 122, -10], 2.4, 1, '#8a96b4').ball(6, 6, 6, '#8a96b4', { at: [q * 130, 170, -80] }).ball(2, 2, 2, '#ffb45a', { at: [q * 40, 121, -10], glow: 2 });
    cable(k, [-130, 168, -80], [-300, 0, -140], 20, 2.2); cable(k, [130, 168, -80], [290, 100, -190], 26, 2.2);
  });
  screens(s, [{ at: [300, 90, -180], w: 80, h: 40, rot: [0, -0.3, 0] }, { at: [-60, 214, -327], w: 100, h: 60 }, { at: [-330, 200, -327], w: 100, h: 60, color: '#ffb45a' }, { at: [330, 230, -327], w: 100, h: 60, color: '#ffb45a' }], 0.8);
  haze(s, '#6f98e8', 0.16, [[0, 60, -230, 1100, 220]]);
  gleam(s, '#8fe8ff', 0.5, 20, 90, 170, 130);
  dust(s, 70, '#c8f0ff', 140, [600, 260, 400], 1.8);
  s.cam([128, 108, 392], [78, 112, 300], [2, 112, -20], [6, 122, -20], 33);
}

/** The room where the count is kept. */
export function council(s: FilmSet): void {
  s.light('#ffe6c8', 1.75, '#5f7ec8', '#1c1434', 0.85, [-0.45, 0.95, 0.75], { rim: '#a8d8ff', shade: '#0a1244', warm: '#ffe0b8', reach: 340 });
  s.scene.background = new THREE.Color('#080c1c');
  deck(s, decking('#3a4362', 15, false), -860, -660, 860, 420, 0, 130);
  sheet(s, bulkhead('#2e3a60', 51, { rows: 3 }), 1700, 560, [0, 280, -650], [0, 0, 0], { lit: true, repeat: [2, 1] });
  // The number everybody in the room is trying not to look at, over a map that whitens as it falls
  sheet(s, paint('count', 1536, 640, (c, w, h) => {
    c.fillStyle = '#081230'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,190,255,.2)'; c.lineWidth = 1.5;
    for (let i = 1; i < 16; i++) { c.beginPath(); c.moveTo((i * w) / 16, 0); c.lineTo((i * w) / 16, h); c.stroke(); }
    for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(0, (i * h) / 8); c.lineTo(w, (i * h) / 8); c.stroke(); }
    // Land in dots, the frozen part pale
    const land = (x: number, y: number) => sin(x * 7.1 + 1.3) * cos(y * 5.3 + 0.7) + 0.6 * sin(x * 13.7 + y * 6.1) + 0.42 * cos(x * 23 - y * 11) > 0.24;
    for (let y = 6; y < h; y += 11) for (let x = 6; x < w; x += 11) if (land(x / w, y / h)) { const cold = abs(y / h - 0.5) > 0.1 + 0.06 * sin(x * 0.012); c.fillStyle = cold ? 'rgba(206,232,255,.62)' : 'rgba(255,170,90,.95)'; c.fillRect(x, y, 7, 7); }
    c.fillStyle = 'rgba(255,170,90,.75)'; c.fillRect(0, h * 0.4, w, 2); c.fillRect(0, h * 0.6, w, 2);
  }), 940, 390, [0, 300, -640], [0, 0, 0], { k: 0.85 });
  const digits = sheet(s, paint('412', 768, 384, (c, w, h) => { c.font = "700 360px 'Saira Extra Condensed', 'Arial Narrow', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff'; c.shadowColor = '#ff9a5a'; c.shadowBlur = 26; c.fillText('412', w / 2, h * 0.53); }), 420, 210, [120, 338, -616], [0, 0, 0], { tint: '#ffb060', k: 1.5, add: true, fog: false });
  s.tick((b) => void ((digits.material as THREE.MeshBasicMaterial).color.set('#ffb060').multiplyScalar(1.35 + 0.2 * sin(b.t * 3))));
  s.make('mapframe', (k) => { for (const y of [98, 502]) k.box(980, 14, 26, '#46547c', { at: [0, y, -634], r: 3 }); for (const x of [-484, 484]) k.box(16, 410, 26, '#46547c', { at: [x, 300, -634], r: 3 }); for (const x of [-590, 590]) k.box(60, 560, 60, '#26305a', { at: [x, 280, -610], r: 6 }).box(6, 360, 4, '#ffcf8a', { at: [x, 260, -578], glow: 0.9, r: 0 }); });
  // Side galleries, so that wherever a face is turned there is a room behind it
  for (const x of [-1, 1]) sheet(s, bulkhead('#2e3a60', 52, { rows: 3 }), 1100, 560, [x * 640, 280, -110], [0, -x * PI / 2, 0], { lit: true, repeat: [1.7, 1] });
  s.make('galleries', (k) => { for (const x of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 330 - i * 170; k.box(40, 560, 44, '#26305a', { at: [x * 618, 280, z], r: 4 }).box(70, 14, 172, '#4a5880', { at: [x * 600, 176, z - 85], r: 2 }); for (let j = 0; j < 4; j++) if ((i * 5 + j * 3) % 4 > 1) k.box(6, 8 + (i % 3) * 4, 8, (i + j) % 3 ? '#ffcf8a' : '#8fd0ff', { at: [x * 594, 54 + j * 61 + (i % 2) * 17, z], glow: 1.1, r: 1 }); } });
  // Two curved benches of people who have run out of ideas
  const bench = (r: number, y: number, n: number, from: number, to: number, seed: number) => {
    s.make(`bench${r}`, (k) => {
      const m = 22;
      for (let i = 0; i < m; i++) { const a = from + ((to - from) * (i + 0.5)) / m; const w = ((to - from) * r) / m + 2; k.box(w, 48 + y, 7, '#5a3a34', { at: [cos(a) * (r - 48), (48 + y) / 2, -60 - sin(a) * (r - 48)], rot: [0, a + PI / 2, 0], r: 0 }).box(w + 1, 4, 32, '#8a5a44', { at: [cos(a) * (r - 38), y + 48, -60 - sin(a) * (r - 38)], rot: [0, a + PI / 2, 0], r: 0, gloss: 0.5 }).box(w, 1.6, 2, '#ffcf8a', { at: [cos(a) * (r - 52), y + 38, -60 - sin(a) * (r - 52)], rot: [0, a + PI / 2, 0], glow: 0.9, r: 0 }); if (y) k.box(w + 10, y, 104, '#2c3760', { at: [cos(a) * (r + 16), y / 2, -60 - sin(a) * (r + 16)], rot: [0, a + PI / 2, 0], r: 0 }); }
      });
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * (i + 0.5)) / n;
      const [x, z, t] = [cos(a) * r, -60 - sin(a) * r, PI + a];
      s.make('chair:council', (k) => seat(k, '#4a2a34', '#7a5a3a'), x, y, z, t);
      const j = i * 3 + seed;
      s.extra({ look: { skin: ['#c89a7a', '#7c4a34', '#eec3a4', '#a87452'][j % 4]!, hair: ['#2a2430', '#8d8a8d', '#5a4a44', '#d8d6dc'][(j * 3) % 4]!, style: (['crop', 'bun', 'swept', 'curls'] as const)[j % 4]!, coat: ['#3a4258', '#4a5240', '#54384a'][j % 3]!, trim: '#b09a64', eyes: '#3a2a2a', age: 0.6 }, outfit: 'uniform', arm: 'none', soft: j % 4 === 1 } as FigureLook, x, z, t, 'work', y);
    }
  };
  bench(300, 0, 6, PI * 0.2, PI * 0.8, 1);
  bench(410, 34, 5, PI * 0.24, PI * 0.76, 2);
  s.make('floorlamp', (k) => k.torus(150, 1.4, '#8fd0ff', { at: [0, 0.8, 60], rot: [PI / 2, 0, 0], glow: 1.1, n: 60 }).torus(138, 0.7, '#8fd0ff', { at: [0, 0.8, 60], rot: [PI / 2, 0, 0], glow: 0.8, n: 60 }));
  // He has a lectern to hold on to. She does not need one.
  s.make('lectern', (k) => { k.slab([[22, 0], [22, 44], [18, 47], [40, 54], [42, 50], [38, 0]], 46, '#6a4238', { bevel: 1.4, gloss: 0.4 }).box(3, 2, 40, '#ffcf8a', { at: [40, 50, 0], glow: 1, r: 0 }).torus(9, 1, '#d9a94e', { at: [41, 30, 0], rot: [0, PI / 2, 0], gloss: 1, n: 28 }).box(1.2, 2, 14, '#d9a94e', { at: [41, 30, 0], rot: [0.7, 0, 0], gloss: 1, r: 0.4 }); }, -78, 0, 66, -0.72);
  s.actor('adeyemi', -78, 66, -0.72, 'idle');
  s.actor('maro', 92, 92, PI + 1.12, 'idle');
  lamp(s, '#ffd8a0', 2, 420, -40, 230, 120);
  lamp(s, '#7fb0ff', 2, 600, 0, 300, -330);
  shaft(s, [-60, 440, 40], [-60, 0, 66], 30, 130, '#ffe0b0', 0.26);
  shaft(s, [96, 440, 60], [96, 0, 92], 30, 130, '#ffe0b0', 0.2);
  haze(s, '#7f9ce0', 0.14, [[0, 90, -330, 1300, 260]]);
  gleam(s, '#ffd8a0', 0.4, 0, 130, 230, 120);
  dust(s, 60, '#ffe8c8', 160, [700, 280, 400], 1.8);
  s.cam([44, 104, 400], [14, 110, 344], [6, 108, -40], [4, 122, -40], 33);
}

/** The engine room, before anybody has dared to switch it on. */
export function loomRoom(s: FilmSet): void {
  s.light('#d8ecff', 1.7, '#5f7ed8', '#141040', 0.8, [0.35, 0.8, 0.85], { rim: '#9fe8ff', shade: '#060e40', warm: '#ffe8c0', reach: 320 });
  s.scene.background = new THREE.Color('#060a1a');
  s.scene.fog = new THREE.Fog('#141f4a', 500, 2200);
  const [R, CY, CZ] = [330, 210, -860];
  sheet(s, bulkhead('#2a3868', 61, { rows: 6, lamp: '#8fe0ff' }), 2400, 1300, [0, 260, -1250], [0, 0, 0], { lit: true, repeat: [2.4, 1.6] });
  s.make('hallribs', (k) => { for (const x of [-1, 1]) for (let i = 0; i < 5; i++) k.box(46, 1300, 70, '#2a3666', { at: [x * (560 + i * 14), 260, -1180 + i * 230], r: 6 }); for (const x of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) k.box(5, 26, 5, (i + j) % 3 ? '#8fe0ff' : '#ffcf7a', { at: [x * (534 + i * 14), -140 + j * 100, -1140 + i * 230], glow: 1.1, r: 0 }); for (let i = 0; i < 5; i++) k.box(1240, 40, 56, '#26315c', { at: [0, 760, -1180 + i * 230], r: 6 }); });
  const ring = (key: string, r: number, w: number, n: number, metal: string, eye: string) => s.make(key, (k) => {
    k.torus(r, w, metal, { gloss: 0.9, n: 90 }).torus(r - w - 1.5, 1.6, eye, { glow: 1.7, n: 90 });
    for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; const at: V3 = [cos(a) * r, sin(a) * r, 0]; k.box(w * 2.6, w * 2, w * 3, i % 3 ? '#cdd2de' : '#8a94b0', { at, rot: [0, 0, a], r: 2 }).box(w * 0.7, w * 0.7, w * 3.2, eye, { at: [cos(a) * (r - w * 0.7), sin(a) * (r - w * 0.7), 0], rot: [0, 0, a], glow: 1.4, r: 0 }); }
  }, 0, CY, CZ);
  const [a, b] = [ring('loomouter', R, 22, 24, '#c99448', '#ffd98a'), ring('loominner', R * 0.74, 12, 36, '#a8b4cc', '#8fe6ff')];
  s.tick((q) => { a.rotation.z = q.t * 0.1; b.rotation.z = -q.t * 0.22; b.rotation.y = sin(q.t * 0.4) * 0.1; });
  // Thread across the ring, gathered to a point that is not quite there
  const n = 72; const m = 18;
  const pos = new Float32Array(n * m * 6);
  const col = new Float32Array(n * m * 6);
  const [gold, ice] = [new THREE.Color('#ffce7a'), new THREE.Color('#8fe6ff')];
  for (let i = 0; i < n; i++) for (let j = 0; j < m * 2; j++) (i % 2 ? gold : ice).clone().multiplyScalar(0.5 + 1.3 * ((floor((j + 1) / 2) / m) ** 2)).toArray(col, (i * m * 2 + j) * 3);
  const web = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3)), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  web.frustumCulled = false;
  s.scene.add(web);
  s.tick((q) => {
    const at = (i: number, u: number, o: number) => { const e = (i / n) * PI * 2 + q.t * 0.05; const r = R * 0.7 * (1 - u) + 4; const w = e + u * 1.5; pos[o] = cos(w) * r; pos[o + 1] = CY + sin(w) * r; pos[o + 2] = CZ - Math.exp(-r / 80) * 210 + sin(q.t * 2.4 + r * 0.05) * 4; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { at(i, j / m, (i * m + j) * 6); at(i, (j + 1) / m, (i * m + j) * 6 + 3); }
    web.geometry.getAttribute('position').needsUpdate = true;
  });
  const lit = s.flare('#a8f0ff', 170, 0, CY, CZ - 120);
  s.tick((q) => lit(0.8 + sin(q.t * 3) * 0.08));
  godrays(s, [0, CY, CZ + 60], 1300, '#7fd8ff', 0.42, 6, 0.1);
  lamp(s, '#8fe0ff', 3, 1500, 0, CY, CZ + 170);
  // Cradle and gantries, with people on them the size of rivets
  s.make('loomcradle', (k) => {
    for (const x of [-1, 1]) { k.slab([[0, -420], [0, 40], [60, 90], [90, 60], [120, -420]], 130, '#34426f', { at: [x * 390, CY, CZ], rot: [0, x > 0 ? 0 : PI, 0], bevel: 6, gloss: 0.3 }); for (let i = 0; i < 4; i++) { const y = -60 + i * 150; k.box(230, 7, 60, '#4a5a8a', { at: [x * 470, y, CZ + 130], r: 1 }); rail(k, [[x * 370, CZ + 158], [x * 580, CZ + 158]], 18, '#8a96b8', y + 3, 40); k.box(30, 3, 3, '#ffe0a8', { at: [x * 440, y + 40, CZ + 104], glow: 1.7, r: 0 }); } }
    k.box(1300, 60, 240, '#26315c', { at: [0, -190, CZ], r: 6 });
    for (let i = 0; i < 9; i++) k.tube(8, 8, 900, '#1c2650', { at: [-500 + i * 125, 660, CZ - 210], n: 8, rot: [0, 0, (i - 4) * 0.1] });
  });
  const d = dice(8);
  many(s, 'fitter', bystander('#d8a03a', true), Array.from({ length: 13 }, (_, i) => ({ p: [(i % 2 ? 1 : -1) * (390 + d() * 170), -56.5 + (i % 4) * 150, CZ + 136 + d() * 10] as V3, r: [0, d() * 6, 0] as V3, s: 0.24 })));
  // The gallery they are standing on: grating, a rail behind them, and a lamp that works
  deck(s, decking('#4a5884', 7), -420, -46, 420, 420, 0, 90);
  s.make('gallery', (k) => { rail(k, [[-420, -40], [420, -40]], 46, '#c99448', 0, 70); k.box(840, 14, 8, '#34426f', { at: [0, -7, -46], r: 1 }).box(840, 2, 2, '#ffcf7a', { at: [0, -3, -51], glow: 1.4, r: 0 }); k.box(60, 40, 30, '#3c4a7c', { at: [-190, 20, -14], r: 3 }).box(48, 26, 4, '#1a2448', { at: [-190, 54, -16], rot: [-0.4, 0, 0], r: 2 }); });
  screens(s, [{ at: [-190, 54.6, -13], w: 42, h: 21, rot: [-0.4, 0, 0] }], 1);
  s.actor('mira', -66, 26, -0.7, 'idle', { scarf: '#ffb02e' });
  s.actor('maro', 74, 20, PI + 1.05, 'ease');
  lamp(s, '#ffd8a0', 1.8, 300, 10, 170, 110);
  haze(s, '#7fb0ff', 0.2, [[0, -20, -560, 1500, 300], [0, 380, -980, 1700, 360]]);
  dust(s, 90, '#c8f0ff', 170, [900, 420, 700], 2.2);
  s.cam([60, 96, 300], [26, 106, 236], [-8, 112, -60], [-6, 116, -60], 38);
}

/** Ice worn into columns and curtains, the way water leaves it. */
const icewall = (seed: number) => (k: Kit) => {
  const d = dice(seed);
  for (let i = 0; i < 15; i++) { const [x, w, h] = [(i - 7) * 78 + (d() - 0.5) * 40, 60 + d() * 60, 760 + d() * 420]; k.slab([[-w * 0.6, 0], [-w * 0.42, h * 0.46], [-w * 0.55, h], [w * 0.5, h], [w * 0.36, h * 0.5], [w * 0.62, 0]], 90 + d() * 90, ['#5f94d8', '#78abe4', '#4a7cc4', '#8fc0ee'][floor(d() * 4)]!, { at: [x, 0, (d() - 0.5) * 80], rot: [0, (d() - 0.5) * 0.7, 0], bevel: 14, gloss: 0.6 }); }
  for (let i = 0; i < 26; i++) k.tube(0, 9 + d() * 16, 120 + d() * 240, i % 3 ? '#bfe0fa' : '#8fc0ee', { at: [(d() - 0.5) * 1150, 940 - d() * 60, 60 + d() * 90], rot: [PI, 0, 0], n: 6, gloss: 0.8 });
  for (let i = 0; i < 12; i++) k.ball(70 + d() * 70, 36 + d() * 30, 60, '#cfe4f8', { at: [(d() - 0.5) * 1150, 0, 80 + d() * 50], n: 12, bare: true });
};
export function shipIce(s: FilmSet): void {
  s.light('#ffeccc', 2, '#4f86e0', '#0c1c5a', 0.82, [-0.42, 0.95, 0.42], { rim: '#a8dcff', shade: '#041650', warm: '#ffe8c0', reach: 1700 });
  s.scene.background = new THREE.Color('#0d2a62');
  s.scene.fog = new THREE.Fog('#174486', 900, 5200);
  const M = 7.5;
  // Meltwater over the dock floor, holding the lamps upside down
  sheet(s, icefield(), 7000, 7000, [0, -4, -1400], [-PI / 2, 0, 0], { lit: true, repeat: [6, 6], tint: '#4a78bc' });
  s.craft(orihime(), 60, 330, -700, -0.62, M, { thrust: 0 });
  for (const [x, z, t, k, i] of [[-1700, -900, 0.9, 1.8, 3], [-1500, -1500, 0.5, 1.7, 1], [-300, -2500, 0.1, 2, 2], [1300, -2100, -0.4, 1.9, 3], [2100, -900, -1.1, 1.7, 1], [-2000, -300, 1.3, 1.6, 2]] as const) s.make(`icewall${i}`, icewall(i * 5), x, -40, z, t, k);
  // The roof: a broken dome with daylight coming down through the hole they will leave by
  s.make('iceroof', (k) => { const d = dice(7); for (let i = 0; i < 46; i++) { const a = d() * PI * 2; const r = 1100 + d() * 1500; k.slab([[-320, 0], [-180, 130], [170, 160], [340, 10], [120, -90], [-160, -70]], 260, ['#4a7cc4', '#3a68b0', '#6098da'][i % 3]!, { at: [cos(a) * r, 1660 + d() * 240 - r * 0.12, -900 + sin(a) * r * 0.8], rot: [d() * 0.9, d() * 6, d() * 0.7], bevel: 20 }); if (i % 2) k.tube(0, 26 + d() * 40, 420 + d() * 420, '#a8d0f4', { at: [cos(a) * r, 1380 - r * 0.1, -900 + sin(a) * r * 0.8], rot: [PI, 0, 0], n: 6, gloss: 0.7 }); } });
  for (const [x, z, w, k] of [[-260, -900, 300, 0.42], [260, -700, 210, 0.36], [620, -1100, 260, 0.3], [-700, -1200, 180, 0.3]] as const) shaft(s, [x - 260, 1900, z - 100], [x + 160, -10, z + 60], w * 0.45, w, '#cfeaff', k);
  // Scaffolds up both flanks, each floor lit; gantries reach over her
  const [c, q] = [cos(-0.62), -sin(-0.62)];
  const on = (along: number, out: number): [number, number] => [60 + c * along - -q * -out * 1, -700 + q * along + c * out];
  const frame = (k: Kit) => {
    for (const x of [-90, 90]) for (const z of [-34, 34]) k.box(9, 620, 9, '#c8862e', { at: [x, 310, z], r: 0 });
    for (let i = 0; i < 6; i++) { const y = 40 + i * 104; k.box(200, 6, 84, '#4a5880', { at: [0, y, 0], r: 0 }); rail(k, [[-96, 40], [96, 40]], 24, '#d8a03a', y + 3, 48); for (const x of [-60, 40]) k.box(26, 4, 4, '#fff0c8', { at: [x, y + 78, 30], glow: 2, r: 0 }); k.limb([-90, y, 36], [90, y + 100, 36], 2.6, 2.6, '#a86c26'); if (i % 2) k.box(40, 28, 30, ['#3f6a96', '#b0483e'][i % 4 === 1 ? 0 : 1]!, { at: [54, y + 17, -10], r: 2 }); }
  };
  const men: { p: V3; r: V3; s: number }[] = [];
  const d = dice(19);
  for (const [along, out] of [[-560, 420], [-180, 420], [-420, -400], [-60, -400], [300, -400], [620, -330]] as const) {
    const [x, z] = on(along, out);
    const turn = -0.62 + (out > 0 ? 0 : PI);
    s.make('scaffold', frame, x, 0, z, turn);
    for (let i = 0; i < 5; i++) { const [u, w] = [(d() - 0.5) * 150, 14 + d() * 16]; men.push({ p: [x + cos(turn) * u + sin(turn) * w, 43 + floor(d() * 6) * 104, z - sin(turn) * u + cos(turn) * w], r: [0, d() * 6, 0], s: 0.17 }); }
  }
  // Keel blocks and the people walking under them
  for (let i = -4; i < 5; i++) { const [x, z] = on(i * 170, 0); s.make('keelblock', (k) => k.slab([[-80, 0], [-44, 150], [44, 150], [80, 0]], 60, '#3c4a78', { bevel: 5 }).box(90, 10, 66, '#d8a03a', { at: [0, 154, 0], r: 2 }), x, 0, z, -0.62 + PI / 2); }
  for (let i = 0; i < 34; i++) men.push({ p: [60 + d() * 1000, -3, 60 + d() * 560], r: [0, d() * 6, 0], s: 0.17 });
  many(s, 'yardhand', bystander('#d87a2e', true), men);
  // Trucks with their lamps on, cranes, welders
  for (const [x, z, t] of [[330, 420, 0.4], [760, 330, 2.4], [560, 120, 0.9]] as const) { s.make('truck', (k) => { k.box(52, 17, 20, '#d8a03a', { at: [-4, 17, 0], r: 2 }).box(15, 20, 19, '#e8edf6', { at: [30, 18, 0], r: 3 }).box(5, 8, 17, '#1c2748', { at: [36, 23, 0], r: 1 }); for (const u of [-20, 0, 28]) k.tube(6, 6, 22, '#161a2c', { at: [u, 6, 0], rot: [PI / 2, 0, 0], n: 12 }); for (const u of [-6, 6]) k.ball(2, 2, 2, '#fff0c0', { at: [38.4, 13, u], glow: 2.6, n: 8 }); }, x, -3, z, t); s.glow('#ffe0a0', 90, 0.6, x + cos(t) * 42, 12, z - sin(t) * 42); }
  for (const [x, z, t] of [[-560, 260, -0.2], [1500, -700, 2.6]] as const) s.make('dockcrane', (k) => { for (const a of [-60, 60]) for (const b of [-60, 60]) k.limb([a, 0, b], [a * 0.5, 760, b * 0.5], 11, 8, '#c8562e'); for (let i = 0; i < 7; i++) { const [u, w] = [60 - i * 4.4, 60 - (i + 1) * 4.4]; k.limb([-u, i * 108, u], [w, (i + 1) * 108, w], 4, 4, '#a8442a').limb([u, i * 108, u], [u * 0.92, i * 108, -u], 4, 4, '#a8442a'); } k.box(90, 60, 80, '#d8a03a', { at: [0, 790, 0], r: 6 }).box(820, 34, 40, '#c8562e', { at: [330, 838, 0], r: 3 }).box(130, 70, 70, '#3c4a78', { at: [-140, 830, 0], r: 6 }).limb([620, 822, 0], [620, 520, 0], 2.4, 2.4, '#161a2c').box(44, 30, 44, '#d8a03a', { at: [620, 505, 0], r: 4 }).ball(9, 9, 9, '#ff5a3a', { at: [740, 866, 0], glow: 2.2 }); }, x, 0, z, t);
  for (const [i, [along, y, out]] of ([[-300, 380, 170], [260, 300, 190], [520, 420, 120], [-560, 300, 150]] as const).entries()) { const [x, z] = on(along, out); const lit = s.flare('#cfeaff', 46, x, y, z); s.tick((b) => lit((b.t + i * 0.7) % 1.7 < 0.9 && floor(b.t * 24 + i) % 3 ? 0.9 : 0)); }
  for (const [x, z] of [[180, 260], [660, 200], [980, 60]] as const) { s.glow('#ffd890', 330, 0.5, x, 130, z); lamp(s, '#ffcf8a', 3, 700, x, 150, z); gleam(s, '#ffd890', 0.6, x, z + 110, 90, 420); }
  haze(s, '#8fc4ff', 0.34, [[-300, 150, -1500, 3200, 560], [400, 90, -260, 2200, 260], [-500, 700, -1900, 3000, 700]]);
  s.drift(160, [1900, 1100, 1300], 6, '#e8f6ff', [8, -26, 0], 420);
  s.cam([930, 40, 760], [880, 96, 700], [330, 330, -420], [350, 420, -420], 52);
}

/** Out of the ice: dawn behind her, the drowned city on both sides, and everybody who could climb a roof. */
export function launch(s: FilmSet): void {
  s.light('#ffcf96', 2.1, '#5f86dc', '#1c2a66', 0.85, [-0.7, 0.42, 0.55], { rim: '#ffd8a8', shade: '#0c1c66', warm: '#ffdcb0', reach: 1900 });
  s.backdrop((c, w, h) => { wash(c, w, h, ['#101a48', '#34489a', '#b0708e', '#ffb27a', '#ffd8a4']); stars(c, w, h * 0.4, 140, 3); clouds(c, w, h, ['#ffc48c', '#3c4a92', '#d8848a', '#5a5aa0'], 80, 6, 0.26, 0.16, 0.04, 0.72); sickle(c, w * 0.16, h * 0.56, h * 0.07, 0.5); ranges(c, w, h * 0.74, h * 0.1, ['#a07a9c', '#6a70a8'], 15); });
  s.scene.fog = new THREE.Fog('#a888ac', 1100, 6200);
  sheet(s, icefield(), 11000, 11000, [0, -122, -2800], [-PI / 2, 0, 0], { lit: true, repeat: [10, 10], tint: '#cfdcf2' });
  city(s, { x: [-3400, 3400], z: [-4300, -1900], n: 74, seed: 71, lean: 0.06, k: 1.35, y: -122 });
  city(s, { x: [1350, 2300], z: [-1500, -500], n: 6, seed: 9, lean: 0.08, k: 1.5, y: -122 });
  city(s, { x: [-2500, -1500], z: [-1500, -600], n: 6, seed: 12, lean: 0.08, k: 1.5, y: -122 });
  const ship = s.craft(orihime(), 0, 0, 0, -0.62, 5, { thrust: 1.5 });
  const d = dice(8);
  const shard = (n: number) => (k: Kit) => void k.add(chunk(n, 62), '#dfeaf8', { gloss: 0.3 });
  const bits = Array.from({ length: 58 }, (_, i) => ({ g: s.make(`shard${i % 5}`, shard(i % 5), 0, 0, 0, d() * 6, 0.3 + d() ** 2 * 1.9), a: PI * (0.86 + d() * 1.28), v: 130 + d() * 520, up: 260 + d() * 720, r: 180 + d() * 360 }));
  s.tick((b) => {
    const u = b.t + 0.2;
    ship.position.set(-260 + u * 42, -420 + 182 * u + u * u * 17, -360 + u * 30);
    ship.children[0]!.rotation.z = 0.3 + sin(b.t * 30) * 0.003;
    bits.forEach((q) => { q.g.position.set(-60 + cos(q.a) * (q.r + q.v * u), max(-114, -122 + q.up * u - 240 * u * u), -260 + sin(q.a) * (q.r * 0.6 + q.v * u * 0.7)); q.g.rotation.set(u * q.v * 0.008, u, u * 0.7); });
  });
  // The harbor floor stands on end round the hole
  s.make('crater', (k) => { const e = dice(18); for (let i = 0; i < 30; i++) { const a = PI * 2 * (i / 30) + e() * 0.12; if (sin(a) > 0.5 && i % 2) continue; const [x, z] = [-60 + cos(a) * (640 + e() * 130), -300 + sin(a) * (330 + e() * 90)]; const h = 60 + e() * 200; const q = (e() - 0.5) * 90; k.slab([[-90, -40], [-74, h * 0.4], [-34 + q, h * 0.8], [q, h], [30 + q * 0.5, h * 0.7], [80, h * 0.34], [96, -40]], 46 + e() * 30, ['#7fb0e8', '#a8cdf4', '#cfe4fa'][floor(e() * 3)]!, { at: [x, -122, z], rot: [(sin(a) > 0 ? 1 : -1) * (0.35 + e() * 0.4), PI / 2 - a + e() * 0.5, (e() - 0.5) * 0.5], bevel: 7 }); } });
  s.puffs(20, (q) => [-60 + (q() - 0.5) * 1500, -130, -460 + (q() - 0.5) * 420], 420, '#8c9fd2', 210, 3);
  s.puffs(9, (q) => [-60 + (q() - 0.5) * 1300, -140, -120 + q() * 120], 230, '#b8c6ea', 80, 2.4);
  s.puffs(9, (q) => [-560 + (q() - 0.5) * 420, -120, -640 - q() * 160], 400, '#e09a86', 230, 2.6);
  const lit = s.flare('#9fe0ff', 260, -520, -60, -560);
  s.tick((b) => lit(max(0, 0.9 - b.t * 0.16)));
  godrays(s, [-420, 40, -900], 3200, '#ffc890', 0.36, 3, 0.08);
  // A roof at the edge of the ice, and who is on it
  s.make('watchroof', (k) => { k.box(520, 60, 150, '#5a6690', { at: [560, -110, 640], r: 3 }).box(530, 7, 158, '#eaf2ff', { at: [560, -79, 640], r: 2.6, bare: true }); for (let i = 0; i < 7; i++) k.box(4, 26, 4, '#3c4672', { at: [320 + i * 80, -64, 712], r: 0 }); k.box(500, 3, 3, '#3c4672', { at: [560, -51, 712], r: 0 }); });
  for (const [i, col] of ['#8a3a3a', '#3a5a86', '#b08a3a', '#4a7a5a'].entries()) many(s, `crowd${i}`, bystander(col), Array.from({ length: 6 }, () => ({ p: [350 + d() * 430, -75.5, 590 + d() * 96] as V3, r: [0, PI * 0.72 + (d() - 0.5) * 0.6, 0] as V3, s: 0.34 + d() * 0.06 })));
  s.drift(240, [2400, 1200, 1200], 9, '#f4f8ff', [50, -80, 0], 260);
  s.rays(0.05, 0.7, 0.8, 0, [-60, 40, 0]).jolt(0.05, 1.7).jolt(1.2, 0.9).jolt(2.4, 0.5).cam([190, -44, 1160], [290, -30, 1230], [30, 90, -200], [70, 400, -200], 50);
}

/** The morning the net came off the sun. */
export function sunrise(s: FilmSet): void {
  s.light('#ffd48a', 2.3, '#8fa8f0', '#4a3a7a', 0.9, [0.5, 0.34, -0.8], { rim: '#ffe0a0', shade: '#1c2a7c', warm: '#ffe4b0', reach: 420 });
  s.backdrop((c, w, h) => {
    wash(c, w, h, ['#24408c', '#7a78b8', '#f0a07c', '#ffd890', '#fff0c0']);
    clouds(c, w, h, ['#ffe0a0', '#ff9a7a', '#5a5a9c', '#ffc48a'], 90, 3, 0.26, 0.14, 0.02, 0.66);
    const [x, y, q] = [w * 0.6, h * 0.5, h * 0.17];
    const g = c.createRadialGradient(x, y, 0, x, y, h * 0.95); g.addColorStop(0, 'rgba(255,248,214,.98)'); g.addColorStop(0.16, 'rgba(255,232,160,.8)'); g.addColorStop(0.5, 'rgba(255,190,110,.25)'); g.addColorStop(1, 'rgba(255,170,110,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fffbe4'; c.beginPath(); c.arc(x, y, q, 0, PI * 2); c.fill();
    // What is left of the shroud, streaming off in the wind of it
    const d = dice(9);
    for (let i = 0; i < 90; i++) { const a = PI * (0.55 + d() * 0.95); const [sx, sy] = [x + cos(a) * q * (0.98 + d() * 0.05), y + sin(a) * q]; const l = q * (0.6 + d() * 3.6); c.strokeStyle = `rgba(${d() < 0.5 ? '96,44,60' : '150,74,60'},${0.3 + d() * 0.5})`; c.lineWidth = 1 + d() * 3.4; c.beginPath(); c.moveTo(sx, sy); c.bezierCurveTo(sx - l * 0.3, sy - l * 0.12, sx - l * 0.7, sy + (d() - 0.6) * l * 0.3, sx - l, sy - l * (0.12 + d() * 0.3)); c.stroke(); }
    ranges(c, w, h * 0.68, h * 0.1, ['#d89a8e', '#a07a9c', '#6a66a0'], 4);
  });
  s.scene.fog = new THREE.Fog('#e0a690', 900, 5200);
  sheet(s, icefield(), 9000, 9000, [0, -240, -2700], [-PI / 2, 0, 0], { lit: true, repeat: [8, 8], tint: '#b8c8ee' });
  city(s, { x: [-2300, 2300], z: [-3400, -1100], n: 54, seed: 44, lit: 1, gap: 300, lean: 0.03, k: 0.95, y: -240 });
  // The hill they ran up
  s.make('hill', (k) => { k.ball(620, 120, 330, '#a8b4dc', { at: [0, -120, 0], n: 48, bare: true }); });
  const rise = (x: number, z: number) => -120 + 120 * Math.sqrt(1 - (x / 620) ** 2 - (z / 330) ** 2);
  const KID = [['#d9a987', '#5a3020', '#c8483a'], ['#7c4a34', '#231a22', '#e0a83a'], ['#eec3a4', '#c9612e', '#3a8aa0'], ['#c08a66', '#2b2a33', '#7a5ab0']] as const;
  KID.forEach(([skin, hair, coat], i) => { const [x, z] = ([[-140, 70], [-78, 10], [-6, 74], [54, 22]] as [number, number][])[i]!; s.extra({ look: { skin, hair, style: i % 2 ? 'crop' : 'swept', coat, trim: shade(coat, 0.3), eyes: '#4a3a2a', age: 0 }, outfit: 'uniform', arm: 'none', size: 0.6 + (i % 2) * 0.09, scarf: shade(coat, 0.2), soft: true } as FigureLook, x, z, PI / 2 + [0.5, -0.1, 0.9, 0.35][i]!, i % 2 ? 'cheer' : 'idle', rise(x, z)); });
  s.actor('adeyemi', 136, 60, PI / 2 + 0.75, 'ease', {}, rise(136, 60));
  godrays(s, [560, 330, -2600], 4200, '#ffe0a0', 0.4, 5, 0.1);
  haze(s, '#ffd0a0', 0.3, [[-300, -140, -1200, 2600, 320], [500, -100, -2000, 3200, 420]]);
  s.drift(70, [900, 420, 600], 5, '#fff2d0', [12, 10, 0], 120);
  s.cam([-60, 66, 400], [-36, 96, 420], [26, 92, -100], [36, 104, -100], 38);
}

/** Close alongside as she goes: plates, ports, turrets, then the whole of her against home. */
export function flyby(s: FilmSet): void {
  s.light('#fff0d8', 2.4, '#6f94f0', '#1c1c54', 0.85, [-0.55, 0.62, 0.55], { rim: '#a8d0ff', shade: '#0c1460', warm: '#ffe4b8', reach: 900 });
  s.backdrop((c, w, h) => { wash(c, w, h, ['#040716', '#0c1a48', '#080c22']); stars(c, w, h, 560, 7); clouds(c, w, h, ['#2a4a9a', '#4a3a8a'], 40, 12, 0.16, 0.3); world(c, w * 0.24, h * 0.98, h * 0.74, { ...WORLDS.earth, light: -0.8, full: 0.75, detail: 2 }); c.save(); c.strokeStyle = 'rgba(190,226,255,.8)'; c.lineWidth = 3; c.shadowColor = '#8fc8ff'; c.shadowBlur = 40; c.beginPath(); c.arc(w * 0.24, h * 0.98, h * 0.742, -PI, 0); c.stroke(); c.restore(); });
  const ship = s.craft(orihime(), 0, 0, 0, 0.36, 3.1, { thrust: 1.2 });
  ship.children[0]!.rotation.x = 0.1;
  s.tick((b) => void ship.position.set(-420 + b.t * 104, -34 + sin(b.t) * 5, -120 + b.t * 6));
  [0, 1, 2].forEach((i) => { const w = s.craft(wing(i === 1 ? '#ffb02e' : '#ff5a4a'), 0, 0, 0, 0.36, 1.7); s.tick((b) => { w.position.set(-700 + b.t * 175 - i * 130, 120 - i * 82 + sin(b.t * 2 + i) * 6, 250 + i * 46); w.rotation.x = 0.2 + sin(b.t + i) * 0.22; }); });
  s.drift(180, [2600, 900, 900], 6, '#dfe8ff', [-190, 0, 0]);
  s.cam([-150, -40, 760], [230, 60, 860], [-120, 40, 0], [60, 26, 0], 42);
}

/** Kharis: glass forests, two moons, and nobody's footprints. */
export function desert(s: FilmSet): void {
  s.light('#fff0c8', 2.1, '#a898f4', '#6a4a8a', 1, [-0.7, 0.7, 0.5], { rim: '#fff0c8', shade: '#3c1c80', warm: '#fff0d0', reach: 420 });
  s.backdrop((c, w, h) => { wash(c, w, h, ['#3c50b8', '#9a8ae0', '#ffb8c0', '#ffe8c8']); stars(c, w, h * 0.35, 90, 5); clouds(c, w, h, ['#ffffff', '#ffb0c8', '#8a8ae0'], 60, 5, 0.22, 0.13, 0.12, 0.7); world(c, w * 0.72, h * 0.3, h * 0.24, { ...WORLDS.saturn, light: -2.4, full: 0.6, detail: 1.4 }); world(c, w * 0.5, h * 0.14, h * 0.05, { ...WORLDS.mars, light: -2.4, full: 0.6 }); ranges(c, w, h * 0.66, h * 0.13, ['#d8a8c8', '#c08ab8', '#a878b0'], 6); });
  s.scene.fog = new THREE.Fog('#e6b4cc', 700, 3600);
  sheet(s, paint('dunes', 1024, 1024, (c, w, h) => { const d = dice(4); c.fillStyle = '#efdcc4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const y = (i / 90) * h; c.strokeStyle = i % 2 ? 'rgba(180,130,150,.26)' : 'rgba(255,255,255,.4)'; c.lineWidth = 3 + d() * 4; c.beginPath(); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + sin((x / w) * PI * 4 + i * 0.4) * 9); c.stroke(); } }, true), 8000, 8000, [0, 0, -2500], [-PI / 2, 0, 0], { lit: true, repeat: [14, 14] });
  const glass = (seed: number) => (k: Kit) => { const d = dice(seed); for (let i = 0; i < 8; i++) { const [a, l, r] = [d() * PI * 2, 120 + d() * 250, 12 + d() * 20]; const [x, z] = [cos(a) * 34, sin(a) * 34]; const col = ['#8fe0d0', '#c8a0f8', '#ffb8d8', '#9fc0ff'][floor(d() * 4)]!; k.tube(r, 0, l, col, { at: [x + cos(a) * l * 0.16, l / 2 - 8, z + sin(a) * l * 0.16], rot: [sin(a) * 0.3, 0, -cos(a) * 0.3], n: 6, gloss: 1 }); } };
  const d = dice(6);
  for (let i = 0; i < 3; i++) many(s, `glass${i}`, glass(i * 4 + 3), Array.from({ length: 9 }, () => { const z = -330 - d() * 1900; return { p: [(d() - 0.5) * (900 - z * 0.9), -4, z] as V3, r: [0, d() * 6, 0] as V3, s: 0.8 + d() * 1.5 }; }));
  s.make('dune', (k) => { for (let i = 0; i < 7; i++) k.ball(420, 46 + i * 7, 180, '#d8c0ac', { at: [(i - 3) * 380, -14, -420 - (i % 3) * 320], n: 30, bare: true }); });
  s.actor('juno', -94, 46, FRONT + 0.75, 'idle', { outfit: 'void', scarf: '#2ac0d8' });
  s.actor('reyes', 4, 0, FRONT - 0.25, 'idle', { outfit: 'coat', scarf: '#9a7aff' });
  s.actor('kaito', 98, 40, FRONT - 0.7, 'idle', { scarf: '#ff5a4a' });
  haze(s, '#ffd8e0', 0.34, [[0, 60, -700, 2400, 260], [300, 120, -1500, 3200, 400]]);
  s.drift(110, [1000, 360, 700], 4, '#fff8e0', [60, 4, 0], 110);
  s.cam([-90, 70, 400], [60, 96, 372], [0, 88, -40], [4, 94, -40], 34);
}
