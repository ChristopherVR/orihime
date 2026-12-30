import * as THREE from 'three';
import { ease, focus, pulse } from './lastWatch.ts';
import { shoreRadio } from './fieldRadio.ts';
import { cosmos } from './orbit.ts';
import { sand, forest } from './kharis.ts';
import { iceCoast, ridge, skyOver } from './horizon.ts';
import { home, world } from './planets.ts';
import { traceContinents } from './heavens.ts';
import { bulkhead, bystander, deck, decking, dust, gleam, godrays, haze, lamp, many, paint, rail, seat, shaft, sheet } from './scenery.ts';
import { VESSELS, magpie, orihime, rock, shuttle, wing, wreck } from './ships.ts';
import type { FigureLook } from './people.ts';
import type { FilmSet } from './stages.ts';
import { dice, shade, type Kit, type V3 } from './toon.ts';

import { chunk } from './stone.ts';
import { wrapSun } from './weaving.ts';
import { evacuation } from './winter.ts';

/** The big pictures: the dying sun, the frozen world, the ship under the ice. Everything here is about size. */
const { PI, sin, cos, min, max, abs, floor, hypot } = Math;
const FRONT = -PI / 2;

// ---------------------------------------------------------------- the sun and the Pall

/** The loom ships of the Pall: a dark shuttle with a burning eye and a thread behind it. */
const loomShuttle = (k: Kit) => {
  k.loft([[-26, 1.4, -1, 1], [-14, 6, -3.4, 3.6], [6, 7.4, -4, 4.6], [22, 3.4, -2, 2.4], [38, 0.5, -0.4, 0.5]], '#3a2434', { gloss: 0.6, n: 14 });
  k.tube(6.4, 6.4, 15, '#7a3a30', { at: [-3, 1, 0], rot: [PI / 2, 0, 0], n: 16, gloss: 0.5 }).tube(3, 3, 16.4, '#ffc070', { at: [-3, 1, 0], rot: [PI / 2, 0, 0], glow: 1.6, n: 12 });
  k.lock([[0, 4, 0], [-14, 13, 0], [-30, 15, 0]], 2, '#54303e', { flat: 0.4 }).ball(1.5, 1.2, 1.5, '#ffe0a0', { at: [25, 2.2, 0], glow: 2.6, n: 8 });
};
export function sunDim(s: FilmSet): void {
  cosmos(s, 'fire');
  s.light('#ffb060', 2.2, '#7a3a5a', '#180818', 0.62, [0.75, 0.16, -0.62], { rim: '#ffa050', shade: '#2a0822', warm: '#ffc070', reach: 900 });
  const [R, X, Y, Z] = [1500, 1050, 250, -3300];
  const pall = wrapSun(s, R, [X, Y, Z], false);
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
  s.own(lines.geometry, dots.geometry);
  s.scene.add(dots);
  const crew = Array.from({ length: N }, () => ({ lat: (d() - 0.5) * 2.1, lon: -0.2 + d() * 0.8, v: 0.02 + d() * 0.035, up: 1.075 + d() * 0.05, len: 0.05 + d() * 0.13 }));
  const v = new THREE.Vector3();
  const put = (lat: number, lon: number, r: number, to: Float32Array, i: number) => { v.set(sin(lon) * cos(lat), sin(lat), cos(lon) * cos(lat)).multiplyScalar(R * r).applyEuler(pall.rotation).add(pall.position).toArray(to, i); };
  s.tick((b) => { crew.forEach((q, i) => { const lon = -0.2 + ((q.lon + 0.2 + b.t * q.v) % 0.95); put(q.lat, lon, q.up, heads, i * 3); put(q.lat, lon, q.up, pos, i * 6); put(q.lat + 0.004, lon - q.len, q.up - 0.012, pos, i * 6 + 3); }); dots.geometry.getAttribute('position').needsUpdate = lines.geometry.getAttribute('position').needsUpdate = true; });
  // Three of them close by, hauling strands as thick as towers
  for (const [i, [x, y, z, k]] of ([[-150, -30, -60, 2.5], [-560, 170, -620, 2.1], [150, -190, -420, 1.7]] as const).entries()) {
    const g = s.make('shuttle', loomShuttle, x, y, z, 0.14, k);
    const cord = s.make('cord', (q) => { q.limb([0, 0, 0], [-2600, -170, 130], 1.3, 5, '#6a2c2c', { gloss: 0.6 }); }, x, y, z);
    s.tick((b) => { for (const o of [g, cord]) o.position.set(x + b.t * (15 - i * 3), y + sin(b.t * 0.5 + i) * 2 + b.t * 1.4, z); cord.position.x -= 22 * k; });
  }
  // A world crossing in front, for a ruler
  s.make('inner', (k) => k.ball(30, 30, 30, '#1c0c18', { n: 30 }), 620, 60, -1100);
  s.cam([-330, -20, 860], [-250, 10, 700], [210, 60, -900], [270, 80, -900], 36);
}
const paintDot = () => paint('dot', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });

