import * as THREE from 'three';
import { saturn } from './orbit.ts';
import { batchParts } from './batches.ts';
import { STONE, iceField } from './stone.ts';
import { Armada, type Look, type Rank } from './armada.ts';
import type { FilmSet } from './stages.ts';
import { GRAPNELS, VESSELS, earthship, magpie, wing, wreck } from './ships.ts';
import type { Section } from './cruiser.ts';
import { dice, marks, type V3 } from './toon.ts';

const { PI, sin, cos, min, max } = Math;
export const ease = (t: number) => { const u = min(1, max(0, t)); return u * u * (3 - 2 * u); };

// ---------------------------------------------------------------- instruments

const readouts = new Map<string, THREE.Texture>();
/** A lit instrument page: scope, trace, bars or a column of figures. */
function readout(kind: number, color: string): THREE.Texture {
  if(typeof document==='undefined')return new THREE.Texture();
  const key = `${kind}${color}`;
  const had = readouts.get(key);
  if (had) return had;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [256, 160];
  const c = canvas.getContext('2d')!;
  const d = dice(kind + 11);
  c.fillStyle = '#04101a';
  c.fillRect(0, 0, 256, 160);
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 1.5;
  c.globalAlpha = 0.28;
  for (let i = 1; i < 8; i++) c.strokeRect(i * 32, 0, 0.1, 160);
  for (let i = 1; i < 5; i++) c.strokeRect(0, i * 32, 256, 0.1);
  c.globalAlpha = 1;
  if (kind % 4 === 0) {
    for (const r of [22, 44, 66]) { c.beginPath(); c.arc(128, 80, r, 0, PI * 2); c.stroke(); }
    c.beginPath(); c.moveTo(128, 80); c.lineTo(128 + 66 * cos(kind), 80 + 66 * sin(kind)); c.stroke();
    for (let i = 0; i < 7; i++) c.fillRect(80 + d() * 96, 34 + d() * 92, 5, 5);
  } else if (kind % 4 === 1) {
    for (let j = 0; j < 3; j++) { c.beginPath(); for (let x = 0; x <= 256; x += 4) c.lineTo(x, 34 + j * 46 + sin(x * (0.05 + j * 0.03) + kind) * (8 + d() * 7)); c.stroke(); }
  } else if (kind % 4 === 2) {
    for (let i = 0; i < 14; i++) { const h = 20 + d() * 116; c.fillRect(12 + i * 17, 150 - h, 11, h); }
  } else {
    for (let i = 0; i < 10; i++) { c.fillRect(12, 12 + i * 14, 30 + d() * 90, 5); c.fillRect(150, 12 + i * 14, 14 + d() * 76, 5); }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  readouts.set(key, t);
  return t;
}
/** Screens change page now and then, as if someone were using them. */
export function screens(s: FilmSet, spots: { at: V3; w: number; h: number; rot?: V3; color?: string }[], k = 1): void {
  const all = spots.map((q, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), new THREE.MeshBasicMaterial({ map: readout(i, q.color ?? '#7fe0f0'), color: new THREE.Color(k, k, k) }));
    m.position.set(q.at[0], q.at[1], q.at[2]);
    m.rotation.set(...((q.rot ?? [0, 0, 0]) as [number, number, number]));
    s.scene.add(m);
    s.own(m.geometry);
    return m;
  });
  s.tick((b) => all.forEach((m, i) => { m.material.map = readout(i + 4 * (Math.floor(b.t * 1.4 + i * 0.37) % 3), spots[i]!.color ?? '#7fe0f0'); }));
}

// ---------------------------------------------------------------- Saturn

const GOLDEN = { rim: '#ffd8a0', shade: '#14124a', warm: '#ffd8a0' };
export const dusk = (s: FilmSet, reach = 1500, dir: [number, number, number] = [-0.6, 0.7, 0.55]) => s.light('#ffe0b0', 2.3, '#7a8cd8', '#3a2446', 0.95, dir, { ...GOLDEN, reach });
/** Ring ice, sunlit from the same side as the planet behind it. */
export function ice(s: FilmSet, n: number, box: V3, at: V3, size: number, o: Parameters<typeof iceField>[4] & { run?: V3 } = {}): THREE.Group {
  const f = iceField(n, box, at, size, o);
  s.add(f.root);
  s.own(f);
  const v = o.run ?? [0, 0, 0];
  s.tick((b) => { f.tick(b.t); f.root.position.set(v[0] * b.t, v[1] * b.t, v[2] * b.t); });
  return f.root;
}
/** The rest of both navies, standing off behind whatever the shot is about. */
export function host(s: FilmSet, ranks: Rank[], o: Look = {}): Armada {
  const a = new Armada(ranks, { haze: '#0c0a1a', k: 0.6, heat: 1.3, ...o });
  s.add(a.root);
  s.own(a);
  s.tick((b, dt) => a.tick(b.t + 20, dt));
  return a;
}
/** Swap every ship's running lights off: a dead hull. */
/** Ballistic drift around each section's own centre. No thrust and no common axis of rotation. */
export function casualty(s:FilmSet, part:Section, size:number, at: V3, rotation: V3, v: V3, spin: V3) {
  const g = s.add(wreck(part),...at,0,size);
  s.tick(({t})=>{
    g.position.set(at[0]+t*v[0],at[1]+t*v[1],at[2]+t*v[2]);
    g.rotation.set(rotation[0]+t*spin[0], rotation[1]+t*spin[1], rotation[2]+t*spin[2],'YXZ');
  });
  return g;
}

