import * as THREE from 'three';
import type { StageId } from '../../sim/stages.ts';
import { cosmos } from './orbit.ts';
import { world, home } from './planets.ts';
import { video } from '../video.ts';
import { expanse, milkyWay } from './universe.ts';
import type { FilmSet } from './stages.ts';
import { orihime } from './ships.ts';
import { dice, glowTexture, type V3 } from './toon.ts';
import { ease } from './war.ts';
import { bridgeWatch } from './quarterdeck.ts';

const { PI, sin, cos, min, max, hypot, exp } = Math;
const [GOLD, ICE] = ['#ffc870', '#8fe6ff'];

/** Lit threads in one draw call: each is a run of points that `at` moves every drawing. */
function threads(s: FilmSet, n: number, steps: number, color: (i: number) => string, k: number, at: (i: number, u: number, t: number, p: number, out: THREE.Vector3) => void): THREE.LineSegments {
  const pos = new Float32Array(n * steps * 6);
  const col = new Float32Array(n * steps * 6);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.set(color(i)).multiplyScalar(k);
    for (let q = 0; q < steps * 2; q++) col.set([c.r, c.g, c.b], (i * steps * 2 + q) * 3);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.frustumCulled = false;
  s.own(g);
  s.scene.add(m);
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  s.tick((beat) => {
    for (let i = 0; i < n; i++) {
      at(i, 0, beat.t, beat.k, a);
      for (let q = 0; q < steps; q++) {
        at(i, (q + 1) / steps, beat.t, beat.k, b);
        const o = (i * steps + q) * 6;
        pos.set([a.x, a.y, a.z, b.x, b.y, b.z], o);
        a.copy(b);
      }
    }
    g.getAttribute('position').needsUpdate = true;
  });
  return m;
}

/** Space drawn as cloth: a grid that `lift` bends. Lines run both ways, gold across and pale blue along. */
function cloth(s: FilmSet, size: V3, n: number, lift: (x: number, z: number, t: number, k: number) => number, at: V3 = [0, 0, 0], glow = 0.7): THREE.LineSegments {
  return threads(s, n * 2, 44, (i) => (i < n ? ICE : GOLD), glow, (i, u, t, k, out) => {
    const [a, b] = [((i % n) / (n - 1) - 0.5) * 2, (u - 0.5) * 2];
    const [x, z] = i < n ? [b * size[0], a * size[2]] : [a * size[0], b * size[2]];
    out.set(at[0] + x, at[1] + lift(x, z, t, k), at[2] + z);
  });
}

const night = (s: FilmSet, reach = 900) => s.light('#fff0d8', 1.9, '#7a98ff', '#2a2456', 1, [-0.5, 0.8, 0.7], { rim: '#9fd8ff', shade: '#12145a', reach });
const deep = (s: FilmSet) => cosmos(s, 'blue');

/** Before a jump: the loom gathers speed and the cloth of space begins to draw in ahead of the bow. */
export function away(s: FilmSet): void {
  deep(night(s));
  s.craft(orihime(), -70, 6, 0, 0.42, 1.6, (b) => ({ thrust: 0.7 + b.k * 0.5, loom: ease(b.k * 1.1) * 0.55 }));
  cloth(s, [1100, 0, 900], 34, (x, z, t, k) => -120 + sin(x * 0.008 + t) * 5 + ease(k) * 190 * exp(-((x - 420) ** 2 + (z + 210) ** 2) / 42000), [0, 0, 0], 0.3);
  const lit = s.flare(ICE, 90, 420, 50, -210);
  s.tick((b) => lit(ease(b.k) * 0.8));
  s.drift(120, [2200, 800, 900], 5, '#cfe0ff', [-70, 0, 0]);
  s.cam([-300, 60, 640], [-150, 40, 560], [30, 10, 0], [60, 16, 0], 36);
}