// ---------------------------------------------------------------- the frozen world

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
    for (let c = 0; c < 6; c++) k.tube(0, 3 + d() * 4, 18 + d() * 52, '#c4dcf6', { at: [(c - 2.5) * w * 0.17, y + h - 16 - d() * 16, q / 2 + 2.4], n: 5, bare: true });
    y += h; w *= 0.55 + d() * 0.25; q *= 0.6 + d() * 0.25;
  }
  k.limb([0, y, 0], [2, y + 70 + d() * 60, 0], 2.4, 0.8, '#3a4766');
  // Drift banked against the foot
  for (let i = 0; i < 5; i++) { const a = d() * PI * 2; k.ball(60 + d() * 30, 26 + d() * 26, 50, '#d4e4f8', { at: [cos(a) * 58, 0, sin(a) * 50], n: 12, bare: true }); }
};
export const icefield = () => paint('icefield', 1024, 1024, (c, w, h) => {
  const d = dice(5);
  c.fillStyle = '#c3d6ee'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { c.fillStyle = d() < 0.5 ? 'rgba(255,255,255,.17)' : 'rgba(90,130,190,.13)'; c.beginPath(); c.ellipse(d() * w, d() * h, 40 + d() * 150, 10 + d() * 26, 0, 0, PI * 2); c.fill(); }
  for (let i = 0; i < 26; i++) { let [x, y, a] = [d() * w, d() * h, d() * PI * 2]; for (const [col, t] of [['rgba(60,100,170,.5)', 5], ['rgba(255,255,255,.7)', 1.6]] as const) { const g = dice(i * 7 + 1); c.strokeStyle = col; c.lineWidth = t; c.beginPath(); let [px, py, pa] = [x, y, a]; c.moveTo(px, py); for (let j = 0; j < 9; j++) { pa += (g() - 0.5) * 1.1; px += cos(pa) * 44; py += sin(pa) * 44; c.lineTo(px, py); } c.stroke(); } a = x = y = 0; }
}, true);
/** Blocks of tower standing in rows with streets between them. `gap` keeps a lane clear down the middle. */
export function city(s: FilmSet, o: { x: [number, number]; z: [number, number]; n: number; seed: number; lit?: number; gap?: number; channel?: boolean; lean?: number; k?: number; y?: number }): void {
  const d = dice(o.seed);
  const lots: { p: V3; r: V3; s: number }[][] = [[], [], [], []];
  for (let i = 0; i < o.n; i++) {
    let x = o.x[0] + d() * (o.x[1] - o.x[0]);
    const z = o.z[0] + d() * (o.z[1] - o.z[0]);
    if (abs(x) < (o.gap ?? 0)) x = (o.gap ?? 0) * (x < 0 ? -1 : 1) + x;
    if(o.channel) {
      // Leave a channel through the harbor along the sunrise bearing.
      const center=-61+(410-z)*.26, half=(410-z)*.136+71;
      if(abs(x-center)<half) x+=x<center?-half:half;
    }
    lots[i % 4]!.push({ p: [x, (o.y ?? 0) - 6, z], r: [(d() - 0.5) * (o.lean ?? 0.05), floor(d() * 4) * (PI / 2) + (d() - 0.5) * 0.2, (d() - 0.5) * (o.lean ?? 0.05)], s: (0.7 + d() * 0.75) * (o.k ?? 1) });
  }
  lots.forEach((at, i) => at.length && many(s, `tower${i}:${o.lit ?? 0}`, tower(i * 3 + 2, o.lit ?? 0), at));
}
/** Snow in three depths: a haze of specks far off, flakes near the glass. */
const snow = (s: FilmSet, k = 1, y = 160): void => { s.drift(420 * k, [2600, 1100, 1500], 7, '#dfeaff', [38, -62, 10], y).drift(150 * k, [900, 520, 420], 6, '#ffffff', [70, -88, 20], y * 0.7); };