/** Burning insulation vents from the rotating hull into vacuum, then goes dark. */
export function breach(s:FilmSet, hull:THREE.Group, at:V3, heading:number, strength:number) {
  const spark = s.flare('#ff691e', 18, ...at,hull);
  const d=dice(136+at[0]);
  const bits=Array.from({length:19},(_,i)=>{
    const glow=s.glow(i%4?'#ff6b24':'#ffe6a3',.4+d()*1.77,2,...at);
    hull.add(glow);
    return {glow,lag:d()*1.4,vx:(d()*38+7)*heading,vy:(d()-.54)*28,vz:(d()-.5)*34};
  });
  s.tick(({t})=>{
    spark(strength*(.68+.14*sin(11*t+at[0])+.09*sin(29*t)));
    bits.forEach(({glow,lag,vx,vy,vz})=>{
      const a=(t+lag)%1.4;
      glow.position.set(at[0]+a*vx,at[1]+a*vy,at[2]+a*vz);
      glow.material.opacity=strength*2*(1-a/1.4);
    });
  });
}


/** The last fleet, skimming the rings in echelon with the old Magpie at its head. */
export function saturnLine(s: FilmSet): void {
  // What they are flying at: the whole horizon, lit
  host(s, [{ rate: 'raider', n: 44, box: [6400, 900, 1800], at: [3700, 1500, -6000], s: 2.3, turn: PI + 0.35 }, { rate: 'heavy', n: 14, box: [5800, 800, 1200], at: [3900, 1800, -6500], s: 2.5, turn: PI + 0.35 }, { rate: 'wing', n: 16, box: [2200, 300, 1600], at: [500, 110, -700], s: 1.4 }], { fire: 0, k: 0.5 });
  saturn(dusk(s, 1900), { x: .7, y: .36, r: .4, tilt: -.28, open: .095 });
  ice(s, 1400, [9000, 90, 9000], [1500, -255, -3400], 7, { seed: 3, big: 0.002, far: [2600, 6200], haze: '#4a3c44' });
  const lead = s.craft(magpie(), 0, 0, 0, 0.3, 1.9, { thrust: 1 });
  s.tick((b) => void lead.position.set(-120 + b.t * 46, -8 + sin(b.t * 0.7) * 5, 210 - b.t * 12));
  const cruisers = [], escorts = [];
  for (let i = 0; i < 9; i++) {
    const [row, n] = [i % 2 ? 1 : -1, Math.ceil(i / 2)];
    const g = s.craft(earthship('cruiser'), 0, 0, 0, 0.3, 1.75 - i * 0.03, { thrust: 0.85 });
    cruisers.push(g);
    s.tick((b) => void g.position.set(150 + n * 330 + b.t * 30, 34 + row * 46 + n * 12 + sin(b.t * 0.6 + i) * 4, -160 - n * 290 + row * 150));
  }
  for (let i = 0; i < 12; i++) {
    const g = s.craft(earthship('escort'), 0, 0, 0, 0.3, 1.5, { thrust: 1 });
    escorts.push(g);
    s.tick((b) => void g.position.set(-240 + i * 180 + b.t * (38 + (i % 3) * 4), (i % 3) * 66 - 86, 60 - i * 210 + (i % 2) * 260));
  }
  batchParts(s, cruisers);
  batchParts(s, escorts);
  s.cam([-330, -96, 700], [40, 12, 760], [40, 20, 0], [330, 30, -300], 42);
}