/** Close on the rings as the shuttles catch. */
export function rings(s: FilmSet): void {
  deep(night(s, 700));
  const M = 5;
  s.craft(orihime(), 330, -10, 0, 0.62, M, (b) => ({ thrust: 1, loom: 0.4 + ease(b.k) * 0.6 }));
  // Threads thrown aft from the shuttles, gathering on a point
  const eye = new THREE.Vector3(-84 * M, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.62).add(new THREE.Vector3(330, -5, 0));
  const back = new THREE.Vector3(-1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.62);
  const side = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.62);
  threads(s, 48, 18, (i) => (i % 3 ? ICE : GOLD), 1.1, (i, u, t, k, out) => {
    const a = (i / 48) * PI * 2 + t * (1.4 + k * 5) + u * 1.6;
    const r = 45 * M * (1 - u * 0.86);
    out.copy(eye).addScaledVector(back, u * 520 * ease(k * 2.4)).addScaledVector(side, sin(a) * r);
    out.y += cos(a) * r;
  });
  s.cam([-300, 90, 760], [-200, 30, 640], [10, 20, 60], [-20, 10, 120], 40);
}

/** The third playable cut. Start over Maro's shoulder and push towards
 * the seam through a single pane, keeping the timing ring in clear sky. */
export function windows(s: FilmSet): void {
  const watch=bridgeWatch(s);
  s.light('#8fd0ff',.94,'#617ed9','#211335',.67,[.11,.48,-1],
    {rim:'#a8ecff',shade:'#060c3a',reach:410});
  const reyes=s.cast.get('reyes')!.f!,pip=s.cast.get('pip')!.f!;
  reyes.root.position.x=-268;
  reyes.root.rotation.y=1.09;
  pip.root.position.set(-180,pip.root.position.y,-67);
  pip.root.rotation.y=1.1;
  const hole = s.flare(ICE, 330, 470, 102, -900);
  threads(s, 64, 20, (i) => (i % 3 ? ICE : GOLD), 0.8, (i, u, t, k, out) => {
    const a = (i / 64) * PI * 2 + u * (0.6 + k * 1.6) + t * 0.2;
    const r = 30 + (1 - u) * 1500;
    const depth=exp(-r/260)*500*k;
    out.set(470 + .68*depth + cos(a)*r, 102 + sin(a)*r*.75, -900-depth);
  });
  s.tick(({k})=>{
    const open=ease(k);
    watch.swivel(-.3+.09*open);
    watch.m.holdDirection(.1+.21*open,-.021+.05*open,0);
    watch.comms(k);
    hole(.11+open*open*1.48);
    s.lights.sun.intensity=.67+2.12*open;
  });
  s.cam([-271,142,198],[-259,136,177],[-29,117,-160],[-27,116,-159],49);
}

/** Head-on: she runs at the fold, and through the camera. */
export function bow(s: FilmSet): void {
  deep(night(s));
  const ship = s.craft(orihime(), 0, 0, 0, -PI / 2 + 0.16, 1.7, { thrust: 1.4, loom: 1, power: 0 });
  s.tick((b) => { ship.position.set(-46 + b.k * 34, -16, -760 + ease(b.k * 0.9) ** 2 * 1150); ship.rotation.z = sin(b.t * 0.8) * 0.05; });
  threads(s, 90, 22, (i) => (i % 4 ? ICE : GOLD), 1, (i, u, t, k, out) => {
    const a = (i / 90) * PI * 2 + t * 0.35 + u * 0.5;
    const r = 60 + (1 - u) * 900 * (1 - k * 0.4);
    out.set(cos(a) * r, sin(a) * r * 0.8, 420 - u * (300 + k * 900));
  });
  s.drift(200, [1600, 1000, 1800], 8, '#dff2ff', [0, 0, 900]);
  s.jolt(1.2, 0.5).jolt(2.2, 1).cam([110, 26, 520], [60, 12, 470], [0, 4, 0], [0, 0, 0], 42);
}