/** A harbor city, a year after the sea stopped. The last convoy goes down into the hill. */
export function earthIce(s: FilmSet): void {
  s.light('#ffe4c2', 1.95, '#7595ce', '#353365', 1.31, [0.66, 0.34, -0.78], { rim: '#ffb488', shade: '#0c1c58', warm: '#ffd0a0', reach: 1500 });
  iceCoast(s, 'blackout');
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
    k.tube(17, 16, 12, '#2b3349', { at: [-292, 228, 0], n: 14 });
    k.limb([-251, 183, 0], [-251, 242, 0], 2.2, 1, '#7c8496');
    k.box(35, 3, 4, '#a0adc5', { at: [-251, 232, 0], r: 0 });
    for (let i = 0; i < 5; i++) k.box(2, 26, 3, '#93a4c7', { at: [-282 + i * 13, 157, 49], r: 0 });
    for (let i = 0; i < 3; i++) {
      const x = -150 + i * 150;
      k.limb([x + 62, 183, 0], [x + 62, 136, 0], .95, .88, '#393448', { n: 6 });
      k.limb([x, 226, 0], [x - 55, 128, 0], .95, .88, '#393448', { n: 6 });
    }
    const frost = dice(308);
    for (let i=0;i<67;i++) {
      const x=-299+i*8.15, len=7+frost()**2*69;
      k.tube(0,2+frost()*4,len,'#c4dcf6',{at:[x,73-len/2,55.5],n:5,bare:true});
      if(i%2===0) k.box(2,16,2,'#c2d9de',{at:[x,93,53],r:0});
    }
    k.box(550,3,3,'#c2d9de',{at:[-27,101,53],r:0});
    for (const x of [-271,-253,-235]) k.box(13,11,3,'#283455',{at:[x,126,43],r:0});
    // The frozen stern is the wall beside the evacuation lane. Window
    // mullions, gangways and iced-over fenders carry it through the close shot.
    const rail = '#687da1', rust = '#86514a', steel='#37496a';
    for (const y of [103,140,175]) {
      k.box(96,4,104,rail,{at:[-262,y,0],r:.64});
      k.box(97,1.86,105,'#d0e0ef',{at:[-262,y+2,0],r:.72});
      for(let i=0;i<10;i++){
        const x=-306+i*9.67;
        k.limb([x,y+1,51],[x,y+11,51],.61,.56,steel,{n:5,bare:true});
        const icicle=1.73+frost()**2*11.1;
        k.limb([x,y,52],[x+.5,y-icicle,53],1.68,.01,'#b5d5ee',{n:5,bare:true});
      }
      for(const h of [7,11]) k.limb([-307,y+h,51],[-217,y+h,51],.47,.53,rail,{bare:true,n:6});
    }
    for(const x of [-289,-278,-266,-254,-242,-230]){
      k.box(9,9,3,steel,{at:[x,125,44],r:1});
      k.box(7,7,2,'#192334',{at:[x,125,46],r:.83});
      k.box(6,1.38,2,'#849db2',{at:[x,127,47],r:0,bare:true});
    }
    for(const x of [-296,-293]){
      k.limb([x,83,47],[x,174,47],.86,.89,rail,{n:6});
    }
    for(let i=0;i<15;i++) k.limb([-296,89+i*5.4,47],[-293,89+i*5.4,47],.71,.73,steel,{n:4});
    for(let j=0;j<12;j++){
      const x=-278+j*44, h=23+frost()*31;
      k.box(42,18,2,rust,{at:[x,52,53],r:.52,bare:true});
      k.box(43,1.56,2,steel,{at:[x,41,54],r:0,bare:true});
      for (const dx of [-13,13]) k.limb([x+dx,82,54],[x,h,59],1.33,.98,steel,{n:5});
      k.torus(9,2.62,'#26344b',{at:[x,h,58],n:12});
      k.torus(9,2.71,'#a5bfdc',{at:[x,h+.53,58],n:10,arc:PI,bare:true});
    }
    for (let i=0;i<6;i++){
      const x=-180+i*62;
      for(const dx of [-22,-14,-6,2,10,18])k.box(3,44,2,'#33425d',{at:[x+dx,110,32],r:0});
      k.box(54,3,28,'#dbe9fc',{at:[x,135,18],r:0});
      k.box(15,7,2,'#d2c7a7',{at:[x+12,128,34],r:0});
    }
    for(const x of [-150,0,150]){
      k.box(18,20,14,'#af6b39',{at:[x,202,0],r:1});
      k.limb([x,202,0],[x+70,176,0],2.4,2,'#8a733d');
      k.limb([x+28,192,0],[x+21,210,0],1,1,'#d9a34f');
      k.limb([x+67,177,0],[x+67,133,0],1.1,.91,'#334260');
    }
    k.limb([150,222,0],[323,101,0],1.4,1.2,'#334260');
    k.limb([-251,229,0],[-150,220,0],1.4,1.2,'#334260');
  }, 430, -14, -640, -.15);
  ship.rotation.z = 0.075; ship.rotation.x = 0.15;
  s.make('floes', (k) => {
    const d = dice(8);
    const facet = new THREE.DodecahedronGeometry(1);
    // The bow ploughed a ridge through the pack. Frost gathers in windrows
    // on the leeward side of the hull while the higher plates stand on edge.
    for (let i = 0; i < 124; i++) {
      const a = d() * PI * 2, kx = 368 + d() * 64, kz = 91 + d() * 91;
      const x = 430 + cos(a)*kx;
      const z = -640 + sin(a)*kz + cos(a)*61;
      const size = 15 + d()**2 * 53;
      const broken = i%3 === 0;
      k.add(facet,broken?'#8fb9e0':i%2?'#d1e4f7':'#a9c4e3',{
        at:[x,-3,z],s:[size,broken?size*.56:size*.35,size*.72],
        rot:[(d()-.5)*1.47,d()*PI,broken?1.1+d()*.5:.22+d()*.09],bare:true,gloss:.31,
      });
    }
  });
  evacuation(s);
}