/** Launch: three fighters through the ice, with the camera hanging off the last one's tail. */
export function scramble(s: FilmSet): void {
  host(s, [{ rate: 'raider', n: 26, box: [2600, 1300, 2000], at: [4600, 260, -1500], s: 1.5 }, { rate: 'heavy', n: 8, box: [2200, 1100, 1600], at: [5000, 200, -1700], s: 1.6 }, { rate: 'dart', n: 26, box: [2200, 700, 1200], at: [2600, 60, -700], s: 1.5 }], { fire: 0 });
  saturn(dusk(s, 700, [-0.5, 0.7, 0.4]), { x: .36, y: .5, r: .52, tilt: .2, open: .13 });
  const lane = (at: number) => (_x: number, y: number, z: number, r: number) => Math.hypot(y - 6, z - 40) > at + r;
  ice(s, 235, [9000, 900, 1500], [4200, 0, -200], 9, { seed: 21, big: 0.01, run: [-820, 0, 0], keep: lane(180), far: [2200, 5000], haze: '#2a2436' });
  ice(s, 110, [9000, 600, 460], [4200, 0, 60], 5, { seed: 22, big: 0, run: [-1150, 0, 0], keep: lane(115), far: [2000, 4600], haze: '#2a2436' });
  // Juno leads in her own colour; her wingmen are standard issue
  const at: [V3, string, number][] = [[[60, 10, 20], '#e8b23a', 0], [[-60, -18, 88], '#8a96ac', 0.7], [[-74, 30, -46], '#8a96ac', 1.5]];
  for (const [p, color, off] of at) {
    const g = s.craft(wing(color), 0, 0, 0, 0, 1.25, { thrust: 1.3 });
    s.tick((b) => {
      const u = b.t * 1.7 + off;
      g.position.set(p[0] + sin(u * 0.6) * 14 + b.t * 16, p[1] + sin(u) * 17, p[2] + cos(u * 0.8) * 20);
      g.rotation.set(sin(u * 0.8 + 0.6) * 0.75, sin(u * 0.8) * 0.06, cos(u) * 0.11);
    });
  }
  for (let i = 0; i < 5; i++) s.beam([2400, 120 - i * 40, -500 + i * 90], [-900, 60 - i * 34, 260 - i * 60], '#ff6a5a', 7, 0.9 + i * 0.42, 0.16);
  s.blast(620, 50, -170, 70, 1.7).blast(780, -60, 60, 60, 2.9);
  s.drift(130, [1600, 500, 700], 5, '#ffe8c8', [-1500, 0, 0]);
  s.rays(0.05, 0.5, 0.5, 0, [500, 10, 0]).jolt(1.7, 0.5).jolt(2.9, 0.4).cam([-330, 44, 210], [-250, 8, 250], [200, 6, 0], [260, 10, -20], 50);
}

export function gunnery(s: FilmSet): void {
  host(s, [{ rate: 'raider', n: 30, box: [4200, 900, 1800], at: [3300, 420, -4600], s: 1.9, turn: PI - 0.3 }, { rate: 'dart', n: 14, box: [2000, 500, 1200], at: [1300, 240, -1900], s: 1.6 }], { fire: 0 });
  saturn(dusk(s, 700), { x: .22, y: .32, r: .57, tilt: .29, open: .098, dim: .77 });
  const ship = s.craft(magpie(), -312, -79, 0, 0, 6, (b) => ({
    thrust: .6, aim: -.7 + ease(b.k / .4) * 1.04, lift: ease((b.k - .28) / .26) * .24,
  }));
  marks(ship, 'bore').slice(0, 3).forEach((port, i) => {
    const at = 2.72 + i * .18;
    const barrel = port.parent!;
    const home = barrel.position.clone();
    const axis = new THREE.Vector3();
    s.tick(({ t }) => {
      const dt = max(0, t - at);
      const recoil = ease(dt / .054) * (1 - ease((dt - .06) / .53));
      axis.set(1, 0, 0).applyQuaternion(barrel.quaternion);
      barrel.position.copy(home).addScaledVector(axis, -3.2 * recoil);
    });
    s.fire(port, 2400, '#78c7ff', 17, at, .23, .67).jolt(at, .22);
  });
  for (let i = 0; i < 4; i++) s.craft(earthship('cruiser'), 520 + i * 330, 120 - i * 26, -700 - i * 420, 0.34, 2.2, { aim: 0.1 });
  s.drift(80, [900, 500, 500], 4, '#e8d8c0', [-60, 0, 0], 40);
  s.cam([292, 146, 290], [265, 138, 278], [32, 28, 10], [110, 40, 25], 38);
}