/** Inside the stitch: a sleeve of cloth, warp and weft, with the ship as the needle. */
export function weave(s: FilmSet): void {
  s.light('#dff4ff', 1.7, '#8f8cff', '#4a2a7a', 1.25, [-0.3, 0.7, 0.8], { rim: '#c8f4ff', shade: '#1c0e6a' });
  cosmos(s,'violet');
  const ship = s.craft(orihime(), 0, 0, 0, PI / 2 + 0.1, 1.15, { thrust: 1.4, loom: 1 });
  s.tick((b) => { ship.position.set(sin(b.t * 1.3) * 12, sin(b.t * 1.9) * 8 - 6, 190 - ease(b.k) * 420); ship.rotation.z = sin(b.t * 1.1) * 0.09; });
  const [LONG, N] = [3600, 36];
  // The sleeve wanders, so the way ahead bends out of sight.
  const bend = (z: number, t: number) => [sin(z * 0.0014 + t * 1.2) * 190 * min(1, max(0, 300 - z) / 1400), cos(z * 0.0011 + t * 0.9) * 120 * min(1, max(0, 300 - z) / 1400)] as const;
  threads(s, N, 60, (i) => (i % 3 ? ICE : '#a88cff'), 0.75, (i, u, t, _k, out) => {
    const z = 700 - u * LONG;
    const a = (i / N) * PI * 2 + z * 0.0006 + t * 0.25;
    const r = 235 + sin(z * 0.02 + i * PI - t * 26) * 9;
    const [x, y] = bend(z, t);
    out.set(cos(a) * r + x, sin(a) * r + y, z);
  });
  threads(s, 46, 108, (i) => (i % 5 ? GOLD : '#ffffff'), 0.85, (i, u, t, _k, out) => {
    const z = 700 - ((((i / 46) * LONG - t * 1500) % LONG) + LONG) % LONG;
    const a = u * PI * 2;
    // Over one thread and under the next
    const r = 235 + sin(a * (N / 2) + i * PI) * 10;
    const [x, y] = bend(z, t);
    out.set(cos(a) * r + x, sin(a) * r + y, z);
  });
  const end = s.flare('#e8f8ff', 260, 0, 0, -2800);
  s.tick((b) => end(0.5 + ease(b.k) ** 3 * 9));
  s.drift(260, [900, 700, 3400], 8, '#e8f4ff', [0, 0, 1500]);
  s.jolt(0, 1.2).cam([130, 84, 720], [36, 40, 540], [0, 0, -200], [0, 0, -700], 46);
}

/** Follow the ship round the stern in a single tracking shot. A mesh of
 * two interlaced families of threads pulls taut into a point on the last
 * chord, leaving the sky visible through the final decay. */