/** The Regency comes down through the snow. */
export function raid(s: FilmSet): void {
  s.light('#bcd2ff', 1.5, '#4a68b8', '#141a44', 0.85, [-0.55, 0.62, 0.5], { rim: '#9fc4ff', shade: '#060e3c', warm: '#ffc890', reach: 1500 });
  iceCoast(s, 'raid');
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

/** Keep the long tail and yellow bow marking visible after Saturn. Only
 * Magpie's lower starboard engine is still burning. Damage rides on the
 * hull itself, including the small movement of the ship inside its rig. */
function survivor(s: FilmSet, size: number, turn: number, at: (t: number) => V3) {
  const hull = magpie();
  const ship = s.craft(hull, 0, 0, 0, turn, size, ({ t }) => ({
    loom: .25, thrust: .64 + .14 * sin(t * 33) - (sin(t * 2.7) > .93 ? .46 : 0),
  }));
  ship.name = 'Magpie in orbit';
  const breaches = [[-49, 5.1, 16.53, 1], [7, 6, 17.27, .73], [51, 4.1, 13.23, .44]] as const;
  hull.root.add(s.make('magpie:breaches', (q) => {
    const d = dice(9);
    for (const [x, y, z, r] of breaches) {
      const hole = Array.from({ length: 15 }, (_, i) => {
        const a = i * PI * 2 / 15, radius = (2.1 + d() * 1.88) * r;
        return [cos(a) * radius * 1.6, sin(a) * radius * .74] as [number, number];
      });
      q.slab(hole.map(([a, b]) => [a*1.17, b*1.16]), .9, '#c84a20', { at: [x, y, z], glow: .58, bevel: .1 });
      q.slab(hole, 1.32, '#130d16', { at: [x, y, z], bevel: .1, bare: true });
      q.slab([[0, 1.84*r], [0, -1.91*r], [-14*r, -.7], [-24*r, 1.33]], .43, '#2a232f', {
        at: [x - 3*r, y, z - .28], rot: [0, x < -30 ? -.08 : .07, 0], bevel: .05, bare: true,
      });
    }
  }));
  const plume = Array.from({ length: 9 }, () => s.glow('#bcc9da', 8, .18, 0, 0, 0));
  hull.root.add(...plume);
  s.tick(({t}) => {
    ship.position.set(...at(t));
    ship.rotation.z = -.05 + sin(t * .6) * .012;
    plume.forEach((q, i) => {
      const u = (t * .46 + i / plume.length) % 1;
      q.position.set(-49 - u * u * 92, 5 + u * 17, 17 + u * 17);
      q.scale.setScalar(3 + u * 29);
      q.material.opacity = .21 * (1 - u) * min(1, u * 9);
    });
  });
}

export function marsOrbit(s: FilmSet): void {
  s.light('#ffe6c8', 2.5, '#c87a5a', '#3a1626', 0.72, [0.72, 0.6, 0.42], { rim: '#ffb890', shade: '#2a0a2c', warm: '#ffd8b0', reach: 900 });
  world(cosmos(s), 'mars', { x: .86, y: 2.26, r: 1.86, tilt: -.14, light: -1.61, full: -.27 });
  s.aboard('magpieAfter', ['reyes', 'mira', 'maro', 'kaito']);
  survivor(s, 1.75, 0.3, (t) => [-120 + t * 13, 34 - t * 2.6, 0]);
  s.add(rock(4, 60), 560, 250, -900);
  const sun = s.flare('#ffd0a0', 150, 1050, 400, -1300);
  s.tick((b) => sun(0.95 + sin(b.t * 2) * 0.03));
  s.drift(90, [1700, 800, 800], 4, '#ffd8c0', [-30, 6, 0]);
  s.cam([-250, 96, 640], [-150, 70, 600], [10, 6, 0], [30, -2, 0], 36);
}

/** Maro finishes her order over the departure. Blue One banks away from
 * the starboard hangar and pitches down, following the tangent of the dive. */
export function marsDrop(s: FilmSet): void {
  s.light('#ffe6c8', 2.7, '#de8868', '#331631', .91, [.81,.58,.26],
    { rim:'#ffb480', shade:'#270a30', warm:'#ffdeb6', reach:760 });
  world(cosmos(s), 'mars', { x:.76, y:1.66, r:1.46, tilt:-.14, light:-1.61, full:-.27 });
  survivor(s, 1.75, .23, t => [-123 + 18*t, 46 - t*2, -182]);
  const launch = s.craft(shuttle(), 0, 0, 0, 0, 1.09, ({k}) => ({ thrust:.42 + 1.19 * min(1, k*3) }));
  launch.name = 'Blue One departing';
  s.tick(({k}) => {
    const run = 42*k + 395*k*k;
    const dx = 130 + 88*k, dz = 42 + 790*k;
    const pitch = Math.atan2(-34 - .307*dz, hypot(dx, dz));
    launch.position.set(-58 + 130*k + 44*k*k, -10 - 34*k - .307*run, 160 - run);
    launch.rotation.set(-.46 + .57*k, Math.atan2(dz, dx), pitch, 'YZX');
  });
  s.drift(75, [1410,700,960], 2, '#ffe8cd', [-87, 31, 103]);
  s.cam([0, 8, 300], [36,-22,235], [0,-20,-60], [50,-90,-160], 41);
}

export function homeward(s: FilmSet): void {
  s.light('#ffd8b0', 2.2, '#5f8ad8', '#141a44', 0.8, [0.75, 0.42, -0.2], { rim: '#a8d0ff', shade: '#06103c', warm: '#ffd8b0', reach: 900 });
  const sky = cosmos(s, 'blue');
  home(sky, { x: .73, y: .78, r: .72 });
  world(sky, 'moon', { x: .136, y: .21, r: .047, light: -.53 });
  s.aboard('magpieAfter', ['reyes', 'mira', 'maro', 'kaito']);
  survivor(s, 1.35, 0.42, (t) => [-210 + t * 17, -20 + t * 2.4, 60 - t * 9]);
  // What used to be the shipyards: a broken ring, two lamps still blinking
  s.make('yardring', (k) => { const d = dice(4); for (let i = 0; i < 30; i++) { const a = -0.5 + (i / 30) * 3.7; const at: V3 = [cos(a) * 330, sin(a) * 330, 0]; if (d() < 0.14) continue; k.box(66, 26, 44, i % 3 ? '#5a688c' : '#75839f', { at, rot: [0, 0, a + PI / 2], r: 3 }).box(40, 8, 60, '#2c3760', { at, rot: [0, 0, a + PI / 2], r: 1 }); if (i % 4 === 0) k.box(12, 90, 14, '#46547c', { at: [cos(a) * 376, sin(a) * 376, 0], rot: [0, 0, a - PI / 2], r: 2 }); } for (const a of [-0.5, 3.2]) k.limb([cos(a) * 330, sin(a) * 330, 0], [cos(a + 0.12) * 350, sin(a + 0.12) * 340, 20], 5, 1, '#38446c'); }, 560, 90, -900, -0.7, 1.05).rotation.x = 0.5;
  for (const [i, p] of ([[400, 330, -860], [800, -80, -1000]] as V3[]).entries()) { const g = s.glow('#ff5a4a', 46, 1.6, ...(p as [number, number, number])); s.tick((b) => void (g.visible = (b.t + i * 0.6) % 1.5 < 0.5)); }
  for (let i = 0; i < 9; i++) { const w = s.add(wreck(i), 200 + (i * 173) % 900 - 300, ((i * 97) % 420) - 220, -420 - (i % 4) * 130, i, 0.35); s.tick((b) => void w.rotation.set(b.t * 0.05 + i, b.t * 0.07, 0)); }
  s.drift(90, [1700, 800, 800], 4, '#dfeaff', [-24, 0, 0]);
  s.cam([-420, 110, 660], [-350, 86, 600], [60, 26, -40], [80, 24, -40], 38);
}

// ---------------------------------------------------------------- under the ice

/** The other half of a letter from another star, in the best room Earth still has. */
export { capsule } from './observatory.ts';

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
    c.save();
    traceContinents(c,w,h);
    c.clip('evenodd');
    for (let y = 6; y < h; y += 9) for (let x = 6; x < w; x += 9) {
      const cold = abs(y / h - 0.5) > 0.1 + 0.06 * sin(x * 0.012);
      c.fillStyle = cold ? 'rgba(186,226,255,.59)' : 'rgba(255,170,90,.8)';
      c.fillRect(x, y, 6, 6);
    }
    c.restore();
    c.fillStyle = 'rgba(255,170,90,.75)'; c.fillRect(0, h * 0.4, w, 2); c.fillRect(0, h * 0.6, w, 2);
    c.fillStyle = 'rgba(5,12,30,.72)';
    c.fillRect(w*.34,185,w*.32,329);
    c.fillStyle = '#ffcd93';
    c.textAlign = 'center'; c.font = '600 38px Barlow, sans-serif';
    c.fillText('FOOD RESERVES  /  DAYS',w*.5,241);
  }), 940, 390, [0, 300, -640], [0, 0, 0], { k: 0.85 });
  const digits = sheet(s, paint('412', 768, 384, (c, w, h) => { c.font = "700 360px 'Saira Extra Condensed', 'Arial Narrow', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff'; c.shadowColor = '#ff9a5a'; c.shadowBlur = 26; c.fillText('412', w / 2, h * 0.53); }), 351, 175, [13, 277, -616], [0, 0, 0], { tint: '#ffb060', k: 1.5, add: true, fog: false });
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
  const director = s.actor('adeyemi', -78, 66, -0.58, 'idle');
  const captain = s.actor('maro', 92, 92, PI + .58, 'idle');
  const point = new THREE.Vector3();
  s.tick(({t})=>{
    director.lookAtPoint(captain.eyes(point), .014*sin(t*2.65));
    captain.lookAtPoint(director.eyes(point), .012*sin(t*2.32));
  });
  lamp(s, '#ffd8a0', 2, 420, -40, 230, 120);
  lamp(s, '#7fb0ff', 2, 600, 0, 300, -330);
  shaft(s, [-60, 440, 40], [-60, 0, 66], 30, 130, '#ffe0b0', 0.26);
  shaft(s, [96, 440, 60], [96, 0, 92], 30, 130, '#ffe0b0', 0.2);
  haze(s, '#7f9ce0', 0.14, [[0, 90, -330, 1300, 260]]);
  gleam(s, '#ffd8a0', 0.4, 0, 130, 230, 120);
  dust(s, 60, '#ffe8c8', 160, [700, 280, 400], 1.8);
  s.cam([44, 110, 416], [14, 105, 381], [6, 130, -40], [4, 136, -40], 36);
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
  iceCoast(s, 'launch');
  s.scene.fog = new THREE.Fog('#a888ac', 1100, 6200);
  sheet(s, icefield(), 11000, 11000, [0, -122, -2800], [-PI / 2, 0, 0], { lit: true, repeat: [10, 10], tint: '#cfdcf2' });
  city(s, { x: [-3400, 3400], z: [-4300, -1900], n: 74, seed: 71, lean: 0.06, k: 1.35, y: -122 });
  city(s, { x: [1350, 2300], z: [-1500, -500], n: 6, seed: 9, lean: 0.08, k: 1.5, y: -122 });
  city(s, { x: [-2500, -1500], z: [-1500, -600], n: 6, seed: 12, lean: 0.08, k: 1.5, y: -122 });
  const ship = s.craft(orihime(), 0, 0, 0, -0.62, 5, { thrust: 1.5 });
  const d = dice(8);
  const shard = (n: number) => (k: Kit) => void k.add(chunk(n, 62), '#9fc9ed', { gloss: 0.16, s: [1,.43+n*.072,.84] });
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
export function sunrise(s: FilmSet,answer=false): void {
  s.light('#ffd48a', 2.3, '#8fa8f0', '#4a3a7a', 0.9, [0.5, 0.34, -0.8], { rim: '#ffe0a0', shade: '#1c2a7c', warm: '#ffe4b0', reach: 420 });
  iceCoast(s, 'thaw');
  s.scene.fog = new THREE.Fog('#e0a690', 900, 5200);
  sheet(s, icefield(), 9000, 9000, [0, -240, -2700], [-PI / 2, 0, 0], { lit: true, repeat: [8, 8], tint: '#b8c8ee' });
  city(s, { x: [-2300, 2300], z: [-3400, -1100], n: 54, seed: 44, lit: 1, channel: true, lean: 0.03, k: 0.95, y: -240 });
  // The hill they ran up
  s.make('hill', (k) => { k.ball(620, 120, 330, '#a8b4dc', { at: [0, -120, 0], n: 48, bare: true }); });
  const rise = (x: number, z: number) => -120 + 120 * Math.sqrt(1 - (x / 620) ** 2 - (z / 330) ** 2);
  const KID = [['#d9a987', '#5a3020', '#c8483a'], ['#7c4a34', '#231a22', '#26878a'], ['#eec3a4', '#c9612e', '#3a8aa0'], ['#c08a66', '#2b2a33', '#dc6b31']] as const;
  const marks=[[-129,64,1.43],[-73,20,1.32],[-9,61,1.17],[73,27,1.61]] as const;
  KID.forEach(([skin, hair, coat], i) => {
    const [x,z,yaw]=marks[i]!;
    const child=s.extra({
      look: { skin,hair,style:i%2?'crop':'swept',coat,trim:shade(coat,.3),eyes:'#4a3a2a',age:0 },
      outfit:'duffle', arm:'none', size:.61+(i%2)*.075, scarf:i%2?'#ffd983':'#ff6b46', soft:true,
    } as FigureLook,x,z,yaw,'idle',rise(x,z));
    child.restMood='warm';
    s.tick(({t})=>{
      const p=t-[1.49,.72,2.87,2.39][i]!;
      const show=ease(p,.04,.86);
      const sway=sin(2.36*p+i);
      const turns=ease(p,2.46,3.41)-ease(p,4.43,5.24);
      const point=show-.64*ease(p,2.32,3.11)+.65*ease(p,4.97,5.82)-.73*ease(p,6.9,8.43);
      const height=(t:number)=>Math.max(0,t*(.408-t)*350);
      const jump=p-1.23;
      const lift=i===1||i===3?height(jump)+(i===1?height(jump-.73):0):0;
      const crouch=(t:number)=>pulse(t,-.13,.092)+.87*pulse(t,.56,.11);
      const bend=i===1||i===3?crouch(jump)+(i===1?crouch(jump-.73):0):0;
      const left=(i===0?.09:i===2?.664:.96+.043*sway)*point;
      const right=(i===2?.21:i===0?.76:.91-.066*sway)*point;
      child.welcomeSun(left,right,bend,lift,sway);
      const side=i===0||i===1?-1:1;
      child.leanTowards(side*turns*.39);
      child.holdDirection((1.31-yaw)*show+turns*side*.89,.1+.14*show+.031*sway-.24*turns,.069*sway);
    });
  });
  const director=s.actor('adeyemi', 136, 60, PI / 2 + 0.75, 'brace', {}, rise(136, 60));
  director.restMood='warm';
  s.reactions.push([director,'warm']);
  const cold=new THREE.Color('#98b3ff'),dawn=new THREE.Color('#ffdfa3');
  s.tick(({t})=>{
    director.bendKnees(1.49,.056+.024*sin(t*1.83),0);
    if(answer) {
      const eye=ease(t,1.56,2.31)-ease(t,3.51,4.21);
      director.leanTowards(.29,.012,.043);
      director.holdDirection(1.09-.061*eye,-.03-.171*eye+.032*sin(4*t),-.024+.081*eye);
      director.glance(.23-.11*eye,-.04-.29*eye);
      return;
    }
    const listen=ease(t,5.12,6.98)-.7*ease(t,12.21,15.49);
    const turn=ease(t,7.64,8.68)-ease(t,12.12,14.97);
    const light=ease(t,0,4.56);
    s.lights.sun.color.copy(cold).lerp(dawn,light);
    s.lights.sun.intensity=1.16+1.4*light;
    s.lights.fill.intensity=.84+.33*light;
    director.leanTowards(.22*listen,.059+.017*sin(2.6*t),-.034*turn);
    director.holdDirection(-.61+.94*listen+.47*turn,.186-.239*listen+.023*sin(t*3.14),-.036+.071*turn);
    director.glance(.31*turn,.24-.38*listen);
  });
  const radio=shoreRadio(s,director,answer);
  if(answer) {
    focus(s,director.root,radio);
    s.cam([55,119,157],[71,104,135],[126,106,61],[128,105,60],22.61);
    s.lights.sun.castShadow=false;
    return;
  }
  godrays(s, [560, 330, -2600], 4200, '#ffe0a0', 0.4, 5, 0.1);
  haze(s, '#ffd0a0', 0.3, [[-300, -140, -1200, 2600, 320], [500, -100, -2000, 3200, 420]]);
  s.drift(70, [900, 420, 600], 5, '#fff2d0', [12, 10, 0], 120);
  s.tick(({t})=>{
    let eye:V3,aim:V3,fov:number;
    if(t<6.67) {
      const a=ease(t,-1.4,7.69);
      eye=[-85+63*a,51+48*a,376+71*a];aim=[8+23*a,74+11*a,-75];fov=38;
    } else if(t<13.5) {
      const a=ease(t,6.14,11.24);
      eye=[-84+79*a,81+1*a,185-13*a];aim=[95+18*a,87+7*a,54];fov=26.04;
    } else {
      const a=ease(t,14.23,21.12);
      eye=[-75+31*a,89+28*a,488+94*a];aim=[24+28*a,92,-89];fov=39;
    }
    s.cam(eye,eye,aim,aim,fov);
  });
}

/** Close alongside as she goes: plates, ports, turrets, then the whole of her against home. */
export function flyby(s: FilmSet): void {
  s.light('#fff0d8', 2.4, '#6f94f0', '#1c1c54', 0.85, [-0.55, 0.62, 0.55], { rim: '#a8d0ff', shade: '#0c1460', warm: '#ffe4b8', reach: 900 });
  home(cosmos(s), { x: .24, y: .98, r: .74 });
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
  const land = s.add(new THREE.Group());
  const air = skyOver(s, land, 'glass');
  for (let i = 0; i < 3; i++) {
    ridge(s, land, air, {
      center: -5400 + i * 1440, depth: 2360, width: 13200, rise: 1150 - i * 272, base: -60, seed: 6 + 9 * i,
      steep: .068, valley: .017, color: '#883d79', light: '#ffa66a', mist: '#e09ca7', fog: .63 - i * .136,
    });
  }
  const sky = cosmos(s, null).saturn({ x: .83, y: .22, r: .256, tilt: -.34, open: .12, dim: .78 });
  world(sky, 'kharis', { x: .24, y: .26, r: .043, full: .3 });
  s.scene.fog = new THREE.Fog('#e6b4cc', 700, 3600);
  const ground=s.add(sand(air.time));
  const spires=s.add(forest(air.time));
  const shadow=new THREE.Mesh(ground.geometry,new THREE.ShadowMaterial({
    opacity:.56,color:'#481745',polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  }));
  shadow.receiveShadow=true;
  s.add(shadow);
  s.own(ground.geometry,spires.geometry);
  s.actor('juno', -94, 46, FRONT + 0.75, 'idle', { outfit: 'void', scarf: '#2ac0d8' });
  s.actor('reyes', 4, 0, FRONT - 0.25, 'idle', { outfit: 'coat', scarf: '#9a7aff' });
  s.actor('kaito', 98, 40, FRONT - 0.7, 'idle', { scarf: '#ff5a4a' });
  haze(s, '#ffd8e0', 0.34, [[0, 60, -700, 2400, 260], [300, 120, -1500, 3200, 400]]);
  s.drift(110, [1000, 360, 700], 4, '#fff8e0', [60, 4, 0], 110);
  s.cam([-90, 70, 400], [60, 96, 372], [0, 88, -40], [4, 94, -40], 34);
}