/** Two lines of ships at point blank, and everything between them alight. */
export function broadside(s: FilmSet): void {
  host(s, [
    { rate: 'cruiser', n: 9, box: [2300, 900, 2600], at: [-1750, 90, -2500], s: 1.6, turn: 0.3 }, { rate: 'escort', n: 14, box: [2300, 1000, 2400], at: [-1600, 160, -2300], s: 2, turn: 0.3 }, { rate: 'wing', n: 18, box: [1700, 600, 1500], at: [-300, 140, -1100], s: 1.5 },
    { rate: 'raider', n: 36, box: [3300, 1300, 3000], at: [2050, 200, -3000], s: 1.7, turn: PI + 0.3 }, { rate: 'heavy', n: 12, box: [3200, 1100, 2200], at: [2300, 320, -3600], s: 1.8, turn: PI + 0.3 }, { rate: 'dart', n: 34, box: [2000, 700, 1500], at: [500, 160, -1200], s: 1.5 },
  ], { fire: 110, bore: 5, seed: 6 });
  saturn(dusk(s, 2100), { x: .54, y: .28, r: .34, tilt: -.3, open: .1, dim: .64 });
  const d = dice(6);
  const ours: V3[] = [[-250, -96, 300], [-560, 52, 90], [-210, 6, -90], [-760, -60, -250], [-430, 128, -330], [-170, 86, -560]];
  const theirs: V3[] = [[400, -84, 60], [650, 76, -200], [330, 20, -420], [900, -40, -480], [620, 160, -760], [240, 116, -900]];
  const kinds = ['destroyer', 'picket', 'destroyer', 'carrier', 'destroyer', 'picket'] as const;
  s.craft(VESSELS.carrion!(), 1150, 240, -1900, PI + 0.4, 3, { power: 0.2 });
  const near = (q: V3, r: number): V3 => [q[0] + (d() - 0.5) * r, q[1] + (d() - 0.5) * r * 0.4, q[2] + (d() - 0.5) * r * 0.3];
  const destroyers: THREE.Group[] = [], pickets: THREE.Group[] = [], cruisers: THREE.Group[] = [], fighters: THREE.Group[] = [];
  theirs.forEach(([x, y, z], i) => {
    const ship = VESSELS[kinds[i]!]!();
    const g = s.craft(ship, x, y, z, PI + 0.3, 1.25, { power: 0.3, thrust: 0.7 });
    if (kinds[i] === 'destroyer') destroyers.push(g);
    if (kinds[i] === 'picket') pickets.push(g);
    const hit = i === 0;
    s.tick((b) => { const u = hit ? max(0, b.t - 2.3) : 0; g.position.set(x - b.t * 13, y - u * u * 16, z); g.rotation.z = u * 0.14; });
    if (hit) s.blast(x - 40, y + 14, z + 50, 34, 1.9).blast(x + 60, y, z + 50, 40, 2.2).blast(x, y + 10, z + 50, 84, 2.6);
    for (let q = 0; q < 2; q++) {
      const at = 0.6 + q * 1.3 + i * 0.17 + d() * 0.15;
      const to = near(ours[(i + q * 2) % 6]!, 90);
      if (ship.battery?.length) s.volley(ship, to, '#ff5a4a', 5.6, at, q).blast(...to, 15 + d() * 12, at + .2);
    }
  });
  ours.forEach(([x, y, z], i) => {
    const hit = i === 2;
    const ship = i ? earthship(i % 3 === 0 ? 'escort' : 'cruiser') : magpie();
    const g = s.craft(ship, x, y, z, 0.3, i % 3 === 0 && i ? 1.6 : 1.3, (b) => ({ aim: -0.05, lift: 0.08, limp: hit && b.t > 1.6 }));
    if (i % 3 && !hit) cruisers.push(g);
    s.tick((b) => { const u = hit ? max(0, b.t - 1.6) : 0; g.position.set(x + b.t * 15, y - u * u * 15, z); g.rotation.z = -u * 0.12; });
    if (hit) s.blast(x + 60, y + 16, z + 50, 36, 1.5).blast(x - 40, y, z + 50, 42, 1.75).blast(x + 10, y + 8, z + 50, 80, 2.1);
    for (let q = 0; q < 3; q++) {
      if (hit && q === 2) continue;
      const at = 0.2 + q * 0.9 + i * 0.1 + d() * 0.12;
      const to = near(theirs[(i + q) % 6]!, 100);
      s.volley(ship, to, '#6fc0ff', 4.3, at, q % 2).blast(...to, 15 + d() * 14, at + .24);
    }
  });
  for (let i = 0; i < 5; i++) {
    const g = s.craft(wing('#8a96ac'), 0, 0, 0, 0, 0.9, { thrust: 1.3 });
    fighters.push(g);
    s.tick((b) => { g.position.set(-420 + i * 54 + b.t * 190, 190 - i * 13 - b.t * 10, 470 - i * 50 - b.t * 240); g.rotation.set(0.5 + sin(b.t + i) * 0.4, 0.9, 0); });
  }
  for (const ships of [destroyers, pickets, cruisers, fighters]) batchParts(s, ships);
  s.groupImpacts();
  ice(s, 180, [4600, 1000, 3400], [0, -200, -700], 6, { seed: 41, big: 0, run: [-14, 0, 0], far: [2000, 4200], haze: '#241e34', keep: (_x, y) => y < -170 || y > 300 });
  s.jolt(0.35, 0.4).jolt(1.6, 0.6).jolt(2.6, 0.9).cam([-110, 40, 900], [50, 20, 800], [-10, 20, -300], [30, 24, -300], 47);
}