export function firstStitch(s:FilmSet):void {
  night(s,1100);
  const {pulse,fade}= {
    pulse:(t:number,where:number,width:number)=>exp(-(((t-where)/width)**2)),
    fade:THREE.MathUtils.smoothstep,
  };
  const sky=cosmos(s,'violet');
  milkyWay(sky,.43,.56,.58,-.24,.19,true);
  // The camera comes round almost 120 degrees. Keep the sky fixed
  // in world axes, letting the galaxy enter the frame with the bow.
  sky.animate(()=>sky.root.quaternion.identity());
  const fire=7.71;
  const Z=(t:number)=>132-37*t-138*Math.max(0,t-4.06)**2.25;
  const ship=s.craft(orihime(),0,0,0,PI/2,1.32,({t})=>({
    power:.67+.33*fade(t,0,2.4),thrust:1.15+.5*fade(t,0,1.7),loom:.18+.74*fade(t,.01,4.5),
  }));
  const flash=s.flare('#ebeaff',333,0,0,-2926);
  const star=s.flare('#fff9d8',103,0,0,-2926);
  const source=s.flare(ICE,93,-129,1,0,ship);
  const wake=s.glow('#8fdfff',756,.17,0,15,-811);
  const color=(i:number)=>i%7===0?'#fff2bf':i%2===0?'#9893fd':'#6de2ff';
  // Begin in the ship's frame. Let the helix unwind off the shuttles,
  // bringing the long threads forward around the hull and into the gate.
  const pull=threads(s,39,59,color,1.49,(i,u,t,_k,v)=>{
    const shroud=fade(t,0,4.91);
    const z=Z(t)+124+u*773-u*u*1378*shroud;
    const a=i*2*PI/39+1.63*t+3.7*u;
    const r=59+u**1.69*(41+759*shroud);
    v.set(r*cos(a),r*sin(a)+8,z);
  });
  const throat=(i:number,n:number,z:number,t:number,a:number,lace:number,v:THREE.Vector3)=>{
    const q=THREE.MathUtils.clamp((1180-z)/4072,0,1);
    const phase=2*PI*i/n;
    const shrink=1-fade(t,fire-.36,fire+.84);
    const thread=phase+a+sin(t*.84+.1*q)*.43-.91*q;
    const swell=1.18+.035*sin(7*q*PI-t*2.6);
    const radius=(1-q**2.7)*(1.22-.5*q)*(402+8*lace)*swell;
    const slack=sin(PI*q)*.33*(1-shrink);
    const r=radius*(1-fade(t+q*.47,fire-.14,fire+.94));
    v.set(r*cos(thread)-slack*71,r*sin(thread)+slack*158,z);
  };
  const length=4110,warpCount=46;
  const warp=threads(s,warpCount,95,color,1.31,(i,u,t,_k,v)=>{
    const z=1180-length*u;
    throat(i,warpCount,z,t,0,cos(i*PI+u*PI*38+t*12),v);
  });
  const loops=threads(s,38,126,i=>i%4?'#e99566':GOLD,.93,(i,u,t,_k,v)=>{
    const at=i/38-(t*.092+.0173*max(0,t-3.1)**2);
    const z=1180-length*(at-Math.floor(at));
    throat(0,1,z,t,2*PI*u,cos(PI*(u*warpCount+i)),v);
  });
  const streak=threads(s,291,1,color,1.82,(i,u,t,_k,v)=>{
    const k=fade(t,3.5,6.54);
    const a=i*2.4;
    const r=190+217*(1+cos(a*37));
    const u0=(i*.37+.112*t+.054*max(0,t-2.6)**2)%1;
    v.set(cos(a)*r,sin(a)*r,-2684+u0*3822-u*(6+(i%5)*23*k));
  });
  const alpha=(o:THREE.LineSegments,amount:number)=>{
    (o.material as THREE.LineBasicMaterial).opacity=amount;
    o.visible=amount>.001;
  };
  s.jolt(.09,.23).jolt(fire,.52);
  s.tick(({t})=>{
    const rush=fade(t,2.53,5.88);
    const speed=fade(t,4.73,6.7);
    const crest=pulse(t,fire,.41);
    const light=video.flash==='low'?.48:1;
    const r=504+67*fade(t,.1,4.04)+181*fade(t,4.86,9);
    const angle=-.63+2.088*fade(t,-1.8,5.31)+.117*fade(t,4.82,7.44);
    const eye:V3=[cos(angle)*r,142-205*fade(t,-1.8,2.49)+171*rush-106*fade(t,5.44,9.33),sin(angle)*r+132-37*min(4.29,t)];
    const target:V3=[-16*(1-rush),14+5*rush-15*speed,138-48*t-793*speed];
    ship.visible=t<fire;
    ship.position.set(sin(t*1.31)*8*(1-speed),8*cos(t*1.19)*(1-speed),Z(t));
    ship.rotation.x=.146*cos(t*1.31)*(1-speed);
    ship.rotation.z=.043*sin(t*1.29)*(1-speed);
    source(light*(.57+.32*speed+.16*sin(1.8*t)));
    wake.material.opacity=.04+.41*pulse(t,6.98,1.13);
    alpha(pull,.45*(1-fade(t,2.96,4.56)));
    alpha(warp,.51*fade(t,1.4,4.3)*(1-fade(t,7.49,8.66)));
    alpha(loops,.54*fade(t,2.41,5.06)*(1-fade(t,7.74,8.71)));
    alpha(streak,.61*fade(t,2.36,6.03)*(1-fade(t,7.17,8.26)));
    flash(light*(.24*fade(t,4.2,7.2)*(1-fade(t,7.68,8.73))+3.33*crest));
    star(fade(t,6.58,7.7)*(2.18-1.92*fade(t,7.92,10.73)));
    s.roll=.084*cos(.69*t)*(1-speed);
    s.cam(eye,eye,target,target,34.22+8.16*fade(t,.14,4.07)-7.54*fade(t,5.97,10.74));
  });
}