/** Every shell in the fleet lands. The smoke opens, and she comes through it. */
export function struck(s: FilmSet): void {
  host(s, [{ rate: 'raider', n: 26, box: [5200, 1500, 1600], at: [900, 420, -3900], s: 1.8, turn: PI + 0.5 }, { rate: 'heavy', n: 8, box: [4600, 1300, 1000], at: [900, 500, -4300], s: 1.9, turn: PI + 0.5 }, { rate: 'dart', n: 22, box: [2600, 900, 900], at: [200, 160, -1100], s: 1.6 }], { fire: 0 });
  s.light('#ffcf9a', 2.1, '#7a6ad0', '#3a0f34', 0.95, [0.5, 0.7, 0.6], { rim: '#ffb88a', shade: '#2a0a3a', reach: 1900 });
  saturn(s, { x: .84, y: .74, r: .5, tilt: .2, open: .16, light: -.7 }, 'red');
  const foe = s.craft(VESSELS.carrion!(), 0, 0, 0, PI + 0.62, 3.6, (b) => ({ power: ease((b.k - 0.55) / 0.45) * 0.5, thrust: 0.5 }));
  s.tick((b) => void foe.position.set(330 - b.t * 34, 40 - b.t * 1.4, -420 + b.t * 30));
  const d = dice(3);
  for (let i = 0; i < 9; i++) { const p: V3 = [-190 + d() * 620, -10 + d() * 190, -60 + d() * 90]; s.beam([-900 + d() * 500, -260, 900], p, '#6fc0ff', 13, 0.05 + i * 0.16, 0.12).blast(p[0], p[1], p[2], 60 + d() * 50, 0.14 + i * 0.16); }
  // Two of ours in front of her, to show what "large" means
  s.craft(earthship('cruiser'), -330, -96, 330, 0.5, 1, { aim: 0.3, lift: 0.2 });
  s.craft(earthship('escort'), -130, -128, 420, 0.4, 0.9);
  ice(s, 32, [1900, 700, 700], [0, -120, 240], 6, { seed: 52, big: 0, run: [-14, 0, 0], sun: [0.5, 0.6, 0.6], keep: (_x, y) => y < -130 || y > 160 });
  s.jolt(0.1, 0.7).cam([-560, -150, 800], [-470, -110, 700], [40, 20, 0], [10, 20, 0], 38);
}

export function carrionFire(s: FilmSet): void {
  host(s, [{ rate: 'raider', n: 24, box: [4600, 1500, 1400], at: [700, 260, -3000], s: 1.7, turn: PI + 0.5 }, { rate: 'heavy', n: 8, box: [4200, 1200, 1000], at: [900, 300, -3400], s: 1.8, turn: PI + 0.5 }], { fire: 0, haze: '#2a0818' });
  s.light('#ff9a7a', 1.7, '#7a4ac0', '#3a0a2a', 0.9, [0.5, 0.6, 0.7], { rim: '#ff7a6a', shade: '#30062e', reach: 1500 });
  saturn(s, { x: .14, y: .22, r: .28, tilt: .1, open: .2, dim: .7 }, 'red');
  const carrion = VESSELS.carrion!();
  s.craft(carrion, 160, 0, -160, PI + 0.62, 2.6, (b) => ({ power: min(1, b.k * 1.9), thrust: 0.2 }));
  const muzzle = carrion.spinal!.getWorldPosition(new THREE.Vector3());
  const jaw = s.flare('#ff3a4a', 230, muzzle.x, muzzle.y, muzzle.z);
  const d = dice(9);
  const motes = Array.from({ length: 40 }, () => ({ g: s.glow('#ff7a6a', 14, 1.8, 0, 0, 0), a: d() * PI * 2, e: d() * PI, off: d() }));
  s.tick((b) => {
    const u = b.t - 1.7;
    jaw(u < 0 ? ease(b.t / 1.7) * 0.42 : max(0.5, 1.7 - u));
    motes.forEach((m) => { const q = 1 - ((b.t * 1.1 + m.off) % 1); m.g.visible = u < 0; m.g.position.set(muzzle.x + cos(m.a) * sin(m.e) * 420 * q, muzzle.y + cos(m.e) * 420 * q, muzzle.z + sin(m.a) * sin(m.e) * 420 * q); });
  });
  ice(s, 42, [2200, 900, 900], [-100, -40, -100], 6, { seed: 61, big: 0, stone: { ...STONE.ice, bounce: '#a02838' }, sun: [-0.4, 0.1, 0.9], keep: (_x, y) => y < -170 || y > 190 });
  s.fire(carrion.spinal!, 1400, '#ff3048', 170, 1.7, 1.2);
  s.rays(1.05, 0.65, 0.85, 1, [-420, -20, 236]).jolt(1.7, 2).cam([-700, 70, 760], [-620, 60, 680], [-40, 10, 0], [-90, 6, 30], 38);
}

/** One shot goes down the whole line, ship after ship. */
export function fleetDies(s: FilmSet): void {
  host(s, [{ rate: 'raider', n: 34, box: [4600, 1200, 1800], at: [2900, 420, -4600], s: 1.9, turn: PI + 0.4 }, { rate: 'heavy', n: 12, box: [4200, 1000, 1200], at: [3100, 600, -5200], s: 2, turn: PI + 0.4 }, { rate: 'escort', n: 9, box: [1900, 700, 1500], at: [-900, 200, -1900], s: 1.9, turn: 0.43 }, { rate: 'dart', n: 20, box: [2200, 700, 1200], at: [700, 200, -1100], s: 1.5 }], { fire: 50, bore: 5 });
  saturn(dusk(s, 2300), { x: .3, y: .32, r: .38, tilt: -.16, open: .14 });
  const N = 6;
  // The line runs away from the camera; the beam comes up it from the far end
  const spot = (i: number): V3 => [-430 + i * 330, -30 + i * 16, 170 - i * 150];
  const when = (i: number) => 0.5 + (N - 1 - i) * 0.16;
  for (let i = 0; i < N; i++) {
    const [x, y, z] = spot(i);
    const at = when(i);
    const g = s.craft(earthship(i % 3 === 2 ? 'escort' : 'cruiser'), x, y, z, 0.43, i % 3 === 2 ? 2.4 : 2, (b) => ({ limp: b.t > at, thrust: 0.7 }));
    const scale = i%3===2 ? 1.28 : 1.94;
    const bits = (['stern','bridge','bow'] as const).map((part, q) => ({
      g:s.add(wreck(part),x,y,z,.43,scale),
      offset:([-68,-21,50] as const)[q]!*scale,
      spin:(q===1?-1:1)*(.34+.078*i),
      v:[(q-1)*60,(q-.7)*34,(1-q)*40] as V3
    }));
    s.tick((b) => {
      const u = b.t - at - 0.42;
      g.visible = u < 0;
      if (u < 0) g.rotation.z = max(0, b.t - at) * 0.3;
      bits.forEach(({g:piece,offset,v,spin}) => {
        piece.visible = u >= 0;
        if(!piece.visible)return;
        piece.position.set(x+offset*cos(.43)+v[0]*u,y+offset*.12+v[1]*u,z-offset*sin(.43)+v[2]*u);
        piece.rotation.set(u*spin,.43+u*spin*.37,.12+u*v[0]*.004);
      });
    });
    s.blast(x, y + 14, z + 20, 40, at).blast(x + 10, y, z + 30, 92, at + 0.4).blast(x - 90, y + 6, z + 40, 50, at + 0.62).blast(x + 80, y - 10, z + 40, 44, at + 0.8);
  }
  s.beam([-430 + 12 * 330, -30 + 12 * 16, 170 - 12 * 150], [-430 - 4 * 330, -30 - 4 * 16, 170 + 4 * 150], '#ff3048', 62, 0.4, 0.9);
  for (let i = 0; i < 5; i++) s.craft(earthship('escort'), -500 + i * 420, 150 + (i % 2) * 60, -520 - i * 220, 0.43, 1.5, { thrust: 1.2 });
  ice(s, 136, [4200, 700, 4000], [500, -230, -900], 7, { seed: 71, big: 0.003, far: [2200, 4600], haze: '#241e34', keep: (_x, y) => y < -120 || y > 240 });
  s.jolt(0.45, 0.8).jolt(when(0) + 0.4, 2.2).cam([-620, 110, 860], [-700, 150, 960], [40, 0, -60], [130, 0, -110], 44);
}