/** Where each mission is, as first seen from space. */
function place(s: FilmSet, to: StageId) {
  switch (to) {
    case 'jupiter': case 'penelope':
      return world(cosmos(s,'red'),'jupiter',{x:.76,y:.6,r:.66,light:-2.6});
    case 'mars': case 'box':
      return world(cosmos(s,'red'),'mars',{x:.76,y:.72,r:.7});
    case 'nightforge':
      return world(cosmos(s,'violet'),'forge',{x:.78,y:.86,r:.66,light:-2.2});
    case 'kharis':
      return world(cosmos(s,'orchid'),'kharis',{x:.76,y:.7,r:.6});
    case 'reef': return expanse(s,'reef');
    case 'choir': return expanse(s,'nebula');
    case 'vault': return expanse(s,'comet');
    case 'gate': return expanse(s,'rim');
    case 'saturn': return expanse(s,'rings');
    default: return home(cosmos(s,'blue'),{x:.76,y:.76,r:.7});
  }
}

/** Out the other side: the cloth splits like a seam, and she comes through trailing thread. */
export const arrive = (to: StageId) => (s: FilmSet): void => {
  place(night(s, 1100), to);
  const SEAM: V3 = [-420, 20, -120];
  const ship = s.craft(orihime(), 0, 0, 0, 0.26, 1.75, (b) => ({ thrust: max(0.35, 1.4 - b.t * 0.3), loom: max(0, 0.9 - b.t * 0.4) }));
  s.tick((b) => { const u = 1 - exp(-b.t * 1.15); ship.position.set(-900 + u * 960, 4, 40 - u * 40); ship.visible = b.t > 0.16; });
  // The seam: a needle's eye of light that closes behind her
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTexture('dot'), color: new THREE.Color(ICE).multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  s.own(seam.geometry);
  s.add(seam, ...(SEAM as [number, number, number]));
  const lit = s.flare('#cff4ff', 420, SEAM[0], SEAM[1], SEAM[2]);
  s.tick((b) => {
    const open = ease(b.t * 5) * max(0, 1 - max(0, b.t - 0.5) * 0.55);
    seam.scale.set(max(0.01, 170 * open), 1300 * max(0.02, open), 1);
    lit(max(0, 1.7 - b.t * 1.1));
  });
  const d = dice(12);
  const loose = Array.from({ length: 54 }, () => ({ a: d() * PI * 2, r: 20 + d() * 74, k: 0.4 + d() * 0.8, w: d() * 6 }));
  // Threads still caught on her hull: they stretch, snap, and fall slack.
  threads(s, 54, 16, (i) => (i % 3 ? ICE : GOLD), 1, (i, u, t, _k, out) => {
    const q = loose[i]!;
    const snap = max(0, t - 0.8 - q.k);
    const [x, y, z] = [ship.position.x + 60 - q.k * 210, cos(q.a) * q.r * 0.8, sin(q.a) * q.r * 0.5];
    const far = u * max(0, 1 - snap * 0.7);
    out.set(x + (SEAM[0] - x) * far, y + (SEAM[1] - y) * far + sin(u * 7 + t * 5 + q.w) * snap * 26, z + (SEAM[2] - z) * far);
    if (snap > 1.4) out.set(x, y, z);
  });
  const motes = Array.from({ length: 70 }, () => ({ g: s.glow(d() < 0.3 ? GOLD : '#d8f6ff', 9, 1.7, 0, 0, 0), p: [(d() - 0.5) * 520, (d() - 0.5) * 150, (d() - 0.5) * 130] as V3, k: d() }));
  s.tick((b) => motes.forEach((m) => { m.g.visible = b.t > 0.5; m.g.position.set(ship.position.x + m.p[0] - b.t * 50 * m.k, m.p[1] * (1 + b.t * 0.24), m.p[2] * (1 + b.t * 0.2)); m.g.scale.setScalar(max(0.01, 10 - b.t * 1.7 * (0.5 + m.k)) * (0.6 + hypot(sin(b.t * 9 + m.k * 30)) * 0.6)); }));
  s.drift(120, [2400, 900, 900], 5, '#dfe8ff', [-50, 0, 0]);
  s.jolt(0.1, 1.8).cam([-330, -20, 620], [-90, 40, 740], [-170, 10, 0], [70, 16, 0], 38);
};