/** The Penelope puts every line she has into the thing that killed the fleet. */
export function tether(s: FilmSet): void {
  host(s, [{ rate: 'raider', n: 24, box: [4600, 1400, 1600], at: [1300, 260, -3300], s: 1.7, turn: PI + 0.4 }, { rate: 'heavy', n: 8, box: [4200, 1200, 1000], at: [1500, 420, -3800], s: 1.8, turn: PI + 0.4 }, { rate: 'dart', n: 18, box: [2400, 800, 1000], at: [500, 160, -1200], s: 1.5 }], { fire: 0 });
  s.light('#ffcfa0', 2.1, '#7a78d0', '#3a1434', 0.95, [-0.5, 0.75, 0.6], { rim: '#ffc890', shade: '#1c0c3a', reach: 1700 });
  saturn(s, { x: .3, y: .26, r: .42, tilt: -.3, open: .16 }, 'red');
  const TAUT = 2;
  const foe = s.craft(VESSELS.carrion!(), 0, 0, 0, PI + 0.5, 3, (b) => ({ power: 0.25, thrust: 0.8, limp: false, aim: b.t > TAUT ? 0.3 : 0 }));
  const broken = earthship('derelict');
  const own = s.craft(broken, 0, 0, 0, 0.36, 2, { limp: true, thrust: 0 });
  const [F, P]: [V3, V3] = [[690, 120, -430], [-390, -120, 170]];
  const pull = (t: number) => ease((t - TAUT) / 2.2);
  s.tick((b) => {
    const k = pull(b.t);
    foe.position.set(F[0], F[1], F[2]);
    foe.rotation.set(0, PI + 0.5 - k * 0.07, k * 0.05);
    own.position.set(P[0] + k * 70, P[1] + k * 14, P[2] - k * 34);
    own.rotation.set(-k * 0.16, 0.36, 0.07 + k * 0.09);
  });
  breach(s,broken.root,[-66,-4,8],-1,1.05);
  breach(s,broken.root,[-68,-11,27],-1,.57);
  const mat = new THREE.MeshBasicMaterial({ color: '#d8c8a8' });
  const lines = GRAPNELS.map(([x,y,z], i) => {
    const m = s.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6).rotateZ(-PI / 2).translate(0.5, 0, 0), mat), 0, 0, 0);
    s.own(m.geometry);
    const hook = s.make('grapnel', (k) => { k.tube(1.2, 1.2, 14, '#8e97ad', { rot: [0, 0, PI / 2] }); for (const a of [0, 2.1, 4.2]) k.lock([[6, 0, 0], [12, 5 * cos(a), 5 * sin(a)], [2, 10 * cos(a), 10 * sin(a)]], 1.6, '#d9a04a', { tip: 0.1, n: 6 }); }, 0, 0, 0, 0, 1.5);
    const to = new THREE.Vector3(330 + (i % 5) * 92, 6 + ((i * 37) % 9) * 22, -170 - (i % 4) * 34);
    const target = to.clone().sub(new THREE.Vector3(...F)).applyAxisAngle(new THREE.Vector3(0,1,0), -PI - .5).divideScalar(3);
    return { m, hook, from: new THREE.Vector3(x + 2.3, y - .8, z), to, target, at: 0.25 + i * 0.11 };
  });
  const [a, z, along] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(1, 0, 0)];
  s.tick((b) => lines.forEach((l) => {
    const u = min(1, max(0, (b.t - l.at) / 0.62));
    broken.root.localToWorld(a.copy(l.from));
    foe.localToWorld(z.copy(l.target));
    const end = a.clone().lerp(z, u);
    const len = end.distanceTo(a);
    l.m.visible = l.hook.visible = u > 0;
    l.m.position.copy(a);
    l.m.quaternion.setFromUnitVectors(along, z.clone().sub(a).normalize());
    const hum = b.t > TAUT ? 1 + sin(b.t * 90 + l.at * 50) * 0.35 * max(0, 1 - (b.t - TAUT)) : 1;
    l.m.scale.set(len, 1.5 * hum, 1.5 * hum);
    l.hook.position.copy(end);
    l.hook.quaternion.copy(l.m.quaternion);
  }));
  lines.forEach((l) => s.blast(l.to.x, l.to.y, l.to.z + 20, 16, l.at + 0.62));
  casualty(s,'drive',1.95,[-580,-180,201],[.16,-.13,.68],[-17,-5,14],[.08,-.02,-.18]);
  for (let i = 0; i < 6; i++) s.add(wreck(i), -700 + i * 330, -230 - (i % 2) * 90, -500 + (i % 3) * 200, i, 0.8);
  ice(s, 50, [3000, 800, 1700], [100, -190, -200], 6, { seed: 81, big: 0, keep: (_x, y) => y < -150 || y > 260 });
  s.rays(TAUT, 0.5, 0.7, 1, [100, 10, 0]).jolt(TAUT, 1.4).cam([-538, 33, 968], [-442, 8, 823], [-55, -14, 0], [64, 13, -43], 44);
}

/** Running: the Magpie comes past the lens, and what she is leaving is a light a long way behind her. */
export function turnAway(s: FilmSet): void {
  host(s, [{ rate: 'raider', n: 28, box: [3000, 1100, 1100], at: [-900, 160, -3900], s: 1.6, turn: PI + 0.6 }, { rate: 'heavy', n: 9, box: [2600, 900, 900], at: [-900, 260, -4300], s: 1.7, turn: PI + 0.6 }, { rate: 'dart', n: 16, box: [1800, 600, 900], at: [-700, 60, -2100], s: 1.6 }], { fire: 0 });
  saturn(dusk(s, 1700, [0.6, 0.5, -0.5]), { x: .3, y: .4, r: .34, tilt: .16, open: .12 });
  const own = s.craft(magpie(), 0, 0, 0, 0, 2.1, { thrust: 1.4, loom: 0.5 });
  s.tick((b) => { own.position.set(-260 + b.t * 62, -70 - b.t * 7, -120 + b.t * 96); own.rotation.set(0.16, -0.98, 0.04 + sin(b.t * 9) * 0.004); });
  s.tick((b) => { if (own.children[0]) own.children[0].position.y = sin(b.t * 13) * 0.7; });
  s.craft(VESSELS.carrion!(), -640, 60, -2700, PI + 0.4, 2.2, { power: 0.5 });
  s.craft(earthship('derelict'), -1000, 20, -2560, 0.3, 1.5, { limp: true, thrust: 0 });
  const d = dice(15);
  for (let i = 0; i < 9; i++) s.blast(-1000 + d() * 300, 20 + d() * 70, -2540, 50 + d() * 80, 0.3 + i * 0.5);
  for (let i = 0; i < 7; i++) s.beam([-760, 60, -2640], [-1500 + d() * 700, -300 + d() * 500, -2200], '#ff4a4a', 12, 0.5 + i * 0.6, 0.18);
  for (let i = 0; i < 8; i++) { const g = s.add(wreck(i + 2), -1500 + i * 420, -240 + ((i * 97) % 460), -1500 + (i % 3) * 300, i, 0.9); s.tick((b) => void (g.rotation.x = i + b.t * 0.07)); }
  ice(s, 170, [4600, 1200, 3600], [0, -40, -1100], 7, { seed: 91, big: 0, far: [2000, 4300], haze: '#2a2034', sun: [0.6, 0.5, -0.5], run: [-20, 0, -60], keep: (x, y, z, r) => Math.abs(x + 60 - z * 0.6) > 260 + r || Math.abs(y + 80) > 170 + r });
  s.cam([190, -30, 640], [270, 20, 760], [-130, -40, -100], [-60, -50, 40], 38);
}

/** One old ship, one engine, and thirty others in pieces all round her. */
export function alone(s: FilmSet): void {
  s.light('#ffd8a8', 1.9, '#4a5a9a', '#150e24', 0.6, [0.7, 0.4, -0.5], { rim: '#ffe0b0', shade: '#0a0a30', reach: 1700 });
  saturn(s, { x: .66, y: .56, r: .6, tilt: -.16, open: .14, light: -.7, full: .12 });
  const own = s.craft(magpie(), 0, 0, 0, 2.86, 0.8, { thrust: 0.7, loom: 0.25 });
  s.tick((b) => { own.position.set(90 - b.t * 15, 8 + sin(b.t * 0.5) * 3, -40 + b.t * 4); own.rotation.x = sin(b.t * 0.4) * 0.03 - 0.04; });
  s.puffs(5, (q) => [190 + q() * 90, 8 + q() * 10, -20], 22, '#4a4252', 10, 3.6);
  // The camera pulls past the two halves of a cruiser. Leave clear space around the survivor.
  const port = casualty(s,'bridge',3.26,[-295,-65,158],[-.27,.41,.28],[-4,-1.6,12],[.052,-.035,.033]);
  breach(s,port,[26,4,6],1,.49);
  casualty(s,'stern',2.41,[-422,127,83],[1.02,.14,-.46],[-12,1,12],[.09,.035,-.033]);
  casualty(s,'bow',3.14,[323,-95,169],[.58,-.22,-.59],[5,-5,3],[-.031,-.006,.028]);
  casualty(s,'drive',1.57,[310,99,-110],[.9,.3,.64],[6,5,-4],[.041,.026,-.081]);
  casualty(s,'turret',1.74,[153,-115,60],[.14,.2,-.38],[2,-4,4],[.27,.09,-.12]);
  casualty(s,'fin',1.47,[-279,51,-33],[.63,.14,-.9],[-1,3,-3],[-.07,.07,-.11]);
  casualty(s,'drive',1.62,[-254,-179,-124],[.21,-.35,.5],[-4,1,8],[.11,.01,-.06]);
  const d = dice(146);
  for (let i=0;i<15;i++){
    const z=-453-d()*1103;
    const x=(i%2?1:-1)*(240+d()*930);
    const y=(i%3?-1:1)*(83+d()*352);
    casualty(s,(['stern','bridge','bow','drive'] as const)[i%4]!, .81+d()*1.31,[x,y,z],[d()*4,d()*4,d()*5],[d()*9-5,d()*5-3,3],[d()*.06,d()*.06,d()*.06]);
  }
  ice(s, 82, [5000, 1300, 3000], [0, -60, -900], 4, { seed: 95, big: 0, far: [1700, 3900], haze: '#1c1626', sun: [0.7, 0.4, -0.5], keep: (_x, y) => Math.abs(y)>170 });
  s.cam([-250, 40, 700], [-190, 70, 1060], [0, 0, 0], [20, 0, 0], 36);
}
